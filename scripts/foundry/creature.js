/**
 * A&M — the Creature Builder's Foundry side: its catalog (D35E's Racial HD, Natural Attacks and Racial Abilities
 * compendiums, the SRD bestiary's components from data/creature-components.json, and the world's homebrew components),
 * reading a creature plan from an actor, and writing a plan to a new or existing NPC.
 *
 * Everything written is plain D35E: a racial HD item, the advancement table, abilities, speeds and senses, and items.
 * A creature made here works (and D35E's Advance button advances it) in a world without Axecleft's modules.
 */
import { MOD, flagsOf, sourceOf, setSource, named, englishName, skillTarget, skillLabel } from "./catalog.js";
import { makeActor } from "./relay.js";
import { DR_TYPES, newCreature, TYPE_RULES, CREATURE_TYPES, ABILITIES, SPEEDS, SENSES, ENERGY_LABEL, mediumDice, sizeRollFormula, sizeRollDice, avgHp, templateEffects, lycanCr, lycanMod, lycanFx, lycanSizeOk, largerSize, HYBRID_DICE } from "../core/creature.js";
import { notesHTML, mergeNotes, describedNames, statsText, plain, outside } from "../core/creature-notes.js";
import { detailRow } from "./creature-details.js";
import { ownCreatures, preferOwn } from "./encounter.js";

const A = () => globalThis.AxecleftTools;
const t = (s, d) => A()?.t?.(s, d, import.meta.url) ?? s;
const num = (v, d = 0) => (v === null || v === undefined || v === "" || Number.isNaN(Number(v)) ? d : Number(v));
const clone = (o) => foundry.utils.deepClone(o);

/** The world compendium for homebrew components (made the first time one is saved). */
export const HOMEBREW = "aam-creature-components";
export const homebrewPack = () => game.packs.get(`world.${HOMEBREW}`) ?? null;
/** D35E's compendiums the builder reads (by id, or by name when a version names them differently). */
const PACKS = { bestiary: ["D35E.bestiary", "Bestiary"], natural: ["D35E.natural-attacks", "Natural Attacks"], racialHd: ["D35E.racial-hd", "Racial HD"], racialAbilities: ["D35E.racial-abilities", "Racial Abilities"] };
const packOf = (k) => game.packs.get(PACKS[k][0]) ?? [...game.packs].find((p) => p.metadata?.packageName === "D35E" && p.title === PACKS[k][1]) ?? null;

/** Which builder list an item belongs in. */
export function kindOf(item) {
  const s = item?.system ?? {};
  if (item?.type === "attack") return s.attackType === "natural" ? "natural" : s.attackType === "weapon" ? null : "special";
  if (item?.type === "spell") return "sla";
  if (item?.type === "feat") return s.featType === "feat" ? "feat" : "ability";
  if (item?.type === "class" && s.classType === "template") return "template";
  return null;
}
/** The "imported automatically" note the bestiary's components start with. */
const IMPORT_NOTE = /^\s*(<p>)?\s*This ability (was imported automatically|is implemented as an attack)[^.<]*\.\s*/i;
const IMPORT_PARA = /<p>\s*<(em|i)>\s*This ability (was imported automatically|is implemented as an attack)[\s\S]*?<\/p>\s*/i;
function tidy(data) {
  delete data._id; delete data.folder; delete data.sort; delete data.ownership;
  const d = data.system?.description;
  if (d?.value) d.value = d.value.replace(IMPORT_PARA, "").replace(IMPORT_NOTE, "$1");
  return data;
}
const saveKind = (v) => (v === "high" ? "high" : "low");

let patterns = null;
/** The SRD creatures' building blocks for the random creature generator (loaded when first rolled). */
export async function loadPatterns() {
  if (!patterns) { try { patterns = (await foundry.utils.fetchJsonWithTimeout(`modules/${MOD}/data/creature-patterns.json`))?.creatures ?? []; } catch (e) { console.warn(`${MOD} | creature patterns`, e); patterns = []; } }
  return patterns;
}

/* Fixed creatures (1.14.8): with "Prefer your own creatures" on, an SRD creature that the GM has a creature of the same name
 * for (this world's NPCs, or an Actor compendium such as Shared Data's) is rolled from that one: its scores, natural armor,
 * speeds, senses, natural attacks, special attacks and qualities and feats are read from its sheet. */
const ownPatternCache = new Map(); // uuid -> { stamp, pattern }
function patternFrom(actor, srd, cat, label) {
  const c = readCreature(actor, cat);
  const item = (id) => actor.items.get(id);
  const nat = c.components.filter((e) => e.kind === "natural" && e.on !== false)
    .map((e) => [e.name, num(e.count, 1), e.primary !== false, String(item(e.id)?.system?.damage?.parts?.[0]?.[0] ?? e.dice ?? ""), e.id]);
  const parts = c.components.filter((e) => e.kind === "special" || e.kind === "ability").map((e) => [e.id, e.name, e.kind]);
  return {
    ...srd, id: actor.id, uuid: actor.uuid, ownLabel: label,
    t: c.type || srd.t, s: c.size || srd.s, cr: num(c.cr) || srd.cr, hd: num(c.hd?.count) || srd.hd,
    ab: ["str", "dex", "con", "int", "wis", "cha"].map((a) => num(c.abilities?.[a])),
    nac: num(c.naturalArmor), sp: { land: num(c.speeds?.land), climb: num(c.speeds?.climb), swim: num(c.speeds?.swim), burrow: num(c.speeds?.burrow), fly: num(c.speeds?.fly) },
    fm: c.speeds?.flyManeuver || srd.fm, se: { darkvision: num(c.senses?.darkvision), lowLight: !!c.senses?.lowLight, blindsight: num(c.senses?.blindsight), tremorsense: num(c.senses?.tremorsense) },
    nat: nat.length ? nat : srd.nat, parts, feats: c.feats.map((f) => [f.id, f.name]),
    env: c.environment || srd.env, sub: c.subtypes || srd.sub, align: c.alignment || srd.align,
  };
}
/** The SRD patterns with the GM's fixed creatures put in their place (the SRD's own when the setting is off). */
export async function loadRollPatterns(cat) {
  const srd = await loadPatterns();
  if (!preferOwn()) return srd;
  let own;
  try { own = await ownCreatures(); } catch (e) { console.warn(`${MOD} | own creatures`, e); return srd; }
  if (!own.size) return srd;
  const norm = (s) => String(s ?? "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[’']/g, "'").replace(/\s+/g, " ").trim();
  const out = [];
  for (const p of srd) {
    const hit = own.get(norm(p.n));
    if (!hit) { out.push(p); continue; }
    try {
      const actor = await fromUuid(hit.uuid);
      if (!actor) { out.push(p); continue; }
      const stamp = `${actor._stats?.modifiedTime ?? ""}|${actor.items?.size ?? 0}`;
      let got = ownPatternCache.get(hit.uuid);
      if (!got || got.stamp !== stamp) { got = { stamp, pattern: patternFrom(actor, p, cat, hit.source === "world" ? t("this world") : hit.packLabel ?? "") }; ownPatternCache.set(hit.uuid, got); }
      out.push(got.pattern);
    } catch (e) { console.warn(`${MOD} | ${hit.name}`, e); out.push(p); }
  }
  return out;
}

let cache = null;
/** The builder's catalog (loaded once a session; force to reload, e.g. after saving a homebrew component). */
export async function loadCreatureCatalog({ force = false } = {}) {
  if (cache && !force) return cache;
  const out = { index: [], natural: [], racialHd: new Map(), racial: [], homebrew: [], templates: [], similar: [], srd: { bestiary: {}, srd: {} } };
  try { out.srd = (await foundry.utils.fetchJsonWithTimeout(`modules/${MOD}/data/creature-srd.json`)) ?? out.srd; }
  catch (e) { console.warn(`${MOD} | SRD creature details`, e); }
  try { out.similar = (await foundry.utils.fetchJsonWithTimeout(`modules/${MOD}/data/creature-similar.json`))?.creatures ?? []; }
  catch (e) { console.warn(`${MOD} | similar creatures`, e); }
  try { out.index = (await foundry.utils.fetchJsonWithTimeout(`modules/${MOD}/data/creature-components.json`))?.components ?? []; }
  catch (e) { console.warn(`${MOD} | creature components`, e); }
  const docs = async (k) => { const p = packOf(k); try { return p ? await p.getDocuments() : []; } catch (e) { console.warn(`${MOD} | ${k}`, e); return []; } };
  for (const d of await docs("natural")) {
    const kind = kindOf(d); if (!kind) continue;
    out.natural.push({ uuid: d.uuid, name: d.name, img: d.img, kind, dice: sizeRollDice(d.system?.damage?.parts?.[0]?.[0]) });
  }
  for (const d of await docs("racialHd")) {
    const s = d.system ?? {};
    const type = s.creatureType || CREATURE_TYPES.find((k) => d.name.toLowerCase().replace(/[^a-z]/g, "").startsWith(k.toLowerCase())) || "";
    if (!type || out.racialHd.has(type)) continue;
    out.racialHd.set(type, { uuid: d.uuid, name: d.name, img: d.img, hd: num(s.hd, 8), bab: s.bab || "med", skills: num(s.skillsPerLevel, 2), crPerHD: Math.max(1, num(s.crPerHD, 4)),
      defaults: typeDefaults(s),
      saves: { fort: saveKind(s.savingThrows?.fort?.value), ref: saveKind(s.savingThrows?.ref?.value), will: saveKind(s.savingThrows?.will?.value) } });
  }
  // D35E's racial abilities, then A&M's own Monster Abilities (the Monster Manual's generic special attacks and qualities)
  const own = game.packs.get(`${MOD}.monster-abilities`);
  let ownDocs = []; try { ownDocs = own ? await own.getDocuments() : []; } catch (e) { console.warn(`${MOD} | monster abilities`, e); }
  for (const d of [...await docs("racialAbilities"), ...ownDocs]) { const kind = kindOf(d); if (kind && kind !== "feat") out.racial.push({ uuid: d.uuid, name: d.name, img: d.img, kind }); }
  // Templates: D35E's and any other Item compendium's (class items of type "template")
  for (const p of game.packs) {
    if (p.documentName !== "Item" || p.visible === false || p.collection === `world.${HOMEBREW}`) continue;
    let idx; try { idx = await p.getIndex({ fields: ["type", "img", "system.classType"] }); } catch (e) { continue; }
    for (const e of idx) if (e.type === "class" && e.system?.classType === "template") out.templates.push({ uuid: e.uuid ?? `Compendium.${p.collection}.Item.${e._id}`, name: e.name, img: e.img, kind: "template", pack: p.title, src: p.metadata?.packageName === "D35E" ? "d35e" : "other" });
  }
  const hb = homebrewPack();
  if (hb) { try { for (const d of await hb.getDocuments()) { const kind = flagsOf(d)?.component?.kind ?? kindOf(d); if (kind) out.homebrew.push({ uuid: d.uuid, name: d.name, img: d.img, kind, dice: sizeRollDice(d.system?.damage?.parts?.[0]?.[0]) }); } } catch (e) { /* not readable */ } }
  return (cache = out);
}

/** What a type's racial HD item gives that the Defenses step shows (constructs' and undead's 100% fortification…). */
function typeDefaults(s) {
  const ch = (t) => (s.changes ?? []).find((c) => c?.[2] === t)?.[0] ?? "";
  return { naturalArmor: num(ch("nac")), sr: ch("spellResistance"), fortification: num(ch("fortification")), fastHealing: num(ch("fastHeal")), regeneration: ch("regen"),
    dr: (s.damageReduction ?? []).filter((d) => d?.[0] && d?.[1]).map((d) => ({ value: d[0], type: d[1] })),
    er: (s.resistances ?? []).filter((x) => x?.[1]).map((x) => ({ value: x[0], type: x[1], immune: !!x[2], vulnerable: !!x[3], half: !!x[4] })) };
}
/** Put a type's defenses into a plan (a new creature, or a new type chosen): kept defenses the user added stay. */
export function seedType(c, e) {
  const d = e?.defaults; if (!d) return c;
  c.defenses.fortification = d.fortification; c.defenses.sr = d.sr; c.defenses.fastHealing = d.fastHealing; c.defenses.regeneration = d.regeneration;
  if (d.naturalArmor && !num(c.naturalArmor)) c.naturalArmor = d.naturalArmor;
  for (const x of d.dr) if (!c.defenses.dr.some((y) => y.type === x.type)) c.defenses.dr.push({ ...x });
  for (const x of d.er) if (!c.defenses.er.some((y) => y.type === x.type)) c.defenses.er.push({ ...x });
  return c;
}

/**
 * The SRD's details for a creature, ready to show: its environment, organization and treasure note in the world's
 * language when A&M's language file has them (they are written in English in data/creature-srd.json), and the GM's own
 * row of the Creature Details list over them. names: other names to match the GM's row by (as the world shows it).
 */
export function srdInfo(cat, name, names = []) {
  const base = srdBase(cat, name);
  const own = detailRow([name, ...names]);
  if (!base && !own) return null;
  const out = { ...(base ?? {}) };
  if (base?.env) out.env = t(base.env);
  if (base?.org) out.org = t(base.org);
  if (base?.trText) out.trText = t(base.trText);
  if (own?.environment) out.env = own.environment;
  if (own?.organization) out.org = own.organization;
  return out;
}
/** The SRD's details for a creature by name (D35E's bestiary names first, then the SRD's own; "Owlbear" and "Owlbear, Elder" both find Owlbear). */
function srdBase(cat, name) {
  const b = cat?.srd?.bestiary ?? {}, s = cat?.srd?.srd ?? {};
  if (!name) return null;
  if (b[name]) return b[name];
  if (s[name]) return s[name];
  const norm = (x) => String(x).toLowerCase().replace(/\([^)]*\)/g, " ").replace(/[^a-z0-9]+/g, " ").trim();
  const want = [name, name.replace(/^(.*), (.*)$/, "$2 $1"), name.replace(/,.*$/, "")].map(norm);
  for (const w of want) for (const [k, v] of [...Object.entries(b), ...Object.entries(s)]) if (norm(k) === w) return v;
  return null;
}
/**
 * Fill a creature's blanks from the SRD: environment, organization, treasure (when it's still D35E's default),
 * level adjustment and the advancement table (which D35E's Advance button reads). Returns what was filled.
 */
