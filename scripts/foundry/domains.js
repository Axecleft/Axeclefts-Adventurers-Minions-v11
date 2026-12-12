/**
 * A&M — the Domains list (1.14.4.0): the GM's own cleric domains, a page of the lists journal ("Axecleft's Treasure
 * Lists", run by Axecleft's Tools 9.77: AxecleftTools.lists), saved with the other lists to the shared library file
 * every world loads. No built-in rows: the SRD domains come from D35E's compendium.
 */
import { DOMAIN_LIST, normalizeDomain, customDomainEntries } from "../core/domains.js";

const A = () => globalThis.AxecleftTools;
const ORD = [/*t*/"1st", /*t*/"2nd", /*t*/"3rd", /*t*/"4th", /*t*/"5th", /*t*/"6th", /*t*/"7th", /*t*/"8th", /*t*/"9th"];

export function registerDomainList() {
  const L = A()?.lists;
  if (!L?.registerList) return console.warn("A&M | the Domains list needs Axecleft's Tools 9.77 or later.");
  L.registerList({
    ...DOMAIN_LIST, page: /*t*/"Domains", label: /*t*/"Domain", order: 11,
    intro: /*t*/"Your own cleric domains, for gods of your setting or material outside the SRD. They are offered in the character builder with the domains of D35E's Spell Schools and Domains compendium, and a deity on the Deities page can list them. A row with the same name as a compendium domain replaces it. On the character, A&M adds the domain as a D35E domain feat: its spells go in the domain slots, and its granted power is written in its description (D35E doesn't automate granted powers).",
    help: {
      name: /*t*/"the domain's name, without the word Domain (Storm).",
      alignment: /*t*/"optional: Good, Evil, Law or Chaos for an alignment domain, which only a cleric of that alignment can take (SRD).",
      power: /*t*/"its granted power, as the cleric's description shows it.",
      s1: /*t*/"1st to 9th: its domain spell of each level, by name as in your spell compendiums (two spells: separated by a comma). A name A&M can't find is listed but not added.",
    },
    note: /*t*/"A character builder window already open shows a change after Reload.",
    example: { name: "Storm", alignment: "", power: "You gain electricity resistance 5.", s1: "Obscuring Mist", s2: "Gust of Wind", s3: "Call Lightning", s4: "Sleet Storm", s5: "Ice Storm", s6: "Chain Lightning", s7: "Control Weather", s8: "Whirlwind", s9: "Storm of Vengeance" },
    cols: [["name", /*t*/"Domain"],
      ["alignment", /*t*/"Alignment", { type: "select", options: [["", /*t*/"None"], ["good", /*t*/"Good"], ["evil", /*t*/"Evil"], ["law", /*t*/"Law"], ["chaos", /*t*/"Chaos"]], value: "" }],
      ["power", /*t*/"Granted Power"],
      ...ORD.map((o, i) => [`s${i + 1}`, o])],
    normalize: normalizeDomain,
    format: (f, r) => (f === "alignment" ? (r.alignment ? r.alignment[0].toUpperCase() + r.alignment.slice(1) : "") : undefined),
    builtin: () => [],
  });
}

/** The GM's domains as catalog entries. */
export function loadCustomDomains(label = (n) => n) {
  try {
    const L = A()?.lists;
    return L?.customList ? customDomainEntries(L.customList(DOMAIN_LIST.module, DOMAIN_LIST.key), label) : [];
  } catch (err) {
    console.warn("A&M | custom domains", err);
    return [];
  }
}
