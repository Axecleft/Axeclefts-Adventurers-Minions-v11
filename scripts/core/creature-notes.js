/**
 * A&M — the Creature Builder's notes: an SRD-style "Combat" section for a creature's notes (D35E's details.notes),
 * describing its special attacks, special qualities, spell-like abilities, defenses and senses.
 *
 * Pure: the Foundry side gathers the creature's items and numbers; this only writes the HTML. The section is wrapped
 * in <div class="aam-creature-notes"> so the builder can replace its own section and leave the rest of the notes alone.
 */
import { ENERGY_LABEL, DR_LABEL } from "./creature.js";

export const NOTES_CLASS = "aam-creature-notes";
// (The section holds no other <div>: descriptions lose theirs)
const SECTION = new RegExp(`<div[^>]*class="[^"]*${NOTES_CLASS}[^"]*"[^>]*>[\\s\\S]*?</div>`, "i");

const esc = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
const num = (v, d = 0) => (v === null || v === undefined || v === "" || Number.isNaN(Number(v)) ? d : Number(v));
/** Plain text of some HTML (for name checks). */
export const plain = (html) => String(html ?? "").replace(/<[^>]+>/g, " ").replace(/&nbsp;/g, " ").replace(/&[a-z]+;/g, " ").replace(/\s+/g, " ").trim();

/** "This ability was imported automatically…" and the like, and the bestiary's wrappers, off a description. */
export function cleanDescription(html) {
  let h = String(html ?? "");
  h = h.replace(/<p>\s*(<(em|i)>)?\s*This ability (was imported automatically|is implemented as an attack)[\s\S]*?<\/p>/gi, "");
  h = h.replace(/^\s*(<p>)?\s*This ability (was imported automatically|is implemented as an attack)[^.<]*\.\s*/i, "$1");
  h = h.replace(/<\/?(div|section)\b[^>]*>/gi, "");
  h = h.replace(/<p>\s*<(strong|b)>\s*Usage\s*<\/\1>[\s\S]*?<\/p>/gi, ""); // D35E's notes on using its item, not the rules
  h = h.replace(/@LinkedDescription\[[^\]]*\]/g, "");
  h = h.replace(/@(UUID|Compendium)\[[^\]]*\]\{([^}]*)\}/g, "$2").replace(/@(UUID|Compendium)\[([^\]]*)\]/g, (_, __, r) => r.split(".").pop());
  h = h.replace(/<p>\s*(&nbsp;)?\s*<\/p>/gi, "").trim();
  return h;
}

/** The SRD's usual tag for well-known abilities, when the item doesn't say (D35E's attack items have none). */
const USUAL_TAG = [[/^breath weapon/, "Su"], [/^(poison|rake|rend|pounce|improved grab|constrict|trample|swallow whole|scent|powerful charge|ferocity|stench|web|trip|blood drain|engulf|frightful presence|stonecunning|keen sight)\b/, "Ex"],
  [/^(gaze|petrifying gaze|energy drain|create spawn|alternate form|change shape|curse of lycanthropy|damage reduction|telepathy|tongues)\b/, "Su"], [/^spell-like/, "Sp"]];
export const usualTag = (name) => USUAL_TAG.find(([re]) => re.test(String(name).toLowerCase()))?.[1] ?? "";

/** One entry: "<p><strong>Name (Su):</strong> text…</p>", the name run into the first paragraph as the SRD prints it. */
function entry(name, tag, html, extra = "") {
  const head = `<strong>${esc(name)}${tag ? ` (${esc(tag)})` : ""}:</strong> `;
  let body = cleanDescription(html);
  // A first paragraph that only repeats the name (D35E's racial abilities)
  body = body.replace(/^\s*<p[^>]*>([\s\S]*?)<\/p>\s*/i, (m, inner) => (plain(inner).toLowerCase() === String(name).toLowerCase() ? "" : m));
  if (!plain(body)) body = "";
  if (!body) return `<p>${head}${extra || ""}</p>`;
  const out = /^<p[^>]*>/i.test(body) ? body.replace(/^<p([^>]*)>/i, `<p$1>${head}`) : `<p>${head}${body}</p>`;
  return extra ? `${out}<p>${extra}</p>` : out;
}

