/**
 * A&M — the encounter generator's Foundry side: the creatures to choose from (the SRD bestiary with its environments
 * and organizations, and the world's own NPCs), the party, and what a GM does with an encounter (import its actors,
 * put its tokens on the scene, post it to chat).
 */
import { MOD } from "./catalog.js";
import { crText, DIFFICULTY } from "../core/encounter.js";
import { treasureText } from "../core/creature.js";

const A = () => globalThis.AxecleftTools;
const fmt = (s, d) => (d ? String(s).replace(/\{(\w+)\}/g, (m, k) => (d[k] ?? m)) : String(s));
const t = (s, d) => A()?.t?.(s, d, import.meta.url) ?? fmt(s, d);
const esc = (v) => String(v ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const num = (v, d = 0) => (v === null || v === undefined || v === "" || Number.isNaN(Number(v)) ? d : Number(v));
const BESTIARY = "D35E.bestiary";
const fetchJson = async (path) => {
  const url = `modules/${MOD}/data/${path}`;
  if (foundry.utils?.fetchJsonWithTimeout) return foundry.utils.fetchJsonWithTimeout(url);
  return (await fetch(url)).json();
};
/** Where a world actor was imported from (Foundry 12+ keeps it in _stats, Foundry 11 in flags.core.sourceId). */
const sourceOf = (a) => a?._stats?.compendiumSource ?? a?.flags?.core?.sourceId ?? null;
const creatureTypeOf = (a) => a?.items?.find?.((i) => i.type === "class" && i.system?.classType === "racial")?.system?.creatureType ?? "";

let cache = null;

/* Fixed creatures (1.14.8): a creature of the GM's (this world's NPCs, or the Actor compendiums of modules such as Shared Data)
 * with the same name as an SRD one takes its place in the pool — same chance to be rolled, and it is the one imported. One
 * with a new name is added beside the SRD's. Setting "Prefer your own creatures" (on by default); the Disabled Entries page
 * (list "creatures" or "any") leaves a creature out altogether. */
export const nk = (s) => String(s ?? "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[’']/g, "'").replace(/\s+/g, " ").trim();
let packCache = null;
export const preferOwn = () => { try { return game.settings.get(MOD, "preferOwnCreatures") !== false; } catch (e) { return true; } };

/** The NPCs with a CR in the Actor compendiums other than D35E's: [{ name (shown), en, uuid, pack, … source: "compendium" }]. */
export async function compendiumCreatures() {
  if (packCache) return packCache;
  const out = [];
  const fields = ["type", "img", "system.details.cr", "system.details.environment", "system.details.organization", "system.details.treasure", "system.traits.size"];
  for (const p of game.packs ?? []) {
    if (p.documentName !== "Actor" || String(p.collection).startsWith(`${game.system?.id}.`)) continue;
    let index = [];
    try { index = A()?.enIndex ? await A().enIndex(p, { fields }) : [...await p.getIndex({ fields })]; } catch (e) { continue; }
    for (const e of index) {
      const cr = num(e.system?.details?.cr);
      if (e.type !== "npc" || !(cr > 0)) continue;
      const d = e.system?.details ?? {};
      out.push({ name: e.display ?? e.name, en: e.name, uuid: e.uuid ?? `Compendium.${p.collection}.Actor.${e._id}`, id: e._id, pack: p.collection,
        packLabel: p.metadata?.label ?? p.title ?? p.collection, cr, type: "", size: e.system?.traits?.size ?? "", img: e.img ?? null,
        env: typeof d.environment === "string" ? d.environment : "", org: typeof d.organization === "string" ? d.organization : "", tr: d.treasure ?? null, trText: "", source: "compendium" });
    }
  }
  return (packCache = out);
}
for (const h of ["createCompendium", "deleteCompendium", "updateCompendium"]) Hooks.on(h, () => { packCache = null; });
for (const h of ["createActor", "updateActor", "deleteActor"]) Hooks.on(h, (doc) => { if (doc?.pack) packCache = null; });

/**
 * A world actor's English name (Babele worlds). Read from a plain copy of its name and flags: with Babele installed
 * but not active, a document's originalName getter throws ("Flag scope babele is not valid").
 */
export function worldEn(a) {
  try { return A()?.enName?.({ name: a.name, flags: a.flags ?? {} }) || a.name; } catch (e) { return a.name; }
}

/** The names left out on the Disabled Entries page (list "creatures" or "any"). */
function disabledCreatures() {
  try { return new Set((A()?.lists?.disabledEntries?.(MOD) ?? []).filter((r) => ["creatures", "any", ""].includes(String(r.list ?? "any").toLowerCase())).map((r) => nk(r.name))); }
  catch (e) { return new Set(); }
}

/**
 * The SRD pool with the GM's creatures put in: one of the same name replaces the SRD creature (keeping the SRD's
 * environment, organization, treasure and type where its own sheet has none), a new one is added. World NPCs come
 * before compendium creatures, so a creature fixed in the world wins over the same one in a compendium.
 */
function mergeOwn(srd, own, prefer) {
  const out = srd.map((c) => ({ ...c }));
  const at = new Map(out.map((c, i) => [nk(c.name), i]));
  const taken = new Set();
  for (const x of own) {
    const k = nk(x.en ?? x.name);
    if (!prefer) { out.push(x); continue; }
    if (taken.has(k)) continue; // the same creature in a second place: the first one counts
    taken.add(k);
    if (at.has(k)) {
      const i = at.get(k), s = out[i];
      out[i] = { ...x, type: x.type || s.type, size: x.size || s.size, env: x.env || s.env, org: x.org || s.org, tr: x.tr ?? s.tr, trText: x.trText || s.trText,
        img: x.img || s.img, replaces: s.uuid };
    } else out.push(x);
  }
  return out;
}

/**
 * The GM's own creatures by English name, world NPCs first: Map(nk(name) -> { uuid, name, source }) — what replaces an SRD
 * creature of the same name (encounters, and the random creature generator's bases and donors).
 */
export async function ownCreatures() {
  const fromPacks = await compendiumCreatures();
  const known = new Set(fromPacks.map((c) => c.uuid));
  const out = new Map();
  for (const a of game.actors?.contents ?? []) {
    if (a.type !== "npc" || a.hasPlayerOwner || !(num(a.system?.details?.cr) > 0)) continue;
    const src = sourceOf(a);
    if (src && (known.has(src) || String(src).startsWith(`Compendium.${game.system?.id}.`))) continue; // an import: that creature already
    const k = nk(worldEn(a));
    if (!out.has(k)) out.set(k, { uuid: a.uuid, name: a.name, source: "world" });
  }
  for (const c of fromPacks) { const k = nk(c.en); if (!out.has(k)) out.set(k, { uuid: c.uuid, name: c.name, source: "compendium", packLabel: c.packLabel }); }
  return out;
}

/**
 * The creatures to choose from: [{ name, uuid, cr, env, org, tr, trText, type, size, img, source }].
 * world: also the world's NPCs that have a CR (an environment line lets them be found by climate and terrain).
 * packs: also the NPCs of the Actor compendiums of modules and the world (Shared Data…).
 */
export async function loadEncounterPool({ world = true, packs = true } = {}) {
  if (!cache) {
    const [sim, srd] = await Promise.all([fetchJson("creature-similar.json"), fetchJson("creature-srd.json")]);
    const pack = game.packs.get(BESTIARY);
    let imgs = new Map();
    try { const idx = await pack?.getIndex({ fields: ["img"] }); imgs = new Map([...(idx ?? [])].map((e) => [e._id, e.img])); } catch (e) { /* no images */ }
    const info = srd?.bestiary ?? {};
    cache = (sim?.creatures ?? []).filter((s) => !pack || imgs.size === 0 || imgs.has(s.id)).map((s) => ({
      name: s.n, uuid: `Compendium.${BESTIARY}.Actor.${s.id}`, id: s.id, pack: BESTIARY, cr: s.cr, type: s.t, size: s.s, img: imgs.get(s.id) ?? null,
      env: info[s.n]?.env ?? "", org: info[s.n]?.org ?? "", tr: info[s.n]?.tr ?? null, trText: info[s.n]?.trText ?? "", source: "srd",
    }));
  }
  const off = disabledCreatures();
  const keep = (list) => (off.size ? list.filter((c) => !off.has(nk(c.name)) && !off.has(nk(c.en))) : list);
  if (!world && !packs) return keep(cache);
  const fromPacks = packs ? await compendiumCreatures() : [];
  // a world actor imported from the bestiary or from one of these compendiums is that creature already
  const known = new Set([...cache.map((c) => c.uuid), ...fromPacks.map((c) => c.uuid)]);
  const own = !world ? [] : (game.actors?.contents ?? [...(game.actors ?? [])]).filter((a) => a.type === "npc" && num(a.system?.details?.cr) > 0 && !a.hasPlayerOwner && !known.has(sourceOf(a)))
    .map((a) => ({ name: a.name, en: worldEn(a), uuid: a.uuid, id: a.id, cr: num(a.system.details.cr), type: creatureTypeOf(a), size: a.system?.traits?.size ?? "", img: a.img,
      env: a.system?.details?.environment ?? "", org: typeof a.system?.details?.organization === "string" ? a.system.details.organization : "", tr: a.system?.details?.treasure ?? null, trText: "", source: "world" }));
  return keep(mergeOwn(cache, [...own, ...fromPacks], preferOwn()));
}

/**
 * The party: the characters with tokens on the scene being viewed (whoever controls them: one "battleboard" player may
 * own the whole party); with none there, every player-owned character. Each once, with its character level.
 */
export function partyMembers() {
  const row = (a) => ({ id: a.id, name: a.name, level: Math.max(1, num(a.system?.details?.level?.value, 1)), on: true });
  const seen = new Set(), out = [];
  for (const tk of globalThis.canvas?.scene?.tokens ?? []) {
    const a = tk.actor;
    if (!a || a.type !== "character" || seen.has(a.id)) continue;
    seen.add(a.id); out.push(row(a));
  }
  if (out.length) return out;
  return (game.actors?.contents ?? [...(game.actors ?? [])]).filter((a) => a.type === "character" && a.hasPlayerOwner).map(row);
}

/** The world folder encounters' actors go in ("Encounters"), made when first needed. */
async function encounterFolder() {
  const name = t("Encounters");
  const found = game.folders?.find((f) => f.type === "Actor" && f.name === name && !f.folder);
  if (found) return found;
  return Folder.create({ name, type: "Actor", color: "#6b2d2d" });
}

/** The encounter's actors in the world: a creature imported before is used again, the rest imported into Encounters. */
export async function importActors(enc) {
  let folder = null;
  const out = [];
  for (const g of enc.groups) {
    let actor = null;
    if (g.source === "world") actor = await fromUuid(g.uuid);
    else {
      actor = game.actors.find((a) => sourceOf(a) === g.uuid) ?? null;
      if (!actor) {
        folder ??= await encounterFolder();
        // "Compendium.<package>.<pack>.Actor.<id>": the SRD bestiary, or a module's compendium (a fixed creature)
        const parts = String(g.uuid).split(".");
        const id = parts.at(-1), packId = parts.slice(1, -2).join(".");
        actor = await game.actors.importFromCompendium(game.packs.get(packId) ?? game.packs.get(BESTIARY), id, { folder: folder.id });
      }
    }
    if (actor) out.push({ actor, count: Math.max(1, num(g.count, 1)) });
  }
  return out;
}

/**
 * Put the encounter's tokens on the viewed scene, in a block at the middle of the view (hidden if asked: the GM shows
 * them when the party meets them). Groups stand side by side, each creature on its own squares.
 */
export async function placeTokens(enc, { hidden = true } = {}) {
  const scene = globalThis.canvas?.scene;
  if (!scene) throw new Error(t("Open a scene first: the tokens go on the scene you're looking at."));
  const list = await importActors(enc);
  const gs = canvas.grid?.size ?? scene.grid?.size ?? 100;
  const cx = canvas.stage?.pivot?.x ?? (scene.width ?? 0) / 2, cy = canvas.stage?.pivot?.y ?? (scene.height ?? 0) / 2;
  const total = list.reduce((s, x) => s + x.count, 0);
  const cols = Math.max(1, Math.ceil(Math.sqrt(total)));
  const wide = Math.max(1, ...list.map((x) => Math.ceil(num(x.actor.prototypeToken?.width, 1))));
  const x0 = Math.floor((cx - (cols * wide * gs) / 2) / gs) * gs, y0 = Math.floor((cy - (Math.ceil(total / cols) * wide * gs) / 2) / gs) * gs;
  const docs = [];
  let i = 0;
  for (const { actor, count } of list) {
    for (let k = 0; k < count; k++, i++) {
      const x = x0 + (i % cols) * wide * gs, y = y0 + Math.floor(i / cols) * wide * gs;
      const td = actor.getTokenDocument ? await actor.getTokenDocument({ x, y, hidden }) : null;
      const data = td?.toObject?.() ?? { ...(actor.prototypeToken?.toObject?.() ?? {}), actorId: actor.id, x, y, hidden };
      Object.assign(data, { x, y, hidden });
      if (count > 1) data.name = `${data.name ?? actor.name} ${k + 1}`;
      docs.push(data);
    }
  }
  return scene.createEmbeddedDocuments("Token", docs);
}

/** The text for a creature's treasure. */
export const treasureLine = (enc) => enc.trText || (enc.tr ? treasureText(enc.tr, t) : "") || "";
const link = (g) => (g.uuid ? `@UUID[${g.uuid}]{${g.name}}` : esc(g.name));

/** "600 XP each", or by level: "level 4: 900 XP, level 5: 750 XP, level 6: 600 XP". */
export function xpLine(enc) {
  const xs = enc.xp ?? [];
  if (!xs.length) return "";
  if (new Set(xs.map((x) => x.xp)).size === 1) return t("{xp} XP each", { xp: xs[0].xp });
  const by = new Map(); for (const x of xs) by.set(x.level, x.xp);
  return [...by].sort((a, b) => a[0] - b[0]).map(([level, xp]) => t("level {level}: {xp} XP", { level, xp })).join(", ");
}

/** The encounter as a chat card, whispered to the GMs. */
export async function postEncounter(enc) {
  const xp = xpLine(enc);
  const content = `<div class="aam2-encounter-card">
    <h3>${esc(t("Encounter: EL {el} ({difficulty})", { el: enc.el, difficulty: t(DIFFICULTY[enc.difficulty] ?? enc.difficulty) }))}</h3>
    <p>${enc.groups.map((g) => `${g.count} × ${link(g)} (${esc(t("CR {cr}", { cr: crText(g.cr) }))})`).join("<br>")}</p>
    ${enc.label ? `<p><strong>${esc(t("Organization"))}:</strong> ${esc(enc.label)}${enc.notes?.length ? ` (${esc(t("also: {list}", { list: enc.notes.join("; ") }))})` : ""}</p>` : ""}
    ${enc.env ? `<p><strong>${esc(t("Environment"))}:</strong> ${esc(enc.env)}</p>` : ""}
    ${treasureLine(enc) ? `<p><strong>${esc(t("Treasure"))}:</strong> ${esc(treasureLine(enc))}</p>` : ""}
    ${xp ? `<p><strong>${esc(t("Experience"))}:</strong> ${esc(xp)}</p>` : ""}</div>`;
  const whisper = (ChatMessage.getWhisperRecipients?.("GM") ?? []).map((u) => u.id);
  return ChatMessage.create({ content, whisper, speaker: { alias: t("Encounter generator") } });
}