export function fillFromSrd(c, info) {
  const filled = [];
  if (!info) return filled;
  if (!c.environment && info.env) { c.environment = info.env; filled.push("environment"); }
  if (!c.organization && info.org) { c.organization = info.org; filled.push("organization"); }
  const tr = c.treasure ?? {}, std = [tr.coins, tr.goods, tr.items].every((v) => num(v, 100) === 100);
  if (info.tr && std && ["coins", "goods", "items"].some((k) => num(info.tr[k]) !== 100)) { c.treasure = { ...info.tr }; filled.push("treasure"); }
  if ((c.la === "" || c.la === null || c.la === undefined) && info.la) { c.la = String(info.la); filled.push("level adjustment"); }
  if (!(c.advancement ?? []).length && info.adv?.length) { c.advancement = info.adv.map((r) => ({ ...r })); filled.push("advancement"); }
  return filled;
}

/** The racial HD entry for a type (D35E's Racial HD compendium, or the SRD rules). */
export function typeEntry(cat, type) {
  const e = cat?.racialHd?.get(type);
  if (e) return e;
  const r = TYPE_RULES[type] ?? TYPE_RULES.magicalBeast;
  return { uuid: "", name: "", hd: r.hd, bab: r.bab, skills: r.skills, crPerHD: 4, saves: { fort: r.good.includes("fort") ? "high" : "low", ref: r.good.includes("ref") ? "high" : "low", will: r.good.includes("will") ? "high" : "low" } };
}

/**
 * The item data for a component: from a UUID (a compendium item, a homebrew one, an item on another actor), or from
 * the bestiary index ({ r: [actorId, itemId], an, in }, falling back on the creature's and item's names).
 * Fixed natural weapon dice are turned into D35E's sizeRoll (so they follow the creature's size) when they can be.
 */
export async function componentData(ref) {
  let item = null, size = "med";
  if (ref?.uuid) item = await fromUuid(ref.uuid).catch(() => null);
  else if (ref?.r) {
    const pack = packOf("bestiary");
    let actor = pack ? await pack.getDocument(ref.r[0]).catch(() => null) : null;
    if (!actor && pack) { const e = (await pack.getIndex({ fields: ["flags.babele.originalName"] })).find((x) => named(x, ref.an)); if (e) actor = await pack.getDocument(e._id).catch(() => null); }
    item = actor?.items?.get(ref.r[1]) ?? actor?.items?.find((i) => i.name === ref.in) ?? null;
    size = actor?.system?.traits?.size ?? "med";
  }
  if (!item) return null;
  if (item.parent?.documentName === "Actor") size = item.parent.system?.traits?.size ?? size;
  const data = tidy(item.toObject());
  setSource(data, item.uuid);
  // D35E takes an item with a uniqueId (its Racial Abilities have them: Scent is "rac-scent") for one a class or race
  // grants, and deletes it when the creature's classes and race don't: a part added here is the creature's own
  if (data.system?.uniqueId) { data.system.uniqueId = ""; data.system.userNonRemovable = false; }
  const kind = flagsOf(item)?.component?.kind ?? kindOf(item);
  if (kind === "natural") {
    const part = data.system?.damage?.parts?.[0];
    const f = part?.[0];
    if (f && !/sizeRoll/.test(f)) { const med = mediumDice(f, size); if (med) part[0] = sizeRollFormula(med); }
  }
  return { data, kind, size };
}

/**
 * A damage reduction type as D35E's key: "cold iron" → coldiron, "–" or "-" → any (DR 10/–), "Silver" → silver.
 * Anything else is kept as it is, or with strict refused (what Claude or a user types), so a typo can't save a
 * damage reduction D35E ignores.
 */
export function drType(v, { strict = false } = {}) {
  const raw = String(v ?? "").trim();
  if (!raw || /^[–—-]+$/.test(raw) || /^(any|none)$/i.test(raw)) return "any";
  const key = raw.toLowerCase().replace(/[\s_-]+/g, "");
  if (DR_TYPES.includes(key)) return key;
  if (key === "+1" || key === "magical") return "magic";
  if (!strict) return raw;
  throw new Error(t("Damage reduction type \"{type}\" isn't one D35E knows ({list}).", { type: v, list: DR_TYPES.join(", ") }));
}
/** A component entry for the plan, from item data. */
export function entryFrom(data, kind, extra = {}) {
  const s = data.system ?? {};
  const e = { key: foundry.utils.randomID(), id: null, kind, name: data.name, img: data.img, data, on: true, ...extra };
  if (kind === "natural") {
    e.dice = sizeRollDice(s.damage?.parts?.[0]?.[0]) ?? (s.damage?.parts?.[0]?.[0] || "");
    e.primary = s.primaryAttack !== false; e.count = num(extra.count, 1);
    e.attackBonus = String(s.attackBonus ?? "").trim(); // Attack Roll Bonus (an enhancement bonus, a racial one…)
  }
  // Uses a day of a special attack or ability (a breath weapon 3/day); null: none set (at will, or every 1d4 rounds)
  if (kind === "special" || kind === "ability") e.perDay = s.uses?.per === "day" && num(s.uses?.max) ? num(s.uses.max) : null;
  if (kind === "sla") { e.uses = s.atWill ? 0 : num(s.preparation?.maxAmount) ? num(s.preparation.maxAmount) : null; e.level = num(s.level); } // null: not at will, no daily uses set (1/hour, by recharge…): left as it is
  return e;
}

/* ---------- Reading an actor ---------- */
export const racialOf = (actor) => [...(actor?.items ?? [])].filter((i) => i.type === "class" && i.system?.classType === "racial" && !flagsOf(i)?.lycanthrope).sort((a, b) => (a.sort ?? 0) - (b.sort ?? 0))[0] ?? null;
const changeVal = (item, target) => (item?.system?.changes ?? []).find((c) => c?.[2] === target)?.[0] ?? "";

