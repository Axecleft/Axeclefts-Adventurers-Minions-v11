/**
 * A&M — the encounter generator's rules (no Foundry code).
 *
 * Encounter Level, XP and party level by the 3.5 rules: a creature's CR is its EL; each doubling of the opposition adds
 * 2 to the EL (two CR 4 creatures are EL 6, four are EL 8), and creatures of CR below 1 add up as fractions first (two
 * CR 1/2 creatures count as one CR 1). XP follow the DMG's award table: 300 × the character's level for a creature of
 * CR equal to that level, ×1.5 or ×2/3 for each step of CR above or below, shared out among the party.
 *
 * Encounters are built from the creatures' own organization lines ("Solitary, pair, or pack (6–11)",
 * "troupe (1–2 pit fiends, 2–5 horned devils, and 2–5 barbed devils)"), so the groups are the ones the creatures live in.
 */
import { envFits } from "./random-creature.js";

const num = (v, d = 0) => (v === null || v === undefined || v === "" || Number.isNaN(Number(v)) ? d : Number(v));
export const crNum = (v) => (typeof v === "string" && v.includes("/") ? Number(v.split("/")[0]) / Number(v.split("/")[1]) : num(v));
/** "1/2" for 0.5, "8" for 8. */
export function crText(cr) {
  const c = crNum(cr);
  if (c >= 1 || c <= 0) return String(Math.round(c * 100) / 100);
  const d = Math.round(1 / c);
  return Math.abs(1 / d - c) < 0.02 ? `1/${d}` : String(Math.round(c * 100) / 100);
}

/* ---------- Encounter Level ---------- */

/** The EL of creatures [{ cr, count }], unrounded. */
export function elExact(list) {
  let frac = 0, power = 0;
  for (const g of list ?? []) {
    const cr = crNum(g.cr), n = Math.max(0, num(g.count, 1));
    if (!n) continue;
    if (cr < 1) frac += cr * n; else power += n * 2 ** (cr / 2);
  }
  // Fractions make whole CR 1 creatures; what's left over counts as part of one
  const whole = Math.floor(frac + 1e-9), rest = frac - whole;
  power += whole * 2 ** 0.5;
  if (power <= 0) return rest; // fractions only, under CR 1
  power += rest * 2 ** 0.5;
  return 2 * Math.log2(power);
}
/** The EL, rounded as the DMG does (a fractional EL under 1 stays a fraction). */
export const elOf = (list) => { const e = elExact(list); return e < 1 ? Math.round(e * 8) / 8 || 0 : Math.round(e); };

/* ---------- Party level and XP ---------- */

/** Average party level: the average, −1 for three characters or fewer, +1 for six or more (DMG). */
export function partyLevel(levels) {
  const l = (levels ?? []).map((x) => num(x)).filter((x) => x > 0);
  if (!l.length) return 1;
  const avg = Math.round(l.reduce((a, b) => a + b, 0) / l.length);
  return Math.max(1, avg + (l.length <= 3 ? -1 : l.length >= 6 ? 1 : 0));
}

const step = (d) => (d % 2 === 0 ? 2 ** (d / 2) : 1.5 * 2 ** ((d - 1) / 2));
/** XP one creature of a CR is worth to a party of a level (before sharing; DMG Table 2–6). */
export function xpFor(level, cr) {
  const c = crNum(cr);
  if (c <= 0) return 0;
  if (c < 1) return xpFor(level, 1) * c;
  const L = Math.max(3, num(level, 1)), d = Math.round(c) - L;
  if (d <= -8) return 0;
  const xp = 300 * L * (d >= 0 ? step(d) : 1 / step(-d));
  return d < 0 ? Math.min(xp, 300 * c) : xp;
}
/** XP each character gets: [{ level, xp }] for the party's levels, the creatures' XP shared among them. */
export function xpShares(levels, groups) {
  const l = (levels ?? []).map((x) => num(x)).filter((x) => x > 0);
  if (!l.length) return [];
  return l.map((level) => ({ level, xp: Math.round(groups.reduce((s, g) => s + xpFor(level, g.cr) * num(g.count, 1), 0) / l.length) }));
}

/* ---------- Difficulty ---------- */

export const DIFFICULTY = {
  easy: /*t*/"Easy", challenging: /*t*/"Challenging", veryDifficult: /*t*/"Very difficult", overpowering: /*t*/"Overpowering",
};
/** How hard an EL is for a party level (DMG): lower is easy, equal challenging, +1 to +4 very difficult, +5 overpowering. */
export const difficultyOf = (el, apl) => (el < apl ? "easy" : el === apl ? "challenging" : el - apl <= 4 ? "veryDifficult" : "overpowering");
/**
 * A target EL. mode: "mix" (the DMG's spread: 30% easy, 50% challenging, 15% very difficult, 5% overpowering),
 * "easy", "challenging", "veryDifficult", "overpowering", or "el" (exactly opts.el).
 */
