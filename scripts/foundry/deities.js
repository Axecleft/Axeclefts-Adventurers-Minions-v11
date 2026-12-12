/**
 * A&M — the Deities list (1.14.4.0): a page of the lists journal ("Axecleft's Treasure Lists", run by Axecleft's
 * Tools 9.77: AxecleftTools.lists), saved with the other lists to the shared library file every world loads.
 * Built-in rows: the module's example pantheon (core/deities.js). The GM adds gods there (any setting's) and switches
 * built-in ones off on the "Disabled Entries (Axecleft's Adventurers and Minions)" page.
 */
import { DEITIES, DEITY_LIST, normalizeDeity } from "../core/deities.js";
import * as R from "../core/rules.js";

const A = () => globalThis.AxecleftTools;
const ALIGN_WORDS = { lg: /*t*/"Lawful Good", ng: /*t*/"Neutral Good", cg: /*t*/"Chaotic Good", ln: /*t*/"Lawful Neutral", tn: /*t*/"Neutral",
  cn: /*t*/"Chaotic Neutral", le: /*t*/"Lawful Evil", ne: /*t*/"Neutral Evil", ce: /*t*/"Chaotic Evil" };
const SHORT = { tn: "N" };

export function registerDeityList() {
  const L = A()?.lists;
  if (!L?.registerList) return console.warn("A&M | the Deities list needs Axecleft's Tools 9.77 or later; the built-in deities are used.");
  L.registerList({
    ...DEITY_LIST, page: /*t*/"Deities", label: /*t*/"Deity", order: 10,
    intro: /*t*/"The gods characters can serve. In the character builder, choosing a deity offers a cleric only that deity's domains and the alignments within one step of the deity's (SRD). The SRD names no gods, so the built-in ones are this module's own examples: add the gods of your own setting here.",
    help: {
      name: /*t*/"the deity's name, as players will type it in the Deity field.",
      title: /*t*/"optional: an epithet (the Dawnmother).",
      alignment: /*t*/"LG, NG, CG, LN, N, CN, LE, NE or CE (or the words: Lawful Good…).",
      domains: /*t*/"the domains its clerics choose from, separated by commas (Good, Healing, Sun): a domain of your compendiums or of the Domains page.",
      weapon: /*t*/"optional: its favored weapon (the War domain gives proficiency and Weapon Focus with it).",
      portfolio: /*t*/"optional: what it is the god of.",
      symbol: /*t*/"optional: its holy symbol.",
    },
    note: /*t*/"To stop offering a built-in deity, add it to the Disabled Entries page of this module. A row here with the same name as a built-in deity replaces it.",
    example: { name: "Hrothgar", title: "the Forge Father", alignment: "lg", domains: ["Earth", "Good", "Law", "Protection"], weapon: "Warhammer", portfolio: "Smiths, miners, stone and steel", symbol: "A hammer on an anvil" },
    cols: [["name", /*t*/"Deity"], ["title", /*t*/"Title"],
      ["alignment", /*t*/"Alignment", { type: "select", options: R.ALIGNMENTS.map((a) => [a, ALIGN_WORDS[a]]), value: "tn" }],
      ["domains", /*t*/"Domains", { type: "text", placeholder: /*t*/"Good, Healing, Sun" }],
      ["weapon", /*t*/"Favored Weapon"], ["portfolio", /*t*/"Portfolio"], ["symbol", /*t*/"Holy Symbol"]],
    normalize: normalizeDeity,
    format: (f, r) => (f === "alignment" ? (r.alignment ? (SHORT[r.alignment] ?? r.alignment.toUpperCase()) : "") : f === "domains" ? (r.domains ?? []).join(", ") : undefined),
    builtin: () => DEITIES.map((d) => ({ ...d })),
    names: () => DEITIES.map((d) => d.name),
  });
}

/** The deities to offer: the built-in ones (minus those switched off) and the GM's own. */
export function loadDeities() {
  try {
    const L = A()?.lists;
    const rows = L?.customList ? L.customList(DEITY_LIST.module, DEITY_LIST.key) : DEITIES;
    return (rows ?? []).map((r) => ({ ...normalizeDeity(r), source: r.source ?? "builtin" })).filter((d) => d.name).sort((a, b) => a.name.localeCompare(b.name));
  } catch (err) {
    console.warn("A&M | deities", err);
    return DEITIES.map(normalizeDeity);
  }
}