/** A creature plan from an actor (any NPC or character). Items the builder doesn't manage are left alone. */
export function readCreature(actor, cat) {
  const s = actor.system ?? {};
  const racial = racialOf(actor);
  const r = racial?.system ?? {};
  const type = r.creatureType || s.attributes?.creatureType || "magicalBeast";
  const c = newCreature(type, typeEntry(cat, type));
  const at = s.attributes ?? {};
  Object.assign(c, {
    name: actor.name, img: actor.img, token: actor.prototypeToken?.texture?.src ?? "", size: s.traits?.size ?? "med",
    subtypes: s.details?.type && s.details.type !== "None" ? s.details.type : "", alignment: s.details?.alignment ?? "", environment: s.details?.environment ?? "", description: bioText(s.details?.biography?.value), descriptionRead: bioText(s.details?.biography?.value),
    cr: num(s.details?.cr, 1), crAuto: true, languages: s.traits?.languages?.custom ?? "", sizeRead: s.traits?.size ?? "med",
    organization: typeof s.details?.organization === "string" ? s.details.organization : "",
    treasure: { coins: num(s.details?.treasure?.coins, 100), goods: num(s.details?.treasure?.goods, 100), items: num(s.details?.treasure?.items, 100) },
  });
  c.defenses.ci = [...(s.traits?.ci?.value ?? [])];
  // A lycanthrope's animal Hit Dice (A&M's lycanthropy) are counted apart from the creature's own
  const lycanHd = [...(actor.items ?? [])].filter((i) => i.type === "class" && i.system?.classType === "racial" && flagsOf(i)?.lycanthrope).reduce((n, i) => n + num(i.system?.levels), 0);
  if (!racial) { c.hd.noRacial = true; c.hd.count = Math.max(1, num(s.attributes?.hd?.total, 1) - lycanHd) || 1; }
  if (racial) {
    c.hd = { source: sourceOf(racial) ?? "", name: racial.name, count: num(r.levels, 1), die: num(r.hd, 8), bab: r.bab || "med",
      saves: { fort: saveKind(r.savingThrows?.fort?.value), ref: saveKind(r.savingThrows?.ref?.value), will: saveKind(r.savingThrows?.will?.value) },
      skills: num(r.skillsPerLevel, 2), crPerHD: num(r.crPerHD, 4), hp: num(r.hp) && num(r.hp) !== avgHp(r.levels, r.hd) ? num(r.hp) : null, itemId: racial.id };
    c.defenses = {
      dr: clone(r.damageReduction ?? []).filter((d) => d?.[0] || d?.[1]).map((d) => ({ value: d[0], type: d[1] || "any" })),
      er: clone(r.resistances ?? []).filter((x) => x?.[1]).map((x) => ({ value: x[0], type: x[1], immune: !!x[2], vulnerable: !!x[3], half: !!x[4] })),
      sr: changeVal(racial, "spellResistance"), fortification: num(changeVal(racial, "fortification")), fastHealing: num(changeVal(racial, "fastHeal")),
      regeneration: changeVal(racial, "regen"), ci: c.defenses.ci,
    };
  }
  // Level adjustment and subtypes: D35E's race item (a creature's own, or a race such as Orc on a classed NPC)
  const race = [...(actor.items ?? [])].find((i) => i.type === "race");
  if (race) { c.raceId = race.id; c.la = num(race.system?.la) ? String(race.system.la) : ""; const sub = (race.system?.subTypes ?? []).map((x) => (Array.isArray(x) ? x[0] : x)).filter(Boolean); if (!c.subtypes && sub.length) c.subtypes = sub.join(", "); }
  else c.la = s.details?.levelAdjustment ? String(s.details.levelAdjustment) : "";
  c.naturalArmor = num(changeVal(racial, "nac")) + num(at.naturalAC);
  c.base = { hd: num(c.hd.count, 1), cr: c.cr, size: c.size };
  c.advancement = clone(s.details?.advancement?.hd ?? []).filter((h) => num(h.lower)).map((h) => ({ lower: num(h.lower), upper: num(h.upper), size: h.size || "no-change" }));
  for (const a of ABILITIES) { const v = s.abilities?.[a]?.value; c.abilities[a] = num(v) === 0 ? null : num(v, 10); }
  for (const k of SPEEDS) c.speeds[k] = num(at.speed?.[k]?.base);
  c.speeds.flyManeuver = at.speed?.fly?.maneuverability || "average";
  for (const k of SENSES) c.senses[k] = num(at.senses?.[k]);
  c.senses.lowLight = !!at.senses?.lowLight; c.senses.special = at.senses?.special ?? "";
  c.components = []; c.feats = []; c.keptWeapons = 0; c.templates = []; c.weaponNames = [];
  for (const i of actor.items ?? []) {
    if (i.type === "class" && i.system?.classType === "template") {
      const lycan = flagsOf(i)?.lycanthrope?.def ?? null;
      c.templates.push({ key: i.id, id: i.id, uuid: lycan ? "" : sourceOf(i) ?? "", name: i.name, img: i.img, fx: lycan ? lycanFx(lycan) : templateEffects(i.system), ...(lycan ? { lycan } : {}) });
      continue;
    }
    if (flagsOf(i)?.lycanthrope || i.system?.fromPolymorph) continue; // the lycanthropy's own items (removed with it)
    if (i === racial || i.type === "class" || i.type === "full-attack") continue;
    if (i.type === "weapon" || (i.type === "attack" && i.system?.attackType === "weapon")) { c.keptWeapons++; const bt = i.system?.baseWeaponType || i.name; if (bt && !c.weaponNames.includes(bt)) c.weaponNames.push(bt); continue; }
    const kind = kindOf(i); if (!kind) continue;
    if (kind === "feat") { c.feats.push({ key: i.id, id: i.id, name: i.name, img: i.img }); continue; }
    if (kind === "sla" && i.system?.spellbook !== "spelllike") continue; // a real spellbook's spells stay as they are
    const e = entryFrom(i.toObject(), kind, { id: i.id });
    if (flagsOf(i)?.component?.group) e.group = flagsOf(i).component.group;
    e.key = i.id; e.data = null; // existing: changes go in as updates (only what was changed)
    if (kind === "natural") { e.count = 1; e.fixed = !/sizeRoll/.test(i.system?.damage?.parts?.[0]?.[0] ?? ""); }
    e.orig = { name: e.name, dice: e.dice, primary: e.primary, uses: e.uses, attackBonus: e.attackBonus, perDay: e.perDay };
    c.components.push(e);
  }
  // Full attack counts (how many claws…)
  for (const fa of actor.items ?? []) {
    if (fa.type !== "full-attack") continue;
    for (const a of Object.values(fa.system?.attacks ?? {})) { const e = c.components.find((x) => x.id && x.id === a?.id); if (e && num(a.count)) e.count = num(a.count); }
  }
  c.skills = Object.fromEntries(Object.entries(s.skills ?? {}).filter(([, v]) => num(v?.rank)).map(([k, v]) => [k, num(v.rank)]));
  c.removed = [];
  return c;
}

/* ---------- Writing ---------- */
/** The actor fields a plan sets (system.*). */
function actorSystem(c, actor) {
  const sys = {
    "details.treasure.coins": num(c.treasure?.coins, 100), "details.treasure.goods": num(c.treasure?.goods, 100), "details.treasure.items": num(c.treasure?.items, 100),
    // Not D35E fields, kept on the actor for stat blocks (Axecleft's Printable Sheets prints them)
    "details.organization": c.organization || "",
    "traits.size": c.size, "details.type": c.subtypes || "", "details.alignment": c.alignment || "", "details.environment": c.environment || "", ...(String(c.description ?? "") !== String(c.descriptionRead ?? "") ? { "details.biography.value": bioHtml(c.description) } : {}),
    "details.cr": num(c.cr, 1), "details.advancement.hd": (c.advancement ?? []).map((r) => ({ lower: num(r.lower), upper: num(r.upper), size: r.size || "no-change" })),
    "traits.languages.custom": c.languages || "", "traits.ci.value": [...(c.defenses?.ci ?? [])],
    "attributes.naturalAC": 0, "attributes.speed.fly.maneuverability": c.speeds.flyManeuver || "average",
    "attributes.senses.lowLight": !!c.senses.lowLight, "attributes.senses.special": c.senses.special || "",
  };
  if (!c.alignment) delete sys["details.alignment"];
  if (c.hd.noRacial) sys["attributes.naturalAC"] = num(c.naturalArmor); // no racial HD to hold it
  for (const a of ABILITIES) sys[`abilities.${a}.value`] = c.abilities[a] === null ? 0 : num(c.abilities[a], 10);
  for (const k of SPEEDS) sys[`attributes.speed.${k}.base`] = num(c.speeds[k]);
  for (const k of SENSES) sys[`attributes.senses.${k}`] = num(c.senses[k]);
  // Spell-like abilities: D35E's Spell-likes book, by Hit Dice and Charisma (as the bestiary has it)
  const book = actor?.system?.attributes?.spells?.spellbooks?.spelllike;
  if ((c.components ?? []).some((x) => x.kind === "sla" && x.on !== false) && !book?.class) { sys["attributes.spells.spellbooks.spelllike.class"] = "_hd"; sys["attributes.spells.spellbooks.spelllike.ability"] = book?.ability || "cha"; }
  // Skill ranks (those the plan has; others set to 0 when they had ranks). D35E 3 keeps the skill points spent
  // ("points") and works the ranks out from them (full for a class skill: the racial HD lists the creature's skills as
  // class skills, below); D35E 2 keeps the ranks themselves. Both are written.
  const ranks = c.skills ?? {};
  for (const [k, v] of Object.entries(actor?.system?.skills ?? {})) if ((num(v?.rank) || num(v?.points)) && !(k in ranks)) { sys[`skills.${k}.rank`] = 0; sys[`skills.${k}.points`] = 0; }
  for (const [k, v] of Object.entries(ranks)) { sys[`skills.${k}.rank`] = num(v); sys[`skills.${k}.points`] = num(v); }
  return Object.fromEntries(Object.entries(sys).map(([k, v]) => [`system.${k}`, v]));
}

