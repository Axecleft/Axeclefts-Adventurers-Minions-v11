/**
 * A&M — the Creature Builder's rules, with no Foundry code (testable on their own).
 *
 * A creature is a D35E NPC: a racial HD item (its Hit Dice, BAB, saves, skills, CR per HD and its defenses: natural armor,
 * DR, energy resistance, SR, fortification, fast healing, regeneration), the advancement table D35E's own Advance button
 * reads (system.details.advancement.hd), its abilities, speeds and senses, and items for everything else (natural and
 * special attacks, special abilities, spell-like abilities, feats). The builder edits a creature plan; the Foundry side
 * (foundry/creature.js) reads it from an actor and writes it back. Numbers here follow D35E's own (sizeRoll, advanceHd,
 * CONFIG.D35E.sizeAdvancementChanges), so what the summary shows is what the sheet will show.
 */
import { ABILITIES, SIZES, mod, babFor, saveFor } from "./rules.js";

export { ABILITIES, SIZES };
export const CREATURE_TYPES = ["aberration", "animal", "construct", "dragon", "elemental", "fey", "giant", "humanoid", "magicalBeast", "monstrousHumanoid", "ooze", "outsider", "plant", "undead", "vermin"];
export const SIZE_LETTER = { fine: "F", dim: "D", tiny: "T", sm: "S", med: "M", lg: "L", huge: "H", grg: "G", col: "C" };
/** Attack and AC modifier by size (SRD). */
export const SIZE_MOD = { fine: 8, dim: 4, tiny: 2, sm: 1, med: 0, lg: -1, huge: -2, grg: -4, col: -8 };
/** Grapple modifier by size (SRD). */
export const GRAPPLE_MOD = { fine: -16, dim: -12, tiny: -8, sm: -4, med: 0, lg: 4, huge: 8, grg: 12, col: 16 };
/** Space and reach (tall creatures) by size, in feet (SRD). */
export const SPACE_REACH = { fine: [0.5, 0], dim: [1, 0], tiny: [2.5, 0], sm: [5, 5], med: [5, 5], lg: [10, 10], huge: [15, 15], grg: [20, 20], col: [30, 30] };
/** D35E's CONFIG.D35E.sizeAdvancementChanges: what growing INTO a size adds (Str, Dex, Con, natural armor). */
export const SIZE_CHANGES = {
  fine: { str: 0, dex: 0, con: 0, nac: 0 }, dim: { str: 0, dex: -2, con: 0, nac: 0 }, tiny: { str: 2, dex: -2, con: 0, nac: 0 },
  sm: { str: 4, dex: -2, con: 0, nac: 0 }, med: { str: 4, dex: -2, con: 2, nac: 0 }, lg: { str: 8, dex: -2, con: 4, nac: 2 },
  huge: { str: 8, dex: -2, con: 4, nac: 3 }, grg: { str: 8, dex: 0, con: 4, nac: 4 }, col: { str: 8, dex: 0, con: 4, nac: 5 },
};
/** D35E's CONFIG.D35E.sizeDie: the natural weapon damage steps sizeRoll walks along. */
export const SIZE_DIE = ["1", "1d2", "1d3", "1d4", "1d6", "1d8", "1d10", "2d6", "2d8", "3d6", "3d8", "4d6", "4d8", "6d6", "6d8", "8d6", "8d8", "12d6", "12d8", "16d6", "16d8"];

/**
 * SRD creature types: hit die, BAB, good saves, skill points per HD, and the scores they have none of.
 * D35E's Racial HD compendium has an item per type with the same numbers; these are the fallback.
 */
