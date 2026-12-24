/**
 * A&M — the encounter generator window (GM).
 *
 * The party (the player characters, levels editable, members added or left out), how hard (the DMG's mix of easy,
 * challenging, very difficult and overpowering encounters, one of them, or an exact EL), and where (climate, terrain,
 * creature type). Suggest gives a few encounters made from the creatures' own organizations, each with its EL, how
 * hard it is for this party, the XP each character earns and the treasure; Keep holds one while the rest are
 * suggested again. An encounter's actors can be imported, its tokens put on the scene, or it can be posted to chat.
 */
import { STYLE } from "./style.js";
import { MOD } from "../foundry/catalog.js";
import { suggestEncounters, partyLevel, crText, DIFFICULTY } from "../core/encounter.js";
import { rng, CLIMATES, TERRAINS, CLIMATE_LABEL, TERRAIN_LABEL } from "../core/random-creature.js";
import { CREATURE_TYPES } from "../core/creature.js";
import { loadEncounterPool, partyMembers, importActors, placeTokens, postEncounter, treasureLine, xpLine } from "../foundry/encounter.js";

const A = () => globalThis.AxecleftTools;
const fmt = (s, d) => (d ? String(s).replace(/\{(\w+)\}/g, (m, k) => (d[k] ?? m)) : String(s));
const t = (s, d) => A()?.t?.(s, d, import.meta.url) ?? fmt(s, d);
const esc = (v) => String(v ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const H = (s, d) => esc(t(s, d));
const num = (v, d = 0) => (v === null || v === undefined || v === "" || Number.isNaN(Number(v)) ? d : Number(v));
const opt = (value, label, sel) => `<option value="${esc(value)}"${String(sel ?? "") === String(value) ? " selected" : ""}>${esc(label)}</option>`;
const loc = (k) => (k ? game.i18n.localize(k) : "");
const typeLabel = (k) => loc(CONFIG.D35E?.creatureTypes?.[k]) || k;
const MYSTERY = "icons/svg/mystery-man.svg";
const KEY = () => `axecleft-aam2.encounter.${game.world?.id ?? "world"}`;
const store = {
  get() { try { return JSON.parse(localStorage.getItem(KEY()) ?? "null"); } catch (e) { return null; } },
  set(v) { try { localStorage.setItem(KEY(), JSON.stringify(v)); } catch (e) { /* private mode */ } },
};
const DIFF_MODES = [["mix", /*t*/"The DMG's mix"], ["easy", DIFFICULTY.easy], ["challenging", DIFFICULTY.challenging], ["veryDifficult", DIFFICULTY.veryDifficult], ["overpowering", DIFFICULTY.overpowering], ["el", /*t*/"Encounter Level"]];
const DIFF_COLOR = { easy: "#3c8a3c", challenging: "#b08a1a", veryDifficult: "#c0602a", overpowering: "#b02a2a" };

const LOCAL_STYLE = `<style>
#axecleft-aam2-encounter .window-content { padding: 0; overflow: hidden; display: flex; flex-direction: column; }
#axecleft-aam2-encounter .axecleft-v11-body { flex: 1 1 auto; min-height: 0; height: 100%; }
.aam2 .en-wrap { display: flex; flex: 1 1 auto; min-height: 0; }
.aam2 .en-form { flex: 0 0 300px; overflow-y: auto; padding: 8px 10px; border-right: 1px solid rgba(128,128,128,0.35); }
.aam2 .en-out { flex: 1 1 auto; min-width: 0; overflow-y: auto; padding: 8px 12px; }
.aam2 .en-form .form-group { margin: 3px 0; }
.aam2 .en-form .form-group > label { flex: 0 0 7.5em; }
.aam2 .en-form .form-group select, .aam2 .en-form .form-group input[type=number] { flex: 1 1 auto; }
.aam2 .en-party td input[type=number] { width: 3.4em; }
.aam2 .en-party td.nm { width: 100%; }
.aam2 .en-party td.nm input { width: 100%; text-align: left; }
.aam2 .en-apl { margin: 4px 0; font-weight: bold; }
.aam2 .en-card { border: 1px solid rgba(128,128,128,0.4); border-radius: 6px; padding: 6px 10px; margin: 0 0 10px; background: rgba(128,128,128,0.06); }
.aam2 .en-card.kept { border-color: var(--color-warm-1, #c9593f); box-shadow: inset 3px 0 0 var(--color-warm-1, #c9593f); }
.aam2 .en-card header { display: flex; align-items: center; gap: 8px; }
.aam2 .en-card header h3 { margin: 0; flex: 1; border: none; font-size: 1.15em; }
.aam2 .en-card .diff { color: #fff; border-radius: 10px; padding: 0 8px; font-size: 0.85em; white-space: nowrap; }
.aam2 .en-card .grp { display: flex; align-items: center; gap: 6px; margin: 3px 0; }
.aam2 .en-card .grp img { width: 32px; height: 32px; border: none; object-fit: contain; flex: 0 0 auto; }
.aam2 .en-card .grp a { font-weight: bold; }
.aam2 .en-card p { margin: 2px 0; }
.aam2 .en-card .meta { font-size: 0.9em; opacity: 0.9; }
.aam2 .en-card .acts { display: flex; gap: 4px; flex-wrap: wrap; margin-top: 6px; }
.aam2 .en-card .acts button { flex: 0 0 auto; width: auto; padding: 0 8px; height: 1.9em; line-height: 1.7em; white-space: nowrap; }
.aam2 .en-empty { opacity: 0.8; padding: 30px 10px; text-align: center; }
</style>`;

export class EncounterWindow extends (globalThis.AxecleftTools?.AppV2 ?? foundry.applications.api.ApplicationV2) {
  static DEFAULT_OPTIONS = {
    id: "axecleft-aam2-encounter",
    classes: ["axecleft-aam2"],
    window: { title: "Encounter generator", icon: "fas fa-skull-crossbones", resizable: true },
    position: { width: 940, height: 720 },
  };
  get title() { return t("Encounter generator"); }

  o = null;           // the choices: { party: [{ id, name, level, on }], difficulty, el, climate, terrain, type, count, world, hidden }
  list = [];          // the encounters suggested
  kept = new Set();   // their keys, kept when suggesting again
  pool = null;

  constructor(...args) {
    super(...args);
    const saved = store.get();
    const party = partyMembers();
    this.o = { difficulty: "mix", el: 1, climate: "", terrain: "", type: "", count: 5, world: true, packs: true, hidden: true, ...(saved ?? {}), party };
    // Levels typed in and members left out are remembered for the same characters; added members are kept
    for (const p of party) { const s = saved?.party?.find((x) => x.id === p.id); if (s) { p.on = s.on !== false; if (num(s.level) > 0 && s.typed) { p.level = num(s.level); p.typed = true; } } }
    for (const s of saved?.party ?? []) if (!s.id) party.push(s);
    if (!party.length) party.push({ name: t("Character {n}", { n: 1 }), level: 1, on: true }, { name: t("Character {n}", { n: 2 }), level: 1, on: true }, { name: t("Character {n}", { n: 3 }), level: 1, on: true }, { name: t("Character {n}", { n: 4 }), level: 1, on: true });
  }
  save() { store.set({ ...this.o, party: this.o.party.map((p) => ({ id: p.id ?? null, name: p.name, level: p.level, on: p.on, typed: p.typed })) }); }
  levels() { return this.o.party.filter((p) => p.on !== false && num(p.level) > 0).map((p) => num(p.level)); }

  async _renderHTML() {
    return `${STYLE}${LOCAL_STYLE}<form class="aam2" autocomplete="off" onsubmit="return false">
      <div class="en-wrap"><div class="en-form" data-part="form"></div><div class="en-out" data-part="out"></div></div>
      <footer class="aam2-foot" data-part="foot"></footer></form>`;
  }
  _replaceHTML(result, content) {
    content.innerHTML = result;
    this.root = content.querySelector("form.aam2");
    this.root.addEventListener("click", (ev) => this.onClick(ev));
    this.root.addEventListener("change", (ev) => this.onChange(ev));
    this.paint();
  }
  paint() {
    if (!this.root) return;
    const out = this.root.querySelector('[data-part="out"]'), scroll = out.scrollTop;
    this.root.querySelector('[data-part="form"]').innerHTML = this.formHTML();
    out.innerHTML = this.outHTML(); out.scrollTop = scroll;
    this.root.querySelector('[data-part="foot"]').innerHTML = `${`<button type="button" data-act="toStart" title="${H("Back to the Adventurers and Minions start page")}"><i class="fas fa-house"></i> ${H("Adventurers and Minions")}</button>`}<span class="hint">${H("Encounter Levels, difficulty and XP follow the 3.5 rules; groups come from each creature's organization.")}</span><span class="grow"></span>
      <button type="button" data-act="suggest"><i class="fas fa-dice"></i> ${this.list.length ? H("Suggest again") : H("Suggest encounters")}</button>`;
  }

  formHTML() {
    const o = this.o, lv = this.levels();
    return `<fieldset><legend><i class="fas fa-users"></i> ${H("Party")}</legend>
      <table class="aam2-t en-party"><thead><tr><th></th><th>${H("Character")}</th><th class="n">${H("Level")}</th><th></th></tr></thead><tbody>
      ${o.party.map((p, i) => `<tr class="${p.on === false ? "dim" : ""}"><td><input type="checkbox" data-on="pOn" data-i="${i}"${p.on === false ? "" : " checked"} title="${H("In this encounter's party")}"></td>
        <td class="nm">${p.id ? esc(p.name) : `<input type="text" data-on="pName" data-i="${i}" value="${esc(p.name)}">`}</td>
        <td class="n"><input type="number" min="1" max="40" data-on="pLevel" data-i="${i}" value="${esc(p.level)}"></td>
        <td>${p.id ? "" : `<a data-act="pDel" data-i="${i}" title="${H("Remove")}"><i class="fas fa-xmark"></i></a>`}</td></tr>`).join("")}
      </tbody></table>
      <p><button type="button" data-act="pAdd"><i class="fas fa-plus"></i> ${H("Add a character")}</button> <button type="button" data-act="pReset" title="${H("The player characters again, at their levels")}"><i class="fas fa-rotate"></i></button></p>
      <p class="en-apl">${lv.length ? H("{n} characters, party level {apl}", { n: lv.length, apl: partyLevel(lv) }) : H("No one in the party")}</p>
      ${lv.length && (lv.length <= 3 || lv.length >= 6) ? `<p class="hint">${H("The DMG's party level: the average level, −1 for three characters or fewer, +1 for six or more.")}</p>` : ""}
    </fieldset>
    <fieldset><legend><i class="fas fa-gauge-high"></i> ${H("How hard")}</legend>
      <div class="form-group"><label>${H("Difficulty")}</label><select data-on="set" data-k="difficulty">${DIFF_MODES.map(([k, l]) => opt(k, t(l), o.difficulty)).join("")}</select></div>
      ${o.difficulty === "el" ? `<div class="form-group"><label>${H("Encounter Level")}</label><input type="number" min="1" max="40" data-on="set" data-k="el" value="${esc(o.el)}"></div>` : ""}
      <p class="hint">${H(o.difficulty === "mix" ? "The DMG's mix: about 3 in 10 easy, half challenging (EL = party level), 15% very difficult (+1 to +4) and 5% overpowering (+5 or more)." : o.difficulty === "overpowering" ? "Overpowering encounters (EL +5 or more) should be ones the party can run from, talk past or avoid." : "Easy: EL below the party level. Challenging: equal. Very difficult: +1 to +4. Overpowering: +5 or more.")}</p>
    </fieldset>
    <fieldset><legend><i class="fas fa-mountain-sun"></i> ${H("Where")}</legend>
      <div class="form-group"><label>${H("Climate")}</label><select data-on="set" data-k="climate">${opt("", t("Any"), o.climate)}${CLIMATES.map((k) => opt(k, t(CLIMATE_LABEL[k]), o.climate)).join("")}</select></div>
      <div class="form-group"><label>${H("Terrain")}</label><select data-on="set" data-k="terrain">${opt("", t("Any"), o.terrain)}${TERRAINS.map((k) => opt(k, t(TERRAIN_LABEL[k]), o.terrain)).join("")}</select></div>
      <div class="form-group"><label>${H("Type")}</label><select data-on="set" data-k="type">${opt("", t("Any"), o.type)}${CREATURE_TYPES.map((k) => opt(k, typeLabel(k), o.type)).join("")}</select></div>
    </fieldset>
    <fieldset><legend><i class="fas fa-gear"></i> ${H("Options")}</legend>
      <div class="form-group"><label>${H("Suggestions")}</label><input type="number" min="1" max="12" data-on="set" data-k="count" value="${esc(o.count)}"></div>
      <label class="checkbox"><input type="checkbox" data-on="set" data-k="world"${o.world ? " checked" : ""}> ${H("Include this world's NPCs (with a CR)")}</label><br>
      <label class="checkbox" title="${H("The creatures with a CR in the Actor compendiums of your modules and world (Shared Data…). One with the same name as an SRD creature takes its place (Prefer your own creatures, in A&M's settings).")}"><input type="checkbox" data-on="set" data-k="packs"${o.packs !== false ? " checked" : ""}> ${H("Include your creature compendiums")}</label><br>
      <label class="checkbox"><input type="checkbox" data-on="set" data-k="hidden"${o.hidden ? " checked" : ""}> ${H("Place tokens hidden")}</label>
    </fieldset>`;
  }

  outHTML() {
    if (!this.list.length) return `<div class="en-empty"><p><i class="fas fa-skull-crossbones fa-2x"></i></p><p>${H("Choose the party and where they are, then Suggest encounters.")}</p>${this.none ? `<p><strong>${H("Nothing fit: try another terrain, climate or type, or Any.")}</strong></p>` : ""}</div>`;
    return this.list.map((e, i) => this.cardHTML(e, i)).join("") + (this.short ? `<p class="hint">${H("Only {n} encounters fit what was asked.", { n: this.list.length })}</p>` : "");
  }
  cardHTML(e, i) {
    const kept = this.kept.has(e.key);
    const xp = xpLine(e);
    const tr = treasureLine(e);
    return `<div class="en-card${kept ? " kept" : ""}">
      <header><h3>${H("EL {el}", { el: e.el })}${e.label ? ` · ${esc(cap(e.label))}` : ""}</h3><span class="diff" style="background:${DIFF_COLOR[e.difficulty] ?? "#666"}">${H(DIFFICULTY[e.difficulty] ?? e.difficulty)}</span></header>
      ${e.groups.map((g) => `<div class="grp"><img src="${esc(g.img || MYSTERY)}" alt=""><span>${g.count} ×</span> <a data-act="open" data-uuid="${esc(g.uuid)}">${esc(g.name)}</a> <span class="meta">${H("CR {cr}", { cr: crText(g.cr) })}${g.source === "world" ? ` · ${H("this world")}` : g.source === "compendium" ? ` · ${esc(game.packs.get(String(g.uuid).split(".").slice(1, -2).join("."))?.metadata?.label ?? "")}` : ""}</span></div>`).join("")}
      ${e.notes?.length ? `<p class="meta">${H("Their organization also has: {list}", { list: e.notes.join("; ") })}</p>` : ""}
      ${e.org ? `<p class="meta"><strong>${H("Organization")}:</strong> ${esc(e.org)}</p>` : ""}
      ${e.env ? `<p class="meta"><strong>${H("Environment")}:</strong> ${esc(e.env)}</p>` : ""}
      ${tr ? `<p class="meta"><strong>${H("Treasure")}:</strong> ${esc(tr)}</p>` : ""}
      ${xp ? `<p class="meta"><strong>${H("Experience")}:</strong> ${esc(xp)}</p>` : ""}
      <div class="acts">
        <button type="button" data-act="place" data-i="${i}"><i class="fas fa-location-dot"></i> ${H("Place on the scene")}</button>
        <button type="button" data-act="import" data-i="${i}"><i class="fas fa-file-import"></i> ${H("Import actors")}</button>
        <button type="button" data-act="chat" data-i="${i}"><i class="fas fa-comment"></i> ${H("Post to chat (GM)")}</button>
        <button type="button" data-act="keep" data-i="${i}" class="${kept ? "active" : ""}"><i class="fas fa-thumbtack"></i> ${kept ? H("Kept") : H("Keep")}</button>
        <button type="button" data-act="drop" data-i="${i}" title="${H("Remove")}"><i class="fas fa-xmark"></i></button>
      </div></div>`;
  }

  async working(label, fn) {
    const root = this.root; if (!root) return fn();
    const el = document.createElement("div"); el.className = "aam2-busy"; el.innerHTML = `<div class="pill"><i class="fa-solid fa-rotate fa-spin"></i><span class="lbl">${esc(label)}</span></div>`;
    root.appendChild(el);
    await new Promise((r) => requestAnimationFrame(() => setTimeout(r, 0)));
    try { return await fn(); } catch (e) { console.error(`${MOD} | encounters`, e); ui.notifications?.error(e?.message ?? String(e)); return null; } finally { el.remove(); }
  }

  onClick(ev) {
    const el = ev.target.closest("[data-act]");
    if (!el || el.disabled) return;
    const fn = this.acts[el.dataset.act];
    if (fn) { ev.preventDefault(); fn.call(this, el, ev); }
  }
  onChange(ev) {
    const el = ev.target, fn = el.dataset.on && this.onChanges[el.dataset.on];
    if (!fn) return;
    fn.call(this, el); this.save(); this.paint();
  }
  onChanges = {
    set(el) { const k = el.dataset.k; this.o[k] = el.type === "checkbox" ? el.checked : el.type === "number" ? num(el.value) : el.value; },
    pOn(el) { this.o.party[num(el.dataset.i)].on = el.checked; },
    pName(el) { this.o.party[num(el.dataset.i)].name = el.value; },
    pLevel(el) { const p = this.o.party[num(el.dataset.i)]; p.level = Math.max(1, Math.round(num(el.value, 1))); p.typed = true; },
  };
  acts = {
    toStart() { game.modules.get(MOD)?.api?.backToStart?.(this); },
    async suggest() {
      if (!this.levels().length) return ui.notifications?.warn(t("Add at least one character to the party."));
      await this.working(t("Finding encounters…"), async () => {
        this.pool = await loadEncounterPool({ world: !!this.o.world, packs: this.o.packs !== false });
        const keep = this.list.filter((e) => this.kept.has(e.key));
        const count = Math.max(1, Math.min(12, num(this.o.count, 5)));
        this.list = suggestEncounters(this.pool, { levels: this.levels(), difficulty: this.o.difficulty, el: this.o.el, climate: this.o.climate, terrain: this.o.terrain, type: this.o.type, count, keep }, rng(Date.now()));
        this.none = this.list.length === keep.length && !keep.length;
        this.short = this.list.length < count;
      });
      this.paint();
      this.root?.querySelector('[data-part="out"]')?.scrollTo?.(0, 0);
    },
    keep(el) { const e = this.list[num(el.dataset.i)]; if (!e) return; if (this.kept.has(e.key)) this.kept.delete(e.key); else this.kept.add(e.key); this.paint(); },
    drop(el) { const [e] = this.list.splice(num(el.dataset.i), 1); if (e) this.kept.delete(e.key); this.paint(); },
    async open(el) { const d = await fromUuid(el.dataset.uuid).catch(() => null); d?.sheet?.render(true); },
    async import(el) {
      const e = this.list[num(el.dataset.i)]; if (!e) return;
      await this.working(t("Importing…"), async () => { const got = await importActors(e); ui.notifications?.info(t("{n} actors ready in the Actors directory.", { n: got.length })); });
    },
    async place(el) {
      const e = this.list[num(el.dataset.i)]; if (!e) return;
      await this.working(t("Placing tokens…"), async () => { const made = await placeTokens(e, { hidden: !!this.o.hidden }); ui.notifications?.info(t("{n} tokens placed on {scene}.", { n: made?.length ?? 0, scene: canvas?.scene?.name ?? "" })); });
    },
    async chat(el) { const e = this.list[num(el.dataset.i)]; if (e) await postEncounter(e); },
    pAdd() { this.o.party.push({ name: t("Character {n}", { n: this.o.party.length + 1 }), level: partyLevel(this.levels()) || 1, on: true }); this.save(); this.paint(); },
    pDel(el) { this.o.party.splice(num(el.dataset.i), 1); this.save(); this.paint(); },
    pReset() { this.o.party = partyMembers(); if (!this.o.party.length) this.o.party.push({ name: t("Character {n}", { n: 1 }), level: 1, on: true }); this.save(); this.paint(); },
  };
}
const cap = (s) => String(s).charAt(0).toUpperCase() + String(s).slice(1);