/** The racial HD item's changes: the builder's own (natural armor, SR, fortification, fast healing, regeneration) replaced, the rest kept. */
const MANAGED = new Set(["nac", "spellResistance", "fortification", "fastHeal", "regen"]);
function racialChanges(c, old = []) {
  const keep = (old ?? []).filter((ch) => !MANAGED.has(ch?.[2]));
  const add = (v, cat, target, type = "racial") => { if (v !== "" && v !== null && v !== undefined && String(v) !== "0") keep.push([String(v), cat, target, type]); };
  add(num(c.naturalArmor) || "", "ac", "nac");
  add(c.defenses.sr, "misc", "spellResistance", "base");
  add(num(c.defenses.fortification) || "", "misc", "fortification", "base");
  add(num(c.defenses.fastHealing) || "", "misc", "fastHeal", "base");
  add(c.defenses.regeneration, "misc", "regen", "base");
  return keep;
}
async function racialData(c, existing) {
  let data;
  if (existing) data = { _id: existing.id };
  else {
    const src = c.hd.source ? await fromUuid(c.hd.source).catch(() => null) : null;
    data = src ? tidy(src.toObject()) : { name: t("{type} Hit Dice", { type: c.type }), type: "class", img: "systems/D35E/icons/racialhd/magical-beast.png", system: { classType: "racial" } };
    if (src) setSource(data, src.uuid);
  }
  const sys = {
    classType: "racial", levels: num(c.hd.count, 1), hd: num(c.hd.die, 8), bab: c.hd.bab, skillsPerLevel: num(c.hd.skills, 2), crPerHD: Math.max(1, num(c.hd.crPerHD, 4)), creatureType: c.type,
    hp: c.hd.hp !== null && c.hd.hp !== undefined && c.hd.hp !== "" ? num(c.hd.hp) : avgHp(c.hd.count, c.hd.die),
    "savingThrows.fort.value": c.hd.saves.fort, "savingThrows.ref.value": c.hd.saves.ref, "savingThrows.will.value": c.hd.saves.will,
    damageReduction: (c.defenses.dr ?? []).filter((d) => d.value).map((d) => [String(d.value), drType(d.type)]),
    resistances: (c.defenses.er ?? []).filter((x) => x.type).map((x) => [x.immune || x.vulnerable ? "" : String(x.value ?? ""), x.type, !!x.immune, !!x.vulnerable, !!x.half]),
    changes: racialChanges(c, existing?.system?.changes ?? data.system?.changes),
  };
  for (const [k, v] of Object.entries(sys)) foundry.utils.setProperty(data, `system.${k}`, v);
  // A monster's skills (the ones with ranks) are class skills for it (Monster Manual): D35E 3 reads them from here
  for (const [k, v] of Object.entries(c.skills ?? {})) if (num(v) > 0) foundry.utils.setProperty(data, `system.classSkills.${k}`, true);
  return data;
}

/**
 * A feat's choice on its item data: a select-list attribute (Weapon Focus's weapon name, which D35E matches against an
 * attack's base weapon type: Slam, Bite… are added to the list when they're not on it), or a skill bonus's skill.
 */
function applyFeatChoice(data, f) {
  const ch = f.choice, d = f.choiceDef;
  if (!ch?.value || !d) return data;
  const base = String(data.name).replace(/\s*\([^)]*\)\s*$/, "");
  if (d.kind === "custom" && d.attr) {
    const ca = foundry.utils.getProperty(data, `system.customAttributes.${d.attr}`);
    if (ca) {
      ca.value = ch.value;
      const list = String(ca.selectList ?? "");
      const has = list.split("|").some((x) => x.split(":").pop() === ch.value || x.split(":")[0] === ch.value);
      if (!has && list) { ca.selectList = `${list}|${ch.value}`; if (ca.selectListArray) ca.selectListArray[ch.value] = ch.value; }
    }
  } else if (d.kind === "skill") {
    // D35E's change target is "skill.hid"; its Skill Focus names itself from it ("Skill Focus (${this.firstChangeTargetName})")
    const target = skillTarget(ch.value);
    if (!target) return data;
    const c = (data.system?.changes ?? [])[d.change];
    if (Array.isArray(c)) c[2] = target; else if (c) c.subTarget = target;
    data.name = `${base} (${skillLabel(target)})`;
    foundry.utils.setProperty(data, `flags.${MOD}.choice`, { value: target.replace(/^skill\./, ""), label: skillLabel(target) });
    return data;
  }
  data.name = `${base} (${ch.label ?? ch.value})`;
  foundry.utils.setProperty(data, `flags.${MOD}.choice`, ch);
  return data;
}

/** An attack bonus as D35E's Attack Roll Bonus formula: "" for none, "+1" kept as "1". */
const attackBonusText = (v) => { const s = String(v ?? "").trim().replace(/^\+/, ""); return s === "0" ? "" : s; };
/** Uses a day as D35E's uses fields (0: no daily limit). */
function perDayUses(n) {
  const v = Math.max(0, Math.round(num(n)));
  return v ? { "uses.per": "day", "uses.max": v, "uses.value": v, "uses.maxFormula": String(v) } : { "uses.per": "", "uses.max": 0, "uses.value": 0, "uses.maxFormula": "" };
}
/** Item data for a new component, with the plan's choices (dice, primary, uses) applied. */
function componentItem(e) {
  const data = clone(e.data);
  data.name = e.name || data.name;
  foundry.utils.setProperty(data, `flags.${MOD}.component`, { kind: e.kind, ...(e.group ? { group: e.group } : {}) });
  applyChoices(data, e);
  // Weapon Focus and the like match an attack's base weapon type: a natural attack's is its name (as the SRD bestiary has it)
  if (e.kind === "natural" && !data.system?.baseWeaponType) foundry.utils.setProperty(data, "system.baseWeaponType", data.name);
  return data;
}
/** The plan's choices on an item's data (new) or as an update (existing). */
function applyChoices(target, e, prefix = "system") {
  const set = (k, v) => foundry.utils.setProperty(target, `${prefix}.${k}`, v);
  if (e.kind === "natural") {
    set("primaryAttack", e.primary !== false);
    if (e.dice && /^\d+d\d+$/.test(e.dice) && !e.fixed) {
      const parts = clone(foundry.utils.getProperty(target, `${prefix}.damage.parts`) ?? e.parts ?? [["", null, "damage-bludg"]]);
      if (!parts.length) parts.push(["", null, "damage-bludg"]);
      parts[0][0] = sizeRollFormula(e.dice);
      set("damage.parts", parts);
    }
    if (e.attackBonus !== undefined) set("attackBonus", attackBonusText(e.attackBonus));
  }
  if ((e.kind === "special" || e.kind === "ability") && e.perDay !== undefined && e.perDay !== null) for (const [k, v] of Object.entries(perDayUses(e.perDay))) set(k, v);
  if (e.kind === "sla") {
    set("spellbook", "spelllike");
    set("atWill", !num(e.uses));
    set("preparation.maxAmount", num(e.uses)); set("preparation.preparedAmount", num(e.uses));
  }
}

/**
 * New items are matched back to what asked for them by a tag, not by their place in the list: the documents
 * createEmbeddedDocuments returns can come back in another order (or fewer of them), which gave a full attack's
 * "Tentacle" row the bite's item.
 */
function tagItem(data) { const tag = foundry.utils.randomID(); foundry.utils.setProperty(data, `flags.${MOD}.tag`, tag); return tag; }
const madeFor = (made, tag) => (made ?? []).find((d) => flagsOf(d)?.tag === tag)?.id ?? null;

/** The full attack: every natural attack (primary first), with how many of each. */
function fullAttackSystem(c, idOf, existing = {}) {
  const nat = (c.components ?? []).filter((x) => x.kind === "natural" && x.on !== false).sort((a, b) => (b.primary !== false) - (a.primary !== false));
  const attacks = {};
  nat.slice(0, 10).forEach((x, i) => {
    attacks[`attack${i + 1}`] = { _id: i + 1, name: x.name, img: x.img ?? "", primary: x.primary !== false, isWeapon: false, attackMode: x.primary !== false ? "primary" : "secondary", id: idOf(x), count: num(x.count, 1) };
  });
  const slots = Math.max(5, ...Object.keys(existing ?? {}).map((k) => num(String(k).replace(/\D/g, ""))));
  for (let i = Math.min(nat.length, 10); i < slots; i++) attacks[`attack${i + 1}`] = { _id: i + 1, name: "", img: "", primary: false, isWeapon: false, attackMode: "primary", id: null, count: 0 };
  return { attacks, attackType: "full" };
}

/**
 * Write a plan: a new NPC (actor null) or the actor being edited. Returns the actor.
 * Edit changes only what the builder manages; items it doesn't know (weapons, gear, class levels, buffs) stay.
 */