export const TYPE_RULES = {
  aberration: { hd: 8, bab: "med", good: ["will"], skills: 2 },
  animal: { hd: 8, bab: "med", good: ["fort", "ref"], skills: 2, maxInt: 2 },
  construct: { hd: 10, bab: "med", good: [], skills: 2, none: ["con", "int"] },
  dragon: { hd: 12, bab: "high", good: ["fort", "ref", "will"], skills: 6 },
  elemental: { hd: 8, bab: "med", good: ["ref"], skills: 2 },
  fey: { hd: 6, bab: "low", good: ["ref", "will"], skills: 6 },
  giant: { hd: 8, bab: "med", good: ["fort"], skills: 2 },
  humanoid: { hd: 8, bab: "med", good: ["ref"], skills: 2 },
  magicalBeast: { hd: 10, bab: "high", good: ["fort", "ref"], skills: 2 },
  monstrousHumanoid: { hd: 8, bab: "high", good: ["ref", "will"], skills: 2 },
  ooze: { hd: 10, bab: "med", good: [], skills: 2, none: ["int"] },
  outsider: { hd: 8, bab: "high", good: ["fort", "ref", "will"], skills: 8 },
  plant: { hd: 8, bab: "med", good: ["fort"], skills: 2, none: ["int"] },
  undead: { hd: 12, bab: "low", good: ["will"], skills: 4, none: ["con"] },
  vermin: { hd: 8, bab: "med", good: ["fort"], skills: 2, none: ["int"] },
};
/** D35E energy and damage keys the Defenses step offers. */
export const ENERGIES = ["energy-acid", "energy-cold", "energy-electric", "energy-fire", "energy-sonic"];
export const ENERGY_LABEL = { "energy-acid": /*t*/"Acid", "energy-cold": /*t*/"Cold", "energy-electric": /*t*/"Electricity", "energy-fire": /*t*/"Fire", "energy-sonic": /*t*/"Sonic" };
export const DR_TYPES = ["any", "magic", "silver", "coldiron", "adamantine", "good", "evil", "lawful", "chaotic", "epic", "bludgeoning", "piercing", "slashing"];
export const DR_LABEL = { any: "—", magic: /*t*/"magic", silver: /*t*/"silver", coldiron: /*t*/"cold iron", adamantine: /*t*/"adamantine", good: /*t*/"good", evil: /*t*/"evil", lawful: /*t*/"lawful", chaotic: /*t*/"chaotic", epic: /*t*/"epic", bludgeoning: /*t*/"bludgeoning", piercing: /*t*/"piercing", slashing: /*t*/"slashing" };
export const MANEUVER = ["clumsy", "poor", "average", "good", "perfect"];
export const SPEEDS = ["land", "climb", "swim", "burrow", "fly"];
export const SENSES = ["darkvision", "blindsight", "tremorsense", "truesight"];

const num = (v, d = 0) => (v === null || v === undefined || v === "" || Number.isNaN(Number(v)) ? d : Number(v));
export const sizeIndex = (s) => Math.max(0, SIZES.indexOf(s));

/** A new, blank creature of a type (Medium, 1 HD, 10s; the type's scores it has none of are left out). */
export function newCreature(type = "magicalBeast", typeItem = null) {
  const r = TYPE_RULES[type] ?? TYPE_RULES.magicalBeast;
  const abilities = Object.fromEntries(ABILITIES.map((a) => [a, (r.none ?? []).includes(a) ? null : 10]));
  if (r.maxInt) abilities.int = r.maxInt;
  return {
    v: 1, name: "", img: "", token: "", size: "med", type, subtypes: "", alignment: "", environment: "", cr: 1, crAuto: true, languages: "",
    organization: "", la: "", treasure: { coins: 100, goods: 100, items: 100 },
    hd: {
      source: typeItem?.uuid ?? "", name: typeItem?.name ?? "", count: 1, die: typeItem?.hd ?? r.hd, bab: typeItem?.bab ?? r.bab,
      saves: typeItem?.saves ?? { fort: r.good.includes("fort") ? "high" : "low", ref: r.good.includes("ref") ? "high" : "low", will: r.good.includes("will") ? "high" : "low" },
      skills: typeItem?.skills ?? r.skills, crPerHD: Math.max(1, num(typeItem?.crPerHD, 4)), hp: null,
    },
    base: { hd: 1, cr: 1, size: "med" }, // where Hit Dice changes count from (CR, size)
    advancement: [],
    abilities, naturalArmor: 0,
    speeds: { land: 30, climb: 0, swim: 0, burrow: 0, fly: 0, flyManeuver: "average" },
    senses: { darkvision: type === "humanoid" ? 0 : 60, lowLight: false, blindsight: 0, tremorsense: 0, truesight: 0, special: "" },
    defenses: { dr: [], er: [], sr: "", fortification: 0, fastHealing: 0, regeneration: "", ci: [] },
    components: [],
    templates: [],
    feats: [],
    skills: {},
    removed: [],
  };
}