export function targetEl(mode, apl, r, el = null) {
  if (mode === "el") return Math.max(1, Math.round(num(el, apl)));
  let m = mode;
  if (!DIFFICULTY[m]) { const x = r(); m = x < 0.3 ? "easy" : x < 0.8 ? "challenging" : x < 0.95 ? "veryDifficult" : "overpowering"; }
  if (m === "easy") return Math.max(1, apl - r.int(1, Math.min(4, Math.max(1, apl - 1))));
  if (m === "challenging") return apl;
  if (m === "veryDifficult") return apl + r.int(1, 4);
  return apl + r.int(5, 6);
}

/* ---------- Organization ---------- */

const RANGE = /^(?:(\d+)\s*d\s*(\d+)(?:\s*\+\s*(\d+))?|(\d+)(?:\s*(?:–|-|to)\s*(\d+))?|an?|one|two|three|four|five|six)\b\s*/i;
const WORDS = { a: 1, an: 1, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6 };
function range(text) {
  const m = String(text).trim().match(RANGE);
  if (!m) return null;
  let min, max;
  if (m[1]) { const n = num(m[1]), d = num(m[2]), p = num(m[3]); min = n + p; max = n * d + p; }
  else if (m[4]) { min = num(m[4]); max = m[5] ? num(m[5]) : min; }
  else { min = max = WORDS[m[0].trim().toLowerCase()] ?? 1; }
  return { min, max, rest: String(text).trim().slice(m[0].length).trim() };
}
/** Split at commas and "or"s that aren't inside brackets. */
function topLevel(text) {
  const out = []; let depth = 0, cur = "";
  const s = String(text);
  for (let i = 0; i < s.length; i++) {
    const ch = s[i];
    if (ch === "(") depth++; else if (ch === ")") depth = Math.max(0, depth - 1);
    if (!depth && (ch === "," || (ch === ";"))) { out.push(cur); cur = ""; continue; }
    if (!depth && /^\sor\s/i.test(s.slice(i, i + 4))) { out.push(cur); cur = ""; i += 3; continue; }
    cur += ch;
  }
  out.push(cur);
  return out.map((x) => x.trim().replace(/^(or|and)\s+/i, "").trim()).filter(Boolean);
}
/** The part of a dragon-style line ("Wyrmling…: solitary or clutch (2-5); adult…: …") for this creature's age. */
function forAge(text, name) {
  const s = String(text ?? "");
  if (!/;/.test(s) || !/:/.test(s)) return s;
  const age = String(name ?? "").split(",").pop().trim().toLowerCase();
  const segs = s.split(";").map((x) => x.trim());
  const hit = segs.find((g) => g.includes(":") && new RegExp(`(^|[\\s,])${age.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}([\\s,:]|$)`, "i").test(g.split(":")[0]));
  return (hit ?? segs[0]).replace(/^[^:]*:/, "").trim();
}

/**
 * The groups an organization line allows: [{ label, min, max, extras: [{ noun, min, max }], notes: [] }].
 * extras are the other creatures with them ("3–6 dire bears", "2–5 offspring"); notes the people they can't be
 * (a "3rd-level sergeant", noncombatants). A creature with no line is solitary.
 */