export async function writeCreature(c, { actor = null, folder = null, owner = null } = {}) {
  const flags = { [MOD]: { creature: { v: 1, at: Date.now() } } };
  if (!actor) {
    const data = { name: c.name || t("New creature"), type: "npc", img: c.img || "icons/svg/mystery-man.svg", flags,
      prototypeToken: { name: c.name || t("New creature"), texture: { src: c.token || c.img || "icons/svg/mystery-man.svg" } } };
    if (folder) data.folder = folder;
    if (owner) data.ownership = owner;
    actor = await makeActor(data);
  } else {
    await actor.update({ name: c.name, img: c.img || actor.img, "prototypeToken.texture.src": c.token || actor.prototypeToken?.texture?.src, [`flags.${MOD}.creature`]: flags[MOD].creature });
  }
  // The racial HD item
  const racial = c.hd.itemId ? actor.items.get(c.hd.itemId) : racialOf(actor);
  if (!c.hd.noRacial || racial) {
    const rd = await racialData(c, racial);
    if (racial) await actor.updateEmbeddedDocuments("Item", [rd]); else await actor.createEmbeddedDocuments("Item", [rd]);
  }
  // Components and feats: removed, changed, new
  if ((c.removed ?? []).some((id) => flagsOf(actor.items.get(id))?.lycanthrope?.def)) {
    const all = [...actor.items].filter((i) => flagsOf(i)?.lycanthrope || i.system?.fromPolymorph).map((i) => i.id);
    c.removed = [...new Set([...(c.removed ?? []), ...all])];
    await actor.update({ "system.shapechangeImg": "icons/svg/mystery-man.svg" });
  }
  const removed = (c.removed ?? []).filter((id) => actor.items.get(id));
  if (removed.length) await actor.deleteEmbeddedDocuments("Item", removed);
  const updates = [];
  for (const e of c.components ?? []) {
    if (!e.id || !actor.items.get(e.id)) continue;
    const o = e.orig ?? {};
    const u = { _id: e.id };
    const item = actor.items.get(e.id);
    if (e.name !== o.name) u.name = e.name;
    // Edited here (damage, save, Ex/Su/Sp, description)
    let edParts = null;
    if (e.edited && e.data) {
      const ds = e.data.system ?? {};
      if (JSON.stringify(ds.damage?.parts ?? []) !== JSON.stringify(item.system?.damage?.parts ?? [])) edParts = clone(ds.damage?.parts ?? []);
      for (const k of ["save.type", "save.dc", "save.dcAutoType", "save.dcAutoAbility", "abilityType", "description.value"]) {
        const v = foundry.utils.getProperty(ds, k), w = foundry.utils.getProperty(item.system ?? {}, k);
        if (v !== undefined && v !== w) u[`system.${k}`] = v;
      }
      if (edParts) u["system.damage.parts"] = edParts;
    }
    if (e.kind === "natural") {
      if (e.primary !== o.primary) u["system.primaryAttack"] = e.primary !== false;
      if (!item.system?.baseWeaponType) u["system.baseWeaponType"] = e.name;
      if (e.dice !== o.dice && /^\d+d\d+$/.test(e.dice ?? "") && !e.fixed) {
        const parts = edParts ?? clone(item.system?.damage?.parts ?? []); if (!parts.length) parts.push(["", null, "damage-bludg"]);
        const f = String(parts[0][0] ?? "");
        parts[0][0] = /sizeRoll\([^)]*\)/.test(f) ? f.replace(/sizeRoll\([^)]*\)/, sizeRollFormula(e.dice)) : sizeRollFormula(e.dice); // other terms in the formula stay
        u["system.damage.parts"] = parts;
      }
    }
    if (e.kind === "natural" && e.attackBonus !== undefined && attackBonusText(e.attackBonus) !== attackBonusText(o.attackBonus)) u["system.attackBonus"] = attackBonusText(e.attackBonus);
    if ((e.kind === "special" || e.kind === "ability") && e.perDay !== o.perDay && e.perDay !== null && e.perDay !== undefined) for (const [k, v] of Object.entries(perDayUses(e.perDay))) u[`system.${k}`] = v;
    if (e.kind === "sla" && e.uses !== o.uses && e.uses !== null && e.uses !== undefined) { u["system.atWill"] = !num(e.uses); u["system.preparation.maxAmount"] = num(e.uses); u["system.preparation.preparedAmount"] = num(e.uses); }
    if (Object.keys(u).length > 1) updates.push(u);
    e.edited = false; if (e.existing) { e.data = null; e.existing = false; }
  }
  if (updates.length) await actor.updateEmbeddedDocuments("Item", updates);
  const fresh = (c.components ?? []).filter((e) => !e.id && e.data && e.on !== false);
  const freshData = fresh.map(componentItem), freshTags = freshData.map(tagItem);
  const created = fresh.length ? await actor.createEmbeddedDocuments("Item", freshData) : [];
  fresh.forEach((e, i) => { e.id = madeFor(created, freshTags[i]); e.data = null; });
  // Templates (D35E sets their level to the creature's Hit Dice)
  const newTemplates = (c.templates ?? []).filter((x) => !x.id && x.uuid);
  if (newTemplates.length) {
    const pairs = [];
    for (const x of newTemplates) { const d = await fromUuid(x.uuid).catch(() => null); if (d) { const y = tidy(d.toObject()); setSource(y, d.uuid); foundry.utils.setProperty(y, "system.levels", num(c.hd.count, 1)); pairs.push([x, y]); } }
    const tags = pairs.map((p) => tagItem(p[1]));
    const made = pairs.length ? await actor.createEmbeddedDocuments("Item", pairs.map((p) => p[1])) : [];
    pairs.forEach(([x], i) => { x.id = madeFor(made, tags[i]); });
  }
  // Lycanthropy (A&M's own: an animal's Hit Dice, traits and forms)
  const ly = (c.templates ?? []).find((x) => x.lycan && !x.id);
  if (ly) ly.id = await addLycanthropy(actor, c, ly.lycan);
  const newFeats = (c.feats ?? []).filter((f) => !f.id && f.uuid);
  if (newFeats.length) {
    const pairs = [];
    for (const f of newFeats) { const d = await fromUuid(f.uuid).catch(() => null); if (d) { const x = tidy(d.toObject()); setSource(x, d.uuid); applyFeatChoice(x, f); pairs.push([f, x]); } }
    const tags = pairs.map((p) => tagItem(p[1]));
    const made = pairs.length ? await actor.createEmbeddedDocuments("Item", pairs.map((p) => p[1])) : [];
    pairs.forEach(([f], i) => { f.id = madeFor(made, tags[i]); });
  }
  // Level adjustment and subtypes on D35E's race item (D35E adds its LA, and its templates', to the effective level).
  // A creature without one gets its own race item only when it has a level adjustment.
  const race = (c.raceId && actor.items.get(c.raceId)) || [...actor.items].find((i) => i.type === "race");
  const la = num(c.la), subTypes = String(c.subtypes ?? "").split(",").map((x) => x.trim()).filter(Boolean).map((x) => [x]);
  if (race) {
    const u = { _id: race.id };
    if (num(race.system?.la) !== la) u["system.la"] = la;
    if (!c.hd.noRacial && race.system?.creatureType !== c.type) u["system.creatureType"] = c.type;
    if (JSON.stringify(race.system?.subTypes ?? []) !== JSON.stringify(subTypes) && !c.hd.noRacial) u["system.subTypes"] = subTypes;
    if (Object.keys(u).length > 1) await actor.updateEmbeddedDocuments("Item", [u]);
  } else if (la) {
    const [made] = await actor.createEmbeddedDocuments("Item", [{ name: c.name || t("New creature"), type: "race", img: c.img || "icons/svg/mystery-man.svg",
      system: { creatureType: c.type, la, subTypes, description: { value: "" } }, flags: { [MOD]: { component: { kind: "race" } } } }]);
    c.raceId = made?.id ?? null;
  }
  if (actor.system?.details?.levelAdjustment !== undefined) await actor.update({ "system.details.-=levelAdjustment": null }); // 1.14.3.0 drafts kept it there

  // The full attack
  // A full attack the builder made, or one with natural attacks only; one that has weapons too is left as it is
  const naturalOnly = (i) => Object.values(i.system?.attacks ?? {}).filter((a) => a?.id).every((a) => { const x = actor.items.get(a.id); return !x || (x.type === "attack" && x.system?.attackType === "natural"); });
  const fas = [...actor.items].filter((i) => i.type === "full-attack");
  const fa = fas.find((i) => flagsOf(i)?.component?.kind === "full") ?? fas.find((i) => naturalOnly(i));
  const hasNat = (c.components ?? []).some((x) => x.kind === "natural" && x.on !== false);
  if (hasNat) {
    const system = fullAttackSystem(c, (x) => x.id, fa?.system?.attacks);
    if (fa) await actor.updateEmbeddedDocuments("Item", [{ _id: fa.id, system }]);
    else await actor.createEmbeddedDocuments("Item", [{ name: t("Full Attack"), type: "full-attack", img: "systems/D35E/icons/attack/full-attack.png", system, flags: { [MOD]: { component: { kind: "full" } } } }]);
  } else if (fa && flagsOf(fa)?.component?.kind === "full") await actor.deleteEmbeddedDocuments("Item", [fa.id]);
  // Abilities, size, speeds, senses, advancement, skills (last: D35E recalculates from the items above)
  await actor.update(actorSystem(c, actor));
  // The notes: what its special attacks, qualities and defenses do (with D35E's numbers, now worked out)
  try { await writeNotes(c, actor); } catch (e) { console.warn(`${MOD} | creature notes`, e); }
  c.removed = [];
  return actor;
}

/* ---------- The notes ---------- */
const DAMAGE_WORD = { "damage-bludg": /*t*/"bludgeoning", "damage-piercing": /*t*/"piercing", "damage-slashing": /*t*/"slashing" };
const ABL = { str: /*t*/"Strength", dex: /*t*/"Dexterity", con: /*t*/"Constitution", int: /*t*/"Intelligence", wis: /*t*/"Wisdom", cha: /*t*/"Charisma" };
const loc = (k) => (k ? game.i18n?.localize?.(k) ?? k : "");

