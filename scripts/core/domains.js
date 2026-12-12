/**
 * A&M — custom domains (1.14.4.0). The GM's own domains (any setting's, SRD or not) on the "Domains" page of the lists
 * journal (Axecleft's Tools: AxecleftTools.lists), saved with the other lists to the shared library every world loads.
 * The SRD domains come from D35E's Spell Schools and Domains compendium (and any domain item in the world or a
 * compendium); a row here with the same name as one of those replaces it.
 *
 * A row: { name, alignment: "" | "good" | "evil" | "law" | "chaos", power: "granted power text", s1 … s9: spell names }.
 * As a catalog entry it works like a domain item: { uuid: "custom-domain:<key>", isDomain, key, spells: [{ level, name }] },
 * and the builder puts it on the actor as a D35E domain feat (its spells listed, its granted power in the description).
 * Pure JavaScript (no Foundry calls).
 */
export const DOMAIN_LIST = { module: "axeclefts-adventurers-minions", key: "domains" };
export const CUSTOM = "custom-domain:";
export const ALIGN_DOMAINS = ["good", "evil", "law", "chaos"];

/** "Fire Domain" → "fire" (D35E's domain key style: lower case, no "Domain"). */
export const domainKey = (name) => String(name ?? "").replace(/\s*domain\s*$/i, "").trim().toLowerCase().replace(/\s+/g, "-");

/** A row of the Domains list, cleaned up. */
export function normalizeDomain(r) {
  const name = String(r?.name ?? "").replace(/\s*domain\s*$/i, "").trim();
  const a = String(r?.alignment ?? "").trim().toLowerCase();
  const alignment = ALIGN_DOMAINS.find((x) => x === a || (a.length >= 3 && x.startsWith(a)) || ({ lawful: "law", chaotic: "chaos", bien: "good", bon: "good", mal: "evil", mauvais: "evil", loi: "law", loyal: "law", chaotique: "chaos" })[a] === x) ?? "";
  const out = { name, alignment, power: String(r?.power ?? "").trim() };
  for (let i = 1; i <= 9; i++) out[`s${i}`] = String(r?.[`s${i}`] ?? "").trim();
  return out;
}

/** A row's spells: [{ level, name }] (a cell may hold two spells: "Bless, Protection from Evil"). */
export function rowSpells(r) {
  const out = [];
  for (let i = 1; i <= 9; i++) for (const n of String(r?.[`s${i}`] ?? "").split(/\s*[;,]\s*/)) if (n.trim()) out.push({ level: i, name: n.trim() });
  return out;
}

/** The rows as catalog entries (domains), with the label that says they are the GM's. */
export function customDomainEntries(rows, label = (n) => n) {
  return (rows ?? []).map(normalizeDomain).filter((r) => r.name).map((r) => ({
    uuid: `${CUSTOM}${domainKey(r.name)}`, name: label(r.name), label: label(r.name), en: r.name, source: "custom",
    isDomain: true, custom: true, key: domainKey(r.name), alignment: r.alignment, power: r.power, spells: rowSpells(r),
  }));
}

/** Put the GM's domains in the catalog's specs (a Map uuid → entry): one with the name of a domain found there replaces it. */
export function mergeCustomDomains(specs, entries) {
  for (const [u, e] of [...specs]) if (e.custom) specs.delete(u);
  const keys = new Set(entries.map((e) => e.key));
  const names = new Set(entries.map((e) => e.en.toLowerCase()));
  const replaced = [];
  for (const [u, e] of [...specs]) {
    if (!e.isDomain || e.arcane) continue;
    if (keys.has(e.key) || names.has(String(e.en ?? "").replace(/\s*domain\s*$/i, "").trim().toLowerCase())) { specs.delete(u); replaced.push(u); }
  }
  for (const e of entries) specs.set(e.uuid, e);
  return replaced;
}
