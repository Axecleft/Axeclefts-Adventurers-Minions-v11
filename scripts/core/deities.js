/**
 * A&M — deities (1.14.4.0). The SRD names no gods (the Player's Handbook pantheon is not Open Game Content), so the
 * built-in deities are the module's own examples. GMs add their own (any setting's, at their table) on the "Deities"
 * page of the lists journal (Axecleft's Tools: AxecleftTools.lists), and switch built-in ones off on its
 * Disabled Entries page.
 *
 * A deity: { name, title, alignment: "ng", domains: ["Good", "Healing", …], weapon: "Heavy Mace", portfolio, symbol }.
 * SRD (Cleric): a cleric chooses two of its deity's domains, and its alignment must be within one step of the deity's
 * (one step on either axis, not both); a cleric may be neutral only if its deity is neutral. A cleric devoted to a cause
 * or an ideal, not a god, chooses any two domains that fit it.
 * Pure JavaScript (no Foundry calls).
 */
import * as R from "./rules.js";

export const DEITY_LIST = { module: "axeclefts-adventurers-minions", key: "deities" };

/** The built-in example pantheon: nine gods, one of each alignment, among them every SRD domain. */
export const DEITIES = [
  { name: "Solanthe", title: "the Dawnmother", alignment: "ng", domains: ["Good", "Healing", "Protection", "Sun"], weapon: "Heavy Mace", portfolio: "The sun, healing, mercy, new beginnings", symbol: "A golden sunburst rising over an open hand" },
  { name: "Kardath", title: "the Iron Judge", alignment: "lg", domains: ["Good", "Law", "Strength", "War"], weapon: "Longsword", portfolio: "Justice, honorable war, oaths, courage", symbol: "An upright longsword between the pans of a balance" },
  { name: "Ysra", title: "the Windrunner", alignment: "cg", domains: ["Air", "Chaos", "Good", "Luck", "Travel"], weapon: "Longbow", portfolio: "Freedom, wind, wanderers, good fortune", symbol: "A silver feather on a blue field" },
  { name: "Orrimel", title: "the Keeper of Secrets", alignment: "ln", domains: ["Knowledge", "Law", "Magic", "Protection"], weapon: "Quarterstaff", portfolio: "Knowledge, magic, records, the order of things", symbol: "A closed book bound with a key" },
  { name: "Thessaly", title: "the Green Mother", alignment: "tn", domains: ["Animal", "Earth", "Plant", "Water"], weapon: "Sickle", portfolio: "Nature, the seasons, beasts, rivers and growing things", symbol: "An oak leaf in a ring of water" },
  { name: "Lirr", title: "the Laughing Mask", alignment: "cn", domains: ["Chaos", "Luck", "Travel", "Trickery"], weapon: "Rapier", portfolio: "Tricksters, rogues, chance, change", symbol: "A half-smiling, half-weeping mask" },
  { name: "Mordrakh", title: "the Ashen King", alignment: "le", domains: ["Death", "Evil", "Law", "Destruction"], weapon: "Scythe", portfolio: "Tyranny, death, undeath, cold ambition", symbol: "A black crown on a skull" },
  { name: "Sythra", title: "the Whisper in the Dark", alignment: "ne", domains: ["Death", "Evil", "Knowledge", "Trickery"], weapon: "Dagger", portfolio: "Murder, secrets, poison, betrayal", symbol: "A closed eye weeping a black tear" },
  { name: "Karzoth", title: "the Red Ruin", alignment: "ce", domains: ["Chaos", "Destruction", "Evil", "Fire", "War"], weapon: "Greataxe", portfolio: "Slaughter, fire, ruin, rage", symbol: "A burning axe over a broken shield" },
];

/** "LG", "lawful good", "Neutral", "N", "tn"… → a D35E alignment key, or "". */
export function alignmentKey(v) {
  const s = String(v ?? "").trim().toLowerCase().replace(/[^a-z ]/g, " ").replace(/\s+/g, " ").trim();
  if (!s) return "";
  if (R.ALIGNMENTS.includes(s)) return s;
  if (s === "n" || s === "neutral" || s === "true neutral" || s === "neutral neutral") return "tn";
  const lc = s.includes("lawful") ? "l" : s.includes("chaotic") ? "c" : null;
  const ge = s.includes("good") ? "g" : s.includes("evil") ? "e" : null;
  if (lc || ge) return `${lc ?? "n"}${ge ?? "n"}`.replace(/^nn$/, "tn");
  if (/^[lnc][gne]$/.test(s)) return s === "nn" ? "tn" : s;
  return "";
}
/** Its domains as a list of names ("Fire", not "Fire Domain"). */
export const domainNames = (v) => [...new Set((Array.isArray(v) ? v : String(v ?? "").split(/[,;/]/))
  .map((x) => String(x).replace(/\s*domain\s*$/i, "").trim()).filter(Boolean))];