/** An item's description, with D35E's linked description (Darkvision's and the like point at Racial Abilities) filled in. */
async function descriptionOf(item) {
  let h = String(item.system?.description?.value ?? "");
  for (let i = 0; i < 2; i++) {
    const m = h.match(/@LinkedDescription\[([^\]]+)\]/); if (!m) break;
    const src = await fromUuid(m[1]).catch(() => null);
    h = h.replace(m[0], String(src?.system?.description?.value ?? ""));
  }
  return h.replace(IMPORT_PARA, "").replace(IMPORT_NOTE, "$1");
}
/** An automatic DC as a D35E formula (10 + half Hit Dice or Hit Dice + an ability modifier); null for racial-HD kinds. */
export function dcFormula(sv) {
  const ab = sv?.dcAutoAbility || "con";
  if (sv?.dcAutoType === "halfHD") return `10 + floor(@attributes.hd.total / 2) + @abilities.${ab}.mod`;
  if (sv?.dcAutoType === "HD") return `10 + @attributes.hd.total + @abilities.${ab}.mod`;
  return null;
}
/** What the save DC comes to on this actor: an automatic DC, a number, or a formula worked out with the actor's data. */
function saveDc(item, actor) {
  const sv = item.system?.save ?? {};
  const hd = num(actor.system?.attributes?.hd?.total, 1), racialHd = num(racialOf(actor)?.system?.levels, hd);
  const bonus = { racialHD: racialHd, halfRacialHD: Math.floor(racialHd / 2), HD: hd, halfHD: Math.floor(hd / 2) }[sv.dcAutoType];
  if (bonus !== undefined) { const ab = sv.dcAutoAbility; return { dc: 10 + bonus + num(actor.system?.abilities?.[ab]?.mod), ability: ab }; }
  const f = String(sv.dc ?? "").trim();
  const ability = sv.ability || (/@abilities\.(\w+)\.mod/.exec(f)?.[1] ?? "");
  if (f && Number.isNaN(Number(f))) {
    try { const r = new Roll(f, actor.getRollData?.() ?? {}); return { dc: num(r.evaluateSync ? r.evaluateSync().total : r.evaluate({ async: false }).total), ability }; } catch (e) { /* not a formula */ }
  }
  return { dc: num(sv.dc), ability };
}
function itemStats(item, actor) {
  const sy = item.system ?? {};
  const damage = (sy.damage?.parts ?? []).map((p) => {
    const f = Array.isArray(p) ? p[0] : p?.formula, ty = Array.isArray(p) ? p[2] : p?.type;
    const dice = sizeRollDice(f) ?? String(f ?? "").replace(/@\w+(\.\w+)*/g, "").replace(/\s+/g, "").replace(/^\+|\+$/g, "");
    const type = ENERGY_LABEL[ty] ? t(ENERGY_LABEL[ty]).toLowerCase() : DAMAGE_WORD[ty] ? t(DAMAGE_WORD[ty]) : "";
    return { dice, type };
  });
  const sv = sy.save ?? {};
  const { dc, ability } = sv.type ? saveDc(item, actor) : { dc: 0, ability: "" };
  return statsText({ damage, save: sv.type || null, saveLabel: loc(CONFIG.D35E?.savingThrowTypes?.[sv.type]) || sv.type, dc, ability: ABL[ability] ? t(ABL[ability]) : "" }, t);
}
const TAG = { ex: "Ex", su: "Su", sp: "Sp" };

/**
 * Put the builder's section in the creature's notes (D35E's details.notes): every special attack and quality with its
 * description and this creature's numbers, its spell-like abilities, defenses and senses. The rest of the notes stays,
 * and abilities the notes already describe (an SRD creature's write-up) aren't described twice.
 */
export async function writeNotes(c, actor) {
  // Automatic save DCs become a formula: D35E stores its automatic DC as a number, and an attack's chat card only shows
  // the save button when the DC is text (D35E 3.1 reads save.dc.length). A formula also follows Hit Dice and ability
  // changes on its own, where D35E's automatic DC is only worked out again when the item is edited.
  const dcs = [];
  for (const i of actor.items ?? []) {
    const sv = i.system?.save;
    if (i.type !== "attack" || !sv?.type) continue;
    if (sv.dcAutoType) dcs.push({ _id: i.id, "system.save.dc": dcFormula(sv) ?? String(saveDc(i, actor).dc), "system.save.dcAutoType": "" });
    else if (typeof sv.dc === "number") dcs.push({ _id: i.id, "system.save.dc": String(sv.dc) });
  }
  if (dcs.length) await actor.updateEmbeddedDocuments("Item", dcs);
  const attacks = [], qualities = [], slaBy = new Map();
  for (const i of actor.items ?? []) {
    const kind = kindOf(i);
    if (kind === "sla" && i.system?.spellbook === "spelllike") {
      const uses = i.system?.atWill ? 0 : num(i.system?.preparation?.maxAmount);
      if (!slaBy.has(uses)) slaBy.set(uses, []); slaBy.get(uses).push(i.name); continue;
    }
    if (kind !== "special" && kind !== "ability") continue;
    const group = flagsOf(i)?.component?.group ?? (kind === "special" ? "attack" : "quality");
    const e = { name: i.name, type: TAG[String(i.system?.abilityType ?? "").toLowerCase()] ?? "", html: await descriptionOf(i), stats: i.type === "attack" ? itemStats(i, actor) : "" };
    (group === "attack" ? attacks : qualities).push(e);
  }
  const groups = [...slaBy.entries()].sort((a, b) => (a[0] === 0 ? -1 : b[0] === 0 ? 1 : b[0] - a[0])).map(([uses, names]) => ({ uses, names: names.sort() }));
  const ci = [...(c.defenses?.ci ?? [])].map((k) => loc(CONFIG.D35E?.conditionTypes?.[k]) || k).map((x) => String(x).toLowerCase());
  const prev = flagsOf(actor)?.creatureNotes ?? "";
  const notes = actor.system?.details?.notes?.value ?? "";
  const names = [...attacks, ...qualities].map((x) => x.name).concat([t("Spell-Like Abilities"), t("Damage Reduction"), t("Spell Resistance"), t("Fast Healing"), t("Regeneration"), t("Darkvision"), t("Low-Light Vision"), t("Blindsight"), t("Tremorsense")]);
  const skip = describedNames(notes, prev, names);
  const others = plain(outside(notes, prev)).length > 0;
  const section = notesHTML({ name: actor.name, heading: others ? t("Special Abilities") : t("Combat"), attacks, qualities, sla: { cl: num(actor.system?.attributes?.hd?.total, 1), groups },
    defenses: { ...c.defenses, ci }, senses: c.senses ?? {}, skip }, t);
  const merged = mergeNotes(notes, section, prev);
  if (merged === null || merged === notes) return;
  await actor.update({ "system.details.notes.value": merged, [`flags.${MOD}.creatureNotes`]: section });
}

/* ---------- D35E's own numbers ---------- */
/**
 * An unsaved copy of the creature as D35E would make it, to read its numbers (HP, AC, saves, attacks) and its CR
 * estimate (actor.crHelper). Null when D35E can't prepare one outside the world.
 */
export async function preview(c, actor = null) {
  // D35E works its numbers out when an actor is saved (ActorUpdater), not for an unsaved copy: show the actor as saved
  if (!actor || actor.pack || !actor.id || !game.actors?.get?.(actor.id)) return null;
  try {
    const s = actor.system ?? {};
    let crDef = null, crOff = null;
    try { crDef = actor.crHelper?.getDefensiveCR?.(); crOff = actor.crHelper?.getOffensiveCR?.(); } catch (e) { /* D35E without it */ }
    return { hp: s.attributes?.hp?.max, ac: s.attributes?.ac?.normal?.total, touch: s.attributes?.ac?.touch?.total, flat: s.attributes?.ac?.flatFooted?.total,
      bab: s.attributes?.bab?.total, fort: s.attributes?.savingThrows?.fort?.total, ref: s.attributes?.savingThrows?.ref?.total, will: s.attributes?.savingThrows?.will?.total,
      init: s.attributes?.init?.total, sr: s.attributes?.sr?.total, cr: Number.isFinite(crDef + crOff) ? Math.max(1, Math.round((crDef + crOff) / 2)) : null, crDef, crOff, saved: true };
  } catch (e) { console.warn(`${MOD} | creature numbers`, e); return null; }
}
/** (Not used: an unsaved actor doesn't get D35E's numbers.) */
async function previewUnsaved(c, actor = null) {
  try {
    const Cls = CONFIG.Actor.documentClass;
    const base = actor ? actor.toObject() : { name: c.name || "Preview", type: "npc", items: [] };
    const sys = foundry.utils.expandObject(actorSystem(c, actor)).system;
    base.system = foundry.utils.mergeObject(base.system ?? {}, sys, { inplace: false });
    const items = (base.items ?? []).filter((i) => !(c.removed ?? []).includes(i._id));
    const racial = items.find((i) => i.type === "class" && i.system?.classType === "racial");
    const rd = await racialData(c, null);
    if (racial) Object.assign(racial, { system: foundry.utils.mergeObject(racial.system, rd.system, { inplace: false }) });
    else items.push({ ...rd, _id: foundry.utils.randomID() });
    for (const e of c.components ?? []) if (!e.id && e.data && e.on !== false) items.push({ ...componentItem(e), _id: foundry.utils.randomID() });
    for (const x of c.templates ?? []) if (!x.id && x.uuid) { const d = await fromUuid(x.uuid).catch(() => null); if (d) { const y = tidy(d.toObject()); foundry.utils.setProperty(y, "system.levels", num(c.hd.count, 1)); items.push({ ...y, _id: foundry.utils.randomID() }); } }
    base.items = items;
    delete base._id;
    const a = new Cls(base);
    a.prepareData?.();
    const s = a.system ?? {};
    let crDef = null, crOff = null;
    try { crDef = a.crHelper?.getDefensiveCR?.(); crOff = a.crHelper?.getOffensiveCR?.(); } catch (e) { /* needs the world */ }
    if (!Number.isFinite(Number(s.attributes?.hp?.max)) || !Number.isFinite(Number(s.attributes?.ac?.normal?.total))) return null;
    return { hp: s.attributes?.hp?.max, ac: s.attributes?.ac?.normal?.total, touch: s.attributes?.ac?.touch?.total, flat: s.attributes?.ac?.flatFooted?.total,
      bab: s.attributes?.bab?.total, fort: s.attributes?.savingThrows?.fort?.total, ref: s.attributes?.savingThrows?.ref?.total, will: s.attributes?.savingThrows?.will?.total,
      init: s.attributes?.init?.total, sr: s.attributes?.sr?.total, crDef, crOff, cr: crDef !== null && crOff !== null && Number.isFinite(crDef + crOff) ? Math.max(1, Math.round((crDef + crOff) / 2)) : null };
  } catch (e) { console.warn(`${MOD} | creature preview`, e); return null; }
}