export function parseOrganization(text, name = "") {
  const s = forAge(text, name);
  const out = [];
  for (const item of topLevel(s)) {
    const m = item.match(/^([^(]*?)\s*(?:\(([^)]*)\))?\s*$/);
    const label = (m?.[1] ?? item).trim(), inner = (m?.[2] ?? "").trim();
    const low = label.toLowerCase();
    if (!label || /^same as|^domesticated|^any$/.test(low)) continue;
    if (!inner) {
      if (/^solitary/.test(low)) out.push({ label, min: 1, max: 1, extras: [], notes: [] });
      else if (/^pair/.test(low)) out.push({ label, min: 2, max: 2, extras: [], notes: [] });
      else { const r = range(label); if (r && !r.rest) out.push({ label, min: r.min, max: r.max, extras: [], notes: [] }); }
      continue;
    }
    // "6–9 plus 35% noncombatants plus 1–3 elders and 3–6 dire bears"; "1–2 pit fiends, 2–5 horned devils, and 2–5 barbed devils"
    const parts = inner.replace(/;.*$/, "").split(/\s+plus\s+|,\s*(?:and\s+)?|\s+and\s+(?=\d|an?\b|one\b|two\b)/i).map((x) => x.trim()).filter(Boolean);
    const opt = { label: label || item, min: 0, max: 0, extras: [], notes: [] };
    let main = false;
    for (const p of parts) {
      if (/%|\bper\b|at least/i.test(p)) { opt.notes.push(p); continue; }
      const r = range(p);
      if (!r) { opt.notes.push(p); continue; }
      const noun = r.rest.replace(/\s+of (mixed|any) (types?|kinds?)$/i, "").trim();
      if (!main && (!noun || /^(swarms?|individuals?|adults?)$/i.test(noun) || nameMatches(noun, name))) { opt.min = r.min; opt.max = r.max; main = true; continue; }
      if (/level|sergeant|leader|adept|cleric|sorcerer|wizard|fighter|warrior|noncombatant|dominated|evil giants/i.test(noun)) { opt.notes.push(p); continue; }
      // "2–5 griffons or 2–8 dire lions", "trolls or ettins": either
      const alts = [{ noun, min: r.min, max: r.max }];
      const ors = noun.split(/\s+or\s+/i);
      if (ors.length > 1) {
        alts.length = 0;
        for (const o of ors) { const q = range(o); alts.push(q && q.rest ? { noun: q.rest, min: q.min, max: q.max } : { noun: o.trim(), min: r.min, max: r.max }); }
      }
      opt.extras.push({ ...alts[0], alts });
    }
    if (!main) {
      // The creature isn't named in its own group ("1 balor, 1 marilith and 2–4 hezrous" for a hezrou): it's one of the extras
      const own = opt.extras.findIndex((x) => nameMatches(x.noun, name));
      if (own >= 0) { const [x] = opt.extras.splice(own, 1); opt.min = x.min; opt.max = x.max; main = true; }
    }
    if (main && opt.max >= 1) out.push(opt);
  }
  return out.length ? out : [{ label: "Solitary", min: 1, max: 1, extras: [], notes: [] }];
}

/* ---------- Naming the extras ---------- */

const singular = (w) => {
  const x = w.toLowerCase();
  if (/(wolves|elves|dwarves)$/.test(x)) return x.replace(/ves$/, "f");
  if (/ies$/.test(x)) return x.replace(/ies$/, "y");
  if (/(ches|shes|sses|xes)$/.test(x)) return x.replace(/es$/, "");
  if (/(men)$/.test(x)) return x.replace(/men$/, "man");
  if (/[^s]s$/.test(x)) return x.replace(/s$/, "");
  return x;
};
const wordsOf = (s) => String(s ?? "").toLowerCase().replace(/[^a-z0-9\s-]/g, " ").split(/[\s-]+/).filter(Boolean);
/** Does a plural noun ("pit fiends", "dire wolves") name this creature ("Pit Fiend", "Wolf, Dire")? */
export function nameMatches(noun, name) {
  const n = wordsOf(noun).map(singular), w = new Set(wordsOf(name).map(singular));
  if (!n.length || !w.size) return false;
  return n.every((x) => w.has(x)) || [...w].join("") === n.join(""); // "hell hounds" → "Hellhound"
}
const AGES = ["wyrmling", "very young", "young", "juvenile", "young adult", "adult", "mature adult", "old", "very old", "ancient", "wyrm", "great wyrm"];
/**
 * The creature an extra noun names, from the pool: the closest name that has all its words ("horned devils" → "Horned
 * Devil (Cornugon)"); a dragon's "offspring" is the same dragon some ages younger.
 */
export function resolveExtra(noun, self, pool, r = Math.random) {
  if (/off-?spring/i.test(noun)) {
    const [kind, age] = String(self.name).split(",").map((x) => x.trim());
    const i = AGES.indexOf(String(age ?? "").toLowerCase());
    if (i < 0) return null;
    const younger = AGES.slice(Math.max(0, i - 6), Math.max(1, i - 2));
    const pick = younger[Math.floor((typeof r === "function" ? r() : Math.random()) * younger.length)];
    return pool.find((c) => c.name.toLowerCase() === `${kind}, ${pick}`.toLowerCase()) ?? null;
  }
  const hits = pool.filter((c) => nameMatches(noun, c.name));
  if (!hits.length) return null;
  // The creature itself ("trolls" → Troll), else any of them ("zombies": one kind of zombie)
  const exact = hits.find((c) => wordsOf(c.name).map(singular).join(" ") === wordsOf(noun).map(singular).join(" "));
  return exact ?? hits[Math.floor((typeof r === "function" ? r() : Math.random()) * hits.length)];
}

/* ---------- Building encounters ---------- */

/** A lycanthrope's other forms ("Werewolf, Wolf Form"): the bestiary has one creature per form; one is enough here. */
const otherForm = (name) => / Form$/.test(name) && !/(Human|Giant) Form$/.test(name);
const fits = (c, o) => !otherForm(c.name) && (!o.type || c.type === o.type) && (!o.climate && !o.terrain ? true : envFits(c.env, o.climate, o.terrain));