/* ---------- Hit Dice ---------- */
export const avgHp = (count, die) => Math.floor(num(count) * (num(die, 8) / 2 + 0.5));
export const featsFor = (hd) => 1 + Math.floor(num(hd) / 3);
/** Skill points: (per HD + Int modifier, at least 1) × (HD + 3); none without an Int score. */
export function skillPointsFor(c) {
  const int = (c._eff ?? c.abilities).int;
  if (int === null) return 0;
  return Math.max(1, num(c.hd.skills) + mod(int)) * (num(c.hd.count) + 3);
}
export const maxRanksFor = (hd) => num(hd) + 3;

/** The size the advancement table gives a number of HD (null: no row covers it). */
export function sizeForHd(advancement, hd) {
  let size = null;
  for (const row of advancement ?? []) if (num(hd) >= num(row.lower) && row.size && row.size !== "no-change") size = row.size;
  return size;
}

/**
 * Change a creature's size the way D35E's Advance does (CONFIG.D35E.sizeAdvancementChanges): growing into each larger
 * size adds its Str, Dex, Con and natural armor; shrinking takes them off again. Returns the creature, changed.
 */
export function resize(c, newSize) {
  let from = sizeIndex(c.size), to = sizeIndex(newSize);
  const step = (sz, sign) => {
    const ch = SIZE_CHANGES[sz];
    for (const a of ["str", "dex", "con"]) if (c.abilities[a] !== null) c.abilities[a] = Math.max(1, num(c.abilities[a]) + sign * ch[a]);
    c.naturalArmor = Math.max(0, num(c.naturalArmor) + sign * ch.nac);
  };
  while (from < to) { from++; step(SIZES[from], 1); }
  while (from > to) { step(SIZES[from], -1); from--; }
  c.size = newSize;
  return c;
}

/**
 * Change the number of HD. With the advancement table, crossing into a new size resizes the creature (as D35E's Advance
 * does), and the CR goes up by 1 per size larger and 1 per "CR per HD" added (only when the CR is worked out for you).
 */
export function setHd(c, count) {
  c.base ??= { hd: num(c.hd.count, 1), cr: num(c.cr, 1), size: c.size };
  count = Math.max(1, Math.round(num(count, 1)));
  c.hd.count = count;
  // The table's size for these HD; below its first row, the size the creature started at
  const sz = sizeForHd(c.advancement, count) ?? c.base.size;
  if (sz && sz !== c.size) resize(c, sz);
  // CR from where it started (as D35E's Advance counts it): +1 a size larger, +1 per "CR per HD" added
  if (c.crAuto) c.cr = Math.max(0, num(c.base.cr) + (sizeIndex(c.size) - sizeIndex(c.base.size)) + Math.trunc((count - num(c.base.hd, 1)) / Math.max(1, num(c.hd.crPerHD, 4))));
  c.hd.hp = null; // average again
  return c;
}
/** The CR typed in by hand: Hit Dice changes count from here. */
export function setCr(c, cr) { c.cr = Math.max(0, num(cr)); c.base = { hd: num(c.hd.count, 1), cr: c.cr, size: c.size }; return c; }