/* ---------- Homebrew components ---------- */
/** The homebrew compendium, made in the world when missing (GM only). */
export async function ensureHomebrew() {
  let pack = homebrewPack();
  if (pack) { if (game.user?.isGM && !pack.folder) await intoAmFolder(pack); return pack; }
  if (!game.user?.isGM) throw new Error(t("Only a GM can make homebrew components."));
  const CC = foundry.documents?.collections?.CompendiumCollection ?? globalThis.CompendiumCollection ?? (typeof CompendiumCollection !== "undefined" ? CompendiumCollection : null);
  pack = await CC.createCompendium({ type: "Item", label: t("A&M Creature Components"), name: HOMEBREW, package: "world" });
  await intoAmFolder(pack);
  return pack;
}
/**
 * The world's A&M compendiums go in an "Adventurers and Minions" folder of the Compendium sidebar (made when missing),
 * not loose at its top. A pack the GM has already put in a folder stays where it is.
 */
export async function tidyHomebrewFolder() { const p = homebrewPack(); if (p && game.user?.isGM && !p.folder) await intoAmFolder(p); }
async function intoAmFolder(pack) {
  try {
    if (!pack || pack.folder) return;
    const name = t("Adventurers and Minions");
    const Folder = CONFIG.Folder?.documentClass ?? globalThis.Folder;
    let folder = game.folders?.find((f) => f.type === "Compendium" && (f.getFlag?.(MOD, "home") || f.name === name));
    if (!folder) folder = await Folder.create({ name, type: "Compendium", color: "#5a2a10", flags: { [MOD]: { home: true } } });
    if (!folder) return;
    if (typeof pack.setFolder === "function") await pack.setFolder(folder);
    else await pack.configure({ folder: folder.id });
  } catch (e) { console.warn(`${MOD} | compendium folder`, e); }
}
/** Save item data as a homebrew component (a copy in the world's A&M Creature Components). */
export async function saveHomebrew(data, kind) {
  const pack = await ensureHomebrew();
  const d = tidy(clone(data));
  foundry.utils.setProperty(d, `flags.${MOD}.component`, { kind });
  const Item = CONFIG.Item.documentClass;
  const doc = await Item.create(d, { pack: pack.collection });
  await loadCreatureCatalog({ force: true });
  return doc;
}
/** Blank item data for a new homebrew component of a kind. */
export function blankComponent(kind, name) {
  if (kind === "natural") return { name, type: "attack", img: "systems/D35E/icons/attack/monster/claw.png", system: { attackType: "natural", actionType: "mwak", primaryAttack: true, ability: { attack: "str", damage: "str", damageMult: 1, critMult: 2, critRange: 20 }, damage: { parts: [["sizeRoll(1,6,@size,@critMult)", null, "damage-bludg"]] }, activation: { cost: 1, type: "standard" } } };
  if (kind === "special") return { name, type: "attack", img: "icons/svg/explosion.svg", system: { attackType: "misc", actionType: "save", activation: { cost: 1, type: "standard" }, save: { type: "fortitudenegates", dc: "0", dcAutoType: "halfHD", dcAutoAbility: "con", description: "" } } };
  if (kind === "sla") return null; // spell-like abilities are spells
  if (kind === "template") return { name, type: "class", img: "icons/svg/upgrade.svg", system: { classType: "template", creatureType: "", levels: 0, la: 0, crPerHD: 4, hd: 0, hp: 0, bab: "", skillsPerLevel: 0, savingThrows: { fort: { value: "" }, ref: { value: "" }, will: { value: "" } }, changes: [], damageReduction: [], resistances: [], addedAbilities: [] } };
  return { name, type: "feat", img: "icons/svg/aura.svg", system: { featType: "trait", abilityType: "ex", description: { value: "" } } };
}