/**
 * Suggest encounters.
 * pool: [{ name, uuid, cr, env, org, tr, type, size, source }] (the SRD bestiary's creatures, and the world's NPCs);
 * o = { levels: [party levels], difficulty ("mix"…), el, climate, terrain, type, count (5), keep: [encounters kept] };
 * r = rng(seed). Returns [{ el, target, difficulty, groups: [{ name, uuid, cr, count, main }], label, org, env, tr,
 * notes, xp: [{ level, xp }] }].
 */
export function suggestEncounters(pool, o, r) {
  const apl = partyLevel(o.levels);
  const count = Math.max(1, num(o.count, 5));
  const out = [...(o.keep ?? [])];
  const used = new Set(out.flatMap((e) => e.groups.map((g) => g.name)));
  const cand = pool.filter((c) => crNum(c.cr) > 0 && fits(c, o));
  const orgs = new Map();
  const orgOf = (c) => { if (!orgs.has(c.name)) orgs.set(c.name, parseOrganization(c.org, c.name)); return orgs.get(c.name); };
  for (let tries = 0; out.length < count && tries < count * 4; tries++) {
    const target = targetEl(o.difficulty, apl, r, o.el);
    const found = [];
    for (const tol of [0.5, 1]) {
      for (const c of r.shuffle(cand)) {
        if (crNum(c.cr) > target + tol || used.has(c.name)) continue;
        for (const opt of orgOf(c)) {
          // Who comes with them (counted at the middle of their range for the match, rolled for the encounter)
          const extras = [];
          let ok = true;
          for (const x of opt.extras) {
            const alt = r.shuffle(x.alts ?? [x]).map((a) => ({ a, who: resolveExtra(a.noun, c, pool, r) })).find((y) => y.who);
            if (!alt) { ok = false; break; }
            extras.push({ who: alt.who, min: alt.a.min, max: alt.a.max });
          }
          const notes = [...opt.notes, ...(ok ? [] : opt.extras.map((x) => `${x.min === x.max ? x.min : `${x.min}–${x.max}`} ${x.noun}`))];
          const use = ok ? extras : [];
          for (let n = opt.min; n <= Math.min(opt.max, 30); n++) {
            const groups = [{ c, count: n, main: true }, ...use.map((x) => ({ c: x.who, count: Math.round((x.min + x.max) / 2), main: false, x }))];
            const e = elExact(groups.map((g) => ({ cr: g.c.cr, count: g.count })));
            if (Math.abs(e - target) <= tol) found.push({ c, opt, n, groups, notes, size: n + use.length, gap: Math.abs(e - target) });
          }
        }
        if (found.length >= 120) break;
      }
      if (found.length) break;
    }
    if (!found.length) continue;
    // Favour a close match; mix lone creatures and groups (a horde of 30 is legal, but rarely the best suggestion)
    const gap = Math.min(...found.map((f) => f.gap));
    const best = found.filter((f) => f.gap <= gap + 0.25);
    const lone = out.filter((e) => e.groups.length === 1 && e.groups[0].count === 1).length;
    // Creatures of the terrain asked for before the ones found anywhere ("Any")
    const local = (f) => (!o.climate && !o.terrain) || !/^any\b/i.test(String(f.c.env ?? "").trim()) ? 1 : 0.3;
    const w = best.map((f) => (f.size === 1 ? (lone >= Math.ceil(count / 3) ? 0.15 : 0.6) : 1) / (1 + Math.max(0, f.size - 8) / 3) * (f.groups.length > 1 ? 1.5 : 1) * local(f));
    let x = r() * w.reduce((a, b) => a + b, 0), pick = best[0];
    for (let i = 0; i < best.length; i++) { x -= w[i]; if (x <= 0) { pick = best[i]; break; } }
    // Roll the extras within their ranges, keeping the EL
    const groups = pick.groups.map((g) => ({ name: g.c.name, uuid: g.c.uuid, cr: g.c.cr, count: g.count, main: g.main, source: g.c.source, img: g.c.img }));
    for (let i = 1; i < groups.length; i++) {
      const xg = pick.groups[i].x; if (!xg) continue;
      const roll = r.int(xg.min, xg.max), before = elOf(groups);
      const old = groups[i].count; groups[i].count = roll;
      if (elOf(groups) !== before) groups[i].count = old;
    }
    const el = elOf(groups);
    used.add(pick.c.name);
    out.push({
      key: `${pick.c.name}|${pick.n}|${r.int(0, 1e9)}`, target, el, apl, difficulty: difficultyOf(el, apl), groups,
      label: pick.opt.label, org: forAge(pick.c.org, pick.c.name), env: pick.c.env, tr: pick.c.tr, trText: pick.c.trText,
      type: pick.c.type, notes: pick.notes, xp: xpShares(o.levels, groups),
    });
  }
  return out;
}
