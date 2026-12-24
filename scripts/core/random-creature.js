/**
 * A&M — the random creature generator (no Foundry code).
 *
 * Builds a believable new creature by recombining real ones: an SRD creature near the target CR (of the type, size and
 * environment asked for) gives the body plan (size, scores, natural armor, speeds, senses, natural attacks, feats);
 * one or two related creatures lend special attacks and qualities; the attacks are varied; then the Hit Dice are moved
 * until the similar SRD creatures put it at the target CR. The result is a creature plan plus the parts to fetch
 * (references into D35E's Bestiary), which the Creature Builder opens for review.
 *
 * data/creature-patterns.json holds each SRD creature's building blocks (mined from D35E's Bestiary).
 */
import { newCreature, setHd, summarize, similarCreatures, mediumDice, sizeRollDice, featsFor, sizeIndex, SIZES } from "./creature.js";
import { NAME_PARTS, creatureName } from "./creature-names.js";
export { NAME_PARTS };

const num = (v, d = 0) => (v === null || v === undefined || v === "" || Number.isNaN(Number(v)) ? d : Number(v));
const crNum = (v) => (typeof v === "string" && v.includes("/") ? Number(v.split("/")[0]) / Number(v.split("/")[1]) : num(v));

/** A seeded random number generator (mulberry32), so a roll can be repeated. */
export function rng(seed = Date.now()) {
  let a = seed >>> 0;
  const r = () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  r.int = (lo, hi) => lo + Math.floor(r() * (hi - lo + 1));
  r.pick = (list) => list[Math.floor(r() * list.length)];
  r.chance = (p) => r() < p;
  r.shuffle = (list) => { const l = [...list]; for (let i = l.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [l[i], l[j]] = [l[j], l[i]]; } return l; };
  return r;
}

export const CLIMATES = ["cold", "temperate", "warm"];
export const TERRAINS = ["forest", "hill", "mountain", "plain", "desert", "marsh", "aquatic", "underground", "plane"];
const TERRAIN_WORDS = { forest: /forest|jungle/, hill: /hill/, mountain: /mountain/, plain: /plain/, desert: /desert/, marsh: /marsh|swamp/, aquatic: /aquatic|ocean|sea|water/, underground: /underground|underdark/, plane: /plane|astral|ethereal|elemental/ };
/** Does an SRD environment line ("Temperate forests", "Any land and underground") fit a climate and terrain? */
export function envFits(env, climate, terrain) {
  const e = String(env ?? "").toLowerCase();
  if (!e) return !climate && !terrain;
  const any = /^any\b/.test(e);
  if (climate && !any && !e.includes(climate) && !/any/.test(e)) return false;
  if (terrain) {
    if (terrain === "plane") return TERRAIN_WORDS.plane.test(e);
    if (TERRAIN_WORDS[terrain].test(e)) return true;
    if (terrain === "aquatic") return false;
    if (terrain === "underground") return /any\b(?!.*aquatic)/.test(e) && /underground|any$/.test(e);
    return any && !/aquatic|plane/.test(e) && (/land|any$/.test(e) || e === "any");
  }
  return true;
}

export const CLIMATE_LABEL = { cold: /*t*/"Cold", temperate: /*t*/"Temperate", warm: /*t*/"Warm" };
export const TERRAIN_LABEL = { forest: /*t*/"forests", hill: /*t*/"hills", mountain: /*t*/"mountains", plain: /*t*/"plains", desert: /*t*/"deserts", marsh: /*t*/"marshes", aquatic: /*t*/"aquatic", underground: /*t*/"underground", plane: /*t*/"planes" };
/** Attacks that are usually secondary beside other natural attacks (SRD). */
const SECONDARY = /^(wing|tail|tail slap|hoof|hooves|tentacle|tail sweep|pincer)$/i;
/** Species (the name before a comma: "Green Dragon, Adult" → "Green Dragon"), so twelve ages of a dragon count once. */
const species = (n) => String(n).replace(/,.*$/, "");
/**
 * Where a part of a pattern is fetched from: the SRD bestiary ({ r: [actor, item], an, in }), or for a GM's own creature
 * that replaces an SRD one (a pattern with a uuid, 1.14.8) the item on that actor.
 */
const refOf = (p, itemId, name) => (p.uuid ? { uuid: `${p.uuid}.Item.${itemId}`, an: p.n, in: name } : { r: [p.id, itemId], an: p.n, in: name });


/**
 * Roll a creature. opts: { cr, type, size, climate, terrain, seed }. patterns: data/creature-patterns.json's creatures;
 * similar: data/creature-similar.json's; typeInfo(type): the racial HD entry (die, BAB, saves, skills, uuid);
 * t: translate. Returns { plan, parts, feats, base, donors, notes } or null when nothing fits.
 */