/**
 * The notes section's HTML.
 * n = {
 *   name, heading,                                 the creature's name; the section's heading (Combat)
 *   attacks: [{ name, type, html, stats }],        special attacks (type: "Ex"/"Su"/"Sp"/""; stats: this creature's numbers, plain text)
 *   qualities: [{ name, type, html, stats }],      special qualities
 *   sla: { cl, groups: [{ uses, names }] },        spell-like abilities (uses: 0 = at will)
 *   defenses: { dr, er, sr, fortification, fastHealing, regeneration, ci: [labels] },
 *   senses: { darkvision, lowLight, blindsight, tremorsense, truesight },
 *   skip: Set of lower-case names already described elsewhere in the notes,
 * }, t = translate.
 */
export function notesHTML(n, t = (s, d) => (d ? String(s).replace(/\{(\w+)\}/g, (_, k) => d[k] ?? "") : s)) {
  const skip = n.skip ?? new Set();
  const has = (name) => skip.has(String(name).toLowerCase()) || [...skip].some((s) => String(name).toLowerCase().startsWith(s + " ") || s.startsWith(String(name).toLowerCase() + " ("));
  const named = new Set();
  const out = [];
  // "Darkvision" and "Darkvision (60 ft.)" are the same ability
  const base = (x) => String(x).toLowerCase().replace(/\s*\(.*$/, "").replace(/\s+\d.*$/, "").trim();
  const add = (name, tag, html, extra) => { const k = base(name); if (has(name) || named.has(k)) return; named.add(k); out.push(entry(name, tag || usualTag(name), html, extra)); };
  const statLine = (s) => (s ? `<em>${esc(t("This creature:"))}</em> ${esc(s)}` : "");

  for (const a of n.attacks ?? []) add(a.name, a.type, a.html, statLine(a.stats));
  // Spell-like abilities, as the SRD lists them
  const groups = (n.sla?.groups ?? []).filter((g) => g.names?.length);
  if (groups.length && !has(t("Spell-Like Abilities"))) {
    const list = groups.map((g) => `${g.uses ? t("{n}/day", { n: g.uses }) : t("At will")}&mdash;${g.names.map(esc).join(", ")}`).join("; ");
    out.push(`<p><strong>${esc(t("Spell-Like Abilities"))}:</strong> ${list}. ${esc(t("Caster level {cl}. The save DCs are Charisma-based.", { cl: n.sla.cl }))}</p>`);
    named.add(base(t("Spell-Like Abilities")));
  }
  // Defenses
  const d = n.defenses ?? {};
  for (const r of d.dr ?? []) {
    if (!num(r.value)) continue;
    const any = !r.type || r.type === "any";
    const by = any ? "—" : t(DR_LABEL[r.type] ?? r.type);
    add(t("Damage Reduction"), "Ex", "", esc(any
      ? t("{name} ignores the first {v} points of damage from each weapon or natural attack (damage reduction {v}/—).", { name: n.name, v: r.value })
      : t("{name} ignores the first {v} points of damage from each weapon or natural attack, unless the weapon is {by} (damage reduction {v}/{by}).", { name: n.name, v: r.value, by })));
  }
  for (const x of d.er ?? []) {
    if (!x.type) continue;
    const en = t(ENERGY_LABEL[x.type] ?? String(x.type).replace(/^energy-/, ""));
    const low = en.toLowerCase();
    if (x.immune) add(t("Immunity to {energy}", { energy: low }), "Ex", "", esc(t("{name} takes no {energy} damage.", { name: n.name, energy: low })));
    else if (x.vulnerable) add(t("Vulnerability to {energy}", { energy: low }), "Ex", "", esc(t("{name} takes half again as much (+50%) {energy} damage, whether or not a save is allowed.", { name: n.name, energy: low })));
    else if (num(x.value)) add(t("Resistance to {energy} {v}", { energy: low, v: x.value }), "Ex", "", esc(t("{name} ignores the first {v} points of {energy} damage each time it takes {energy} damage.", { name: n.name, v: x.value, energy: low })));
  }
  if (d.ci?.length) add(t("Immunities"), "Ex", "", esc(t("{name} is immune to {list}.", { name: n.name, list: d.ci.join(", ") })));
  if (num(d.sr)) add(t("Spell Resistance"), "Ex", "", esc(t("A spell or spell-like ability that targets {name} must overcome SR {v} (a caster level check, 1d20 + caster level) to affect it.", { name: n.name, v: d.sr })));
  if (num(d.fortification)) add(t("Fortification"), "Ex", "", esc(t("When {name} takes a critical hit or a sneak attack, there is a {v}% chance that it is negated and damage is rolled normally.", { name: n.name, v: d.fortification })));
  if (num(d.fastHealing)) add(t("Fast Healing"), "Ex", "", esc(t("{name} regains {v} hit points at the beginning of each of its turns. Fast healing does not restore hit points lost from starvation, thirst or suffocation, nor regrow lost body parts.", { name: n.name, v: d.fastHealing })));
  if (String(d.regeneration ?? "").trim() && String(d.regeneration) !== "0") {
    const [v, by] = String(d.regeneration).split("/").map((s) => s.trim());
    add(t("Regeneration"), "Ex", "", esc(by
      ? t("{name} heals {v} points of damage each round. Damage dealt to it is nonlethal, except damage from {by}, which is dealt normally.", { name: n.name, v, by })
      : t("{name} heals {v} points of damage each round. Damage dealt to it is nonlethal.", { name: n.name, v })));
  }
  // Senses: the SRD's wording (D35E's own items for them say how to set them up, not what they do)
  const s = n.senses ?? {};
  const range = (name, v) => num(v) || num(String(name).match(/(\d+)\s*(ft|feet)/i)?.[1]) || 60;
  const SENSE = {
    blindsight: [t("Blindsight"), "Ex", (nm) => t("{name} perceives its surroundings without seeing, out to {v} feet; invisibility and darkness don't hinder it there.", { name: n.name, v: range(nm, s.blindsight) })],
    tremorsense: [t("Tremorsense"), "Ex", (nm) => t("{name} automatically senses the location of anything within {v} feet that is in contact with the ground.", { name: n.name, v: range(nm, s.tremorsense) })],
    "true seeing": [t("True Seeing"), "Su", (nm) => t("{name} sees all things as they actually are, out to {v} feet: through normal and magical darkness, illusions and invisibility.", { name: n.name, v: range(nm, s.truesight) })],
    darkvision: [t("Darkvision"), "Ex", (nm) => t("{name} sees in total darkness out to {v} feet, in black and white only.", { name: n.name, v: range(nm, s.darkvision) })],
    "low-light vision": [t("Low-Light Vision"), "Ex", () => t("{name} sees twice as far as a human in starlight, moonlight, torchlight and similar dim light.", { name: n.name })],
  };
  const senseOf = (name) => Object.entries(SENSE).find(([k, v]) => base(name) === k || base(name) === base(v[0]))?.[1];
  for (const q of n.qualities ?? []) {
    const sn = senseOf(q.name);
    if (sn && !plain(cleanDescription(q.html)).replace(new RegExp(`^${String(q.name).replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}`, "i"), "").trim()) add(q.name, q.type || sn[1], "", esc(sn[2](q.name)));
    else add(q.name, q.type, q.html, statLine(q.stats));
  }
  // Senses the creature has without an ability saying so
  if (num(s.blindsight)) add(SENSE.blindsight[0], "Ex", "", esc(SENSE.blindsight[2]("")));
  if (num(s.tremorsense)) add(SENSE.tremorsense[0], "Ex", "", esc(SENSE.tremorsense[2]("")));
  if (num(s.truesight)) add(SENSE["true seeing"][0], "Su", "", esc(SENSE["true seeing"][2]("")));
  if (num(s.darkvision)) add(SENSE.darkvision[0], "Ex", "", esc(SENSE.darkvision[2]("")));
  if (s.lowLight) add(SENSE["low-light vision"][0], "Ex", "", esc(SENSE["low-light vision"][2]("")));

  if (!out.length) return "";
  return `<div class="${NOTES_CLASS}"><h3>${esc(n.heading || t("Combat"))}</h3>${out.join("")}</div>`;
}

/**
 * Notes with the builder's section put in: replacing its earlier section (when it is there as the builder wrote it,
 * or still marked as the builder's), or added at the end. Null when the notes shouldn't be touched.
 * prev: the section as the builder last wrote it (kept on the actor), to find it after an editor has reformatted it.
 */
export function mergeNotes(notes, section, prev = "") {
  const cur = String(notes ?? "");
  const at = findSection(cur, prev);
  if (at) return at.mine ? cur.slice(0, at.start) + section + cur.slice(at.end) : null;
  if (prev) return null; // the section was taken out: leave the notes as they are
  if (!section) return null;
  return cur.trim() ? `${cur}\n${section}` : section;
}

/** Words only, for comparing text the notes editor may have reformatted (tags, entities, spacing). */
const words = (html) => plain(String(html ?? "").replace(/&[a-z#0-9]+;/gi, " ")).toLowerCase().replace(/[^\p{L}\p{N}]+/gu, "");
/** Top-level blocks of some HTML: [{ start, end, text }]. */
function blocks(html) {
  const out = [], re = /<(p|h[1-6]|ul|ol|blockquote|pre|table|section|div)\b[^>]*>[\s\S]*?<\/\1>/gi;
  let m; while ((m = re.exec(html))) out.push({ start: m.index, end: m.index + m[0].length, text: words(m[0]) });
  return out;
}
/**
 * Where the builder's section is in the notes: { start, end, mine } (mine: its words are still the builder's), or null.
 * Found by its marker, or, after Foundry's editor has dropped the marker and the heading tag, by its paragraphs' words.
 */
function findSection(cur, prev) {
  if (prev && cur.includes(prev)) return { start: cur.indexOf(prev), end: cur.indexOf(prev) + prev.length, mine: true };
  const m = SECTION.exec(cur);
  if (m) return { start: m.index, end: m.index + m[0].length, mine: !prev || words(m[0]) === words(prev) };
  if (!prev) return null;
  const want = blocks(prev.replace(/^\s*<div[^>]*>/i, "").replace(/<\/div>\s*$/i, "")).map((b) => b.text).filter(Boolean);
  const have = blocks(cur).filter((b) => b.text);
  if (!want.length) return null;
  for (let i = 0; i + want.length <= have.length; i++) {
    if (want.every((w, j) => have[i + j].text === w)) return { start: have[i].start, end: have[i + want.length - 1].end, mine: true };
  }
  return null;
}

/** The notes without the builder's section. */
export function outside(notes, prev = "") {
  const cur = String(notes ?? "");
  const at = findSection(cur, prev);
  return at ? cur.slice(0, at.start) + cur.slice(at.end) : cur;
}

/** Lower-case names of abilities the notes already describe, outside the builder's section (the bestiary's write-up). */
export function describedNames(notes, prev = "", names = []) {
  const text = plain(outside(notes, prev)).toLowerCase();
  const set = new Set();
  for (const n of names) {
    const k = String(n).toLowerCase(), base = k.replace(/\s*\(.*\)\s*$/, "");
    // The SRD's write-up names an ability as a run-in heading ("Improved Grab (Ex):"), or at least by name
    if (text.includes(`${base} (ex)`) || text.includes(`${base} (su)`) || text.includes(`${base} (sp)`) || text.includes(`${base}:`)) set.add(k);
  }
  return set;
}

/** This creature's numbers for a special attack: "6d6 fire; Reflex half, DC 16 (Con-based)." */
export function statsText({ damage = [], save = null, saveLabel = "", dc = null, ability = "" } = {}, t = (s, d) => (d ? String(s).replace(/\{(\w+)\}/g, (_, k) => d[k] ?? "") : s)) {
  const bits = [];
  const dmg = damage.filter((p) => p.dice).map((p) => `${p.dice} ${p.type || t("damage")}`).join(t(" plus "));
  if (dmg) bits.push(dmg);
  if (save && num(dc)) bits.push(`${saveLabel || save}, ${t("DC {dc}", { dc })}${ability ? ` (${t("{ability}-based", { ability })})` : ""}`);
  return bits.length ? `${bits.join("; ")}.` : "";
}

