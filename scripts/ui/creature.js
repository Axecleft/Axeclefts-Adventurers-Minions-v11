/**
 * A&M — the Creature Builder window.
 *
 * Start from a blank creature of a type (its racial HD from D35E's Racial HD compendium) or from any NPC (a world actor,
 * a dropped actor or a bestiary creature, which is copied). The steps set its Hit Dice and advancement, abilities,
 * attacks, defenses, special abilities, speeds and senses, spell-like abilities, feats and skills; Review shows D35E's
 * own numbers for it and its CR estimate. Components come from D35E's compendiums, the SRD bestiary (by version, with
 * the creatures that have it), any other creature, and the world's homebrew components (A&M Creature Components).
 */
import { STYLE } from "./style.js";
import { MOD } from "../foundry/catalog.js";
import { loadCatalog } from "../foundry/catalog.js";
import { canCreate } from "../foundry/relay.js";
import {
  newCreature, summarize, creatureIssues, setHd, resize, sizeDie, mediumDice, advancementText, maxRanksFor,
  CREATURE_TYPES, ABILITIES, SIZES, SPEEDS, SENSES, MANEUVER, ENERGIES, DR_TYPES, DR_LABEL, ENERGY_LABEL,
} from "../core/creature.js";
import {
  loadCreatureCatalog, typeEntry, componentData, entryFrom, readCreature, writeCreature, preview, kindOf,
  saveHomebrew, ensureHomebrew, blankComponent, homebrewPack, seedType, srdInfo, fillFromSrd, loadPatterns, loadRollPatterns, lycanAnimals, LYCAN_PRESETS,
} from "../foundry/creature.js";
import { rollCreature, rng, CLIMATES, TERRAINS, CLIMATE_LABEL, TERRAIN_LABEL } from "../core/random-creature.js";
import { openDetailsPage } from "../foundry/creature-details.js";
import { creatureName, describeCreature } from "../core/creature-names.js";
import { templateEffects, setCr, TREASURE_PRESETS, treasurePreset, treasureText, similarCreatures, lycanFx } from "../core/creature.js";

