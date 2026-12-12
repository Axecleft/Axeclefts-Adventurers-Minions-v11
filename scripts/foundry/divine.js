/**
 * A&M — divine rank on the actor (1.14.4.0, Epic): one "Divine Rank" buff D35E calculates (divine bonuses, spell resistance,
 * damage reduction, fire resistance, energy immunities) with the rest of the rank's powers in its description; the
 * condition immunities D35E knows on the actor; and each salient divine ability as a trait (feat) item, with the bonuses
 * D35E can apply. A&M's items carry flags.axeclefts-adventurers-minions.divine / .salient, so an edit replaces them.
 */
import { divineRank, divineStats, SALIENT_BY_KEY, TIER_LABEL } from "../core/divine.js";
import { ENERGY_LABEL } from "../core/creature.js";
import { MOD, skillLabel } from "./catalog.js";

const A = () => globalThis.AxecleftTools;
const t = (s, d) => A()?.t?.(s, d, import.meta.url) ?? (d ? String(s).replace(/\{(\w+)\}/g, (m, k) => (d[k] ?? m)) : String(s));
const esc = (s) => String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const li = (s) => `<li>${s}</li>`;
const gp = (n) => (Number.isFinite(n) ? `${n.toLocaleString()} gp` : t("no limit (artifacts too)"));

/** A choice in words: an energy, a skill, or the text typed. */
export function choiceLabel(s, choice) {
  if (!choice) return "";
  if (s?.choice === "energy") return t(ENERGY_LABEL[choice] ?? choice);
  if (s?.choice === "skill") return skillLabel(`skill.${choice}`) || choice;
  return String(choice);
}

/** The rank's buff (D35E calculates the numbers). */
function rankBuff(rank, sda) {
  const st = divineStats(rank, { sda });
  const r = st.rank, god = r >= 1;
  const changes = [];
  if (r > 0) {
    changes.push([String(r), "ac", "ac", "untyped"], [String(r), "ac", "nac", "untyped"], [String(r), "attack", "attack", "untyped"],
      [String(r), "savingThrows", "allSavingThrows", "untyped"], [String(r), "skills", "skills", "untyped"], [String(r), "abilityChecks", "allChecks", "untyped"]);
  }
  changes.push(["max(0, @abilities.cha.mod)", "ac", "ac", "deflection"], [String(st.sr), "misc", "spellResistance", "base"]);
  const resistances = [[String(st.fire), "energy-fire", false, false], ...st.energyImmune.map((e) => ["", e, true, false])];
  const tier = t(TIER_LABEL[st.tier]);
  const desc = [
    `<p><strong>${esc(t("Divine rank {rank}: {tier}", { rank: r, tier }))}</strong> (${esc(t("SRD, Divine Ranks and Powers"))})</p>`,
    `<p>${esc(t("On the sheet (D35E):"))}</p><ul>`,
    r > 0 ? li(esc(t("+{r} divine bonus on AC (touch too), natural armor, attack rolls, saving throws, skill checks and ability checks", { r }))) : "",
    li(esc(t("Deflection bonus to AC equal to its Charisma bonus"))),
    li(esc(t("Spell resistance {sr}; damage reduction {dr}/epic; fire resistance {fire}", { sr: st.sr, dr: st.dr, fire: st.fire }))),
    god ? li(esc(t("Immune to electricity, cold and acid"))) : "",
    li(esc(t("Maximum hit points for each Hit Die"))),
    `</ul><p>${esc(t("Also (not automated):"))}</p><ul>`,
    li(esc(t("Immortal: doesn't age, eat, sleep or breathe; immune to polymorph, petrification and other form-altering attacks, energy drain, ability drain and damage, and mind-affecting effects"))),
    god ? li(esc(t("Immune to disease, poison, stunning, sleep, paralysis, death effects and disintegration; not killed by massive damage; doesn't automatically fail on a natural 1"))) : "",
    r >= 6 ? li(esc(t("Immune to effects that imprison or banish it (banishment, binding, dimensional anchor, dismissal, imprisonment, repulsion, soul bind, temporal stasis, trap the soul, turning and rebuking)"))) : "",
    r > 0 ? li(esc(t("+{r} on caster level checks and turning checks", { r }))) : "",
    r >= 11 ? li(esc(t("Gets a 20 on every check it must make"))) : r >= 6 ? li(esc(t("Can take 10 on any check"))) : "",
    r >= 16 ? li(esc(t("Gets the best possible result on checks, saves, attacks and damage (still rolls for critical threats); its spells are maximized"))) : "",
    god ? li(esc(t("Divine aura up to {aura} (Will DC 10 + {r} + Cha modifier): fascination, shaken, or +4/-4 morale", { aura: st.aura, r }))) : "",
    god ? li(esc(t("Senses to {n} mile(s); remote sensing of {k} places; blocks the senses of equal or lower deities", { n: st.senseMiles, k: st.remoteSenses }))) : "",
    god ? li(esc(t("Automatic actions: up to DC {dc}, {n} free actions a round", { dc: st.autoDC, n: st.autoActions }))) : "",
    god ? li(esc(t("Creates magic items of its portfolio without the feat, up to {price}", { price: gp(st.itemPrice) }))) : "",
    god ? li(esc(t("Domain powers {r} times a day; domain spells as spell-like abilities at will (caster level 10 + {r}, DC 10 + spell level + Cha bonus + {r})", { r }))) : "",
    god ? li(esc(t("Grants spells; speaks and reads every language; remote communication; greater teleport at will{plane}", { plane: r >= 6 ? t(", plane shift at will") : "" }))) : "",
    god ? li(esc(t("Controls its realm (radius {radius} on an Outer Plane)", { radius: st.realmOuter }))) : "",
    !god ? li(esc(t("A quasi-deity grants no spells and has no salient divine abilities"))) : "",
    `</ul>`,
  ].join("");
  return {
    name: `${t("Divine Rank")} ${r} (${tier})`, type: "buff", img: "icons/svg/sun.svg",
    system: { buffType: "perm", active: true, level: r, changes, damageReduction: [[String(st.dr), "epic"]], resistances, description: { value: desc } },
    flags: { [MOD]: { divine: { rank: r, ci: st.ci } } },
    _ci: st.ci,
  };
}

