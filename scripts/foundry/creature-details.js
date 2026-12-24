/**
 * A&M — the Creature Details list (1.14.4.x): a page of the lists journal ("Axecleft's Treasure Lists", run by Axecleft's
 * Tools 9.77: AxecleftTools.lists), saved with the other lists to the shared library file every world loads.
 *
 * The Creature Builder fills a creature's environment and organization from the SRD (data/creature-srd.json, in English;
 * a translation of those texts in lang/<code>.json is used when there is one). A row here, by the creature's name
 * (English or as the world shows it), replaces them: the GM's own wording, a translation, or a homebrew creature's.
 */
import { MOD } from "./catalog.js";

const A = () => globalThis.AxecleftTools;
export const DETAILS_LIST = { module: MOD, key: "creatureDetails" };

export function registerCreatureDetailsList() {
  const L = A()?.lists;
  if (!L?.registerList) return console.warn("A&M | the Creature Details list needs Axecleft's Tools 9.77 or later; the SRD's details are used.");
  L.registerList({
    ...DETAILS_LIST, page: /*t*/"Creature Details", label: /*t*/"Creature", order: 20,
    // Disabled Entries: "creatures" leaves a creature out of random encounters (SRD or yours)
    scopes: [["creatures", /*t*/"Creatures (random encounters)"]],
    intro: /*t*/"The environment and organization the Creature Builder gives a creature. It fills them from the SRD (in your language when the module's translation has them); a row here, by the creature's name, is used instead: your own wording, a translation, or a homebrew creature's.",
    help: {
      name: /*t*/"the creature's name, in English (Ice Mephit) or as your world shows it.",
      environment: /*t*/"where it lives (Temperate forests, Underground…).",
      organization: /*t*/"how it is met: Solitary, pair, or gang (3–4)…",
    },
    note: /*t*/"An empty cell keeps the SRD's text for that field.",
    example: { name: "Ice Mephit", environment: "Elemental Plane of Air", organization: "Solitary (1), gang (2–4 mephits of mixed types), or mob (5–12 mephits of mixed types)" },
    cols: [["name", /*t*/"Creature"], ["environment", /*t*/"Environment"], ["organization", /*t*/"Organization"]],
  });
}

const norm = (x) => String(x ?? "").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/\([^)]*\)/g, " ").replace(/[^a-z0-9]+/g, " ").trim();

/** The GM's row for a creature, by any of its names (English, as the world shows it), or null. */
export function detailRow(names) {
  let rows = [];
  try { rows = A()?.lists?.customList?.(DETAILS_LIST.module, DETAILS_LIST.key) ?? []; } catch (e) { return null; }
  if (!rows.length) return null;
  const want = new Set([names].flat().filter(Boolean).flatMap((n) => [norm(n), norm(String(n).replace(/^(.*), (.*)$/, "$2 $1"))]));
  return rows.find((r) => want.has(norm(r.name))) ?? null;
}

/** Open the list's page (GM). */
export async function openDetailsPage() {
  const L = A()?.lists;
  if (!L?.openPage) return ui.notifications?.warn(A()?.t?.("The Creature Details list needs Axecleft's Tools 9.77 or later.", null, MOD) ?? "The Creature Details list needs Axecleft's Tools 9.77 or later.");
  return L.openPage(DETAILS_LIST.module, DETAILS_LIST.key);
}