/* ---------- Natural attacks and size ---------- */
/** D35E's sizeRoll (lib.js sizeDie): the dice a Medium creature's natural weapon deals at another size. */
export function sizeDie(count, sides, size = "med") {
  const target = sizeIndex(size);
  const med = `${count}d${sides}`;
  let map = [...SIZE_DIE];
  if (!map.includes(med)) map = map.map((d) => { const m = /^(\d+)d(\d+)$/.exec(d); return m && Number(m[1]) * Number(m[2]) === count * sides ? med : d; });
  let index = map.indexOf(med);
  if (index < 0) return med;
  const d6 = map.indexOf("1d6"); let d8 = map.indexOf("1d8"); if (d8 < 0) d8 = map.indexOf("2d4");
  let cur = 4;
  while (cur > target) { if (cur <= 4 || index <= d8) { index--; cur--; } else { index -= 2; cur--; } }
  while (cur < target) { if (cur <= 3 || index <= d6) { index++; cur++; } else { index += 2; cur++; } }
  return map[Math.max(0, Math.min(map.length - 1, index))];
}
/** The Medium dice that give these dice at a size (the inverse of sizeDie); null when none does. */
export function mediumDice(dice, size) {
  const want = String(dice ?? "").replace(/\s/g, "");
  if (!/^\d+d\d+$/.test(want) && want !== "1") return null;
  if (size === "med") return want;
  for (const d of SIZE_DIE) {
    const m = /^(\d+)d(\d+)$/.exec(d); if (!m) continue;
    if (sizeDie(Number(m[1]), Number(m[2]), size) === want) return d;
  }
  return null;
}
/** sizeRoll formula for Medium dice ("1d6" → "sizeRoll(1,6,@size,@critMult)"). */
export function sizeRollFormula(dice) {
  const m = /^(\d+)d(\d+)$/.exec(String(dice ?? ""));
  return m ? `sizeRoll(${m[1]},${m[2]},@size,@critMult)` : String(dice ?? "");
}
/** The Medium dice in a sizeRoll formula, or null. */
export function sizeRollDice(formula) {
  const m = /sizeRoll\(\s*(\d+)\s*,\s*(\d+)/.exec(String(formula ?? ""));
  return m ? `${m[1]}d${m[2]}` : null;
}

/* ---------- Templates ---------- */
/**
 * What a template (a D35E class item of type "template") does that the summary can show: plain-number ability changes
 * (added, or set with "replace": −1 = no score), natural armor, CR and LA. Formulas (SR 10 + HD, DR by HD…) are left to
 * D35E, whose numbers Review shows.
 */
export function templateEffects(system = {}) {
  const fx = { add: {}, set: {}, nac: 0, cr: 0, la: num(system.la), sr: "", dr: [], er: [] };
  for (const ch of system.changes ?? []) {
    const [v, cat, target, type] = Array.isArray(ch) ? ch : [ch?.formula, ch?.category, ch?.target, ch?.type];
    const n = /^-?\d+$/.test(String(v ?? "").trim()) ? Number(v) : null;
    if (cat === "ability" && ABILITIES.includes(target) && n !== null) { if (type === "replace") fx.set[target] = n < 0 ? null : n; else fx.add[target] = (fx.add[target] ?? 0) + n; }
    else if (cat === "ac" && target === "nac" && n !== null) fx.nac += n;
    else if (cat === "misc" && target === "cr" && n !== null) fx.cr += n;
    else if (cat === "misc" && target === "spellResistance") fx.sr = String(v ?? "");
  }
  const byHd = (v) => (/^-?\d+$/.test(String(v ?? "").trim()) ? String(v).trim() : "*");
  fx.sr = fx.sr.replace(/@(attributes\.hd\.total|item\.levels|levels)/g, "HD").replace(/\s*\+\s*/g, " + ");
  if (/@|\?/.test(fx.sr)) fx.sr = "*";
  fx.dr = (system.damageReduction ?? []).filter((d) => d?.[1]).map((d) => `${byHd(d[0])}/${d[1]}`);
  fx.er = (system.resistances ?? []).filter((r) => r?.[1]).map((r) => ({ type: r[1], value: r[2] || r[3] ? "" : byHd(r[0]), immune: !!r[2], vulnerable: !!r[3], half: !!r[4] }));
  return fx;
}
/** The ability scores with the templates' changes (null: no score). */
export function effectiveAbilities(c) {
  const out = { ...c.abilities };
  for (const tp of c.templates ?? []) {
    const fx = tp.fx ?? {};
    for (const [a, v] of Object.entries(fx.set ?? {})) out[a] = v;
    for (const [a, v] of Object.entries(fx.add ?? {})) if (out[a] !== null && out[a] !== undefined) out[a] = num(out[a]) + v;
  }
  return out;
}

/* ---------- The summary ---------- */
const scoreMod = (c, a) => { const s = (c._eff ?? c.abilities)[a]; return s === null || s === undefined ? 0 : mod(s); };
/** Base saves from the HD (good: 2 + HD/2, poor: HD/3). */
export const baseSave = (c, s) => saveFor(c.hd.saves?.[s] === "high" ? "high" : "low", num(c.hd.count));

/**
 * A summary of the plan as D35E will work it out: HP, AC, BAB and grapple, saves, initiative, feats and skill points,
 * attack lines. The Review step also asks D35E itself (an unsaved copy of the actor) for its numbers and CR estimate.
 */
export function summarize(c) {
  c._eff = effectiveAbilities(c);
  // A lycanthrope's animal Hit Dice add to its own (as though multiclassed into animal: d8, 3/4 BAB, good Fort and Ref)
  const lhd = num(lycanOf(c)?.hd);
  const hd = num(c.hd.count, 1) + lhd;
  const nac = num(c.naturalArmor) + (c.templates ?? []).reduce((n, tp) => n + num(tp.fx?.nac), 0);
  const str = scoreMod(c, "str"), dex = scoreMod(c, "dex");
  const con = c._eff.con === null ? 0 : scoreMod(c, "con");
  const bab = babFor(c.hd.bab, num(c.hd.count, 1)) + (lhd ? babFor("med", lhd) : 0);
  const sm = SIZE_MOD[c.size] ?? 0;
  const own = num(c.hd.count, 1);
  const hp = (c.hd.hp !== null && c.hd.hp !== undefined && c.hd.hp !== "" ? num(c.hd.hp) : avgHp(own, c.hd.die)) + avgHp(lhd, 8) + con * hd;
  const nat = (c.components ?? []).filter((x) => x.kind === "natural" && x.on !== false);
  const multi = (c.feats ?? []).some((f) => /multiattack/i.test(f.name ?? ""));
  const finesse = (c.feats ?? []).some((f) => /weapon finesse/i.test(f.name ?? ""));
  const onlyOne = nat.length === 1 && num(nat[0].count, 1) === 1;
  const attacks = nat.map((x) => {
    const primary = x.primary !== false;
    const abil = finesse && dex > str ? dex : str;
    const bonus = bab + abil + sm + (primary ? 0 : multi ? -2 : -5) + num(x.attackBonus);
    const dmgMod = Math.floor(str * (onlyOne && primary ? 1.5 : primary ? 1 : 0.5));
    const dice = x.fixed ? (/^\$\{/.test(String(x.dice)) ? "?" : x.dice) : x.dice ? sizeDie(...diceParts(x.dice), c.size) : "";
    return { name: x.name, count: num(x.count, 1), bonus, dice, dmgMod, primary };
  });
  return {
    hd, hp, bab, grapple: bab + str + (GRAPPLE_MOD[c.size] ?? 0), init: dex,
    ac: 10 + dex + sm + nac, touch: 10 + dex + sm, flat: 10 + sm + nac, abilities: c._eff,
    crBonus: (c.templates ?? []).reduce((n, tp) => n + num(tp.fx?.cr), 0), la: (c.templates ?? []).reduce((n, tp) => n + num(tp.fx?.la), 0),
    saves: { fort: baseSave(c, "fort") + (lhd ? saveFor("high", lhd) : 0) + con, ref: baseSave(c, "ref") + (lhd ? saveFor("high", lhd) : 0) + dex, will: baseSave(c, "will") + (lhd ? saveFor("low", lhd) : 0) + scoreMod(c, "wis") },
    feats: featsFor(hd), featsTaken: (c.feats ?? []).length,
    skillPoints: skillPointsFor(c) + (lhd && (c._eff ?? c.abilities).int !== null ? Math.max(1, 2 + mod((c._eff ?? c.abilities).int)) * lhd : 0), skillsSpent: Object.values(c.skills ?? {}).reduce((n, r) => n + num(r), 0),
    space: SPACE_REACH[c.size]?.[0] ?? 5, reach: SPACE_REACH[c.size]?.[1] ?? 5, attacks,
  };
}
const diceParts = (d) => { const m = /^(\d+)d(\d+)$/.exec(String(d)); return m ? [Number(m[1]), Number(m[2])] : [1, 1]; };

/**
 * The SRD creatures most like this one (the DMG's way to set a CR: find two or three similar creatures): close in Hit
 * Dice, hit points and AC, the same type and size counting for more. Returns { list, cr } with the suggested CR the
 * middle of the closest ones' (null with too few to go on).
 */
export function similarCreatures(c, s, all = [], n = 5) {
  const hd = Math.max(1, num(s.hd, 1)), hp = Math.max(1, num(s.hp, 1)), ac = num(s.ac, 10), si = sizeIndex(c.size);
  const crNum = (v) => (typeof v === "string" && v.includes("/") ? Number(v.split("/")[0]) / Number(v.split("/")[1]) : num(v));
  const scored = all.filter((x) => num(x.hd) > 0).map((x) => {
    const d = Math.abs(Math.log2(Math.max(1, num(x.hd)) / hd)) * 3 + Math.abs(Math.log2(Math.max(1, num(x.hp)) / hp)) * 2 + Math.abs(num(x.ac) - ac) / 3
      + (x.t === c.type ? 0 : 1.5) + Math.abs(sizeIndex(x.s) - si) * 0.75;
    return { ...x, d, crN: crNum(x.cr) };
  }).sort((a, b) => a.d - b.d);
  const list = scored.slice(0, n);
  if (list.length < 3) return { list, cr: null };
  const crs = list.slice(0, 3).map((x) => x.crN).sort((a, b) => a - b);
  return { list, cr: crs[1], low: crs[0], high: crs[2] };
}

/** Things worth a warning (never blocking). */
export function creatureIssues(c, s = summarize(c)) {
  const out = [];
  if (!String(c.name ?? "").trim()) out.push({ step: "basics", severity: "error", text: /*t*/"The creature has no name." });
  if (c.hd.noRacial) out.push({ step: "hd", severity: "warn", text: /*t*/"No racial HD: the Hit Dice, defenses and advancement here aren't written until you give it racial Hit Dice (Hit Dice step)." });
  else if (!c.hd.source && !c.hd.name) out.push({ step: "hd", severity: "warn", text: /*t*/"No racial HD: D35E's Advance button needs one (choose a type on Hit Dice)." });
  for (const f of c.feats ?? []) if (!f.id && f.choiceDef && !f.choice?.value) out.push({ step: "feats", severity: "warn", text: /*t*/"{name}: choose what it applies to.", data: { name: f.name } });
  if (s.featsTaken < s.feats) out.push({ step: "feats", severity: "warn", text: /*t*/"{n} feat(s) still to choose.", data: { n: s.feats - s.featsTaken } });
  if (s.featsTaken > s.feats) out.push({ step: "feats", severity: "warn", text: /*t*/"{n} feat(s) more than its Hit Dice give.", data: { n: s.featsTaken - s.feats } });
  if (s.skillsSpent > s.skillPoints) out.push({ step: "feats", severity: "warn", text: /*t*/"{n} skill point(s) over.", data: { n: s.skillsSpent - s.skillPoints } });
  const max = maxRanksFor(s.hd);
  for (const [k, r] of Object.entries(c.skills ?? {})) if (num(r) > max) out.push({ step: "feats", severity: "warn", text: /*t*/"{skill}: more than {max} ranks.", data: { skill: k, max } });
  for (const row of c.advancement ?? []) if (num(row.upper) && num(row.upper) < num(row.lower)) out.push({ step: "hd", severity: "warn", text: /*t*/"An advancement row ends before it starts." });
  const fixed = (c.components ?? []).filter((x) => x.kind === "natural" && x.fixed);
  if (fixed.length && c.sizeRead && c.sizeRead !== c.size) out.push({ step: "attacks", severity: "warn", text: /*t*/"{list}: fixed damage dice don't follow the new size (Scale with size, on Attacks).", data: { list: fixed.map((x) => x.name).join(", ") } });
  if (!(c.components ?? []).some((x) => x.kind === "natural" && x.on !== false) && !(c.keptWeapons > 0)) out.push({ step: "attacks", severity: "warn", text: /*t*/"No attacks." });
  return out;
}

/**
 * Treasure: D35E keeps it as % of standard coins, goods and items (details.treasure), which its treasure generator reads.
 * The SRD's usual entries as presets.
 */
export const TREASURE_PRESETS = {
  none: { label: /*t*/"None", coins: 0, goods: 0, items: 0 },
  standard: { label: /*t*/"Standard", coins: 100, goods: 100, items: 100 },
  double: { label: /*t*/"Double standard", coins: 200, goods: 200, items: 200 },
  triple: { label: /*t*/"Triple standard", coins: 300, goods: 300, items: 300 },
  half: { label: /*t*/"Half standard", coins: 50, goods: 50, items: 50 },
  tenth: { label: /*t*/"1/10 coins; 50% goods; 50% items", coins: 10, goods: 50, items: 50 },
  noCoins: { label: /*t*/"No coins; 50% goods; 50% items", coins: 0, goods: 50, items: 50 },
  goodsOnly: { label: /*t*/"No coins; standard goods; no items", coins: 0, goods: 100, items: 0 },
};
/** The preset a treasure matches ("" for none: custom). */
export const treasurePreset = (tr = {}) => Object.keys(TREASURE_PRESETS).find((k) => ["coins", "goods", "items"].every((x) => num(TREASURE_PRESETS[k][x]) === num(tr[x], 100))) ?? "";
/** Stat block text for a treasure ("Standard", "Double standard", "50% coins; standard goods; no items"). */
export function treasureText(tr = {}, t = (s) => s) {
  const k = treasurePreset(tr);
  if (k) return t(TREASURE_PRESETS[k].label);
  const W = { coins: [/*t*/"no coins", /*t*/"standard coins", /*t*/"{n}% coins"], goods: [/*t*/"no goods", /*t*/"standard goods", /*t*/"{n}% goods"], items: [/*t*/"no items", /*t*/"standard items", /*t*/"{n}% items"] };
  const part = (v, w) => (num(v) === 0 ? t(w[0]) : num(v) === 100 ? t(w[1]) : t(w[2], { n: num(v) }));
  return [part(tr.coins, W.coins), part(tr.goods, W.goods), part(tr.items, W.items)].join("; ");
}

/** Text for the stat block line "Advancement: 4–6 HD (Medium); 7–12 HD (Large)". */
export function advancementText(rows, sizeLabel = (s) => s) {
  return (rows ?? []).filter((r) => num(r.lower)).map((r) => `${num(r.lower)}${num(r.upper) ? `–${num(r.upper)}` : "+"} HD (${sizeLabel(r.size === "no-change" ? "" : r.size)})`).join("; ");
}

/* ---------- Lycanthropes ---------- */
// Monster Manual: a humanoid or giant (the base creature) takes on an animal (the base animal). It adds the animal's
// Hit Dice to its own, gains +2 Wisdom, +2 natural armor, low-light vision, scent, Iron Will and the animal's feats, and
// can take the animal's form or a hybrid form, adding the animal's physical ability modifiers in either.
/** The lycanthropy on a plan (the template entry's), or null. */
export const lycanOf = (c) => (c?.templates ?? []).find((tp) => tp.lycan)?.lycan ?? null;
/** The CR a lycanthrope adds, by its animal's Hit Dice. */
export const lycanCr = (hd) => (num(hd) <= 2 ? 2 : num(hd) <= 5 ? 3 : num(hd) <= 10 ? 4 : num(hd) <= 20 ? 5 : 6);
/** What an animal's score adds to a lycanthrope's in animal and hybrid form: the score −10 or −11 (an even number). */
export const lycanMod = (score) => Math.floor((num(score, 10) - 10) / 2) * 2;
/** A hybrid's claws and bite, by its size. */
export const HYBRID_DICE = { fine: ["1", "1d2"], dim: ["1d2", "1d3"], tiny: ["1d2", "1d3"], sm: ["1d3", "1d4"], med: ["1d4", "1d6"], lg: ["1d6", "1d8"], huge: ["2d4", "2d6"], grg: ["2d6", "2d8"], col: ["2d8", "3d8"] };
export const largerSize = (a, b) => (sizeIndex(a) >= sizeIndex(b) ? a : b);
/** Whether an animal can be a base animal for a creature of this size (within one size category). */
export const lycanSizeOk = (animalSize, baseSize) => Math.abs(sizeIndex(animalSize) - sizeIndex(baseSize)) <= 1;
/** The lycanthropy's effects as a template's, for the summary (Wisdom +2, natural armor +2, CR, level adjustment, DR in its other forms). */
export function lycanFx(l) {
  return { add: { wis: 2 }, set: {}, nac: 2, cr: lycanCr(l?.hd), la: l?.natural ? 3 : 2, sr: "", dr: [`${l?.natural ? 10 : 5}/silver`], er: [] };
}