export function rollCreature(patterns, similar, opts = {}, typeInfo = () => null, t = (s) => s) {
  const r = rng(opts.seed ?? Date.now());
  const target = Math.max(0.125, crNum(opts.cr ?? 3));
  const notes = [];
  // 1. The body plan: an SRD creature near the CR, of the type, size and environment asked for (each relaxed if none fit)
  const near = (p, span) => Math.abs(crNum(p.cr) - target) <= span;
  const filters = [
    (p) => (!opts.type || p.t === opts.type) && (!opts.size || p.s === opts.size) && envFits(p.env, opts.climate, opts.terrain) && near(p, Math.max(2, target / 3)),
    (p) => (!opts.type || p.t === opts.type) && (!opts.size || Math.abs(sizeIndex(p.s) - sizeIndex(opts.size)) <= 1) && envFits(p.env, opts.climate, opts.terrain),
    (p) => (!opts.type || p.t === opts.type) && envFits(p.env, opts.climate, opts.terrain),
    (p) => (!opts.type || p.t === opts.type),
    () => true,
  ];
  let pool = [], level = 0;
  for (; level < filters.length; level++) { pool = patterns.filter((p) => p.hd > 0 && p.nat?.length && filters[level](p)); if (pool.length) break; }
  if (!pool.length) return null;
  if (level >= 2) notes.push(t("No SRD creature fit everything asked for, so the closest were used."));
  // One per species (its member nearest the CR), from those whose CR is closest (so Hit Dice only need a small change)
  const groups = Object.values(pool.reduce((m, p) => ((m[species(p.n)] ??= []).push(p), m), {}))
    .map((g) => g.reduce((a, b) => (Math.abs(crNum(b.cr) - target) < Math.abs(crNum(a.cr) - target) ? b : a)));
  const dist = (p) => Math.abs(crNum(p.cr) - target);
  const dmin = Math.min(...groups.map(dist));
  const close = groups.filter((p) => dist(p) <= dmin + Math.max(1, target / 5));
  const base = r.pick(close);
  const type = opts.type || base.t;
  const ti = typeInfo(type) ?? {};

  // 2. The plan from it, with its numbers varied a little
  const c = newCreature(type, ti);
  c.size = base.s; c.sizeRead = base.s;
  c.abilities = Object.fromEntries(["str", "dex", "con", "int", "wis", "cha"].map((a, i) => [a, num(base.ab[i]) ? Math.max(1, num(base.ab[i]) + r.int(-2, 2)) : null]));
  c.naturalArmor = Math.max(0, num(base.nac) + r.int(-1, 1));
  c.speeds = { land: num(base.sp?.land), climb: num(base.sp?.climb), swim: num(base.sp?.swim), burrow: num(base.sp?.burrow), fly: num(base.sp?.fly), flyManeuver: base.fm || "average" };
  c.senses = { darkvision: num(base.se?.darkvision), lowLight: !!base.se?.lowLight, blindsight: num(base.se?.blindsight), tremorsense: num(base.se?.tremorsense), truesight: 0, special: "" };
  c.alignment = base.align || ""; c.subtypes = base.sub || "";
  c.hd.count = Math.max(1, num(base.hd, 1));
  c.base = { hd: c.hd.count, cr: crNum(base.cr), size: c.size }; c.cr = crNum(base.cr); c.crAuto = false;
  // Where it lives
  if (opts.terrain === "aquatic" && !c.speeds.swim) { c.speeds.swim = 10 * r.int(3, 6); notes.push(t("Given a swim speed for the water.")); }
  if (opts.terrain === "underground" && c.senses.darkvision < 60) { c.senses.darkvision = 60; }
  if (opts.terrain === "forest" && !c.speeds.climb && r.chance(0.25)) c.speeds.climb = 20;
  const climate = opts.climate || (/cold/i.test(base.env) ? "cold" : /warm/i.test(base.env) ? "warm" : /temperate/i.test(base.env) ? "temperate" : "");
  const terrain = opts.terrain || TERRAINS.find((k) => TERRAIN_WORDS[k].test(String(base.env).toLowerCase())) || "";
  c.environment = opts.climate || opts.terrain ? [climate && t(CLIMATE_LABEL[climate]), terrain && t(TERRAIN_LABEL[terrain])].filter(Boolean).join(" ") || base.env : base.env;

  // 3. Natural attacks: the base's, varied (one swapped for another of its kind's, sometimes one more)
  const kin = patterns.filter((p) => p.t === type && p.n !== base.n);
  const attackPool = kin.flatMap((p) => p.nat.map((a) => ({ a, p })));
  const toDice = (f, size) => sizeRollDice(f) ?? mediumDice(f, size) ?? "";
  let attacks = base.nat.map((a) => ({ ref: refOf(base, a[4], a[0]), name: a[0], count: num(a[1], 1), dice: toDice(a[3], base.s) }));
  if (attackPool.length && r.chance(0.5)) {
    const pick = r.pick(attackPool);
    if (!attacks.some((x) => x.name === pick.a[0])) {
      const one = { ref: refOf(pick.p, pick.a[4], pick.a[0]), name: pick.a[0], count: num(pick.a[1], 1), dice: toDice(pick.a[3], pick.p.s) };
      if (attacks.length > 1 && r.chance(0.6)) attacks[r.int(0, attacks.length - 1)] = one; else attacks.push(one);
    }
  }
  attacks = attacks.slice(0, 4);
  attacks.forEach((x) => { x.primary = !(attacks.length > 1 && SECONDARY.test(x.name)); });
  if (!attacks.some((x) => x.primary)) attacks[0].primary = true;

  // 4. Special attacks and qualities: some of the base's, and one or two from related creatures
  const most = Math.min(6, 1 + Math.floor(target / 3));
  const parts = [];
  // Fire and cold don't mix (the climate decides which, else the first one taken)
  const FIRE = /fire|heat|burn|flame|magma|lava|smoke/i, COLD = /cold|frost|ice|chill|freez|snow/i;
  let element = climate === "cold" ? "cold" : climate === "warm" ? "fire" : FIRE.test(base.sub ?? "") ? "fire" : COLD.test(base.sub ?? "") ? "cold" : null;
  const clash = (n) => (element === "cold" && FIRE.test(n)) || (element === "fire" && COLD.test(n));
  const add = (p, part) => {
    if (clash(part[1])) return;
    if (!element && FIRE.test(part[1])) element = "fire"; else if (!element && COLD.test(part[1])) element = "cold";
    if (parts.length < most && !parts.some((x) => x.name.toLowerCase() === part[1].toLowerCase())) parts.push({ ref: refOf(p, part[0], part[1]), name: part[1], kind: part[2], from: p.n }); };
  for (const part of r.shuffle(base.parts ?? [])) if (r.chance(0.65)) add(base, part);
  const donorPool = kin.filter((p) => p.parts?.length && Math.abs(crNum(p.cr) - target) <= Math.max(3, target / 2));
  const donors = [];
  for (let i = 0, n = r.int(1, 2); i < n && donorPool.length; i++) {
    const cands = donorPool.filter((p) => !donors.includes(p) && species(p.n) !== species(base.n));
    if (!cands.length) break;
    const d = r.pick(cands);
    donors.push(d);
    for (const part of r.shuffle(d.parts).slice(0, r.int(1, 2))) add(d, part);
  }

  // 5. Feats: the base's (as many as the HD give, below)
  const feats = (base.feats ?? []).map(([id, name]) => ({ uuid: base.uuid ? `${base.uuid}.Item.${id}` : `Compendium.D35E.bestiary.Actor.${base.id}.Item.${id}`, name }));
  if (base.ownLabel) notes.push(t("Built on your own {name} ({from}).", { name: base.n, from: base.ownLabel }));

  // 6. Hit Dice to the CR: up or down until the similar SRD creatures put it there (the size stays)
  c.components = attacks.map((x) => ({ kind: "natural", name: x.name, dice: x.dice, count: x.count, primary: x.primary, on: true }));
  const crOf = () => { const s = summarize(c); const sim = similarCreatures(c, s, similar); return sim.cr ?? crNum(c.cr); };
  let now = crOf(), guard = 0;
  const dir = now < target ? 1 : now > target ? -1 : 0;
  while (dir && guard++ < 40) {
    const next = c.hd.count + dir;
    if (next < Math.max(1, Math.ceil(base.hd / 2)) || next > Math.max(Math.round(base.hd * 1.5), base.hd + 3)) break; // within the SRD's usual advancement
    c.hd.count = next; c.hd.hp = null;
    now = crOf();
    if ((dir > 0 && now >= target) || (dir < 0 && now <= target)) break;
  }
  c.cr = Math.round(target * 100) / 100; c.crAuto = true;
  c.base = { hd: c.hd.count, cr: c.cr, size: c.size };
  // Advancement: up to double its HD at its size, then one size larger
  const hd = c.hd.count, up = SIZES[Math.min(SIZES.length - 1, sizeIndex(c.size) + 1)];
  c.advancement = [{ lower: hd + 1, upper: hd * 2, size: c.size }, { lower: hd * 2 + 1, upper: hd * 3, size: up }];
  // Organization and treasure: the base's, kept by the Creature Builder's SRD fill
  // A name: a place word and a type word, now and then a word from what it does, or a coined one (creature-names.js)
  c.nameHints = { terrain, climate };
  c.name = creatureName({ type, terrain, climate, words: [...attacks.map((x) => x.name), ...parts.map((x) => x.name), c.subtypes] }, r, t, (place, kind) => { const s = t("{place} {kind}", { place, kind }); return s.includes("{place}") ? `${place} ${kind}` : s; });
  return { plan: c, attacks, parts, feats: feats.slice(0, featsFor(c.hd.count)), base, donors, notes, seed: opts.seed };
}