/* ---------- Lycanthropes ---------- */
// The Monster Manual's lycanthrope, written as plain D35E items on the base creature (a humanoid or giant): a template
// class (Wisdom +2, natural armor +2, CR and level adjustment), the base animal's Hit Dice as a second racial HD item,
// its feats and Iron Will, scent, low-light vision, alternate form, empathy with its kind, Control Shape (afflicted)
// or the curse of lycanthropy (natural), and two shapechange buffs, Animal Form and Hybrid Form, that add the animal's
// physical ability modifiers, give its size, speeds, natural armor and natural attacks (or the hybrid's claws and bite)
// and damage reduction against silver. Everything carries flags.<MOD>.lycanthrope, so removing it removes them all.
/** Animals no lycanthrope takes (herbivores and swarms: the base animal is a predator, scavenger or omnivore). */
const NOT_LYCAN = /swarm|camel|donkey|horse|mule|pony|bison|elephant|rhinoceros|triceratops|baleen|manta/i;
/** The Monster Manual's common lycanthropes and their animals. */
export const LYCAN_PRESETS = [[/*t*/"Werebear", "Bear, Brown"], [/*t*/"Wereboar", "Boar"], [/*t*/"Wererat", "Dire Rat"], [/*t*/"Weretiger", "Tiger"], [/*t*/"Werewolf", "Wolf"], [/*t*/"Dire wereboar", "Dire Boar"]];
/** D35E's bestiary animals a lycanthrope can take (ok: within one size of the base creature). */
export function lycanAnimals(cat, size) {
  const pack = packOf("bestiary")?.collection ?? "D35E.bestiary";
  return (cat?.similar ?? []).filter((x) => x.t === "animal" && !NOT_LYCAN.test(x.n))
    .map((x) => ({ uuid: `Compendium.${pack}.Actor.${x.id}`, name: x.n, hd: num(x.hd, 1), size: x.s, ok: lycanSizeOk(x.s, size) }))
    .sort((a, b) => a.name.localeCompare(b.name));
}
const P = (...ps) => ps.map((p) => `<p>${p}</p>`).join("");
/** One of D35E's feats: by its id (the same in every language), else by its English or translated name. */
async function d35eFeat(id, name) {
  const p = game.packs.get("D35E.feats"); if (!p) return null;
  const byId = await p.getDocument(id).catch(() => null);
  if (byId) return byId;
  const e = (await p.getIndex({ fields: ["flags.babele.originalName"] })).find((x) => named(x, name));
  return e ? p.getDocument(e._id) : null;
}
/** Write a lycanthropy on an actor; returns the template item's id. */
async function addLycanthropy(actor, c, l) {
  const animal = await fromUuid(l.uuid).catch(() => null);
  if (!animal) throw new Error(t("The base animal {name} wasn't found.", { name: l.animal ?? "" }));
  const flag = (extra = {}) => ({ [MOD]: { lycanthrope: extra } });
  const as = animal.system ?? {}, aItems = [...animal.items];
  const aRacial = aItems.find((i) => i.type === "class" && i.system?.classType === "racial");
  const hd = num(aRacial?.system?.levels, num(l.hd, 1));
  const aNac = num(as.attributes?.naturalAC) + (aRacial?.system?.changes ?? []).filter((ch) => ch?.[1] === "ac" && ch?.[2] === "nac").reduce((n, ch) => n + num(ch[0]), 0);
  const mods = Object.fromEntries(["str", "dex", "con"].map((a) => [a, lycanMod(as.abilities?.[a]?.value)]));
  const aSize = as.traits?.size || l.size || "med", bSize = c.size || actor.system?.traits?.size || "med", hSize = largerSize(aSize, bSize);
  const kin = animal.name.replace(/^Dire (.*)$/, "$1").replace(/,.*$/, "");
  const base = c.name || actor.name;
  const dr = l.natural ? 10 : 5;
  const modText = ["str", "dex", "con"].filter((a) => mods[a]).map((a) => `${t(a.toUpperCase())} ${mods[a] >= 0 ? "+" : ""}${mods[a]}`).join(", ") || "—";
  const items = [];
  // The template: Wisdom +2, natural armor +2 (in every form), CR by the animal's HD, level adjustment +2 or +3
  items.push({ name: t("Lycanthrope ({animal})", { animal: animal.name }), type: "class", img: "systems/D35E/icons/racialhd/animal.png",
    system: { classType: "template", levels: num(c.hd.count, 1) + hd, hd: 0, hp: 0, skillsPerLevel: 0, la: l.natural ? 3 : 2,
      changes: [["2", "ability", "wis", "untyped"], ["2", "ac", "nac", "untyped"], [String(lycanCr(hd)), "misc", "cr", "untyped"]],
      description: { value: P(t("{name} is a {kind} lycanthrope whose animal is the {animal} ({hd} Hit Dice). In every form it has +2 Wisdom, +2 natural armor, low-light vision and scent; in animal and hybrid form it adds {mods} and has damage reduction {dr}/silver.", { name: base, kind: l.natural ? t("natural") : t("afflicted"), animal: animal.name, hd, mods: modText, dr }),
        t("Its animal Hit Dice are the {animal} Hit Dice item; its forms are the Animal Form and Hybrid Form buffs. Removing this template in the Creature Builder removes all of them.", { animal: animal.name })) } },
    flags: flag({ def: l }) });
  // The animal's Hit Dice (as though multiclassed into animal; the animal's own natural armor only in animal form)
  if (aRacial) {
    const r = tidy(aRacial.toObject());
    r.name = t("{animal} Hit Dice (lycanthrope)", { animal: animal.name });
    r.sort = 900000;
    Object.assign(r.system, { levels: hd, hp: avgHp(hd, num(r.system?.hd, 8)), creatureType: c.type || actor.system?.attributes?.creatureType || "humanoid", changes: [], damageReduction: [], resistances: [] });
    r.flags = flag({ hd: true });
    items.push(r);
  }
  // Feats: Iron Will (bonus) and the animal's feats the creature doesn't have
  const have = new Set([...actor.items].map((i) => i.name));
  const iron = await d35eFeat("8q32IS0M0bdCuSA1", "Iron Will");
  if (iron && !have.has(iron.name) && ![...actor.items].some((i) => englishName(i) === "Iron Will")) { const f = tidy(iron.toObject()); setSource(f, iron.uuid); f.flags = flag(); items.push(f); }
  for (const f of aItems.filter((i) => i.type === "feat" && i.system?.featType === "feat" && !have.has(i.name))) { const x = tidy(f.toObject()); x.flags = flag(); items.push(x); }
  // Traits in every form
  const quality = (name, img, desc, extra = {}) => ({ name, type: "feat", img, system: { featType: "racial", abilityType: extra.ability ?? "ex", description: { value: desc }, ...(extra.system ?? {}) }, flags: flag() });
  const scent = aItems.find((i) => i.type === "feat" && /^scent$/i.test(englishName(i)));
  if (scent && !have.has(scent.name)) { const x = tidy(scent.toObject()); x.flags = flag(); items.push(x); }
  else if (!scent && !have.has("Scent")) items.push(quality(t("Scent"), "systems/D35E/icons/special-abilities/scent.png", P(t("It notices creatures by smell within 30 feet (60 feet upwind, 15 feet downwind; strong scents at twice that, overpowering ones at three times). It learns only that a creature is there, not where: a move action gives the direction, and coming within 5 feet pinpoints it."))));
  items.push(quality(t("Low-Light Vision"), "icons/magic/perception/eye-ringed-glow-angry-small-teal.webp", P(t("It sees twice as far as a human in starlight, moonlight, torchlight and similar dim light, in any form.")), { system: { senses: { lowLight: true, lowLightMultiplier: 2 } } }));
  items.push(quality(t("Alternate Form"), "systems/D35E/icons/spells/named-spells/shapechange.png", P(
    t("It can take the form of a {animal}, or a bipedal hybrid form with prehensile hands and the animal's features, as a standard action. This works like a polymorph on itself, except that its gear isn't changed, it regains no hit points for changing, and only its own animal is possible. It keeps its own ability scores and adds the animal's physical modifiers ({mods}). Slain, it returns to its humanoid form (severed parts keep their animal form).", { animal: animal.name, mods: modText }),
    t("In animal form it uses the animal's size, speeds, natural armor and natural attacks, and its gear melds into it (or bursts, if the form is larger). In hybrid form it is the larger of its two sizes, keeps its own speed, and has two claws and a bite (secondary) and can still wield a weapon. A spellcaster can't cast spells with verbal, somatic or material components in animal form, or verbal ones in hybrid form."),
    t("<em>Using it:</em> turn on the <strong>Animal Form</strong> or <strong>Hybrid Form</strong> buff (one at a time); turning it off returns it to humanoid form.")), { ability: "su" }));
  items.push(quality(t("{kin} Empathy", { kin }), "systems/D35E/icons/spells/named-spells/calm-animals.png", P(t("In any form it can communicate with {kin}s and dire {kin}s (simple ideas, and commands such as friend, foe, flee and attack if the animal is friendly), and has a +4 racial bonus on checks to influence their attitude.", { kin: kin.toLowerCase() }))));
  if (l.natural) {
    items.push({ name: t("Curse of Lycanthropy"), type: "attack", img: "systems/D35E/icons/attack/monster/bite.png",
      system: { attackType: "racialAbility", abilityType: "su", actionType: "save", activation: { cost: 1, type: "free" }, damage: { parts: [], alternativeParts: [] },
        save: { dc: "15", description: "", ability: "", type: "fortitudenegates", dcAutoType: "", dcAutoAbility: "" },
        effectNotes: t("Fortitude DC 15 or contract lycanthropy (humanoids and giants within one size category)."),
        description: { value: P(t("A humanoid or giant bitten by it in animal or hybrid form must succeed on a DC 15 Fortitude save or contract lycanthropy. A victim more than one size category larger or smaller can't catch it. No symptoms show until the next full moon, when the victim changes for the first time."), t("<em>Using it:</em> roll it after a bite hits in animal or hybrid form.")) } },
      flags: flag() });
  } else {
    items.push(quality(t("Control Shape"), "systems/D35E/icons/spells/named-spells/shapechange.png", P(
      t("An afflicted lycanthrope checks Control Shape (Wisdom; a class skill once it knows its condition) to keep its shape. At moonrise on each of the three nights of the full moon, and each time a quarter of its hit points are lost, it must succeed on a DC 25 check or change into its animal form until dawn."),
      t("Once aware of its condition it can change on purpose: to animal form DC 15 at the full moon or DC 20 otherwise, to hybrid form DC 15, and back to humanoid form DC 25 at the full moon or DC 20 otherwise (a failure keeps it changed until dawn). Each try is a standard action."),
      t("Control Shape is on its sheet as a skill.")), { ability: "" }));
  }
  // The forms
  const abilityChanges = ["str", "dex", "con"].filter((a) => mods[a]).map((a) => [String(mods[a]), "ability", a, "untyped"]);
  const speedChanges = SPEEDS.map((k) => [String(num(as.attributes?.speed?.[k]?.base)), "speed", `${k}Speed`, "replace"]);
  const natural = aItems.filter((i) => i.type === "attack" && i.system?.attackType === "natural").map((i) => { const x = i.toObject(); delete x._id; return x; });
  const traits = aItems.filter((i) => i.type === "feat" && i.system?.featType === "trait" && !/^scent$/i.test(i.name)).map((i) => i.name);
  const meld = "Set weapon * field data.melded to true on self;Set equipment * field data.melded to true on self;Set attack:weapon * field data.melded to true on self;Set attack:natural * field data.melded to true on self";
  const unmeld = meld.replace(/to true/g, "to false");
  const tokenImg = as.tokenImg || animal.prototypeToken?.texture?.src || animal.img;
  const formBuff = (name, img, size, changes, src, act, deact, desc) => ({ name, type: "buff", img,
    system: { buffType: "shapechange", active: false, sizeOverride: size, shapechange: { type: "polymorph", source: { name, items: src } },
      changes: [...abilityChanges, ...changes], damageReduction: [[String(dr), "silver"]], activateActions: act, deactivateActions: deact, description: { value: desc } },
    flags: flag({ form: true }) });
  items.push(formBuff(t("Animal Form ({animal})", { animal: animal.name }), animal.img || "systems/D35E/icons/racialhd/animal.png", aSize,
    [[String(aNac), "ac", "nac", "base"], ...speedChanges], natural,
    [{ name: t("Meld gear"), action: meld, condition: "", img: "" }, { name: t("Set portrait"), action: `Update set data.shapechangeImg to ${tokenImg} on self`, condition: "", img: "" }],
    [{ name: t("Unmeld gear"), action: unmeld, condition: "", img: "" }, { name: t("Set portrait"), action: "Update set data.shapechangeImg to icons/svg/mystery-man.svg on self", condition: "", img: "" }],
    P(t("The form of a {animal}: its size, speeds, natural armor ({nac} + 2) and natural attacks ({attacks}); {mods}; damage reduction {dr}/silver. Its weapons and gear meld into it.", { animal: animal.name, nac: aNac, attacks: natural.map((x) => x.name).join(", ") || "—", mods: modText, dr }),
      traits.length ? t("The animal's own abilities in this form: {list} (see the {animal} in D35E's bestiary).", { list: traits.join(", "), animal: animal.name }) : "")));
  const [claw, bite] = HYBRID_DICE[hSize] ?? HYBRID_DICE.med;
  const hybridAttack = (name, img, dice, type, primary) => ({ name, type: "attack", img,
    system: { attackType: "natural", actionType: "mwak", primaryAttack: primary, proficient: true, baseWeaponType: /claw/i.test(img) ? "Claw" : "Bite", activation: { cost: 1, type: "standard" },
      damage: { parts: [[dice, null, type]], alternativeParts: [] }, ability: { attack: "str", damage: "str", damageMult: primary ? 1 : 0.5, critRange: 20, critMult: 2, twoHandedOnly: false, vsTouchAc: false },
      description: { value: P(t("A hybrid lycanthrope's natural weapon."))  } } });
  items.push(formBuff(t("Hybrid Form ({animal})", { animal: animal.name }), "systems/D35E/icons/racialhd/monstrous-humanoid.png", hSize,
    [[String(Math.max(aNac, num(c.naturalArmor))), "ac", "nac", "base"]],
    [hybridAttack(t("Claw"), "systems/D35E/icons/attack/monster/claw.png", claw, "damage-slashing", true), hybridAttack(t("Claw"), "systems/D35E/icons/attack/monster/claw.png", claw, "damage-slashing", true), hybridAttack(t("Bite"), "systems/D35E/icons/attack/monster/bite.png", bite, "damage-piercing-or-bludgeoning", false)],
    [], [],
    P(t("A bipedal blend of {name} and {animal}: {size}, its own speed, natural armor {nac} + 2 (the better of the two), two claws ({claw}) and a bite ({bite}, secondary); {mods}; damage reduction {dr}/silver. It can still wield a weapon (with the bite as a secondary attack).", { name: base, animal: animal.name, size: t(CONFIG.D35E?.actorSizes?.[hSize] ? game.i18n.localize(CONFIG.D35E.actorSizes[hSize]) : hSize), nac: Math.max(aNac, num(c.naturalArmor)), claw, bite, mods: modText, dr }))));
  const made = await actor.createEmbeddedDocuments("Item", items);
  // Control Shape: a custom Wisdom skill (afflicted only; natural lycanthropes control their shape)
  if (!l.natural && !actor.system?.skills?.ctrlshape) await actor.update({ "system.skills.ctrlshape": { name: t("Control Shape"), ability: "wis", rank: 0, points: 0, notes: "", mod: 0, rt: false, cs: true, acp: false, background: false, custom: true } });
  return made?.[0]?.id ?? null;
}

/* ---------- Description (D35E's Biography) ---------- */
/** The biography as plain text for the Description box (paragraphs on blank lines). */
export function bioText(html) {
  return String(html ?? "").replace(/<\/(p|div|h\d|li)>/gi, "\n\n").replace(/<br\s*\/?>/gi, "\n").replace(/<[^>]+>/g, "")
    .replace(/&nbsp;/g, " ").replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#39;|&rsquo;/g, "'")
    .replace(/\n{3,}/g, "\n\n").trim();
}
/** The Description box's text as the biography's HTML (only written when it was changed in the builder). */
export function bioHtml(text) {
  const esc = (x) => x.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  return String(text ?? "").trim().split(/\n\s*\n/).filter(Boolean).map((p) => `<p>${esc(p).replace(/\n/g, "<br>")}</p>`).join("");
}