const A = () => globalThis.AxecleftTools;
const fmt = (s, d) => (d ? String(s).replace(/\{(\w+)\}/g, (m, k) => (d[k] ?? m)) : String(s));
const t = (s, d) => A()?.t?.(s, d, import.meta.url) ?? fmt(s, d);
const esc = (v) => String(v ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const H = (s, d) => esc(t(s, d));
/**
 * A description's HTML as it is typed in the box: accented letters and other named characters shown as themselves
 * (&eacute; → é), so a translated description reads normally. &lt; &gt; &amp; &quot; stay as they are: they are part of
 * the HTML, and the text is saved back as HTML either way (é is valid HTML).
 */
const readableHtml = (html) => String(html ?? "").replace(/&(?!(?:lt|gt|amp|quot|#0*60|#0*62|#0*38|#x0*3c|#x0*3e|#x0*26);)(?:[a-z][a-z0-9]*|#\d+|#x[0-9a-f]+);/gi, (m) => {
  const el = document.createElement("textarea"); el.innerHTML = m; return el.value;
});
const opt = (value, label, sel) => `<option value="${esc(value)}"${String(sel ?? "") === String(value) ? " selected" : ""}>${esc(label)}</option>`;
const sign = (n) => (n >= 0 ? `+${n}` : `${n}`);
const num = (v, d = 0) => (v === null || v === undefined || v === "" || Number.isNaN(Number(v)) ? d : Number(v));
const loc = (k) => (k ? game.i18n.localize(k) : "");
const sizeLabel = (s) => loc(CONFIG.D35E?.actorSizes?.[s]) || s;
const typeLabel = (k) => loc(CONFIG.D35E?.creatureTypes?.[k]) || k;
const energyLabel = (k) => (ENERGY_LABEL[k] ? t(ENERGY_LABEL[k]) : String(k).replace(/^energy-/, ""));
const MYSTERY = "icons/svg/mystery-man.svg";
/** Search text: lower case, no accents ("Asservissement", "asservissement" and "ASSERVISSEMENT" all match). */
const nk = (s) => String(s ?? "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[’']/g, "'").trim();
/**
 * The SRD bestiary's names in the world's language (1.14.7), from Babele's translation of D35E's bestiary: the creatures'
 * names and their attacks' and abilities' ("Enslave" → "Asservissement"). The picker shows and searches these as well
 * as the English (the index it reads is English). Empty in an English world or without Babele.
 */
let BESTIARY_TR = null;
function bestiaryTr() {
  if (BESTIARY_TR) return BESTIARY_TR;
  const out = { items: new Map(), actors: new Map() };
  const b = game.babele;
  if (!b || game.i18n?.lang === "en") return (BESTIARY_TR = out);
  let entries = null;
  try {
    const tc = b.translatedCompendiumFor?.("D35E.bestiary") ?? b.mappedCompendiumFor?.("D35E.bestiary") ?? b.packs?.get?.("D35E.bestiary");
    entries = tc?.translations && Object.keys(tc.translations).length ? tc.translations
      : (Array.isArray(b.translations) ? b.translations : []).find((x) => x.collection === "D35E.bestiary")?.entries ?? null;
  } catch (e) { entries = null; }
  const list = Array.isArray(entries) ? entries.map((e) => [e.id ?? e.name, e]) : Object.entries(entries ?? {});
  for (const [en, v] of list) {
    if (v?.name && v.name !== en) out.actors.set(nk(en), v.name);
    for (const [ien, iv] of Object.entries(v?.items ?? {})) if (iv?.name && iv.name !== ien && !out.items.has(nk(ien))) out.items.set(nk(ien), iv.name);
  }
  // Babele reads its files at startup: only keep the result once there is one
  if (list.length) BESTIARY_TR = out;
  return out;
}
const trItem = (en) => bestiaryTr().items.get(nk(en)) ?? en;
const trActor = (en) => bestiaryTr().actors.get(nk(en)) ?? en;
const DRAFT = () => `axecleft-aam2.creature.${game.world?.id ?? "world"}`;
const store = {
  get() { try { return JSON.parse(localStorage.getItem(DRAFT()) ?? "null"); } catch (e) { return null; } },
  set(v) { try { if (v) localStorage.setItem(DRAFT(), JSON.stringify(v)); else localStorage.removeItem(DRAFT()); } catch (e) { /* private mode */ } },
};

export const STEPS = [
  ["basics", /*t*/"Basics", "fa-id-card"],
  ["hd", /*t*/"Hit Dice and abilities", "fa-dice-d20"],
  ["templates", /*t*/"Templates", "fa-layer-group"],
  ["attacks", /*t*/"Attacks", "fa-paw"],
  ["defenses", /*t*/"Defenses", "fa-shield-halved"],
  ["abilities", /*t*/"Special abilities", "fa-star"],
  ["movement", /*t*/"Speeds and senses", "fa-person-running"],
  ["sla", /*t*/"Spell-like abilities", "fa-wand-sparkles"],
  ["feats", /*t*/"Feats and skills", "fa-list-check"],
  ["review", /*t*/"Review", "fa-clipboard-check"],
];
const KIND_LABEL = { natural: /*t*/"Natural attack", special: /*t*/"Special attack", ability: /*t*/"Special ability", sla: /*t*/"Spell-like ability", template: /*t*/"Template" };
const SOURCE_LABEL = { d35e: /*t*/"D35E", srd: /*t*/"SRD bestiary", homebrew: /*t*/"Homebrew", racial: /*t*/"D35E racial abilities", other: /*t*/"Other compendium" };

/** Can this user build creatures? (GM, or players when the world allows it.) */
export const canBuildCreatures = () => !!game.user?.isGM || (() => { try { return !!game.settings.get(MOD, "playerCreatures"); } catch (e) { return false; } })();

const LOCAL_STYLE = `<style>
#axecleft-aam2-creature .window-content { padding: 0; overflow: hidden; display: flex; flex-direction: column; }
#axecleft-aam2-creature .axecleft-v11-body { flex: 1 1 auto; min-height: 0; height: 100%; }
.aam2 .cb-pick { border: 1px solid rgba(128,128,128,0.35); border-radius: 4px; padding: 4px 6px; margin: 4px 0; }
.aam2 .cb-pick .res { max-height: 260px; overflow-y: auto; margin-top: 4px; }
.aam2 .cb-pick .res .r { display: flex; gap: 6px; align-items: center; padding: 2px 2px; border-top: 1px solid rgba(128,128,128,0.15); }
.aam2 .cb-pick .res .r .nm { flex: 1; min-width: 0; }
.aam2 .cb-pick .res .r .nm small { opacity: 0.75; margin-left: 4px; }
.aam2 .cb-pick .res .r button { flex: 0 0 auto; padding: 0 6px; height: 1.8em; line-height: 1.6em; }
.aam2 .cb-pick .vers { margin: 4px 0 4px 1em; padding: 4px 6px; background: rgba(128,128,128,0.1); border-radius: 4px; }
.aam2 .cb-pick .vers p { margin: 2px 0; font-size: 0.9em; }
.aam2 .cb-tabs { display: flex; gap: 2px; flex-wrap: wrap; }
.aam2 .cb-tabs button { flex: 0 0 auto; padding: 0 8px; height: 1.9em; white-space: nowrap; }
.aam2 .cb-tabs button.active { font-weight: bold; box-shadow: inset 0 -3px 0 var(--color-warm-1, #c9593f); }
.aam2 .cb-abil { display: grid; grid-template-columns: repeat(6, 1fr); gap: 6px; margin: 4px 0; }
.aam2 .cb-abil label { display: block; text-align: center; font-weight: bold; }
.aam2 .cb-abil input { width: 100%; text-align: center; }
.aam2 .cb-abil small { display: block; text-align: center; opacity: 0.8; }
.aam2 table.aam2-t td input.wide { width: 100%; text-align: left; }
.aam2 .cb-skills { display: grid; grid-template-columns: repeat(auto-fill, minmax(210px, 1fr)); gap: 1px 12px; }
.aam2 .cb-skills .form-group > label:first-child { flex: 1 1 auto; }
.aam2 .cb-start { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; margin: 10px 0; }
.aam2 .cb-start fieldset { margin: 0; }
.aam2 .cb-edit { border-left: 3px solid rgba(128,128,128,0.4); padding: 4px 8px; margin: 2px 0 6px; background: rgba(128,128,128,0.07); }
.aam2 .cb-edit table.aam2-t input[type=text] { width: 8em; }
.aam2 a.active { color: var(--color-warm-1, #c9593f); }
.aam2 .cb-nums { display: grid; grid-template-columns: repeat(auto-fill, minmax(280px, 1fr)); gap: 0 16px; }
/* Each number or choice: its label as wide as its words, the field taking the rest (lists were cut short: "Bon (comme le gue…") */
.aam2 .cb-nums .form-group > label { flex: 0 0 auto; margin-right: 6px; }
.aam2 .cb-nums .form-group > select, .aam2 .cb-nums .form-group > input { flex: 1 1 auto; min-width: 0; width: auto; }
.aam2 .cb-nums .form-group > label:first-child { flex: 1 1 auto; white-space: nowrap; }
.aam2 .cb-nums .form-group input[type=number] { flex: 0 0 5em; width: 5em; }
.aam2 .cb-nums .form-group input[type=text] { flex: 0 0 11em; width: 11em; }
.aam2 .cb-nums .form-group select { flex: 0 0 11em; width: 11em; }
</style>`;


/**
 * A creature's size and type as one translatable pattern ("{size} {type}": "Small Dragon"), so a language whose
 * adjectives agree with the noun can reorder or label them ("{type}, taille {size}"); subtypes in brackets after it.
 */
function sizeType({ size, type, subtypes } = {}) {
  const st = t("{size} {type}", { size: sizeLabel(size), type: typeLabel(type) });
  return esc(subtypes ? `${st} (${subtypes})` : st);
}

export class CreatureWindow extends (globalThis.AxecleftTools?.AppV2 ?? foundry.applications.api.ApplicationV2) {
  static DEFAULT_OPTIONS = {
    id: "axecleft-aam2-creature",
    classes: ["axecleft-aam2"],
    window: { title: "Creature Builder", icon: "fas fa-dragon", resizable: true },
    position: { width: 1020, height: 760 },
  };
  get title() { return t("Creature Builder"); }

  page = "start";
  get tab() { return this.page; }
  mode = "new";       // "new" (a new NPC, maybe copied from source) or "edit" (an actor in the world)
  actor = null;       // Edit: the actor
  source = null;      // New from a compendium creature: the creature copied
  c = null;           // the creature plan
  cat = null;         // the builder's catalog
  picks = {};       // each picker's state: { q, open, variant }, by its id
  pickKinds = {};   // each picker's kinds
  pickGroup = {};   // the list a picker adds to ("attack" or "quality"; special attacks and abilities can go in either)
  pickOf(id) { return (this.picks[id] ??= { q: "", open: null, variant: 0 }); }
  copy = null;        // copy from a creature: { uuid, name, rows: [{ uuid, name, kind, img }], ticked: [] }
  pv = null;          // D35E's numbers (Review)
  startType = "magicalBeast";

  /* ---------- Rendering ---------- */
  async _renderHTML() {
    if (!this.cat) this.cat = await loadCreatureCatalog();
    return `${STYLE}${LOCAL_STYLE}<form class="aam2" autocomplete="off" onsubmit="return false">
      <nav class="aam2-steps" data-part="nav"></nav>
      <div class="aam2-body"><div class="aam2-main" data-part="main"></div><aside class="aam2-side" data-part="side"></aside></div>
      <footer class="aam2-foot" data-part="foot"></footer></form>`;
  }
  _replaceHTML(result, content) {
    content.innerHTML = result;
    this.root = content.querySelector("form.aam2");
    this.root.addEventListener("click", (ev) => this.onClick(ev));
    this.root.addEventListener("change", (ev) => this.onChange(ev));
    this.root.addEventListener("input", (ev) => this.onInput(ev));
    this.root.addEventListener("dragover", (ev) => ev.preventDefault());
    this.root.addEventListener("drop", (ev) => this.onDrop(ev));
    this.paint();
  }
  paint() {
    const f = this.root; if (!f) return;
    const main = f.querySelector('[data-part="main"]');
    const scroll = main.scrollTop;
    const act = document.activeElement && f.contains(document.activeElement) ? (document.activeElement.name || document.activeElement.dataset?.bind || document.activeElement.dataset?.pickq) : null;
    const start = this.page === "start" || !this.c;
    f.querySelector('[data-part="side"]').style.display = start ? "none" : "";
    if (!start) { this.s = summarize(this.c); this.issues = creatureIssues(this.c, this.s); this.save(); }
    f.querySelector('[data-part="nav"]').innerHTML = start ? `<span hidden class="active" data-tab-btn="start"></span>` : this.navHTML();
    main.innerHTML = start ? this.startHTML() : this[`${this.page}HTML`]();
    f.querySelector('[data-part="side"]').innerHTML = start ? "" : this.sideHTML();
    f.querySelector('[data-part="foot"]').innerHTML = this.footHTML();
    main.scrollTop = scroll;
    if (act) { const el = f.querySelector(`[name="${CSS.escape(act)}"]`) ?? f.querySelector(`[data-bind="${CSS.escape(act)}"]`) ?? f.querySelector(`[data-pickq="${CSS.escape(act)}"]`); if (el) { el.focus(); try { const n = el.value?.length ?? 0; el.setSelectionRange?.(n, n); } catch (e) { /* not text */ } } }
    try { A()?.enhanceDatalists?.(f); } catch (e) { /* older tools */ }
  }
  paintSide() {
    if (!this.c || !this.root) return;
    this.s = summarize(this.c); this.issues = creatureIssues(this.c, this.s); this.save();
    this.root.querySelector('[data-part="side"]').innerHTML = this.sideHTML();
    // The step bar's dots, in place (redrawing it would swallow a click on a step made as a field is left)
    const tmp = document.createElement("div"); tmp.innerHTML = this.navHTML();
    for (const b of tmp.querySelectorAll("[data-step]")) { const old = this.root.querySelector(`nav [data-step="${b.dataset.step}"] .dot`); const nu = b.querySelector(".dot"); if (old && nu) old.className = nu.className; }
    this.refreshSums();
  }
  /**
   * The totals shown on the page itself (ability modifiers, feats and skill points), brought up to date in place after a
   * field changes, without redrawing the page (a redraw would swallow a click on the next field).
   */
  refreshSums() {
    const m = this.root?.querySelector('[data-part="main"]'), c = this.c, s = this.s;
    if (!m || !c || !s) return;
    for (const a of ABILITIES) { const el = m.querySelector(`[data-sum="mod.${a}"]`); if (el) el.textContent = c.abilities[a] === null ? "—" : sign(Math.floor((num(c.abilities[a]) - 10) / 2)); }
    const max = maxRanksFor(s.hd);
    const sk = m.querySelector('[data-sum="skills"]'); if (sk) sk.textContent = t("{spent} of {n} points · at most {max} ranks", { spent: s.skillsSpent, n: s.skillPoints, max });
    const ft = m.querySelector('[data-sum="feats"]'); if (ft) ft.textContent = t("{taken} of {n} (1 + 1 per 3 HD)", { taken: s.featsTaken, n: s.feats });
    for (const el of m.querySelectorAll('input[data-on="skill"]')) { el.max = max; el.classList.toggle("bad", num(el.value) > max); }
  }
  /** The step and the summary only (not the step bar or the buttons, which a click may be on its way to). */
  paintMain() {
    const main = this.root?.querySelector('[data-part="main"]'); if (!main || !this.c) return this.paint();
    const scroll = main.scrollTop;
    this.paintSide();
    main.innerHTML = this[`${this.page}HTML`]();
    main.scrollTop = scroll;
    try { A()?.enhanceDatalists?.(this.root); } catch (e) { /* older tools */ }
  }
  save() { store.set(this.c ? { c: this.c, mode: this.mode, actor: this.actor?.uuid ?? null, source: this.source?.uuid ?? null, page: this.page } : null); }
  go(page) { this.page = page; if (page === "review") this.refreshPreview(); this.paint(); this.root?.querySelector('[data-part="main"]')?.scrollTo?.(0, 0); }

  async working(label, fn) {
    const root = this.root; if (!root) return fn();
    let el = root.querySelector(":scope > .aam2-busy");
    if (!el) { el = document.createElement("div"); el.className = "aam2-busy"; el.innerHTML = `<div class="pill"><i class="fa-solid fa-rotate fa-spin"></i><span class="lbl"></span></div>`; root.appendChild(el); }
    el.querySelector(".lbl").textContent = label;
    await new Promise((r) => requestAnimationFrame(() => setTimeout(r, 0)));
    try { return await fn(); } catch (e) { console.error(`${MOD} | creature builder`, e); ui.notifications?.error(e?.message ?? String(e)); return null; } finally { el.remove(); }
  }

  /* ---------- Events ---------- */
  onClick(ev) {
    const el = ev.target.closest("[data-act], [data-step]");
    if (!el || el.disabled) return;
    if (el.dataset.step) return this.go(el.dataset.step);
    const fn = this.acts[el.dataset.act];
    if (fn) { ev.preventDefault(); fn.call(this, el, ev); }
  }
  onChange(ev) {
    const el = ev.target;
    if (el.dataset.pickq !== undefined) return;
    if (el.dataset.bind) { this.bind(el); return el.dataset.redraw !== undefined || el.type === "checkbox" ? this.paintMain() : this.paintSide(); }
    const fn = el.dataset.on && this.onChanges[el.dataset.on];
    if (fn) { fn.call(this, el, ev); if (this.c) { if (QUIET.has(el.dataset.on)) this.paintSide(); else this.paintMain(); } else this.paint(); }
  }
  onInput(ev) {
    const el = ev.target;
    if (el.dataset.pickq !== undefined) { const p = this.pickOf(el.dataset.pickq); p.q = el.value; p.open = null; this.paintPicker(el.dataset.pickq); return; }
    if (el.dataset.bind && el.dataset.live !== undefined) { this.bind(el); this.paintSide(); }
    // Skill ranks count as they are typed (the points spent and the summary follow at once)
    else if (el.dataset.on === "skill" && this.c) { this.onChanges.skill.call(this, el); this.paintSide(); }
  }
  /** data-bind="path" in the plan; data-type="number" | "bool" | "score" (blank or – for no score). */
  bind(el) {
    let v = el.type === "checkbox" ? el.checked : el.value;
    if (el.dataset.type === "number") v = num(v);
    if (el.dataset.type === "optnum") v = String(v).trim() === "" ? null : num(v);
    if (el.dataset.type === "score") v = String(v).trim() === "" || /^[-–—]$/.test(String(v).trim()) ? null : Math.max(0, Math.round(num(v)));
    foundry.utils.setProperty(this.c, el.dataset.bind, v);
  }
  async onDrop(ev) {
    let data; try { data = JSON.parse(ev.dataTransfer.getData("text/plain")); } catch (e) { return; }
    const uuid = data?.uuid ?? (data?.pack ? `Compendium.${data.pack}.${data.type}.${data.id}` : data?.id ? `${data.type}.${data.id}` : null);
    if (!uuid) return;
    if (data.type === "Actor") {
      if (this.page === "start" || !this.c) return this.loadActor(uuid);
      return this.loadCopy(uuid);
    }
    if (data.type === "Item" && this.c) return this.addFromUuid(uuid);
  }

  onChanges = {
    size(el) {
      if (this.c.keepScores) this.c.size = el.value; else resize(this.c, el.value);
      // Its size from now on, when no advancement row gives another (Hit Dice changes used to put it back to the old one)
      this.c.base = { ...(this.c.base ?? { hd: num(this.c.hd.count, 1), cr: num(this.c.cr, 1) }), size: el.value };
    },
    hdCount(el) { setHd(this.c, el.value); },
    crSet(el) { setCr(this.c, el.value); },
    // a preset sets the three percentages (shown greyed out); "Other" keeps them and lets the GM type their own
    treasure(el) {
      const p = TREASURE_PRESETS[el.value];
      this.treasureOther = !p;
      if (p) this.c.treasure = { coins: p.coins, goods: p.goods, items: p.items };
    },
    type(el) {
      const e = typeEntry(this.cat, el.value);
      this.c.type = el.value;
      Object.assign(this.c.hd, { source: this.c.hd.itemId ? this.c.hd.source : e.uuid, name: this.c.hd.itemId ? this.c.hd.name : e.name, die: e.hd, bab: e.bab, saves: { ...e.saves }, skills: e.skills, crPerHD: e.crPerHD ?? this.c.hd.crPerHD, itemId: this.c.hd.itemId });
      seedType(this.c, e);
    },
    advSize(el) { this.c.advancement[num(el.dataset.i)].size = el.value; },
    startType(el) { this.startType = el.value; },
    compField(el) {
      const e = this.c.components.find((x) => x.key === el.dataset.key); if (!e) return;
      const f = el.dataset.f;
      if (f === "primary") e.primary = el.value === "primary";
      else if (f === "uses" && String(el.value).trim() === "") e.uses = null;
      else if (f === "perDay") e.perDay = String(el.value).trim() === "" ? null : Math.max(0, Math.round(num(el.value)));
      else if (f === "attackBonus") e.attackBonus = String(el.value).trim().replace(/^\+/, "");
      else if (f === "count" || f === "uses") e[f] = Math.max(0, Math.round(num(el.value)));
      else e[f] = el.value;
    },
    edField(el) {
      const e = this.comp(el); const d = e && this.draftOf(e); if (!d) return;
      foundry.utils.setProperty(d, el.dataset.f, el.value); this.touched(e);
      if (el.dataset.f === "system.save.type") this.paint(); // the DC fields appear or go
    },
    edDcAbility(el) { const e = this.comp(el); const d = e && this.draftOf(e); if (!d) return; foundry.utils.setProperty(d, "system.save.dcAutoAbility", el.value); if (!d.system?.save?.dcAutoType) foundry.utils.setProperty(d, "system.save.dcAutoType", /@attributes\.hd\.total \+/.test(String(d.system?.save?.dc ?? "")) && !/floor/.test(String(d.system?.save?.dc ?? "")) ? "HD" : "halfHD"); this.touched(e); },
    edDc(el) { const e = this.comp(el); const d = e && this.draftOf(e); if (!d) return; if (el.value === "auto") { foundry.utils.setProperty(d, "system.save.dcAutoType", "halfHD"); foundry.utils.setProperty(d, "system.save.dcAutoAbility", d.system?.save?.dcAutoAbility || "con"); } else { foundry.utils.setProperty(d, "system.save.dcAutoType", ""); if (/@attributes\.hd\.total/.test(String(d.system?.save?.dc ?? ""))) foundry.utils.setProperty(d, "system.save.dc", ""); } this.touched(e); },
    edPart(el) { const e = this.comp(el); const d = e && this.draftOf(e); if (!d) return; const p = d.system.damage.parts[num(el.dataset.i)]; if (p) p[num(el.dataset.f)] = el.value; this.touched(e); },
    featChoice(el) { const f = this.c.feats.find((x) => x.key === el.dataset.key); if (!f) return; f.choice = el.value ? { value: el.value, label: el.selectedOptions?.[0]?.textContent ?? el.value } : null; },
    skill(el) { const v = Math.max(0, num(el.value)); if (v) this.c.skills[el.dataset.skill] = v; else delete this.c.skills[el.dataset.skill]; },
    copyTick(el) { const s = new Set(this.copy?.ticked ?? []); if (el.checked) s.add(el.dataset.uuid); else s.delete(el.dataset.uuid); this.copy.ticked = [...s]; },
    variant(el) { this.pickOf(el.closest("[data-pid]")?.dataset.pid).variant = num(el.value); },
    copyPick(el) { const v = el.value.trim(); if (!v) return; const e = this.bestiaryIndex?.find((x) => x.name.toLowerCase() === v.toLowerCase()); if (e) this.loadCopy(e.uuid); },
    startPick(el) { const v = el.value.trim(); if (!v) return; const e = this.bestiaryIndex?.find((x) => x.name.toLowerCase() === v.toLowerCase()); if (e) this.loadActor(e.uuid); },
  };

  acts = {
    toStart() { game.modules.get(MOD)?.api?.backToStart?.(this); },
    detailsList() { if (game.user?.isGM) openDetailsPage(); },
    restart() { this.page = "start"; this.paint(); },
    rollRandom() {
      const v = (n) => this.root.querySelector(`[name="rnd.${n}"]`)?.value ?? "";
      this.rnd = { cr: num(v("cr"), 3) || 3, type: v("type"), size: v("size"), climate: v("climate"), terrain: v("terrain") };
      return this.roll();
    },
    reroll() { return this.roll(); },
    newBlank() {
      const e = typeEntry(this.cat, this.startType);
      this.mode = "new"; this.actor = null; this.source = null; this.pv = null; this.reset();
      this.c = newCreature(this.startType, e);
      seedType(this.c, e); this.random = null;
      this.go("basics");
    },
    giveRacial() { const e = typeEntry(this.cat, this.c.type); Object.assign(this.c.hd, { noRacial: false, source: e.uuid, name: e.name, die: e.hd, bab: e.bab, saves: { ...e.saves }, skills: e.skills, crPerHD: e.crPerHD ?? 4 }); seedType(this.c, e); this.paint(); },
    resume() {
      const d = store.get(); if (!d?.c) return;
      this.c = d.c; this.mode = d.mode ?? "new";
      Promise.all([d.actor ? fromUuid(d.actor).catch(() => null) : null, d.source ? fromUuid(d.source).catch(() => null) : null]).then(([a, s]) => {
        if ((d.actor && !a) || (d.source && !s)) { this.c = null; store.set(null); ui.notifications?.warn(t("The creature this was made from is gone, so it can't be continued.")); return this.paint(); }
        this.actor = a; this.source = s; this.reset();
        this.go(d.page && d.page !== "start" ? d.page : "basics");
      });
    },
    forget() { store.set(null); this.paint(); },
    pickActor(el) { const u = this.root.querySelector('[name="start.actor"]')?.value; if (u) this.loadActor(u); },
    next() { const i = STEPS.findIndex(([k]) => k === this.page); if (i < STEPS.length - 1) this.go(STEPS[i + 1][0]); },
    back() { const i = STEPS.findIndex(([k]) => k === this.page); if (i > 0) this.go(STEPS[i - 1][0]); },
    goto(el) { this.go(el.dataset.to); },
    image(el) {
      const FP = foundry.applications?.apps?.FilePicker?.implementation ?? (typeof FilePicker !== "undefined" ? FilePicker : globalThis.FilePicker);
      const key = el.dataset.key;
      new FP({ type: "image", current: this.c[key] || "", callback: (path) => { this.c[key] = path; if (key === "img" && !this.c.token) this.c.token = path; this.paint(); } }).render(true);
    },
    advAdd() { const last = this.c.advancement.at(-1); const lo = last ? num(last.upper, num(last.lower)) + 1 : num(this.c.hd.count) + 1; this.c.advancement.push({ lower: lo, upper: lo + 2, size: this.c.size }); this.paint(); },
    advDel(el) { this.c.advancement.splice(num(el.dataset.i), 1); this.paint(); },
    drAdd() { this.c.defenses.dr.push({ value: 5, type: "magic" }); this.paint(); },
    drDel(el) { this.c.defenses.dr.splice(num(el.dataset.i), 1); this.paint(); },
    erAdd() { this.c.defenses.er.push({ value: 10, type: "energy-fire", immune: false, vulnerable: false, half: false }); this.paint(); },
    erDel(el) { this.c.defenses.er.splice(num(el.dataset.i), 1); this.paint(); },
    ciToggle(el) { const k = el.dataset.k; const l = new Set(this.c.defenses.ci); if (l.has(k)) l.delete(k); else l.add(k); this.c.defenses.ci = [...l]; this.paint(); },
    pickOpen(el) { const id = el.closest("[data-pid]")?.dataset.pid; const p = this.pickOf(id); const i = num(el.dataset.i); p.open = p.open === i ? null : i; p.variant = 0; this.paintPicker(id); },
    async pickAdd(el) {
      const id = el.closest("[data-pid]")?.dataset.pid; const p = this.pickOf(id);
      const r = this.pickRows(id)[num(el.dataset.i)]; if (!r) return;
      const ref = r.variants ? { ...r.variants[p.open === num(el.dataset.i) ? p.variant : 0] } : { uuid: r.uuid };
      if (r.kind === "template") return this.addTemplate(r.uuid);
      await this.working(t("Adding {name}…", { name: r.name }), async () => {
        const got = await componentData(ref);
        if (!got) throw new Error(t("Couldn't read {name} from its compendium.", { name: r.name }));
        this.addEntry(got, r.kind, this.pickGroup[id]);
      });
      this.paint();
    },
    compDel(el) {
      const i = this.c.components.findIndex((x) => x.key === el.dataset.key); if (i < 0) return;
      const [e] = this.c.components.splice(i, 1);
      if (e.id) this.c.removed.push(e.id);
      this.paint();
    },
    compEdit(el) { this.editing = this.editing === el.dataset.key ? null : el.dataset.key; this.paintMain(); },
    edPartAdd(el) { const e = this.comp(el); const d = e && this.draftOf(e); if (!d) return; const parts = foundry.utils.getProperty(d, "system.damage.parts") ?? []; parts.push(["", null, "energy-acid"]); foundry.utils.setProperty(d, "system.damage.parts", parts); this.touched(e); this.paintMain(); },
    edPartDel(el) { const e = this.comp(el); const d = e && this.draftOf(e); if (!d) return; d.system.damage.parts.splice(num(el.dataset.i), 1); this.touched(e); this.paintMain(); },
    // fixed dice (written as they are) or Medium dice that D35E scales; only plain dice (1d8, 2d6) can scale
    compFixed(el) {
      const e = this.c.components.find((x) => x.key === el.dataset.key); if (!e) return;
      if (e.fixed) {
        if (!/^\s*\d+d\d+\s*$/i.test(e.dice ?? "")) return ui.notifications?.warn(t("Only plain dice such as 1d8 or 2d6 can scale with size; {dice} stays fixed.", { dice: e.dice }));
        e.fixed = false;
      } else e.fixed = true;
      this.paint();
    },
    compScale(el) { const e = this.c.components.find((x) => x.key === el.dataset.key); if (!e) return; const med = mediumDice(e.dice, this.c.sizeRead ?? this.c.size); /* the dice are as the creature had them, at the size it was read at */ if (med) { e.dice = med; e.fixed = false; } else ui.notifications?.warn(t("{dice} isn't on D35E's size table: type the Medium dice instead.", { dice: e.dice })); this.paint(); },
    compSheet(el) { const e = this.c.components.find((x) => x.key === el.dataset.key); const doc = e?.id && (this.actor ?? this.source)?.items?.get(e.id); doc?.sheet?.render(true); },
    async compHomebrew(el) {
      const e = this.c.components.find((x) => x.key === el.dataset.key); if (!e) return;
      const data = e.data ?? (this.actor ?? this.source)?.items?.get(e.id)?.toObject();
      if (!data) return;
      data.name = e.name;
      await this.working(t("Saving {name}…", { name: e.name }), async () => { await saveHomebrew(data, e.kind); this.cat = await loadCreatureCatalog(); ui.notifications?.info(t("{name} saved to A&M Creature Components.", { name: e.name })); });
      this.paint();
    },
    async newComponent(el) {
      const kind = this.root.querySelector('[name="hb.kind"]')?.value || "ability";
      const name = this.root.querySelector('[name="hb.name"]')?.value?.trim() || t("New component");
      if (kind === "sla") return ui.notifications?.info(t("Spell-like abilities are spells: add any spell on the Spell-like abilities step."));
      await this.working(t("Making {name}…", { name }), async () => {
        const pack = await ensureHomebrew();
        const Item = CONFIG.Item.documentClass;
        const data = blankComponent(kind, name);
        foundry.utils.setProperty(data, `flags.${MOD}.component`, { kind });
        const doc = await Item.create(data, { pack: pack.collection });
        this.cat = await loadCreatureCatalog({ force: true });
        doc?.sheet?.render(true);
      });
      this.paint();
    },
    hbOpen(el) { fromUuid(el.dataset.uuid).then((d) => d?.sheet?.render(true)); },
    async hbReload() { await this.working(t("Reading components…"), async () => { this.cat = await loadCreatureCatalog({ force: true }); }); this.paint(); },
    async copyAdd() {
      const ticked = this.copy?.ticked ?? []; if (!ticked.length) return;
      await this.working(t("Copying…"), async () => {
        for (const u of ticked) { const row = this.copy.rows.find((r) => r.uuid === u); const got = await componentData({ uuid: u }); if (got?.kind === "template") { this.c.templates.push({ key: foundry.utils.randomID(), id: null, uuid: u, name: got.data.name, img: got.data.img, fx: templateEffects(got.data.system) }); continue; } if (got) this.addEntry(got, row?.kind ?? got.kind, this.page === "attacks" ? "attack" : this.page === "abilities" ? "quality" : null); }
      });
      this.copy.ticked = [];
      this.paint();
    },
    copyClear() { this.copy = null; this.paint(); },
    /** The x on a search box: empty it (and its results) and put the cursor back in it. */
    clearQ(el) {
      const q = el.dataset.q;
      if (q.startsWith("pick:")) { const p = this.pickOf(q.slice(5)); p.q = ""; p.open = null; }
      else if (q === "sla") this.slaQ = "";
      else if (q === "feat") this.featQ = "";
      else if (q === "copy") this.copy = null;
      const box = el.parentElement?.querySelector("input[type=text]"); if (box) box.value = "";
      if (this.c) this.paintMain(); else this.paint();
      const again = q.startsWith("pick:") ? this.root.querySelector(`[data-pickq="${CSS.escape(q.slice(5))}"]`) : this.root.querySelector(`[name="${{ sla: "sla.q", feat: "feat.q", copy: "copy.q", start: "start.q" }[q]}"]`);
      again?.focus();
    },
    async slaAdd(el) {
      const r = (this.spellRows() ?? [])[num(el.dataset.i)]; if (!r) return;
      await this.working(t("Adding {name}…", { name: r.name }), async () => { const got = await componentData({ uuid: r.uuid }); if (got) this.addEntry(got, "sla"); });
      this.paint();
    },
    async featAdd(el) {
      const f = this.amCat?.feats?.get(el.dataset.uuid); if (!f) return;
      this.c.feats.push({ key: foundry.utils.randomID(), id: null, uuid: f.uuid, name: f.name, choiceDef: f.choice ?? null, choice: null });
      this.paint();
    },
    tplDel(el) {
      const i = this.c.templates.findIndex((x) => x.key === el.dataset.key); if (i < 0) return;
      const [x] = this.c.templates.splice(i, 1); if (x.id) this.c.removed.push(x.id); this.paint();
    },
    /** Another name: a place (or ability) word and a type word, or a coined one, from what the creature is and does. */
    reName() {
      const c = this.c, h = c.nameHints ?? {};
      const words = [...(c.components ?? []).filter((x) => x.on !== false).map((x) => x.name), ...(c.templates ?? []).map((x) => x.name), c.subtypes];
      c.name = creatureName({ type: c.type, terrain: h.terrain, climate: h.climate, env: c.environment, words }, rng(Math.floor(Math.random() * 2 ** 31)), t,
        (place, kind) => { const s = t("{place} {kind}", { place, kind }); return s.includes("{place}") ? `${place} ${kind}` : s; });
      this.paint();
    },
    /** A short description from what it is and does (replaces what's in the box; the sheet's Biography on Create or Apply). */
    describe() {
      const c = this.c, h = c.nameHints ?? {};
      const words = [...(c.components ?? []).filter((x) => x.on !== false).map((x) => x.name), ...(c.templates ?? []).map((x) => x.name), c.subtypes];
      const d = describeCreature({ size: c.size, type: c.type, terrain: h.terrain, climate: h.climate, env: c.environment, speeds: c.speeds, words }, t, (k, v) => (k === "size" ? sizeLabel(v) : typeLabel(v)));
      // Another press swaps its own last draft; text that was already there (or typed) stays, after it
      const cur = String(c.description ?? "").trim(), last = c._lastDescription;
      c.description = last && cur.includes(last) ? cur.replace(last, d) : cur ? `${d}\n\n${cur}` : d;
      c._lastDescription = d;
      this.paint();
    },
    lycanAdd() {
      const uuid = this.root.querySelector('[name="lyc.animal"]')?.value;
      const natural = this.root.querySelector('[name="lyc.kind"]')?.value !== "afflicted";
      const a = lycanAnimals(this.cat, this.c.size).find((x) => x.uuid === uuid); if (!a) return;
      const l = { uuid, animal: a.name, hd: a.hd, size: a.size, natural };
      this.c.templates.push({ key: foundry.utils.randomID(), id: null, uuid: "", name: t("Lycanthrope ({animal})", { animal: a.name }), img: "systems/D35E/icons/racialhd/animal.png", fx: lycanFx(l), lycan: l });
      // Shapechanger subtype, and low-light vision in every form
      const subs = String(this.c.subtypes ?? "").split(",").map((x) => x.trim()).filter(Boolean);
      if (!subs.some((x) => /shapechanger/i.test(x))) subs.push(t("Shapechanger"));
      this.c.subtypes = subs.join(", ");
      this.c.senses.lowLight = true;
      this.paint();
    },
    tplSheet(el) { const x = this.c.templates.find((y) => y.key === el.dataset.key); const doc = x?.id ? this.actor?.items?.get(x.id) : null; if (doc) doc.sheet?.render(true); else if (x?.uuid) fromUuid(x.uuid).then((d) => d?.sheet?.render(true)); },
    async tplHomebrew(el) {
      const x = this.c.templates.find((y) => y.key === el.dataset.key); if (!x) return;
      const doc = x.id ? (this.actor ?? this.source)?.items?.get(x.id) : await fromUuid(x.uuid).catch(() => null);
      if (!doc) return;
      await this.working(t("Saving {name}…", { name: x.name }), async () => { await saveHomebrew(doc.toObject(), "template"); this.cat = await loadCreatureCatalog(); ui.notifications?.info(t("{name} saved to A&M Creature Components.", { name: x.name })); });
      this.paint();
    },
    featDel(el) {
      const i = this.c.feats.findIndex((x) => x.key === el.dataset.key); if (i < 0) return;
      const [f] = this.c.feats.splice(i, 1); if (f.id) this.c.removed.push(f.id); this.paint();
    },
    async loadFeats() { await this.working(t("Reading feats…"), async () => { this.amCat = await loadCatalog(); }); this.paint(); },
    async loadSpells() { await this.working(t("Reading spells…"), async () => { this.spells = await spellIndex(); }); this.paint(); },
    async create(btn) { return this.finish(btn); },
    async apply(btn) { return this.finish(btn); },
    useSimilarCr(el) { setCr(this.c, num(el.dataset.cr)); this.paint(); },
    openSimilar(el) { fromUuid(`Compendium.D35E.bestiary.Actor.${el.dataset.id}`).then((a) => a?.sheet?.render(true)); },
    // the hit points its Hit Dice roll (Constitution is D35E's to add)
    rollHp() {
      const n = Math.max(1, Math.floor(num(this.c.hd.count, 1))), die = Math.max(1, num(this.c.hd.die, 8));
      let hp = 0;
      for (let i = 0; i < n; i++) hp += 1 + Math.floor(Math.random() * die);
      this.c.hd.hp = hp;
      this.paint();
    },
    useCr() { if (this.pv?.cr) { this.c.cr = this.pv.cr; this.paint(); } },
  };

  comp(el) { return this.c.components.find((x) => x.key === el.dataset.key) ?? null; }
  /** A part edited here (one on the actor gets its changes with Apply). */
  touched(e) { if (e.id) e.edited = true; }
  /** Forget the last creature's searches and Copy from list. */
  reset() { this.srdFilled = []; this.copy = null; this.picks = {}; this.slaQ = ""; this.featQ = ""; this.pv = null; }

  /* ---------- Loading ---------- */
  async loadActor(uuid) {
    await this.working(t("Reading the creature…"), async () => {
      const doc = await fromUuid(uuid);
      if (!doc || doc.documentName !== "Actor") throw new Error(t("That isn't an actor."));
      const inWorld = !doc.pack;
      if (inWorld && !doc.isOwner) throw new Error(t("You don't own {name}.", { name: doc.name }));
      this.reset(); this.random = null;
      this.c = readCreature(doc, this.cat);
      this.mode = inWorld ? "edit" : "new";
      this.actor = inWorld ? doc : null;
      this.source = inWorld ? null : doc;
      this.pv = null;
      if (!inWorld) this.c.name = doc.name;
      // The SRD's environment, organization, treasure, level adjustment and advancement, where the actor has none
      const en = A()?.enName?.(doc, { pack: doc.pack }) || doc.name; // the SRD's data is by English name (Babele: "Méphite de glace" is the Ice Mephit)
      const info = srdInfo(this.cat, en, [doc.name]);
      this.srdFilled = fillFromSrd(this.c, info);
      if (info?.trText) this.c.treasureNote = info.trText;
    });
    if (this.c) this.go("basics");
  }
  async loadCopy(uuid) {
    await this.working(t("Reading the creature…"), async () => {
      const doc = await fromUuid(uuid);
      if (!doc || doc.documentName !== "Actor") return;
      const rows = [...doc.items].map((i) => ({ uuid: i.uuid, name: i.name, img: i.img, kind: kindOf(i) })).filter((r) => r.kind && r.kind !== "feat").sort((a, b) => a.kind.localeCompare(b.kind) || a.name.localeCompare(b.name));
      this.copy = { uuid, name: doc.name, rows, ticked: [] };
    });
    this.paint();
  }
  async addFromUuid(uuid) {
    await this.working(t("Adding…"), async () => {
      const got = await componentData({ uuid });
      if (!got?.kind) throw new Error(t("That item isn't an attack, special ability or spell."));
      if (got.kind === "template") return this.addTemplate(uuid);
      if (got.kind === "feat") { const d = await fromUuid(uuid); this.c.feats.push({ key: foundry.utils.randomID(), id: null, uuid, name: d?.name ?? got.data.name }); }
      else this.addEntry(got, got.kind);
    });
    this.paint();
  }
  async addTemplate(uuid) {
    await this.working(t("Adding…"), async () => {
      const d = await fromUuid(uuid);
      if (!d || d.type !== "class" || d.system?.classType !== "template") throw new Error(t("That item isn't a template."));
      if (this.c.templates.some((x) => x.uuid === uuid || x.name === d.name)) throw new Error(t("{name} is already on the creature.", { name: d.name }));
      this.c.templates.push({ key: foundry.utils.randomID(), id: null, uuid, name: d.name, img: d.img, fx: templateEffects(d.system) });
    });
    this.paint();
  }
  /** Roll a random creature with this.rnd and open it on Basics. */
  async roll() {
    const ok = await this.working(t("Rolling a creature…"), async () => {
      const pats = await loadRollPatterns(this.cat);
      const x = rollCreature(pats, this.cat?.similar ?? [], { ...this.rnd, seed: Math.floor(Math.random() * 2 ** 31) }, (type) => typeEntry(this.cat, type), t);
      if (!x) throw new Error(t("No SRD creature fits that: try fewer choices."));
      const c = x.plan;
      seedType(c, typeEntry(this.cat, c.type));
      c.components = [];
      // Its natural attacks, special attacks and qualities, read from D35E's Bestiary
      for (const a of x.attacks) {
        const got = await componentData(a.ref); if (!got) continue;
        const e = entryFrom(got.data, "natural");
        Object.assign(e, { name: a.name, count: a.count, primary: a.primary });
        if (/^\d+d\d+$/.test(a.dice ?? "")) { e.dice = a.dice; e.fixed = false; }
        c.components.push(e);
      }
      for (const p of x.parts) { const got = await componentData(p.ref); if (got) { autoDc(got.data); const e = entryFrom(got.data, p.kind); e.group = p.kind === "special" ? "attack" : "quality"; c.components.push(e); } }
      c.feats = x.feats.map((f) => ({ key: foundry.utils.randomID(), id: null, uuid: f.uuid, name: f.name }));
      // Its base's organization and treasure (the SRD's)
      // Names, subtypes and alignment as the world shows them (a translated Bestiary, Babele): read from its base creature
      const shown = await this.bestiaryNames();
      const baseHit = shown.get(x.base.n.toLowerCase());
      if (baseHit && baseHit.display !== x.base.n) {
        try {
          const doc = await game.packs.get("D35E.bestiary")?.getDocument(baseHit._id);
          const d = doc?.system?.details ?? {};
          if (c.subtypes && d.type && d.type !== "None") c.subtypes = d.type;
          if (c.alignment && d.alignment) c.alignment = d.alignment;
        } catch (e) { /* keep the SRD's words */ }
      }
      const info = srdInfo(this.cat, x.base.n, [baseHit?.display]);
      fillFromSrd(c, info);
      if (info?.trText) c.treasureNote = info.trText;
      this.mode = "new"; this.actor = null; this.source = null; this.reset();
      this.c = c;
      const showName = (n) => shown.get(String(n).toLowerCase())?.display ?? n;
      this.random = { base: showName(x.base.n), donors: x.donors.map((d) => showName(d.n)), notes: x.notes };
      return true;
    });
    if (ok) this.go("basics");
  }
  addEntry(got, kind, group = null) {
    const e = entryFrom(got.data, kind);
    if (group) e.group = group;
    if (kind === "natural") { const same = this.c.components.find((x) => x.kind === "natural" && x.name === e.name && x.on !== false); if (same) { same.count = num(same.count, 1) + 1; return; } }
    this.c.components.push(e);
  }
  /** English Bestiary name (lower case) → { _id, display }: the names as the world shows them (Babele), for a random creature. */
  async bestiaryNames() {
    if (this._shownNames) return this._shownNames;
    const out = new Map();
    try {
      const p = game.packs.get("D35E.bestiary");
      const idx = p ? (A()?.enIndex ? await A().enIndex(p) : [...await p.getIndex()]) : [];
      for (const e of idx) out.set(String(e.name).toLowerCase(), { _id: e._id, display: e.display ?? e.name });
    } catch (e) { /* English names */ }
    return (this._shownNames = out);
  }
  /** The bestiary's creatures (for "start from" and "copy from"), from D35E's Bestiary index. */
  async bestiary() {
    if (this.bestiaryIndex) return this.bestiaryIndex;
    const p = game.packs.get("D35E.bestiary"); if (!p) return (this.bestiaryIndex = []);
    const idx = await p.getIndex();
    return (this.bestiaryIndex = [...idx].map((e) => ({ name: e.name, uuid: e.uuid ?? `Compendium.D35E.bestiary.Actor.${e._id}` })).sort((a, b) => a.name.localeCompare(b.name)));
  }

  /* ---------- Finishing ---------- */
  async refreshPreview() {
    const c = this.c; if (!c) return;
    this.pv = await preview(c, this.actor ?? this.source);
    if (this.page === "review" && this.c === c) this.paint();
  }
  async finish() {
    const c = this.c;
    if (!String(c.name ?? "").trim()) return ui.notifications?.warn(t("The creature has no name."));
    const actor = await this.working(this.mode === "edit" ? t("Applying changes…") : t("Making {name}…", { name: c.name }), async () => {
      let target = this.mode === "edit" ? this.actor : null;
      const owner = this.root.querySelector('[name="out.owner"]')?.value;
      const ownership = owner && game.users?.get(owner) ? { default: 0, [owner]: 3 } : null;
      if (!target && this.source) target = await copyActor(this.source, c, this.root.querySelector('[name="out.folder"]')?.value || null, ownership);
      return writeCreature(c, { actor: target, folder: this.root.querySelector('[name="out.folder"]')?.value || null, owner: ownership });
    });
    if (!actor) return;
    ui.notifications?.info(this.mode === "edit" ? t("{name} updated.", { name: actor.name }) : t("{name} created.", { name: actor.name }));
    actor.sheet?.render(true);
    // Keep working on it as an edit
    this.mode = "edit"; this.actor = actor; this.source = null;
    this.c = readCreature(actor, this.cat);
    this.pv = null; this.go("review");
  }

  /* ---------- Parts ---------- */
  issuesFor(step) { return (this.issues ?? []).filter((i) => i.step === step); }
  navHTML() {
    return STEPS.map(([k, label, icon]) => {
      const l = k === "review" ? [] : this.issuesFor(k);
      const dot = k === "review" ? "" : l.some((i) => i.severity === "error") ? "error" : l.some((i) => i.severity === "warn") ? "warn" : "ok";
      return `<button type="button" data-step="${k}" data-tab-btn="${k}" class="${this.page === k ? "active" : ""}"><i class="fas ${icon}"></i> ${H(label)}${dot ? `<span class="dot ${dot}"></span>` : ""}</button>`;
    }).join("");
  }
  footHTML() {
    if (this.page === "start" || !this.c) return `${`<button type="button" data-act="toStart" title="${H("Back to the Adventurers and Minions start page")}"><i class="fas fa-house"></i> ${H("Adventurers and Minions")}</button>`}<span class="grow"></span><button type="button" data-act="hbReload"><i class="fas fa-rotate"></i> ${H("Reload components")}</button>`;
    const i = STEPS.findIndex(([k]) => k === this.page);
    const edit = this.mode === "edit";
    return `<button type="button" data-act="restart"><i class="fas fa-house"></i> ${H("Start page")}</button><span class="grow"></span>
      <button type="button" data-act="back" ${i <= 0 ? "disabled" : ""}><i class="fas fa-chevron-left"></i> ${H("Back")}</button>
      ${i < STEPS.length - 1 ? `<button type="button" data-act="next">${H("Next")} <i class="fas fa-chevron-right"></i></button>` : ""}
      ${this.page === "review" ? `<button type="button" data-act="${edit ? "apply" : "create"}" class="bright"><i class="fas fa-dragon"></i> ${edit ? H("Apply changes") : H("Create creature")}</button>`
        : `<button type="button" data-act="goto" data-to="review" class="bright"><i class="fas fa-clipboard-check"></i> ${H("Review")}</button>`}`;
  }
  issueText(i) { const d = i.data?.skill ? { ...i.data, skill: loc(CONFIG.D35E?.skills?.[i.data.skill]) || i.data.skill } : i.data; return t(i.text, d); }

  startHTML() {
    const d = store.get();
    const npcs = [...(game.actors ?? [])].filter((a) => a.isOwner && a.type === "npc").sort((a, b) => a.name.localeCompare(b.name));
    if (!this.bestiaryIndex) this.bestiary().then(() => this.page === "start" && this.paint());
    const hb = this.cat?.homebrew ?? [];
    return `<h2 style="margin-top:4px"><i class="fas fa-dragon"></i> ${H("Creature Builder")}</h2>
      <p class="hint">${H("Build a creature from racial Hit Dice and parts taken from the SRD bestiary (attacks, defenses, special abilities, spell-like abilities), or your own homebrew parts. What it makes is a plain D35E NPC: it works, and D35E's Advance button advances it, without Axecleft's modules.")}</p>
      <div class="cb-start">
        <fieldset><legend><i class="fas fa-plus"></i> ${H("A new creature")}</legend>
          <div class="form-group"><label>${H("Type")}</label><select data-on="startType">${CREATURE_TYPES.map((k) => opt(k, typeLabel(k), this.startType)).join("")}</select></div>
          <p class="hint">${H("Its Hit Dice, BAB, saves and skill points come from D35E's Racial HD for the type.")}</p>
          <button type="button" data-act="newBlank" class="bright"><i class="fas fa-plus"></i> ${H("Start a blank creature")}</button>
        </fieldset>
        <fieldset><legend><i class="fas fa-user-pen"></i> ${H("Start from a creature")}</legend>
          <div class="form-group"><label>${H("World NPC")}</label><select name="start.actor">${opt("", "—")}${npcs.map((a) => opt(a.uuid, a.name)).join("")}</select> <button type="button" data-act="pickActor">${H("Edit")}</button></div>
          <div class="form-group"><label>${H("SRD bestiary")}</label><input type="text" list="cb-bestiary" name="start.q" data-on="startPick" placeholder="${H("Type a creature's name")}">${clearBtn("start")}</div>
          <datalist id="cb-bestiary">${(this.bestiaryIndex ?? []).map((e) => `<option value="${esc(e.name)}"></option>`).join("")}</datalist>
          <div class="aam2-drop"><i class="fas fa-hand-pointer"></i> ${H("Or drop an NPC here (from the Actors directory or any compendium).")}</div>
          <p class="hint">${H("A world NPC is edited in place (only what you change). A compendium creature is copied into a new NPC.")}</p>
        </fieldset>
      </div>
      <fieldset><legend><i class="fas fa-dice"></i> ${H("A random creature")}</legend>
        <p class="hint">${H("Built from real SRD creatures: one near the CR gives its body (size, scores, speeds, senses, natural attacks, feats), one or two related ones lend special abilities, the attacks are varied and its Hit Dice moved until the similar SRD creatures put it at the CR. It opens here to review and change before anything is made.")}</p>
        <div class="cb-nums">
          <div class="form-group"><label>${H("Challenge Rating")}</label><input type="number" min="0.125" step="1" name="rnd.cr" value="${esc(this.rnd?.cr ?? 3)}"></div>
          <div class="form-group"><label>${H("Type")}</label><select name="rnd.type">${opt("", t("Any"), this.rnd?.type)}${CREATURE_TYPES.map((k) => opt(k, typeLabel(k), this.rnd?.type)).join("")}</select></div>
          <div class="form-group"><label>${H("Size")}</label><select name="rnd.size">${opt("", t("Any"), this.rnd?.size)}${SIZES.map((k) => opt(k, sizeLabel(k), this.rnd?.size)).join("")}</select></div>
          <div class="form-group"><label>${H("Climate")}</label><select name="rnd.climate">${opt("", t("Any"), this.rnd?.climate)}${CLIMATES.map((k) => opt(k, t(CLIMATE_LABEL[k]), this.rnd?.climate)).join("")}</select></div>
          <div class="form-group"><label>${H("Terrain")}</label><select name="rnd.terrain">${opt("", t("Any"), this.rnd?.terrain)}${TERRAINS.map((k) => opt(k, t(TERRAIN_LABEL[k]), this.rnd?.terrain)).join("")}</select></div>
        </div>
        <button type="button" data-act="rollRandom" class="bright"><i class="fas fa-dice"></i> ${H("Roll a creature")}</button>
      </fieldset>
      ${d?.c ? `<p><button type="button" data-act="resume"><i class="fas fa-clock-rotate-left"></i> ${H("Continue {name}", { name: d.c.name || t("the creature you were building") })}</button> <a data-act="forget" title="${H("Forget it")}"><i class="fas fa-xmark"></i></a></p>` : ""}
      ${game.user?.isGM ? `<fieldset><legend><i class="fas fa-flask"></i> ${H("Homebrew components")}</legend>
        <p class="hint">${H("Your own attacks and abilities, kept in the world compendium A&M Creature Components and offered beside the SRD ones. Make one here (D35E's item sheet opens to fill it in), save any component of a creature with its flask button, or drop items into the compendium.")}</p>
        <div class="row"><select name="hb.kind">${["natural", "special", "ability", "template"].map((k) => opt(k, t(KIND_LABEL[k]))).join("")}</select><input type="text" name="hb.name" placeholder="${H("Name")}" style="flex:1"><button type="button" data-act="newComponent"><i class="fas fa-plus"></i> ${H("New component")}</button></div>
        ${hb.length ? `<table class="aam2-t"><tr><th>${H("Name")}</th><th>${H("Kind")}</th><th></th></tr>${hb.map((h) => `<tr><td><img src="${esc(h.img)}" width="20" height="20" style="vertical-align:middle;border:none"> ${esc(h.name)}</td><td>${H(KIND_LABEL[h.kind] ?? h.kind)}</td><td class="n"><a data-act="hbOpen" data-uuid="${esc(h.uuid)}" title="${H("Open")}"><i class="fas fa-pen-to-square"></i></a></td></tr>`).join("")}</table>` : `<p class="hint">${homebrewPack() ? H("None yet.") : H("None yet: the compendium is made with the first one.")}</p>`}
      </fieldset>` : ""}`;
  }

  /* Basics */
  basicsHTML() {
    const c = this.c;
    // the treasure list's choice: a preset when the percentages match one, unless the GM chose "Other"
    const tSel = this.treasureOther ? "" : treasurePreset(c.treasure);
    return `${this.banner()}<h3>${H("Basics")}</h3>
      <div class="cols2"><div>
        <div class="form-group"><label>${H("Name")}</label><input type="text" data-bind="name" data-live value="${esc(c.name)}"><button type="button" data-act="reName" title="${H("New name")}" style="flex:0 0 auto;width:auto"><i class="fas fa-dice"></i> ${H("New name")}</button></div>
        <div class="form-group"><label>${H("Size")}</label><select data-on="size">${SIZES.map((s) => opt(s, sizeLabel(s), c.size)).join("")}</select></div>
        <div class="form-group"><label></label><label class="hint"><input type="checkbox" data-bind="keepScores" ${c.keepScores ? "checked" : ""}> ${H("Keep Str, Dex, Con and natural armor when the size changes")}</label></div>
        <div class="form-group"><label>${H("Type")}</label><select data-on="type">${CREATURE_TYPES.map((k) => opt(k, typeLabel(k), c.type)).join("")}</select></div>
        <div class="form-group"><label>${H("Subtypes")}</label><input type="text" data-bind="subtypes" value="${esc(c.subtypes)}" placeholder="${H("e.g. Evil, Extraplanar, Lawful")}"></div>
        <div class="form-group"><label>${H("Alignment")}</label><input type="text" data-bind="alignment" value="${esc(c.alignment)}" placeholder="${H("e.g. Usually chaotic evil")}"></div>
        <div class="form-group"><label>${H("Environment")}</label><input type="text" data-bind="environment" value="${esc(c.environment)}"></div>
        <div class="form-group"><label>${H("Organization")}</label><input type="text" data-bind="organization" value="${esc(c.organization)}" placeholder="${H("e.g. Solitary, pair, or pack (3–6)")}"></div>
        ${game.user?.isGM ? `<p class="hint">${H("Environment and organization come from the SRD; your own (or translated) wording for a creature goes on the Creature Details list.")} <a data-act="detailsList"><i class="fas fa-list"></i> ${H("Creature Details list")}</a></p>` : ""}
        <div class="form-group"><label>${H("Treasure")}</label><select data-on="treasure">${Object.entries(TREASURE_PRESETS).map(([k, p]) => opt(k, t(p.label), tSel)).join("")}${opt("", t("Other (below)"), tSel)}</select></div>
        <div class="form-group"><label></label><span class="hint">${H("Coins")} <input type="number" min="0" step="10" data-bind="treasure.coins" data-type="number" data-redraw ${tSel ? "disabled" : ""} value="${esc(c.treasure?.coins ?? 100)}" style="width:4.5em">%
          ${H("Goods")} <input type="number" min="0" step="10" data-bind="treasure.goods" data-type="number" data-redraw ${tSel ? "disabled" : ""} value="${esc(c.treasure?.goods ?? 100)}" style="width:4.5em">%
          ${H("Items")} <input type="number" min="0" step="10" data-bind="treasure.items" data-type="number" data-redraw ${tSel ? "disabled" : ""} value="${esc(c.treasure?.items ?? 100)}" style="width:4.5em">%</span></div>
        <p class="hint">${c.treasureNote ? `${H("The SRD says")}: <i>${esc(c.treasureNote)}</i>. ` : ""}${H("Treasure is % of the standard amount for its CR (100 = standard), as D35E's treasure generator reads it.")}</p>
        <div class="form-group"><label>${H("Level adjustment")}</label><input type="number" min="0" data-bind="la" value="${esc(c.la)}" placeholder="—" style="flex:0 0 5em"></div>
        <p class="hint">${H("Level adjustment goes on a D35E race item named after the creature (made when it has one), with its type and subtypes; D35E adds it, and its templates' level adjustment, to the creature's effective level.")}</p>
        <div class="form-group"><label>${H("Languages")}</label><input type="text" data-bind="languages" value="${esc(c.languages)}"></div>
        <div class="form-group"><label>${H("Challenge Rating")}</label><input type="number" step="1" min="0" data-on="crSet" value="${esc(c.cr)}"></div>
        <div class="form-group"><label></label><label class="hint"><input type="checkbox" data-bind="crAuto" ${c.crAuto ? "checked" : ""}> ${H("Raise it as Hit Dice and size go up (D35E's Advance does the same)")}</label></div>
      </div><div>
        <div class="form-group"><label>${H("Portrait")}</label><img src="${esc(c.img || MYSTERY)}" data-act="image" data-key="img" style="max-width:150px;max-height:150px;cursor:pointer;border:none"></div>
        <div class="form-group"><label>${H("Token")}</label><img src="${esc(c.token || c.img || MYSTERY)}" data-act="image" data-key="token" style="max-width:100px;max-height:100px;cursor:pointer;border:none"></div>
      </div></div>
      <div class="aam2-wide"><label>${H("Description")}</label><textarea data-bind="description" rows="8" placeholder="${H("What it looks like, how it behaves, where it fits in your world (the sheet's Biography).")}">${esc(readableHtml(c.description ?? ""))}</textarea></div>
      <div class="row"><button type="button" data-act="describe" style="flex:0 0 auto;width:auto"><i class="fas fa-feather-pointed"></i> ${H("Describe it")}</button>
        <span class="hint">${H("A short starting description from its size, type, attacks, abilities and environment; press again for another, then edit it as you like.")}</span></div>`;
  }
  banner() {
    return (this.random && this.mode === "new" && !this.source ? `<p class="hint"><i class="fas fa-dice"></i> ${H("A random creature built on {base}", { base: this.random.base })}${this.random.donors.length ? `; ${H("special abilities also from {list}", { list: this.random.donors.join(", ") })}` : ""}. ${this.random.notes.map(esc).join(" ")} <button type="button" data-act="reroll"><i class="fas fa-dice"></i> ${H("Reroll")}</button></p>` : "") + this.bannerMode() + (this.srdFilled?.length && this.page === "basics" || this.srdFilled?.length && this.page === "hd" ? `<p class="hint"><i class="fas fa-book-open"></i> ${H("Filled in from the SRD (check them): {list}.", { list: this.srdFilled.map((k) => t(SRD_FIELD[k] ?? k)).join(", ") })}</p>` : "");
  }
  bannerMode() {
    if (this.mode === "edit") return `<p class="hint"><i class="fas fa-user-pen"></i> ${H("Editing {name}: nothing changes on the actor until Apply changes (on Review).", { name: this.actor?.name ?? "" })}</p>`;
    if (this.source) return `<p class="hint"><i class="fas fa-copy"></i> ${H("A new creature, copied from {name} when you create it.", { name: this.source.name })}</p>`;
    return "";
  }

  /* Hit Dice and abilities */
  hdHTML() {
    const c = this.c, s = this.s;
    const sv = (k) => `<select data-bind="hd.saves.${k}">${opt("high", t("Good"), c.hd.saves[k])}${opt("low", t("Poor"), c.hd.saves[k])}</select>`;
    if (c.hd.noRacial) return `${this.banner()}<h3>${H("Hit Dice")}</h3>
      <p>${H("This NPC has no racial Hit Dice (its levels are class levels, which the Creature Builder leaves as they are). Its abilities, attacks, speeds, senses, feats and skills can still be changed here.")}</p>
      <p><button type="button" data-act="giveRacial"><i class="fas fa-plus"></i> ${H("Give it racial Hit Dice ({type})", { type: typeLabel(c.type) })}</button></p>
      <h3>${H("Ability scores")}</h3>
      <div class="cb-abil">${ABILITIES.map((a) => `<div><label>${esc(t(a.toUpperCase()))}</label><input type="text" data-bind="abilities.${a}" data-type="score" data-live value="${c.abilities[a] === null ? "–" : esc(c.abilities[a])}"></div>`).join("")}</div>`;
    return `${this.banner()}<h3>${H("Hit Dice")}</h3>
      <p class="hint">${H("The racial HD item: {name}. D35E works out HP, BAB, saves and skill points from it.", { name: c.hd.name || t("made from the type") })}</p>
      <div class="cb-nums">
        <div class="form-group"><label>${H("Hit Dice")}</label><input type="number" min="1" step="1" data-on="hdCount" value="${esc(c.hd.count)}"></div>
        <div class="form-group"><label>${H("Hit die")}</label><select data-bind="hd.die" data-type="number">${[4, 6, 8, 10, 12].map((d) => opt(d, `d${d}`, c.hd.die)).join("")}</select></div>
        <div class="form-group"><label>${H("Base attack")}</label><select data-bind="hd.bab">${opt("high", t("Good (as fighter)"), c.hd.bab)}${opt("med", t("Average (as cleric)"), c.hd.bab)}${opt("low", t("Poor (as wizard)"), c.hd.bab)}</select></div>
        <div class="form-group"><label>${H("Fortitude")}</label>${sv("fort")}</div>
        <div class="form-group"><label>${H("Reflex")}</label>${sv("ref")}</div>
        <div class="form-group"><label>${H("Will")}</label>${sv("will")}</div>
        <div class="form-group"><label>${H("Skill points per HD")}</label><input type="number" min="0" data-bind="hd.skills" data-type="number" value="${esc(c.hd.skills)}"></div>
        <div class="form-group"><label>${H("CR per added HD")}</label><input type="number" data-bind="hd.crPerHD" data-type="number" min="1" value="${esc(c.hd.crPerHD)}"></div>
        <div class="form-group"><label>${H("Hit points")}</label><input type="number" min="0" step="1" data-bind="hd.hp" data-type="optnum" value="${esc(c.hd.hp ?? "")}" placeholder="${H("average")}"> <button type="button" data-act="rollHp" title="${H("Roll {n}d{die} for its hit points", { n: num(c.hd.count, 1), die: c.hd.die })}"><i class="fas fa-dice"></i> ${H("Roll")}</button></div>
      </div>
      <p class="hint">${H("Hit points: a number, the total its Hit Dice rolled, without Constitution (D35E adds it). Roll rolls them for you; blank: the average ({hp} with Con).", { hp: s.hp })}</p>
      <h3>${H("Advancement")}</h3>
      <p class="hint">${H("D35E's Advance button (on the NPC sheet) reads this table: adding HD into a larger size's range grows the creature and changes its Str, Dex, Con, natural armor and CR. Changing Hit Dice here does the same.")}</p>
      <table class="aam2-t"><tr><th>${H("From HD")}</th><th>${H("To HD")}</th><th>${H("Size")}</th><th></th></tr>
        ${c.advancement.map((r, i) => `<tr><td><input type="number" min="1" data-bind="advancement.${i}.lower" data-type="number" value="${esc(r.lower)}"></td><td><input type="number" min="0" data-bind="advancement.${i}.upper" data-type="number" value="${esc(r.upper)}"></td>
          <td><select data-on="advSize" data-i="${i}">${opt("no-change", t("No change"), r.size)}${SIZES.map((z) => opt(z, sizeLabel(z), r.size)).join("")}</select></td><td class="n"><a data-act="advDel" data-i="${i}"><i class="fas fa-trash"></i></a></td></tr>`).join("")}
      </table>
      <button type="button" data-act="advAdd"><i class="fas fa-plus"></i> ${H("Add a row")}</button> <span class="hint">${esc(advancementText(c.advancement, sizeLabel))}</span>
      <h3>${H("Ability scores")}</h3>
      <p class="hint">${H("Leave a score blank (or type –) for none: constructs and undead have no Constitution, mindless creatures no Intelligence.")}</p>
      <div class="cb-abil">${ABILITIES.map((a) => `<div><label>${esc(t(a.toUpperCase()))}</label><input type="text" data-bind="abilities.${a}" data-type="score" data-live value="${c.abilities[a] === null ? "–" : esc(c.abilities[a])}"><small data-sum="mod.${a}">${c.abilities[a] === null ? "—" : sign(Math.floor((num(c.abilities[a]) - 10) / 2))}</small></div>`).join("")}</div>`;
  }

  /* Templates */
  templatesHTML() {
    const c = this.c, s = this.s;
    const fxText = (fx) => {
      const b = [];
      const ab = [...Object.entries(fx.add ?? {}).map(([a, v]) => `${t(a.toUpperCase())} ${sign(v)}`), ...Object.entries(fx.set ?? {}).map(([a, v]) => `${t(a.toUpperCase())} ${v === null ? "—" : v}`)];
      if (ab.length) b.push(ab.join(", "));
      if (fx.nac) b.push(t("natural armor {n}", { n: sign(fx.nac) }));
      if (fx.sr) b.push(t("SR {sr}", { sr: fx.sr }));
      if (fx.dr?.length) b.push(t("DR {dr}", { dr: fx.dr.join(", ") }));
      if (fx.er?.length) b.push(fx.er.map((r) => (r.immune ? t("immune to {e}", { e: energyLabel(r.type) }) : r.vulnerable ? t("vulnerable to {e}", { e: energyLabel(r.type) }) : r.half ? t("half damage from {e}", { e: energyLabel(r.type) }) + (Number(r.value) ? ` (${energyLabel(r.type)} ${r.value})` : "") : `${energyLabel(r.type)} ${r.value}`)).join(", "));
      if (fx.cr) b.push(t("CR {n}", { n: sign(fx.cr) }));
      if (fx.la) b.push(t("LA {n}", { n: sign(fx.la) }));
      return b.join(" · ").replace(/\*/g, t("(by HD)"));
    };
    return `${this.banner()}<h3>${H("Templates")}</h3>
      <p class="hint">${H("A template (half-fiend, celestial creature, lich, vampire, zombie…) is a D35E template class on the NPC: D35E applies its ability changes, natural armor, SR, damage reduction, resistances and CR, keeps its level equal to the Hit Dice and grants its abilities as they come. Remove it here (or from the sheet) and they go again.")}</p>
      <table class="aam2-t">${c.templates.map((x) => `<tr><td><img src="${esc(x.img)}" width="20" height="20" style="vertical-align:middle;border:none"> <b>${esc(x.name)}</b></td><td class="hint">${esc(fxText(x.fx ?? {}))}</td>
        <td class="n"><a data-act="tplSheet" data-key="${x.key}" title="${H("Open its sheet")}"><i class="fas fa-pen-to-square"></i></a> ${game.user?.isGM && !x.lycan ? `<a data-act="tplHomebrew" data-key="${x.key}" title="${H("Save as a homebrew component")}"><i class="fas fa-flask"></i></a> ` : ""}<a data-act="tplDel" data-key="${x.key}" title="${H("Remove")}"><i class="fas fa-trash"></i></a></td></tr>`).join("") || `<tr><td class="hint">${H("None.")}</td></tr>`}</table>
      ${c.templates.length ? `<p class="hint">${H("With its templates: {abilities}; CR {cr} + {bonus} from templates (D35E adds it); level adjustment {la}.", { abilities: ABILITIES.map((a) => `${t(a.toUpperCase())} ${s.abilities[a] === null ? "—" : s.abilities[a]}`).join(", "), cr: c.cr, bonus: s.crBonus, la: s.la })}</p>` : ""}
      ${this.lycanHTML()}
      ${this.pickerHTML(["template"])}
      <p class="hint">${H("Templates come from D35E's Templates compendium, any other compendium's template classes, and your homebrew ones. A homebrew template is a D35E template class: make one on the start page and fill in its changes, damage reduction, resistances and granted abilities on its sheet.")}</p>`;
  }

  /** Lycanthropy (the Monster Manual's lycanthrope): an animal, natural or afflicted. */
  lycanHTML() {
    const c = this.c, ly = c.templates.find((x) => x.lycan)?.lycan;
    if (ly) return `<p class="hint">${H("Lycanthrope: a {kind} lycanthrope with the {animal}'s {hd} Hit Dice added to its own (as though multiclassed into animal). It gets Iron Will and the animal's feats, scent, low-light vision, alternate form and empathy with its kind, {extra}, and the Animal Form and Hybrid Form buffs that change it (they add the animal's physical ability modifiers and damage reduction {dr}/silver). Removing the template removes all of them.", { kind: ly.natural ? t("natural") : t("afflicted"), animal: ly.animal, hd: ly.hd, dr: ly.natural ? 10 : 5, extra: ly.natural ? t("the curse of lycanthropy") : t("the Control Shape skill") })}</p>`;
    const animals = lycanAnimals(this.cat, c.size);
    if (!animals.length) return "";
    const presets = LYCAN_PRESETS.map(([were, a]) => { const x = animals.find((y) => y.name === a); return x ? opt(x.uuid, `${t(were)} (${x.name}, ${x.hd} ${t("HD")})`) : ""; }).join("");
    const near = animals.filter((x) => x.ok).map((x) => opt(x.uuid, `${x.name} (${sizeLabel(x.size)}, ${x.hd} ${t("HD")})`)).join("");
    return `<h4><i class="fas fa-moon"></i> ${H("Lycanthrope")}</h4>
      <p class="hint">${H("Make it a lycanthrope (Monster Manual): it adds an animal's Hit Dice to its own and gains +2 Wisdom, +2 natural armor, low-light vision, scent, Iron Will and the animal's feats, with Animal Form and Hybrid Form buffs that add the animal's physical ability modifiers. A natural lycanthrope spreads the curse with its bite; an afflicted one has the Control Shape skill.")}</p>
      ${["humanoid", "giant"].includes(c.type) ? "" : `<p class="hint"><i class="fas fa-triangle-exclamation"></i> ${H("Lycanthropes are humanoids or giants; this creature is a {type}.", { type: typeLabel(c.type) })}</p>`}
      <div class="row"><select name="lyc.animal"><optgroup label="${H("Common lycanthropes")}">${presets}</optgroup><optgroup label="${H("Animals within one size category")}">${near}</optgroup></select>
        <select name="lyc.kind">${opt("natural", t("Natural (born a lycanthrope)"))}${opt("afflicted", t("Afflicted (cursed)"))}</select>
        <button type="button" data-act="lycanAdd"><i class="fas fa-moon"></i> ${H("Make it a lycanthrope")}</button></div>`;
  }

  /* Attacks */
  attacksHTML() {
    const c = this.c, s = this.s;
    if (!damageTypesRead) loadDamageTypes().then((changed) => { if (changed) this.paint(); });
    const nat = c.components.filter((x) => x.kind === "natural");
    const spec = c.components.filter((x) => groupOf(x) === "attack");
    return `${this.banner()}<h3>${H("Natural attacks")}</h3>
      <p class="hint">${H("Damage is typed as a Medium creature's; D35E scales it to the creature's size (sizeRoll). The full attack is made from them.")}</p>
      <table class="aam2-t"><tr><th>${H("Attack")}</th><th class="n">${H("How many")}</th><th>${H("Medium dice")}</th><th class="n">${H("At its size")}</th><th>${H("Kind")}</th><th class="n" title="${H("An attack bonus of its own (an enhancement or racial bonus), as D35E's Attack Roll Bonus; a number or a formula.")}">${H("Bonus")}</th><th class="n">${H("Attack")}</th><th></th></tr>
        ${nat.map((e) => { const a = s.attacks.find((x) => x.name === e.name); return `<tr><td><img src="${esc(e.img)}" width="20" height="20" style="vertical-align:middle;border:none"> <input type="text" class="wide" style="width:9em" data-on="compField" data-key="${e.key}" data-f="name" value="${esc(e.name)}"></td>
          <td class="n"><input type="number" min="1" data-on="compField" data-key="${e.key}" data-f="count" value="${esc(e.count ?? 1)}"></td>
          <td style="white-space:nowrap"><input type="text" data-on="compField" data-key="${e.key}" data-f="dice" value="${esc(e.dice)}" ${e.fixed ? `title="${H("Fixed dice: they don't change with size")}"` : ""}>
            <a data-act="compFixed" data-key="${e.key}" title="${e.fixed ? H("Fixed dice: they don't change with size. Click to scale them with size.") : H("Scales with size. Click to fix the dice (for damage such as 1d8+5 that doesn't change with size).")}"><i class="fas ${e.fixed ? "fa-lock" : "fa-lock-open"}"></i></a></td>
          <td class="n">${e.fixed ? `<span title="${H("Fixed dice: they don't change with size")}">${esc(e.dice || "—")}</span>` : esc(a?.dice ?? "")}</td>
          <td><select data-on="compField" data-key="${e.key}" data-f="primary">${opt("primary", t("Primary"), e.primary !== false ? "primary" : "secondary")}${opt("secondary", t("Secondary"), e.primary !== false ? "primary" : "secondary")}</select></td>
          <td class="n"><input type="text" style="width:3.5em" data-on="compField" data-key="${e.key}" data-f="attackBonus" value="${esc(e.attackBonus ?? "")}" placeholder="+0"></td>
          <td class="n">${a ? `${sign(a.bonus)} (${esc(a.dice)}${a.dmgMod ? sign(a.dmgMod) : ""}${extraDamage(e, this)})` : ""}</td><td class="n">${this.compButtons(e)}</td></tr>${this.editing === e.key ? `<tr><td colspan="8">${this.editorHTML(e)}</td></tr>` : ""}`; }).join("") || `<tr><td colspan="8" class="hint">${H("None yet.")}</td></tr>`}
      </table>
      ${this.pickerHTML(["natural"])}
      <h3>${H("Special attacks")}</h3>
      ${this.compList(spec)}
      ${this.pickerHTML(["special", "ability"], "attack", "attack")}
      ${this.copyHTML()}`;
  }
  compButtons(e) {
    return `<a data-act="compEdit" data-key="${e.key}" title="${H("Edit it here")}" class="${this.editing === e.key ? "active" : ""}"><i class="fas fa-sliders"></i></a> ${e.id && (this.actor ?? this.source) ? `<a data-act="compSheet" data-key="${e.key}" title="${H("Open its sheet")}"><i class="fas fa-pen-to-square"></i></a> ` : ""}${game.user?.isGM ? `<a data-act="compHomebrew" data-key="${e.key}" title="${H("Save as a homebrew component")}"><i class="fas fa-flask"></i></a> ` : ""}<a data-act="compDel" data-key="${e.key}" title="${H("Remove")}"><i class="fas fa-trash"></i></a>`;
  }
  compList(list) {
    if (!list.length) return `<p class="hint">${H("None yet.")}</p>`;
    return `<table class="aam2-t">${list.map((e) => `<tr><td><img src="${esc(e.img)}" width="20" height="20" style="vertical-align:middle;border:none"> <input type="text" class="wide" style="width:18em" data-on="compField" data-key="${e.key}" data-f="name" value="${esc(e.name)}"></td><td class="hint">${esc(this.compInfo(e))}</td><td class="n" title="${H("Uses a day (a breath weapon 3/day); blank: as on its sheet, 0: no daily limit.")}"><input type="number" min="0" style="width:3.5em" data-on="compField" data-key="${e.key}" data-f="perDay" value="${e.perDay === null || e.perDay === undefined ? "" : esc(e.perDay)}"> ${H("/day")}</td><td class="n">${this.compButtons(e)}</td></tr>${this.editing === e.key ? `<tr><td colspan="4">${this.editorHTML(e)}</td></tr>` : ""}`).join("")}</table>`;
  }
  /**
   * Edit a part here, before it's on the creature or saved as homebrew: its damage (extra dice, such as an ooze's acid),
   * its save and DC, Ex/Su/Sp and its description. For a part already on the actor, the changes go in with Apply.
   */
  editorHTML(e) {
    const d = this.draftOf(e); if (!d) return "";
    const s = d.system ?? {}, k = e.key, isAtk = d.type === "attack", nat = e.kind === "natural";
    const parts = s.damage?.parts ?? [];
    const dmgRow = (p, i) => `<tr><td>${nat && i === 0 ? `<span class="hint">${H("Its dice (above)")}</span>` : `<input type="text" data-on="edPart" data-key="${k}" data-i="${i}" data-f="0" value="${esc(p?.[0] ?? "")}" placeholder="2d4">`}</td>
      <td><select data-on="edPart" data-key="${k}" data-i="${i}" data-f="2">${DAMAGE_TYPES.map((d) => opt(d[0], dmgLabel(d), p?.[2] ?? "")).join("")}${DAMAGE_TYPES.some(([v]) => v === (p?.[2] ?? "")) ? "" : opt(p?.[2], p?.[2], p?.[2])}</select></td>
      <td class="n">${nat && i === 0 ? "" : `<a data-act="edPartDel" data-key="${k}" data-i="${i}"><i class="fas fa-trash"></i></a>`}</td></tr>`;
    const saves = Object.entries(CONFIG.D35E?.savingThrowTypes ?? {});
    // Automatic: D35E's own (dcAutoType) or the formula the builder writes in its place (see writeNotes)
    const auto = !!s.save?.dcAutoType || /^10 \+ (floor\(@attributes\.hd\.total \/ 2\)|@attributes\.hd\.total) \+ @abilities\.\w+\.mod$/.test(String(s.save?.dc ?? ""));
    return `<div class="cb-edit">
      ${isAtk || s.damage?.parts?.length ? `<b>${H("Damage")}</b> <span class="hint">${H("Strength is added by D35E. Extra dice, such as 2d4 acid, go on their own line.")}</span>
        <table class="aam2-t">${parts.map(dmgRow).join("")}</table><button type="button" data-act="edPartAdd" data-key="${k}"><i class="fas fa-plus"></i> ${H("Add damage")}</button>` : ""}
      <div class="cb-nums" style="margin-top:4px">
        ${d.type === "feat" ? `<div class="form-group"><label>${H("Kind")}</label><select data-on="edField" data-key="${k}" data-f="system.abilityType">${opt("", "—", s.abilityType)}${opt("ex", t("Extraordinary (Ex)"), s.abilityType)}${opt("su", t("Supernatural (Su)"), s.abilityType)}${opt("sp", t("Spell-like (Sp)"), s.abilityType)}</select></div>` : ""}
        <div class="form-group"><label>${H("Saving throw")}</label><select data-on="edField" data-key="${k}" data-f="system.save.type">${opt("", "—", s.save?.type ?? "")}${saves.map(([v, l]) => opt(v, loc(l), s.save?.type ?? "")).join("")}</select></div>
        ${s.save?.type ? `<div class="form-group"><label>${H("Save DC")}</label><select data-on="edDc" data-key="${k}">${opt("auto", t("10 + ½ HD + ability"), auto ? "auto" : "fixed")}${opt("fixed", t("A number or formula"), auto ? "auto" : "fixed")}</select></div>
          ${auto ? `<div class="form-group"><label>${H("DC ability")}</label><select data-on="edDcAbility" data-key="${k}">${ABILITIES.map((a) => opt(a, t(a.toUpperCase()), s.save?.dcAutoAbility ?? "con")).join("")}</select></div>`
            : `<div class="form-group"><label>${H("DC")}</label><input type="text" data-on="edField" data-key="${k}" data-f="system.save.dc" value="${esc(s.save?.dc ?? "")}"></div>`}` : ""}
      </div>
      <div class="aam2-wide"><label>${H("Description")}</label><textarea data-on="edField" data-key="${k}" data-f="system.description.value" rows="8">${esc(readableHtml(s.description?.value ?? ""))}</textarea></div>
      <p class="hint">${e.id ? H("These changes go on the actor's item with Apply changes. For anything else, open its sheet.") : H("Anything else (uses, range, changes, notes) is on its sheet once the creature is made, or on the homebrew copy's sheet.")}</p>
      <div class="row"><span class="hint" style="flex:1">${H("Each change is kept as soon as you leave the field.")}</span><button type="button" data-act="compEdit" data-key="${k}"><i class="fas fa-check"></i> ${H("Done")}</button></div>
    </div>`;
  }
  /** The part's item data to edit (a new part's own; for one on the actor, a copy taken when first edited). */
  draftOf(e) {
    if (e.data) return e.data;
    const item = (this.actor ?? this.source)?.items?.get(e.id);
    if (!item) return null;
    e.data = item.toObject(); e.edited = true; e.existing = true;
    return e.data;
  }
  compInfo(e) {
    const s = e.data?.system ?? (this.actor ?? this.source)?.items?.get(e.id)?.system ?? {};
    const bits = [];
    if (s.abilityType) bits.push(String(s.abilityType).toUpperCase());
    if (s.save?.type) bits.push(loc(CONFIG.D35E?.savingThrowTypes?.[s.save.type]) || s.save.type);
    const d = s.damage?.parts?.[0]?.[0]; if (d && !/^\$\{/.test(d)) bits.push(d.replace(/sizeRoll\((\d+),(\d+)[^)]*\)/, "$1d$2"));
    if (e.kind === "sla" && e.uses !== null && e.uses !== undefined) bits.push(num(e.uses) ? t("{n}/day", { n: e.uses }) : t("At will"));
    return bits.join(" · ");
  }

  /* The component picker */
  pickRows(id) {
    const kinds = this.pickKinds[id] ?? [];
    const q = nk(this.pickOf(id).q ?? "");
    const rows = [];
    const want = (k) => kinds.includes(k);
    for (const h of this.cat?.homebrew ?? []) if (want(h.kind)) rows.push({ name: h.name, kind: h.kind, uuid: h.uuid, img: h.img, src: "homebrew" });
    for (const n of this.cat?.natural ?? []) if (want(n.kind)) rows.push({ name: n.name, kind: n.kind, uuid: n.uuid, img: n.img, src: "d35e", note: n.dice ? t("{dice} (Medium)", { dice: n.dice }) : "" });
    for (const r of this.cat?.racial ?? []) if (want(r.kind)) rows.push({ name: r.name, kind: r.kind, uuid: r.uuid, img: r.img, src: "racial" });
    for (const e of this.cat?.index ?? []) if (want(e.k)) rows.push({ name: trItem(e.n), en: e.n, kind: e.k, src: "srd", variants: e.v, count: e.c });
    for (const e of this.cat?.templates ?? []) if (want("template")) rows.push({ name: e.name, kind: "template", uuid: e.uuid, img: e.img, src: e.src, note: e.src === "other" ? e.pack : "" });
    // the shown name (French…) or the English one
    const hit = (r) => nk(r.name).includes(q) || (r.en && nk(r.en).includes(q));
    const starts = (r) => (nk(r.name).startsWith(q) || (r.en && nk(r.en).startsWith(q)) ? 0 : 1);
    const filtered = q ? rows.filter(hit) : rows;
    return filtered.sort((a, b) => (q ? starts(a) - starts(b) : 0) || a.name.localeCompare(b.name, game.i18n?.lang)).slice(0, 60);
  }
  pickerHTML(kinds, id = kinds.join("-"), group = null) {
    this.pickKinds[id] = kinds; this.pickGroup[id] = group;
    return `<div class="cb-pick" data-pid="${id}"><div class="row"><i class="fas fa-magnifying-glass"></i><input type="text" name="pick.${id}" data-pickq="${id}" value="${esc(this.pickOf(id).q)}" placeholder="${H("Find a component to add (D35E, the SRD bestiary, homebrew)")}" style="flex:1">${clearBtn(`pick:${id}`)}</div>
      <div class="res" data-part="picker-${id}">${this.pickerRowsHTML(id)}</div></div>`;
  }
  pickerRowsHTML(id) {
    const p = this.pickOf(id);
    const rows = this.pickRows(id);
    if (!rows.length) return `<p class="hint">${H("Nothing found.")}</p>`;
    return rows.map((r, i) => {
      const open = p.open === i && r.variants;
      const v = r.variants?.[p.variant] ?? r.variants?.[0];
      return `<div class="r"><span class="nm"${r.en && r.en !== r.name ? ` title="${esc(r.en)}"` : ""}>${r.img ? `<img src="${esc(r.img)}" width="18" height="18" style="vertical-align:middle;border:none"> ` : ""}${esc(r.name)}<small>${H(SOURCE_LABEL[r.src])}${(this.pickKinds[id] ?? []).length > 1 ? ` · ${H(KIND_LABEL[r.kind])}` : ""}${r.variants ? ` · ${r.variants.length > 1 ? H("{n} versions", { n: r.variants.length }) : esc(r.variants[0].src.map(trActor).join(", "))}` : ""}${r.note ? ` · ${esc(r.note)}` : ""}</small></span>
        ${r.variants && r.variants.length > 1 ? `<button type="button" data-act="pickOpen" data-i="${i}">${open ? H("Close") : H("Versions")}</button>` : ""}
        <button type="button" data-act="pickAdd" data-i="${i}"><i class="fas fa-plus"></i> ${H("Add")}</button></div>
        ${open ? `<div class="vers"><select data-on="variant">${r.variants.map((x, j) => opt(j, `${x.src.map(trActor).join(", ")}${x.c > x.src.length ? ` +${x.c - x.src.length}` : ""}${x.d ? ` · ${x.d}` : ""}`, p.variant)).join("")}</select>
          ${v?.txt ? `<p>${esc(v.txt)}</p>` : ""}</div>` : ""}`;
    }).join("");
  }
  paintPicker(id) { const el = this.root?.querySelector(`[data-part="picker-${id}"]`); if (el) el.innerHTML = this.pickerRowsHTML(id); else this.paint(); }

  copyHTML() {
    const cp = this.copy;
    if (!this.bestiaryIndex) this.bestiary().then(() => this.paint());
    return `<fieldset><legend><i class="fas fa-copy"></i> ${H("Copy from a creature")}</legend>
      <div class="row"><input type="text" list="cb-bestiary2" name="copy.q" data-on="copyPick" placeholder="${H("A bestiary creature's name, or drop any NPC here")}" style="flex:1">${clearBtn("copy")}</div>
      <datalist id="cb-bestiary2">${(this.bestiaryIndex ?? []).map((e) => `<option value="${esc(e.name)}"></option>`).join("")}</datalist>
      ${cp ? `<p><b>${esc(cp.name)}</b></p>${cp.rows.length ? `<div class="cb-skills">${cp.rows.map((r) => `<label><input type="checkbox" data-on="copyTick" data-uuid="${esc(r.uuid)}" ${cp.ticked.includes(r.uuid) ? "checked" : ""}> ${esc(r.name)} <small class="hint">${H(KIND_LABEL[r.kind] ?? "")}</small></label>`).join("")}</div>
        <button type="button" data-act="copyAdd" ${cp.ticked.length ? "" : "disabled"}><i class="fas fa-plus"></i> ${H("Add the ticked ones")}</button>` : `<p class="hint">${H("It has no attacks or abilities to copy.")}</p>`}` : ""}
    </fieldset>`;
  }

  /* Defenses */
  defensesHTML() {
    const c = this.c, d = c.defenses;
    const conds = Object.entries(CONFIG.D35E?.conditionTypes ?? {});
    if (c.hd.noRacial) return `${this.banner()}<h3>${H("Defenses")}</h3><p>${H("Defenses go on the racial HD item, and this NPC has none: give it racial Hit Dice on the Hit Dice step first, or add a special ability that grants them.")}</p>
      <div class="cb-nums"><div class="form-group"><label>${H("Natural armor")}</label><input type="number" min="0" data-bind="naturalArmor" data-type="number" data-live value="${esc(c.naturalArmor)}"></div></div>`;
    return `${this.banner()}<h3>${H("Defenses")}</h3>
      <p class="hint">${H("These go on the racial HD item, where the SRD bestiary keeps them. Special abilities that grant defenses (Special abilities step) count too.")}</p>
      <div class="cb-nums">
        <div class="form-group"><label>${H("Natural armor")}</label><input type="number" min="0" data-bind="naturalArmor" data-type="number" data-live value="${esc(c.naturalArmor)}"></div>
        <div class="form-group"><label>${H("Spell resistance")}</label><input type="text" data-bind="defenses.sr" value="${esc(d.sr)}" placeholder="${H("e.g. 11 + @attributes.hd.total")}"></div>
        <div class="form-group"><label>${H("Fortification %")}</label><input type="number" min="0" max="100" data-bind="defenses.fortification" data-type="number" value="${esc(d.fortification)}"></div>
        <div class="form-group"><label>${H("Fast healing")}</label><input type="number" min="0" data-bind="defenses.fastHealing" data-type="number" value="${esc(d.fastHealing)}"></div>
        <div class="form-group"><label>${H("Regeneration")}</label><input type="text" data-bind="defenses.regeneration" value="${esc(d.regeneration)}"></div>
      </div>
      <h4>${H("Damage reduction")}</h4>
      <table class="aam2-t">${d.dr.map((r, i) => `<tr><td><input type="number" min="0" data-bind="defenses.dr.${i}.value" data-type="number" value="${esc(r.value)}"> /
        <select data-bind="defenses.dr.${i}.type">${DR_TYPES.map((k) => opt(k, k === "any" ? "—" : t(DR_LABEL[k]), r.type)).join("")}${DR_TYPES.includes(r.type) ? "" : opt(r.type, r.type, r.type)}</select></td><td class="n"><a data-act="drDel" data-i="${i}"><i class="fas fa-trash"></i></a></td></tr>`).join("")}</table>
      <button type="button" data-act="drAdd"><i class="fas fa-plus"></i> ${H("Add damage reduction")}</button>
      <h4>${H("Energy resistance, immunity and vulnerability")}</h4>
      <table class="aam2-t">${d.er.map((r, i) => `<tr><td><select data-bind="defenses.er.${i}.type">${ENERGIES.map((k) => opt(k, energyLabel(k), r.type)).join("")}${ENERGIES.includes(r.type) ? "" : opt(r.type, r.type, r.type)}</select></td>
        <td><input type="number" min="0" data-bind="defenses.er.${i}.value" data-type="number" value="${esc(r.value)}" ${r.immune || r.vulnerable ? "disabled" : ""}></td>
        <td><label><input type="checkbox" data-bind="defenses.er.${i}.immune" ${r.immune ? "checked" : ""}> ${H("Immune")}</label></td>
        <td><label><input type="checkbox" data-bind="defenses.er.${i}.vulnerable" ${r.vulnerable ? "checked" : ""}> ${H("Vulnerable")}</label></td>
        <td><label title="${H("Takes half damage from this energy (D35E's Half)")}"><input type="checkbox" data-bind="defenses.er.${i}.half" ${r.half ? "checked" : ""}> ${H("Half damage")}</label></td>
        <td class="n"><a data-act="erDel" data-i="${i}"><i class="fas fa-trash"></i></a></td></tr>`).join("")}</table>
      <button type="button" data-act="erAdd"><i class="fas fa-plus"></i> ${H("Add energy resistance")}</button>
      ${conds.length ? `<h4>${H("Immune to")}</h4><div class="cb-tabs">${conds.map(([k, l]) => `<button type="button" data-act="ciToggle" data-k="${esc(k)}" class="${d.ci.includes(k) ? "active" : ""}">${esc(loc(l))}</button>`).join("")}</div>` : ""}`;
  }

  /* Special abilities */
  abilitiesHTML() {
    const list = this.c.components.filter((x) => groupOf(x) === "quality");
    return `${this.banner()}<h3>${H("Special abilities")}</h3>
      <p class="hint">${H("Special qualities and the like (Scent, Pounce, Poison, Change Shape…). Where the bestiary has several versions, pick the one closest to yours and change it on its sheet after the creature is made.")}</p>
      ${this.compList(list)}
      ${this.pickerHTML(["ability", "special"], "quality", "quality")}
      ${this.copyHTML()}`;
  }

  /* Speeds and senses */
  movementHTML() {
    const c = this.c;
    return `${this.banner()}<h3>${H("Speeds")}</h3>
      <div class="cb-nums">${SPEEDS.map((k) => `<div class="form-group"><label>${H({ land: /*t*/"Land", climb: /*t*/"Climb", swim: /*t*/"Swim", burrow: /*t*/"Burrow", fly: /*t*/"Fly" }[k])}</label><input type="number" min="0" step="5" data-bind="speeds.${k}" data-type="number" value="${esc(c.speeds[k])}"> <span class="hint">${H("ft.")}</span></div>`).join("")}
        <div class="form-group"><label>${H("Maneuverability")}</label><select data-bind="speeds.flyManeuver">${MANEUVER.map((k) => opt(k, loc(CONFIG.D35E?.flyManeuverabilities?.[k]) || k, c.speeds.flyManeuver)).join("")}</select></div></div>
      <h3>${H("Senses")}</h3>
      <div class="cb-nums">${SENSES.map((k) => `<div class="form-group"><label>${H({ darkvision: /*t*/"Darkvision", blindsight: /*t*/"Blindsight", tremorsense: /*t*/"Tremorsense", truesight: /*t*/"True seeing" }[k])}</label><input type="number" min="0" step="10" data-bind="senses.${k}" data-type="number" value="${esc(c.senses[k])}"> <span class="hint">${H("ft.")}</span></div>`).join("")}
        <div class="form-group"><label>${H("Low-light vision")}</label><input type="checkbox" data-bind="senses.lowLight" ${c.senses.lowLight ? "checked" : ""}></div></div>
      <div class="form-group"><label>${H("Other senses")}</label><input type="text" data-bind="senses.special" value="${esc(c.senses.special)}" placeholder="${H("e.g. blindsense 60 ft., scent, telepathy 100 ft.")}"></div>
      <p class="hint">${H("Senses that do something in play (Scent, Blindsense) are special abilities too: add them on the Special abilities step.")}</p>`;
  }

  /* Spell-like abilities */
  spellRows() {
    if (!this.spells) return null;
    const q = (this.slaQ ?? "").trim().toLowerCase();
    if (!q) return [];
    return this.spells.filter((s) => s.name.toLowerCase().includes(q)).sort((a, b) => (a.name.toLowerCase().startsWith(q) ? 0 : 1) - (b.name.toLowerCase().startsWith(q) ? 0 : 1) || a.name.localeCompare(b.name)).slice(0, 50);
  }
  slaHTML() {
    const list = this.c.components.filter((x) => x.kind === "sla");
    const rows = this.spellRows();
    return `${this.banner()}<h3>${H("Spell-like abilities")}</h3>
      <p class="hint">${H("Any spell or power, in the NPC's Spell-likes book (caster level = its Hit Dice, save DCs from Charisma, as in the SRD bestiary). 0 uses a day = at will.")}</p>
      <table class="aam2-t"><tr><th>${H("Spell")}</th><th class="n">${H("Uses a day")}</th><th></th></tr>${list.map((e) => `<tr><td><img src="${esc(e.img)}" width="20" height="20" style="vertical-align:middle;border:none"> ${esc(e.name)}</td>
        <td class="n"><input type="number" min="0" data-on="compField" data-key="${e.key}" data-f="uses" value="${e.uses === null || e.uses === undefined ? "" : esc(e.uses)}"> <span class="hint">${e.uses === null || e.uses === undefined ? H("as on its sheet") : num(e.uses) ? "" : H("At will")}</span></td><td class="n">${this.compButtons(e)}</td></tr>${this.editing === e.key ? `<tr><td colspan="3">${this.editorHTML(e)}</td></tr>` : ""}`).join("") || `<tr><td colspan="3" class="hint">${H("None yet.")}</td></tr>`}</table>
      <div class="cb-pick">${rows === null ? `<button type="button" data-act="loadSpells"><i class="fas fa-book"></i> ${H("Find spells and powers")}</button>`
        : `<div class="row"><i class="fas fa-magnifying-glass"></i><input type="text" name="sla.q" value="${esc(this.slaQ ?? "")}" data-slaq placeholder="${H("A spell's name")}" style="flex:1">${clearBtn("sla")}</div>
        <div class="res">${rows.map((r, i) => `<div class="r"><span class="nm"><img src="${esc(r.img)}" width="18" height="18" style="vertical-align:middle;border:none"> ${esc(r.name)}<small>${esc(r.pack)}${r.level !== null ? ` · ${H("level {n}", { n: r.level })}` : ""}</small></span><button type="button" data-act="slaAdd" data-i="${i}"><i class="fas fa-plus"></i> ${H("Add")}</button></div>`).join("") || `<p class="hint">${(this.slaQ ?? "").trim() ? H("Nothing found.") : H("Type to search.")}</p>`}</div>`}</div>
      ${this.copyHTML()}`;
  }

  /* Feats and skills */
  /** The choice a feat needs: a weapon (the creature's attacks first), a school, a skill. */
  featChoiceHTML(f) {
    const d = f.choiceDef, sel = f.choice?.value ?? "";
    let options = [];
    if (d.kind === "skill") options = Object.entries(CONFIG.D35E?.skills ?? {}).map(([k, l]) => ({ value: k, label: loc(l) })).sort((a, b) => a.label.localeCompare(b.label));
    else if (d.kind === "custom") {
      const weapon = /weapon/i.test(d.name ?? "");
      const own = weapon ? [...new Set([...this.c.components.filter((x) => x.kind === "natural" && x.on !== false).map((x) => x.name), ...(this.c.weaponNames ?? [])])].map((n) => ({ value: n, label: n })) : [];
      options = [...own, ...(d.options ?? []).filter((o) => !own.some((x) => x.value.toLowerCase() === String(o.label).toLowerCase()))];
      if (own.length) return `<select data-on="featChoice" data-key="${f.key}">${opt("", t("Choose…"), sel)}<optgroup label="${H("Its attacks")}">${own.map((o) => opt(o.value, o.label, sel)).join("")}</optgroup><optgroup label="${H("Weapons")}">${options.slice(own.length).map((o) => opt(o.value, o.label, sel)).join("")}</optgroup></select>`;
    }
    return `<select data-on="featChoice" data-key="${f.key}">${opt("", t("Choose…"), sel)}${options.map((o) => opt(o.value, o.label, sel)).join("")}</select>`;
  }
  featsHTML() {
    const c = this.c, s = this.s;
    const q = (this.featQ ?? "").trim().toLowerCase();
    const feats = this.amCat ? [...this.amCat.feats.values()].filter((f) => f.featType === "feat" && (!q || f.name.toLowerCase().includes(q))).sort((a, b) => a.name.localeCompare(b.name)).slice(0, 40) : null;
    const skills = Object.entries(CONFIG.D35E?.skills ?? {}).map(([k, l]) => [k, loc(l)]).sort((a, b) => a[1].localeCompare(b[1]));
    const max = maxRanksFor(s.hd);
    return `${this.banner()}<h3>${H("Feats")} <small class="hint" data-sum="feats">${H("{taken} of {n} (1 + 1 per 3 HD)", { taken: s.featsTaken, n: s.feats })}</small></h3>
      <table class="aam2-t">${c.feats.map((f) => `<tr><td>${esc(featLabel(f))}</td><td>${!f.id && f.choiceDef ? this.featChoiceHTML(f) : ""}</td><td class="n"><a data-act="featDel" data-key="${f.key}"><i class="fas fa-trash"></i></a></td></tr>`).join("") || `<tr><td class="hint">${H("None yet.")}</td></tr>`}</table>
      <div class="cb-pick">${feats === null ? `<button type="button" data-act="loadFeats"><i class="fas fa-star"></i> ${H("Find feats")}</button>`
        : `<div class="row"><i class="fas fa-magnifying-glass"></i><input type="text" name="feat.q" value="${esc(this.featQ ?? "")}" data-featq placeholder="${H("A feat's name")}" style="flex:1">${clearBtn("feat")}</div>
        <div class="res">${feats.map((f) => `<div class="r"><span class="nm">${esc(f.name)}</span><button type="button" data-act="featAdd" data-uuid="${esc(f.uuid)}"><i class="fas fa-plus"></i> ${H("Add")}</button></div>`).join("")}</div>`}</div>
      <p class="hint">${H("Feat prerequisites aren't checked here; monsters often take feats like Multiattack, Improved Natural Attack and Flyby Attack. Weapon Focus and the like offer the creature's own attacks (Slam, Bite…) as well as weapons.")}</p>
      <h3>${H("Skills")} <small class="hint" data-sum="skills">${H("{spent} of {n} points · at most {max} ranks", { spent: s.skillsSpent, n: s.skillPoints, max })}</small></h3>
      <div class="cb-skills">${skills.map(([k, l]) => `<div class="form-group"><label>${esc(l)}</label><input type="number" min="0" max="${max}" data-on="skill" data-skill="${esc(k)}" value="${esc(c.skills[k] ?? "")}" ${num(c.skills[k]) > max ? 'class="bad"' : ""}></div>`).join("")}</div>`;
  }

  /* Review */
  reviewHTML() {
    const c = this.c, s = this.s, pv = this.pv;
    const row = (label, mine, theirs) => `<tr><td>${H(label)}</td><td class="n">${esc(mine)}</td><td class="n">${this.mode !== "edit" ? "" : theirs === undefined || theirs === null || /undefined|NaN/.test(String(theirs)) ? "—" : esc(theirs)}</td></tr>`;
    const folders = (game.folders ?? []).filter((f) => f.type === "Actor");
    const owners = [...(game.users ?? [])].filter((u) => !u.isGM);
    return `<div class="aam2-review">${this.banner()}<h3>${esc(c.name || t("(no name)"))}</h3>
      <p>${sizeType(c)} · ${H("{n} HD", { n: s.hd })} (d${esc(c.hd.die)}) · ${H("CR {cr}", { cr: c.cr })}</p>
      <h4>${H("The numbers")}</h4>
      <table class="aam2-t" style="max-width:520px"><tr><th></th><th class="n">${H("Builder")}</th><th class="n">${this.mode === "edit" ? H("On the sheet (as saved)") : ""}</th></tr>
        ${row(/*t*/"Hit points", s.hp, pv?.hp)}${row(/*t*/"Armor Class", `${s.ac} (${t("touch")} ${s.touch}, ${t("flat-footed")} ${s.flat})`, pv ? `${pv.ac} (${pv.touch}, ${pv.flat})` : null)}
        ${row(/*t*/"Base attack / grapple", `${sign(s.bab)} / ${sign(s.grapple)}`, pv?.bab !== undefined ? sign(num(pv.bab)) : null)}
        ${row(/*t*/"Saves", `${sign(s.saves.fort)} / ${sign(s.saves.ref)} / ${sign(s.saves.will)}`, pv ? `${sign(num(pv.fort))} / ${sign(num(pv.ref))} / ${sign(num(pv.will))}` : null)}
        ${row(/*t*/"Initiative", sign(s.init), pv?.init !== undefined ? sign(num(pv.init)) : null)}
        ${row(/*t*/"Spell resistance", c.defenses.sr || "—", pv ? (pv.sr || "—") : null)}
        ${row(/*t*/"Challenge Rating", c.cr, pv?.cr ?? (pv ? "—" : null))}
      </table>
      ${pv?.cr && pv.cr !== num(c.cr) ? `<p class="hint">${H("D35E's own CR estimate is {cr} (defense {d}, offense {o}): a guide, not the SRD's rule.", { cr: pv.cr, d: pv.crDef, o: pv.crOff })} <button type="button" data-act="useCr">${H("Use it")}</button></p>` : ""}
      ${this.mode !== "edit" ? `<p class="hint">${H("D35E works out its own numbers (and its CR estimate) when the creature is saved: they show here after Create creature, beside the builder's.")}</p>` : pv ? `<p class="hint">${H("The sheet's column is the actor as last saved: Apply changes, and Review shows the new numbers.")}</p>` : ""}
      ${this.similarHTML()}
      <h4>${H("Attacks")}</h4>
      <p>${s.attacks.map((a) => `${a.count > 1 ? `${a.count} ` : ""}${esc(a.name)} ${sign(a.bonus)} (${esc(a.dice)}${a.dmgMod ? sign(a.dmgMod) : ""})`).join(", ") || "—"}</p>
      <p class="hint">${c.organization ? `${H("Organization")}: ${esc(c.organization)} · ` : ""}${H("Treasure")}: ${esc(treasureText(c.treasure, t))}${c.la !== "" && c.la !== null && c.la !== undefined ? ` · ${H("Level adjustment")}: ${esc(c.la)}` : ""}</p>
      <p class="hint">${H("Space {space} ft.; Reach {reach} ft.", { space: s.space, reach: s.reach })}${c.advancement.length ? ` · ${H("Advancement")}: ${esc(advancementText(c.advancement, sizeLabel))}` : ""}</p>
      <h4>${H("Parts")}</h4>
      <p>${c.templates.length ? `<b>${H("Templates")}:</b> ${c.templates.map((x) => esc(x.name)).join(", ")}<br>` : ""}${[["attack", /*t*/"Special attacks"], ["quality", /*t*/"Special qualities"], ["sla", /*t*/"Spell-like abilities"]].map(([g, label]) => { const l = c.components.filter((x) => (g === "sla" ? x.kind === "sla" : groupOf(x) === g)); return l.length ? `<b>${H(label)}:</b> ${l.map((x) => esc(x.name)).join(", ")}` : ""; }).filter(Boolean).join("<br>") || "—"}</p>
      ${(this.issues ?? []).length ? `<h4>${H("To look at")}</h4><ul class="issues">${this.issues.map((i) => `<li class="${i.severity === "error" ? "bad" : "warn"}"><a data-step="${i.step}">${esc(this.issueText(i))}</a></li>`).join("")}</ul>` : ""}
      ${this.mode !== "edit" ? `<h4>${H("Where")}</h4>
        <div class="form-group"><label>${H("Folder")}</label><select name="out.folder">${opt("", "—")}${folders.map((f) => opt(f.id, f.name)).join("")}</select></div>
        ${game.user?.isGM && owners.length ? `<div class="form-group"><label>${H("Owner")}</label><select name="out.owner">${opt("", t("(GM only)"))}${owners.map((u) => opt(u.id, u.name)).join("")}</select></div>` : ""}` : ""}
      ${this.mode === "edit" ? `<p class="hint">${H("Apply changes writes only what the builder manages: the racial HD, abilities, size, speeds, senses, advancement, the attacks and abilities listed here, feats and skills. Weapons, gear, class levels and buffs stay as they are.")}</p>` : ""}
      ${!canCreate() && this.mode !== "edit" ? `<p class="hint">${H("New creatures are created for you by the GM's Foundry (a GM needs to be logged in).")}</p>` : ""}
    </div>`;
  }

  /** The SRD creatures most like this one, with their CRs (the DMG's way to set a CR). */
  similarHTML() {
    const c = this.c, s = this.s;
    const sim = similarCreatures(c, s, this.cat?.similar ?? []);
    if (!sim.list.length) return "";
    const fmtCr = (v) => (v === 0.5 ? "1/2" : v === 0.25 ? "1/4" : v === 0.125 ? "1/8" : v === 1 / 3 ? "1/3" : v === 1 / 6 ? "1/6" : v === 1 / 10 ? "1/10" : String(v));
    return `<h4>${H("Similar SRD creatures")}</h4>
      <p class="hint">${H("The SRD sets a new creature's CR by comparing it with two or three similar ones. These are the closest in Hit Dice, hit points, AC, type and size (this creature: {hd} HD, {hp} hp, AC {ac}).", { hd: s.hd, hp: s.hp, ac: s.ac })}</p>
      <table class="aam2-t" style="max-width:640px"><tr><th>${H("Creature")}</th><th class="n">${H("CR")}</th><th>${H("Type")}</th><th>${H("Size")}</th><th class="n">${H("HD")}</th><th class="n">${H("HP")}</th><th class="n">${H("AC")}</th></tr>
        ${sim.list.map((x) => `<tr><td><a data-act="openSimilar" data-id="${esc(x.id)}" title="${H("Open its sheet")}">${esc(x.n)}</a></td><td class="n"><b>${esc(fmtCr(x.crN))}</b></td><td>${esc(typeLabel(x.t))}</td><td>${esc(sizeLabel(x.s))}</td><td class="n">${esc(x.hd)}</td><td class="n">${esc(x.hp)}</td><td class="n">${esc(x.ac)}</td></tr>`).join("")}</table>
      ${sim.cr !== null ? `<p>${sim.low === sim.high ? H("The closest three are CR {cr}.", { cr: fmtCr(sim.cr) }) : H("The closest three are CR {low} to {high}: about CR {cr}.", { low: fmtCr(sim.low), high: fmtCr(sim.high), cr: fmtCr(sim.cr) })}
        ${num(sim.cr) !== num(c.cr) ? `<button type="button" data-act="useSimilarCr" data-cr="${sim.cr}">${H("Use CR {cr}", { cr: fmtCr(sim.cr) })}</button>` : ""}</p>` : ""}
      <p class="hint">${H("A guide only: special attacks, defenses and spell-like abilities count for a lot and aren't weighed here.")}</p>
      <div class="form-group" style="max-width:340px"><label>${H("This creature's CR")}</label><input type="number" step="any" min="0" data-on="crSet" value="${esc(c.cr)}" title="${H("Raise or lower it for its special attacks, defenses and powers (also on the Basics tab).")}"></div>`;
  }
  sideHTML() {
    const c = this.c, s = this.s;
    return `<img class="portrait" src="${esc(c.img || MYSTERY)}"><h3>${esc(c.name || t("(no name)"))}</h3>
      <div class="sub">${sizeType({ size: c.size, type: c.type })} · ${H("CR {cr}", { cr: c.cr })}</div>
      <table><tr><td>${H("Hit Dice")}</td><td class="n">${s.hd}d${esc(c.hd.die)}</td></tr><tr><td>${H("Hit points")}</td><td class="n">${s.hp}</td></tr>
        <tr><td>${H("AC")}</td><td class="n">${s.ac}</td></tr><tr><td>${H("BAB / grapple")}</td><td class="n">${sign(s.bab)} / ${sign(s.grapple)}</td></tr>
        <tr><td>${H("Fort / Ref / Will")}</td><td class="n">${sign(s.saves.fort)} / ${sign(s.saves.ref)} / ${sign(s.saves.will)}</td></tr>
        <tr><td>${H("Feats")}</td><td class="n">${s.featsTaken} / ${s.feats}</td></tr><tr><td>${H("Skill points")}</td><td class="n">${s.skillsSpent} / ${s.skillPoints}</td></tr></table>
      <div class="abil">${ABILITIES.map((a) => `<div><small>${esc(t(a.toUpperCase()))}</small>${s.abilities[a] === null ? "—" : esc(s.abilities[a])}</div>`).join("")}</div>
      ${c.templates.length ? `<div class="hint">${H("Templates")}: ${c.templates.map((x) => esc(x.name)).join(", ")}</div>` : ""}
      ${s.attacks.length ? `<div class="hint">${s.attacks.map((a) => `${a.count > 1 ? `${a.count} ` : ""}${esc(a.name)} ${sign(a.bonus)}`).join(", ")}</div>` : ""}
      ${(this.issues ?? []).length ? `<div class="issues">${this.issues.map((i) => `<div class="${i.severity === "error" ? "bad" : "warn"}"><a data-step="${i.step}">${esc(this.issueText(i))}</a></div>`).join("")}</div>` : ""}`;
  }
}

/** data-on handlers whose change shows only in the summary (no need to redraw the step). */
const QUIET = new Set(["size", "skill", "startType", "crSet", "edField", "edPart"]);
/** What fillFromSrd fills, for the note on Basics. */
const SRD_FIELD = { environment: /*t*/"Environment", organization: /*t*/"Organization", treasure: /*t*/"Treasure", "level adjustment": /*t*/"Level adjustment", advancement: /*t*/"Advancement" };
/** The x that empties a search box. */
const clearBtn = (q) => `<a data-act="clearQ" data-q="${esc(q)}" title="${H("Clear")}" style="flex:0 0 auto;padding:0 4px"><i class="fas fa-xmark"></i></a>`;
/** D35E's damage types for the editor. */
/**
 * Damage types: D35E's own Damage Types compendium (D35E.damage-types: its ids, and its names as the world shows them,
 * translated by Babele), read once; until then, or without it, this list of the same ids.
 */
const DAMAGE_TYPES_SRD = [["damage-bludg", /*t*/"Bludgeoning"], ["damage-piercing", /*t*/"Piercing"], ["damage-slashing", /*t*/"Slashing"],
  ["damage-piercing-bludgeoning", /*t*/"Piercing or bludgeoning"], ["damage-piercing-or-slashing", /*t*/"Piercing or slashing"],
  ["damage-slashing-or-bludgeoning", /*t*/"Slashing or bludgeoning"], ["damage-piercing-or-bludgeoning", /*t*/"Piercing, bludgeoning and slashing"],
  ["energy-acid", /*t*/"Acid"], ["energy-cold", /*t*/"Cold"], ["energy-electric", /*t*/"Electricity"], ["energy-fire", /*t*/"Fire"], ["energy-sonic", /*t*/"Sonic"],
  ["energy-force", /*t*/"Force"], ["energy-negative", /*t*/"Negative energy"], ["energy-positive", /*t*/"Positive energy"], ["energy-divine", /*t*/"Divine"],
  ["damage-untyped-energy", /*t*/"Untyped energy"], ["damage-nonlethal", /*t*/"Nonlethal"], ["damage-precision", /*t*/"Precision"],
  ["damage-healing", /*t*/"Healing"], ["damage-repair", /*t*/"Repair"], ["", /*t*/"Untyped"]];
let DAMAGE_TYPES = DAMAGE_TYPES_SRD.map(([v, l]) => [v, l, false]);
let damageTypesRead = null;
/** Read D35E's Damage Types compendium (once); resolves true when the list changed. */
function loadDamageTypes() {
  return (damageTypesRead ??= (async () => {
    try {
      const pack = game.packs.get("D35E.damage-types");
      const idx = pack ? await pack.getIndex({ fields: ["system.uniqueId"] }) : [];
      const rows = [...idx].map((e) => [e.system?.uniqueId, e.name, true]).filter(([v]) => v);
      if (!rows.length) return false;
      rows.sort((a, b) => a[1].localeCompare(b[1], game.i18n.lang));
      const untyped = rows.some(([v]) => v === "damage-untyped") ? [] : [["", t("Untyped"), true]];
      DAMAGE_TYPES = [...rows, ...untyped];
      return true;
    } catch (e) { console.warn("A&M | D35E damage types", e); return false; }
  })());
}
const dmgLabel = ([, l, own]) => (own ? l : t(l));
/** A feat's name with its choice ("Weapon Focus (Slam)"). */
const featLabel = (f) => (f.choice?.label ? `${String(f.name).replace(/\s*\([^)]*\)\s*$/, "")} (${f.choice.label})` : f.name);
/** A natural attack's extra damage for the attack column (" plus 2d4 acid"). */
function extraDamage(e, win) {
  const s = e.data?.system ?? (win.actor ?? win.source)?.items?.get(e.id)?.system ?? {};
  const extra = (s.damage?.parts ?? []).slice(1).filter((p) => p?.[0]);
  return extra.map((p) => ` ${t("plus")} ${p[0]}${p[2] ? ` ${(() => { const d = DAMAGE_TYPES.find(([v]) => v === p[2]); return d ? dmgLabel(d) : p[2]; })().toLowerCase()}` : ""}`).join("");
}
/** Which list a special attack or ability shows in: where it was added, else by its kind. */
/**
 * A special attack borrowed by the random generator keeps its donor's fixed save DC: make it D35E's automatic one
 * (10 + half its Hit Dice + an ability's modifier), so it fits the new creature.
 */
function autoDc(data) {
  const sv = data?.system?.save;
  if (!sv?.type || sv.dcAutoType) return data;
  data.name = String(data.name ?? "").replace(/,?\s*DC\s*\d+/i, "").replace(/\(\s*\)/, "").trim(); // "…4d6, DC 18)": the donor's DC
  const name = data.name.toLowerCase();
  sv.dcAutoType = "halfHD";
  sv.dcAutoAbility = sv.ability || (/gaze|charm|frightful|fear|curse|dominat|suggest|domin|song|howl|roar|aura|spell/.test(name) ? "cha" : "con");
  return data;
}
const groupOf = (e) => (e.kind === "special" || e.kind === "ability" ? e.group ?? (e.kind === "special" ? "attack" : "quality") : null);

/** Search boxes that only redraw their own results (spells, feats). */
CreatureWindow.prototype._baseInput = CreatureWindow.prototype.onInput;
CreatureWindow.prototype.onInput = function (ev) {
  const el = ev.target;
  if (el.dataset?.slaq !== undefined) { this.slaQ = el.value; this.paint(); return; }
  if (el.dataset?.featq !== undefined) { this.featQ = el.value; this.paint(); return; }
  return this._baseInput(ev);
};

/** Every spell and power in the world's Item compendiums and Items directory (name, level, where). */
async function spellIndex() {
  const out = [];
  for (const p of game.packs) {
    if (p.documentName !== "Item" || p.visible === false) continue;
    // intelligent items' powers are spell items too, but not a creature's spells (D35E's and copies of its compendium)
    if (/intelligent/i.test(p.metadata?.name ?? "")) continue;
    let idx; try { idx = await p.getIndex({ fields: ["type", "system.level", "img"] }); } catch (e) { continue; }
    for (const e of idx) if (e.type === "spell") out.push({ uuid: e.uuid ?? `Compendium.${p.collection}.Item.${e._id}`, name: e.name, img: e.img, level: e.system?.level ?? null, pack: p.title });
  }
  for (const i of game.items ?? []) if (i.type === "spell") out.push({ uuid: i.uuid, name: i.name, img: i.img, level: i.system?.level ?? null, pack: t("Items") });
  return out;
}

/** A new NPC copied from a compendium creature (its items keep their ids, so the plan's edits find them). */
async function copyActor(src, c, folder, ownership = null) {
  const { makeActor } = await import("../foundry/relay.js");
  const data = src.toObject();
  const items = data.items ?? [];
  delete data._id; delete data.items; delete data.effects; delete data.folder; delete data.sort; delete data.ownership;
  data.name = c.name || data.name;
  if (folder) data.folder = folder;
  if (ownership) data.ownership = ownership;
  const actor = await makeActor(data);
  if (items.length) await actor.createEmbeddedDocuments("Item", items, { keepId: true });
  c.hd.itemId = null; // found again on the new actor
  return actor;
}