/** A salient divine ability as a trait. */
function salientItem(x, rank) {
  const s = SALIENT_BY_KEY.get(x.key);
  if (!s) return null;
  const ch = choiceLabel(s, x.choice);
  const changes = [], resistances = [];
  if (x.key === "divineSkillFocus" && x.choice) changes.push([`10 + ${rank}`, "skill", `skill.${x.choice}`, "untyped"]);
  if (x.key === "divineFastHealing") changes.push([`20 + ${rank}`, "misc", "fastHeal", "base"]);
  if (x.key === "increasedEnergyResistance" && x.choice) resistances.push([String(rank), x.choice, false, false]);
  if (x.key === "divineFireMastery") resistances.push(["", "energy-fire", true, false]);
  const auto = changes.length || resistances.length || ["increasedSpellResistance", "increasedDamageReduction", "extraEnergyImmunity"].includes(x.key);
  const desc = `<p><strong>${esc(t("Salient divine ability"))}</strong>${ch ? ` (${esc(ch)})` : ""}</p><p>${esc(t(s.sum))}</p>${auto ? `<p><em>${esc(t("D35E applies its bonus (on this item or on the Divine Rank buff)."))}</em></p>` : ""}`;
  return {
    name: ch ? `${t(s.name)} (${ch})` : t(s.name), type: "feat", img: "icons/svg/sun.svg",
    system: { featType: "trait", changes, resistances, description: { value: desc } },
    flags: { [MOD]: { salient: { key: x.key, choice: x.choice ?? "" } } },
  };
}

/** Put the plan's divine rank on the actor (or take it off), replacing what A&M put there before. */
export async function syncDivine(actor, plan) {
  const mine = (it) => { const f = it.flags?.[MOD]; return !!(f?.divine || f?.salient); };
  const old = actor.items.filter(mine);
  // Condition immunities: the actor's own (without the ones A&M added before), then the rank's that it didn't have
  const had = actor.system?.traits?.ci?.value ?? [];
  const base = new Set(had);
  for (const c of old.flatMap((it) => it.flags?.[MOD]?.divine?.ci ?? [])) base.delete(c);
  const rank = divineRank(plan);
  const add = [];
  let addedCi = [];
  if (rank !== null) {
    const sda = rank >= 1 ? (plan.divine?.abilities ?? []).filter((x) => SALIENT_BY_KEY.has(x.key)) : [];
    const buff = rankBuff(rank, sda);
    addedCi = buff._ci.filter((c) => !base.has(c)); delete buff._ci;
    buff.flags[MOD].divine.ci = addedCi; // only the ones A&M adds, so an edit takes off no more than that
    add.push(buff, ...sda.map((x) => salientItem(x, rank)).filter(Boolean));
  }
  if (old.length) await actor.deleteEmbeddedDocuments("Item", old.map((it) => it.id));
  if (add.length) await actor.createEmbeddedDocuments("Item", add);
  const now = [...base, ...addedCi];
  if (had.length !== now.length || had.some((c) => !now.includes(c))) await actor.update({ "system.traits.ci.value": now });
}

/** Read the divine rank A&M put on an actor back into a plan (edit). */
export function readDivine(actor) {
  const buff = actor.items.find((it) => it.flags?.[MOD]?.divine);
  if (!buff) return null;
  return {
    rank: Number(buff.flags[MOD].divine.rank) || 0,
    abilities: actor.items.filter((it) => it.flags?.[MOD]?.salient).map((it) => ({ key: it.flags[MOD].salient.key, choice: it.flags[MOD].salient.choice ?? "" })),
  };
}