/** A row of the Deities list, cleaned up. */
export function normalizeDeity(r) {
  return {
    name: String(r?.name ?? "").trim(), title: String(r?.title ?? "").trim(), alignment: alignmentKey(r?.alignment),
    domains: domainNames(r?.domains), weapon: String(r?.weapon ?? "").trim(), portfolio: String(r?.portfolio ?? "").trim(),
    symbol: String(r?.symbol ?? "").trim(),
  };
}

/** The deity of a name (the plan's Deity field), or null. */
export function findDeity(deities, name) {
  const n = String(name ?? "").trim().toLowerCase();
  if (!n) return null;
  return (deities ?? []).find((d) => d.name.toLowerCase() === n || `${d.name} ${d.title}`.trim().toLowerCase() === n
    || `${d.name}, ${d.title}`.toLowerCase() === n) ?? null;
}

const AXIS = { l: 0, n: 1, c: 2 }, AXIS2 = { g: 0, n: 1, e: 2 };
const parts = (a) => { const k = a === "tn" ? "nn" : a; return [AXIS[k[0]], AXIS2[k[1]]]; };
/** SRD: can a cleric of this alignment serve this deity? (No deity, or a deity with no alignment: yes.) */
export function clericAlignmentOk(deity, alignment) {
  const da = deity?.alignment, ca = String(alignment ?? "");
  if (!da || !R.ALIGNMENTS.includes(ca)) return true;
  if (ca === "tn" && da !== "tn") return false; // a cleric may be neutral only if its deity is
  const [a1, b1] = parts(da), [a2, b2] = parts(ca);
  return Math.abs(a1 - a2) + Math.abs(b1 - b2) <= 1;
}
/** The alignments a cleric of this deity may have. */
export const clericAlignments = (deity) => R.ALIGNMENTS.filter((a) => clericAlignmentOk(deity, a));

/** Does a domain (a catalog entry: { key, en }) belong to the deity? A deity with no domains listed allows any. */
export function deityHasDomain(deity, spec) {
  if (!deity?.domains?.length) return true;
  const names = new Set(deity.domains.map((d) => d.toLowerCase()));
  const en = String(spec?.en ?? spec?.name ?? "").replace(/\s*domain\s*$/i, "").trim().toLowerCase();
  return names.has(String(spec?.key ?? "").toLowerCase()) || names.has(en);
}

/** The deity's line for the builder: "Solanthe, the Dawnmother (NG) · Domains: … · Favored weapon: …". */
export function deitySummary(deity, { t = (s, d) => (d ? String(s).replace(/\{(\w+)\}/g, (m, k) => d[k] ?? m) : s), alignLabel = (a) => a.toUpperCase() } = {}) {
  if (!deity) return "";
  const head = deity.title ? `${deity.name}, ${deity.title}` : deity.name;
  const bits = [deity.alignment ? `${head} (${alignLabel(deity.alignment)})` : head];
  if (deity.domains?.length) bits.push(t("Domains: {list}", { list: deity.domains.join(", ") }));
  if (deity.weapon) bits.push(t("Favored weapon: {weapon}", { weapon: deity.weapon }));
  return bits.join(" · ");
}

/** A random deity a cleric of this alignment can serve, favouring ones with the profile's favourite domains. */
export function pickDeity(deities, alignment, favDomains, rng) {
  const ok = (deities ?? []).filter((d) => clericAlignmentOk(d, alignment) && d.domains?.length >= 2);
  if (!ok.length) return null;
  const fav = new Set((favDomains ?? []).map((x) => String(x).toLowerCase()));
  const score = (d) => d.domains.filter((x) => fav.has(x.toLowerCase())).length;
  const best = Math.max(...ok.map(score));
  const pool = best > 0 && rng() < 0.75 ? ok.filter((d) => score(d) === best) : ok;
  return pool[Math.floor(rng() * pool.length)];
}
