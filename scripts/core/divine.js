/**
 * A&M — divine rank (1.14.4.0, Epic support): quasi-deities (rank 0) to greater deities (rank 16–20), SRD "Divine Ranks
 * and Powers" and "Salient Divine Abilities". Pure JavaScript (no Foundry calls).
 *
 * plan.divine = { rank: 0…20 | null, abilities: [{ key, choice }] }  (null or missing: not divine)
 */

export const MAX_RANK = 20;
/** The plan's divine rank (a number) or null. */
export function divineRank(plan) {
  const r = plan?.divine?.rank;
  if (r === null || r === undefined || r === "") return null;
  const n = Math.floor(Number(r));
  return Number.isFinite(n) && n >= 0 ? Math.min(n, MAX_RANK) : null;
}
export const isDivine = (plan) => divineRank(plan) !== null;

/** The rank's category key: quasi, demigod, lesser, intermediate, greater. */
export const rankTier = (r) => (r <= 0 ? "quasi" : r <= 5 ? "demigod" : r <= 10 ? "lesser" : r <= 15 ? "intermediate" : "greater");
export const TIER_LABEL = { quasi: /*t*/"Quasi-deity", demigod: /*t*/"Demigod", lesser: /*t*/"Lesser deity", intermediate: /*t*/"Intermediate deity", greater: /*t*/"Greater deity" };
const BY_TIER = (r, a) => a[["quasi", "demigod", "lesser", "intermediate", "greater"].indexOf(rankTier(r))];

/** What a divine rank gives (SRD), with the salient abilities that change the numbers. */
export function divineStats(rank, { sda = [] } = {}) {
  const r = Math.max(0, Math.min(MAX_RANK, Number(rank) || 0));
  const has = (k) => sda.filter((x) => x.key === k).length;
  const god = r >= 1;
  const out = {
    rank: r, tier: rankTier(r), bonus: r,
    sr: 32 + r + 20 * has("increasedSpellResistance"),
    dr: BY_TIER(r, [10, 15, 20, 25, 30]) + (has("increasedDamageReduction") ? 5 : 0),
    fire: 5 + r,
    energyImmune: god ? ["energy-electric", "energy-cold", "energy-acid"] : [],
    // D35E's condition immunities (traits.ci); the rest of the immunities are in the description
    ci: ["mindAffecting", "energyDrain", "petrify", ...(god ? ["disease", "poison", "stun", "sleep", "paralyze"] : [])],
    sdaMin: r, // SRD: at least one salient divine ability per divine rank
    senseMiles: r, remoteSenses: god ? BY_TIER(r, [0, 2, 5, 10, 20]) : 0,
    autoDC: god ? BY_TIER(r, [0, 15, 20, 25, 30]) : 0, autoActions: god ? BY_TIER(r, [0, 2, 5, 10, 20]) : 0,
    itemPrice: god ? BY_TIER(r, [0, 4500, 30000, 200000, Infinity]) : 0,
    aura: !god ? "" : r <= 5 ? `${10 * r} ft.` : r <= 15 ? `${100 * r} ft.` : `${r} mile${r > 1 ? "s" : ""}`,
    realmOuter: !god ? "" : r <= 5 ? `${100 * r} ft.` : BY_TIER(r, ["", "", "1 mile", "10 miles", "100 miles"]),
  };
  if (has("extraEnergyImmunity")) for (const x of sda.filter((s) => s.key === "extraEnergyImmunity")) if (x.choice && !out.energyImmune.includes(x.choice)) out.energyImmune.push(x.choice);
  return out;
}

/* -------------------------------------------- */
/*  Salient divine abilities                    */
/* -------------------------------------------- */

/**
 * [key, name, prerequisites, summary, choice?]
 * Prerequisites: rank (minimum divine rank; 1 for all), ab {str…: min}, bab, feats [English names], cls {English class: level},
 * cl (spellcaster level), domain, align ("good" | "evil" | "lawful" | "chaotic"), sda [keys] (all), anySda [keys] (one of),
 * skills {D35E key: ranks}, choiceRanks (ranks in the chosen skill), special (checked by the GM).
 * choice: weapon | skill | energy | domain | ability | school | metamagic | creature | text
 */
const S = (key, name, req, sum, choice = null) => ({ key, name, req: { rank: 1, ...req }, sum, choice });
export const SALIENT = [
  S("alterForm", /*t*/"Alter Form", { sda: ["alterSize"] }, /*t*/"As a move action, change into any corporeal form, gaining the limbs, wings, fins or gills it allows."),
  S("alterReality", /*t*/"Alter Reality", { ab: { cha: 29 } }, /*t*/"A wish-like power: duplicate spells of 9th level or lower, make effects permanent, create objects, creatures or magic items for a time, reshape terrain."),
  S("alterSize", /*t*/"Alter Size", {}, /*t*/"As a free action, change size anywhere from Fine to Colossal, and resize up to 100 lb. of objects touched."),
  S("annihilatingStrike", /*t*/"Annihilating Strike", { rank: 11, bab: 20, ab: { str: 25 } }, /*t*/"A melee hit can obliterate the target (Fortitude DC 20 + divine rank + damage dealt) or destroy an unattended nonmagical object."),
  S("arcaneMastery", /*t*/"Arcane Mastery", { cl: 1, ab: { int: 29 }, feats: ["Spell Mastery"] }, /*t*/"Prepares any wizard spell without a spellbook, and can invent new spells."),
  S("areaDivineShield", /*t*/"Area Divine Shield", { rank: 6, ab: { cha: 29 }, sda: ["divineShield"] }, /*t*/"A divine shield as a barrier of one 10-ft. square per divine rank, or a sphere or hemisphere of 1 ft. radius per rank."),
  S("automaticMetamagic", /*t*/"Automatic Metamagic", { cl: 1 }, /*t*/"Applies one metamagic feat to one class's spells or spell-like abilities as a free action, without a higher slot.", "metamagic"),
  S("avatar", /*t*/"Avatar", { rank: 6, ab: { cha: 29 } }, /*t*/"Creates avatars (alter egos at half the deity's divine rank): up to 5, 10 or 20 by the deity's category."),
  S("banestrike", /*t*/"Banestrike", { bab: 20 }, /*t*/"A chosen weapon gets +4 on attack rolls and +4d6 damage against a designated kind of foe.", "creature"),
  S("battlesense", /*t*/"Battlesense", {}, /*t*/"Can't be surprised or flanked (nor sneak attacked) except by deities of higher rank, and keeps its Dexterity bonus to AC."),
  S("callCreatures", /*t*/"Call Creatures", {}, /*t*/"Summons creatures of a specified kind, of up to divine rank HD each, up to divine rank creatures at a time.", "creature"),
  S("clearsight", /*t*/"Clearsight", { rank: 6, ab: { wis: 29 } }, /*t*/"Sees through illusions, transmutations and disguises within 10 ft. per divine rank."),
  S("commandPlants", /*t*/"Command Plants", {}, /*t*/"Plant growth within 1 mile per divine rank each day, and can charm, animate or entangle plants."),
  S("controlCreatures", /*t*/"Control Creatures", {}, /*t*/"Each day controls up to divine rank creatures of a specified kind (like dominate, not mind-affecting), up to 10 × divine rank at a time.", "creature"),
  S("craftArtifact", /*t*/"Craft Artifact", { feats: ["Craft Magic Arms and Armor", "Craft Rod", "Craft Staff", "Craft Wand", "Craft Wondrous Item", "Forge Ring", "Scribe Scroll"] }, /*t*/"Crafts artifacts and magic items beyond the normal limits."),
  S("createObject", /*t*/"Create Object", { rank: 6, ab: { int: 29 } }, /*t*/"As a full-round action, creates simple nonmagical objects of up to 50 lb. or 10 cu. ft. per divine rank (more in its own realm)."),
  S("createGreaterObject", /*t*/"Create Greater Object", { rank: 11, ab: { int: 29 }, sda: ["createObject"] }, /*t*/"Creates objects of up to 100 lb. or 20 cu. ft. per divine rank; rests 10 minutes per 100 gp of value beyond the first."),
  S("divineAirMastery", /*t*/"Divine Air Mastery", { domain: "Air" }, /*t*/"A bonus equal to divine rank fighting airborne foes, perfect flight, and senses creatures disturbing the air within 10 ft. per rank."),
  S("divineArchery", /*t*/"Divine Archery", { bab: 20, ab: { dex: 29 }, feats: ["Point Blank Shot", "Far Shot"] }, /*t*/"Shoots any target it can see with no range increments, and as a full-round action fires a volley at every foe within 10 ft. per divine rank."),
  S("divineArmorMastery", /*t*/"Divine Armor Mastery", { feats: ["Armor Proficiency (Light)", "Armor Proficiency (Medium)"] }, /*t*/"Ignores the maximum Dexterity bonus of light and medium armor."),
  S("divineBard", /*t*/"Divine Bard", { cls: { Bard: 20 } }, /*t*/"Bard abilities raised to a deity's level (see the SRD)."),
  S("divineBattleMastery", /*t*/"Divine Battle Mastery", { cls: { Fighter: 20 }, ab: { int: 13, dex: 13 }, feats: ["Combat Reflexes", "Dodge", "Combat Expertise", "Mobility", "Spring Attack", "Whirlwind Attack"], domain: "War" }, /*t*/"Unlimited attacks of opportunity, and as a full-round action attacks every foe within reach."),
  S("divineBlast", /*t*/"Divine Blast", { ab: { cha: 29 } }, /*t*/"Ray attacks (3 + Charisma bonus times a day) dealing 1d12 per divine rank plus 1d12 per point of Charisma bonus."),
  S("divineBlessing", /*t*/"Divine Blessing", { special: /*t*/"the chosen ability score 40" }, /*t*/"Grants a +6 enhancement bonus to one ability score for a day to up to divine rank mortals.", "ability"),
  S("divineCelerity", /*t*/"Divine Celerity", { ab: { dex: 29 } }, /*t*/"Acts as if hasted, for a number of minutes a day equal to divine rank; starting it is a free action."),
  S("divineCreation", /*t*/"Divine Creation", { rank: 16, ab: { int: 29 }, sda: ["createObject", "createGreaterObject"] }, /*t*/"Creates mortal creatures and magic items, with long rests afterwards."),
  S("divineDodge", /*t*/"Divine Dodge", { ab: { dex: 29 } }, /*t*/"Physical attacks and single-target spells miss 50% + divine rank of the time; area effects may also fail."),
  S("divineDruid", /*t*/"Divine Druid", { cls: { Druid: 20 } }, /*t*/"Wild shape gives the form's extraordinary and supernatural abilities, into animals, magical beasts or plants from Fine to Colossal."),
  S("divineEarthMastery", /*t*/"Divine Earth Mastery", { domain: "Earth" }, /*t*/"A bonus fighting on the ground, burrows and glides through earth, tremorsense, and controls earth and metal."),
  S("divineFastHealing", /*t*/"Divine Fast Healing", { special: /*t*/"Con 29 or the fast healing special quality" }, /*t*/"Fast healing 20 + divine rank; lost limbs reattach at once."),
  S("divineFireMastery", /*t*/"Divine Fire Mastery", { domain: "Fire" }, /*t*/"A bonus fighting with or near fire, immunity to fire, senses heat within 10 ft. per divine rank, and controls nonmagical fire."),
  S("divineGlibness", /*t*/"Divine Glibness", { ab: { cha: 29 }, skills: { blf: 40 }, domain: "Trickery" }, /*t*/"As a full-round action, a mass suggestion on up to 10 + divine rank creatures."),
  S("divineInspiration", /*t*/"Divine Inspiration", {}, /*t*/"Fills up to divine rank creatures with courage, despair, dread, frenzy, hope, rage or love.", "text"),
  S("divineMonk", /*t*/"Divine Monk", { cls: { Monk: 20 } }, /*t*/"Unarmed strikes become +5 keen, lawful, vorpal slashing weapons (2d12 base), and it deflects ranged attacks."),
  S("divinePaladin", /*t*/"Divine Paladin", { cls: { Paladin: 20 } }, /*t*/"Aura of courage (+8 morale against fear) to 100 ft., a celestial mount, and ten smites a day with +3 damage per class level."),
  S("divineRadiance", /*t*/"Divine Radiance", { align: "good", domain: "Sun" }, /*t*/"Light to 10 ft. per divine rank that burns undead (2d8 a round), and rays of scorching light."),
  S("divineRage", /*t*/"Divine Rage", { cls: { Barbarian: 20 } }, /*t*/"Rages up to divine rank times a day for an hour: +10 Str and Con, +5 on Will saves, and an extra attack."),
  S("divineRanger", /*t*/"Divine Ranger", { cls: { Ranger: 20 }, ab: { wis: 25 }, skills: { sur: 40, kna: 30 } }, /*t*/"Weapons against favored enemies get a +2 bane bonus; tracks across water, underwater and through the air."),
  S("divineRecall", /*t*/"Divine Recall", {}, /*t*/"A perfect memory of every event of one specified kind.", "text"),
  S("divineRogue", /*t*/"Divine Rogue", { cls: { Rogue: 20 }, feats: ["Dodge"], special: /*t*/"improved evasion and defensive roll" }, /*t*/"Negates the damage of a designated dodge target, trap sense, appraises treasure at a glance and knows what others carry."),
  S("divineShield", /*t*/"Divine Shield", { ab: { cha: 29 } }, /*t*/"A shield (free action, 10 minutes) that stops 10 points of damage per divine rank; 3 + Constitution bonus times a day."),
  S("divineSkillFocus", /*t*/"Divine Skill Focus", { choiceRanks: 23 }, /*t*/"+10 + divine rank on checks with the chosen skill.", "skill"),
  S("divineSneakAttack", /*t*/"Divine Sneak Attack", { special: /*t*/"sneak attack +10d6 and crippling strike" }, /*t*/"+3d6 sneak attack damage; attacks of opportunity are sneak attacks; can flank deities of equal or lower rank."),
  S("divineSpellFocus", /*t*/"Divine Spell Focus", { feats: ["Spell Focus", "Greater Spell Focus"] }, /*t*/"Adds half its divine rank to the save DCs of one school's spells.", "school"),
  S("divineSpellcasting", /*t*/"Divine Spellcasting", { cl: 20 }, /*t*/"Casts spells above 9th level (by its key ability), provokes no attacks of opportunity when casting."),
  S("divineSplendor", /*t*/"Divine Splendor", { rank: 16, ab: { cha: 26 } }, /*t*/"Mortals within 10 ft. per divine rank who see its true form die, no save."),
  S("divineStorm", /*t*/"Divine Storm", { rank: 11 }, /*t*/"A vortex to 10 ft. per divine rank that stops missiles, expels creatures of the opposed alignment and harms opposed moral alignments."),
  S("divineWaterMastery", /*t*/"Divine Water Mastery", { domain: "Water" }, /*t*/"A bonus fighting in water, a swim speed, a tidal wave as a full-round action, and senses creatures touching water."),
  S("divineWeaponFocus", /*t*/"Divine Weapon Focus", {}, /*t*/"+4 on attack rolls with the chosen weapon (stacks with other Weapon Focus).", "weapon"),
  S("divineWeaponMastery", /*t*/"Divine Weapon Mastery", { cls: { Fighter: 20 }, domain: "War" }, /*t*/"Weapon Focus, Weapon Specialization and Improved Critical with all simple and martial weapons."),
  S("divineWeaponSpecialization", /*t*/"Divine Weapon Specialization", { bab: 20, sda: ["divineWeaponFocus"] }, /*t*/"+divine rank damage with the weapon of its Divine Weapon Focus.", "weapon"),
  S("energyBurst", /*t*/"Energy Burst", {}, /*t*/"A burst of energy (of a chosen kind) to 10 ft. per divine rank dealing 1d8 per divine rank, half on a successful save.", "energy"),
  S("energyStorm", /*t*/"Energy Storm", { rank: 11 }, /*t*/"A vortex of energy to 10 ft. per divine rank that stops missiles and deals energy and holy damage each round.", "energy"),
  S("extraDomain", /*t*/"Extra Domain", { rank: 6 }, /*t*/"One more domain for the deity's list.", "domain"),
  S("extraEnergyImmunity", /*t*/"Extra Energy Immunity", { rank: 6, special: /*t*/"resistance to the chosen energy" }, /*t*/"Immunity to the chosen energy: acid, cold, electricity, fire or sonic.", "energy"),
  S("extraSenseEnhancement", /*t*/"Extra Sense Enhancement", { ab: { wis: 29 } }, /*t*/"One sense reaches 1 mile farther per divine rank, or ignores one kind of barrier (10 ft. per rank).", "text"),
  S("footsore", /*t*/"Footsore", { domain: "Travel" }, /*t*/"Fatigues up to divine rank creatures a day, halving their speed (Fortitude DC 10 + Charisma modifier + divine rank)."),
  S("freeMove", /*t*/"Free Move", { ab: { dex: 29 }, sda: ["divineCelerity"] }, /*t*/"Once a round, moves up to its speed as a free action."),
  S("frightfulPresence", /*t*/"Frightful Presence", { ab: { cha: 24 } }, /*t*/"A chosen action makes foes within 30 ft. save (Will) or be shaken or panicked."),
  S("giftOfLife", /*t*/"Gift of Life", {}, /*t*/"Brings any dead creature back to life, however long dead and whatever is left of the body, as true resurrection."),
  S("growCreature", /*t*/"Grow Creature", {}, /*t*/"Animal growth on up to divine rank creatures a day, lasting a day."),
  S("handOfDeath", /*t*/"Hand of Death", {}, /*t*/"Kills a mortal it can sense (Fortitude DC 20 + Charisma bonus + divine rank); 10d6 damage even on a successful save."),
  S("increasedDamageReduction", /*t*/"Increased Damage Reduction", { ab: { con: 29 } }, /*t*/"Damage reduction +5, also overcome only by the alignment opposed to its own. Only once."),
  S("increasedEnergyResistance", /*t*/"Increased Energy Resistance", {}, /*t*/"Resistance to the chosen energy equal to its divine rank (more if it already resists it, see the SRD). Can be taken again.", "energy"),
  S("increasedSpellResistance", /*t*/"Increased Spell Resistance", {}, /*t*/"Spell resistance +20. Stacks if taken again."),
  S("indomitableStrength", /*t*/"Indomitable Strength", { ab: { str: 40 }, domain: "Strength" }, /*t*/"+25 divine bonus on opposed Strength checks, grapples included."),
  S("instantCounterspell", /*t*/"Instant Counterspell", {}, /*t*/"Counters any spell it sees cast, as a free action (with a Spellcraft check)."),
  S("instantMove", /*t*/"Instant Move", { rank: 6, ab: { dex: 29 } }, /*t*/"As a move action, teleports up to 30 ft. per divine rank (like dimension door)."),
  S("irresistibleBlows", /*t*/"Irresistible Blows", { special: /*t*/"Weapon Focus and Improved Critical with the chosen melee weapon" }, /*t*/"Its hits with the chosen weapon are touch attacks, and the target saves (Fortitude) or is stunned for 1d10 rounds.", "weapon"),
  S("irresistiblePerformance", /*t*/"Irresistible Performance", { skills: { prf: 40 } }, /*t*/"Full-round performances, divine rank times a day, on up to divine rank creatures within 10 ft. per rank."),
  S("knowDeath", /*t*/"Know Death", {}, /*t*/"Knows when and how any mortal will die by looking at it."),
  S("knowSecrets", /*t*/"Know Secrets", {}, /*t*/"Learns a creature's whole history by looking at it (Will DC 10 + Charisma modifier + divine rank to resist)."),
  S("layCurse", /*t*/"Lay Curse", {}, /*t*/"Bestow curse on up to divine rank creatures a day; only deities of equal or lower rank save."),
  S("layQuest", /*t*/"Lay Quest", {}, /*t*/"Geas or quest on up to divine rank mortals a day; only a deity of equal or higher rank can remove it."),
  S("lifeAndDeath", /*t*/"Life and Death", { rank: 6, anySda: ["giftOfLife", "handOfDeath"] }, /*t*/"Kills or restores any mortal, across the planes."),
  S("lifeDrain", /*t*/"Life Drain", { domain: "Death" }, /*t*/"A cloud of darkness to 10 ft. per divine rank: Will save or die, and two negative levels even on a save."),
  S("massDivineBlast", /*t*/"Mass Divine Blast", { rank: 6, ab: { cha: 29 }, sda: ["divineBlast"] }, /*t*/"Divine Blast on several targets or an area (cone, burst, spread or cylinder)."),
  S("massLifeAndDeath", /*t*/"Mass Life and Death", { rank: 16, anySda: ["giftOfLife", "handOfDeath"], sda: ["lifeAndDeath"] }, /*t*/"Life and Death on any number of mortals in range."),
  S("masterCrafter", /*t*/"Master Crafter", { special: /*t*/"23 ranks in two Craft skills" }, /*t*/"Everything it crafts is masterwork, with double hit points and +10 break DC."),
  S("mindOfTheBeast", /*t*/"Mind of the Beast", {}, /*t*/"Gives sentience to up to divine rank plants or animals for a day, or turns creatures into plants or animals (Fortitude save)."),
  S("possessMortal", /*t*/"Possess Mortal", { ab: { cha: 29 } }, /*t*/"Possesses a mortal it senses (Will save if unwilling), who becomes an avatar."),
  S("powerOfLuck", /*t*/"Power of Luck", { domain: "Luck" }, /*t*/"A +1 luck bonus or -1 penalty per divine rank to up to divine rank creatures for a day."),
  S("powerOfNature", /*t*/"Power of Nature", {}, /*t*/"Natural effects (weather, earthquakes…) within 1 mile per divine rank, as a full-round action."),
  S("powerOfTruth", /*t*/"Power of Truth", {}, /*t*/"Always knows a lie (except from deities of equal or higher rank), and can make up to divine rank creatures speak only the truth."),
  S("rejuvenation", /*t*/"Rejuvenation", { rank: 11, sda: ["divineFastHealing"] }, /*t*/"Killed, it re-forms after 10d10 days, fewer by its divine rank."),
  S("seeMagic", /*t*/"See Magic", { domain: "Magic" }, /*t*/"A constant greater arcane sight on everything it sees."),
  S("shapechange", /*t*/"Shapechange", { rank: 11, sda: ["alterSize", "alterForm"] }, /*t*/"Takes any living form (animal, dragon, fey, giant, humanoid…) with +20 on Disguise checks."),
  S("shiftForm", /*t*/"Shift Form", { rank: 6, sda: ["alterSize", "alterForm"] }, /*t*/"Takes the forms named in its description, with their physical and natural abilities.", "text"),
  S("speakWithCreatures", /*t*/"Speak with Creatures", {}, /*t*/"Speaks with creatures of a specified kind, like speak with animals or plants.", "creature"),
  S("spontaneousWizardSpells", /*t*/"Spontaneous Wizard Spells", { rank: 6, cls: { Wizard: 1 }, ab: { int: 29 }, feats: ["Spell Mastery"], sda: ["arcaneMastery"] }, /*t*/"Casts wizard spells spontaneously, as a cleric casts cure spells."),
  S("stride", /*t*/"Stride", { domain: "Travel" }, /*t*/"Doubles overland speed, no limit on jumps, and doubles the speed of up to divine rank creatures a day."),
  S("sunderAndDisjoin", /*t*/"Sunder and Disjoin", {}, /*t*/"Its touch destroys an item used against it (disintegrate and disjunction, DC 19 + Charisma modifier)."),
  S("supremeInitiative", /*t*/"Supreme Initiative", { ab: { dex: 29 }, feats: ["Improved Initiative"] }, /*t*/"Always acts first in a round; several such deities act by rank."),
  S("trueKnowledge", /*t*/"True Knowledge", { rank: 11, ab: { int: 40 }, domain: "Knowledge", special: /*t*/"bardic knowledge or lore, 10th level in that class" }, /*t*/"Never fails a bardic knowledge check, speaks all languages, and has legend lore and analyze dweomer at will."),
  S("trueShapechange", /*t*/"True Shapechange", { rank: 16, sda: ["alterSize", "alterForm", "shapechange"] }, /*t*/"Takes any form, living or not, corporeal or not, with its supernatural abilities."),
  S("undeadMastery", /*t*/"Undead Mastery", { rank: 14, cls: { Cleric: 17 } }, /*t*/"Commands or destroys undead as a free action, up to divine rank at a time."),
  S("undeadQualities", /*t*/"Undead Qualities", {}, /*t*/"Has the qualities of an undead creature (see the SRD)."),
  S("waveOfChaos", /*t*/"Wave of Chaos", { align: "chaotic" }, /*t*/"A wave of confusion to 10 ft. per divine rank (Will DC 10 + Charisma modifier + divine rank)."),
  S("woundEnemy", /*t*/"Wound Enemy", { bab: 20 }, /*t*/"Its wounds bleed 1d6 a round each until a Heal check (DC 15 + divine rank) or healing magic stops them."),
];
export const SALIENT_BY_KEY = new Map(SALIENT.map((s) => [s.key, s]));
/** Abilities that can be taken more than once (SRD: "Can be taken again" / "Stacks"). */
export const REPEATABLE = new Set(["increasedEnergyResistance", "increasedSpellResistance", "extraDomain", "extraEnergyImmunity", "divineSkillFocus", "divineWeaponFocus", "divineWeaponSpecialization", "divineSpellFocus", "automaticMetamagic", "banestrike", "callCreatures", "controlCreatures", "speakWithCreatures", "divineRecall", "extraSenseEnhancement", "energyBurst"]);

export const ENERGIES = ["energy-acid", "energy-cold", "energy-electric", "energy-fire", "energy-sonic"];
const lower = (s) => String(s ?? "").trim().toLowerCase();
const baseEn = (s) => lower(String(s ?? "").replace(/\s*\([^)]*\)\s*$/, ""));
const domainName = (s) => lower(s).replace(/\s*domain\s*$/, "");

/**
 * The character, as the prerequisites need it: { rank, abilities, bab, cl, classLevels: Map en → levels, feats: Set
 * (lower-case base names), ranks: { key: n }, domains: Set (lower-case), alignment ("ng"…), sda: [{ key, choice }] }.
 */
export function salientIssues(s, ctx, choice) {
  const req = s.req ?? {}, out = [];
  if ((ctx.rank ?? 0) < (req.rank ?? 1)) out.push({ key: "rank", min: req.rank ?? 1 });
  for (const [a, min] of Object.entries(req.ab ?? {})) if ((ctx.abilities?.[a] ?? 0) < min) out.push({ key: "ab", ability: a, min });
  if (req.bab && (ctx.bab ?? 0) < req.bab) out.push({ key: "bab", min: req.bab });
  if (req.cl && (ctx.cl ?? 0) < req.cl) out.push({ key: "cl", min: req.cl });
  for (const [en, min] of Object.entries(req.cls ?? {})) if ((ctx.classLevels?.get(lower(en)) ?? 0) < min) out.push({ key: "cls", cls: en, min });
  for (const f of req.feats ?? []) if (!ctx.feats?.has(lower(f))) out.push({ key: "feat", feat: f });
  for (const [k, min] of Object.entries(req.skills ?? {})) if ((ctx.ranks?.[k] ?? 0) < min) out.push({ key: "skill", skill: k, min });
  if (req.choiceRanks && choice && (ctx.ranks?.[choice] ?? 0) < req.choiceRanks) out.push({ key: "skill", skill: choice, min: req.choiceRanks });
  if (req.domain && !ctx.domains?.has(domainName(req.domain))) out.push({ key: "domain", domain: req.domain });
  if (req.align) {
    const a = String(ctx.alignment ?? "tn");
    const ok = { good: a[1] === "g", evil: a[1] === "e", lawful: a[0] === "l", chaotic: a[0] === "c" }[req.align];
    if (!ok) out.push({ key: "align", align: req.align });
  }
  const have = new Set((ctx.sda ?? []).map((x) => x.key));
  for (const k of req.sda ?? []) if (!have.has(k)) out.push({ key: "sda", sda: k });
  if (req.anySda?.length && !req.anySda.some((k) => have.has(k))) out.push({ key: "anySda", list: req.anySda });
  return out;
}

/** The issues of the plan's divine rank: [[code, data, severity]] for plan.check (step "divine"). */
export function divineIssues(plan, ctx) {
  const rank = divineRank(plan);
  if (rank === null) return [];
  const out = [], list = plan.divine?.abilities ?? [];
  if (rank >= 1 && list.length < rank) out.push(["divineFew", { n: list.length, rank }, "warn"]);
  if (rank === 0 && list.length) out.push(["divineQuasi", { n: list.length }, "warn"]);
  const seen = new Set();
  for (const x of list) {
    const s = SALIENT_BY_KEY.get(x.key);
    if (!s) continue;
    if (seen.has(x.key) && !REPEATABLE.has(x.key)) out.push(["divineTwice", { name: s.name }, "warn"]);
    seen.add(x.key);
    if (s.choice && !String(x.choice ?? "").trim()) out.push(["divineChoice", { name: s.name }, "warn"]);
    const miss = salientIssues(s, { ...ctx, rank }, x.choice);
    if (miss.length) out.push(["divinePrereq", { name: s.name, missing: miss }, "warn"]);
    if (s.req?.special) out.push(["divineSpecial", { name: s.name, special: s.req.special }, "info"]);
  }
  return out;
}

/** A level's hit points at the maximum of its Hit Die (SRD: deities have maximum hit points for each Hit Die). */
export const maxHp = (hd) => Math.max(1, Number(hd) || 0);

/**
 * The character for the prerequisites, from the plan and what derive() worked out. Its domains: a cleric's, the ones of
 * the deity on the Deities page with the character's name (a god's own domains), and Extra Domain choices.
 */
export function divineContext(plan, cat, d, findDeity) {
  const classLevels = new Map();
  for (const { cls, levels } of d?.parts ?? d?.classes ?? []) if (cls) classLevels.set(baseEn(cls.en ?? cls.name), (classLevels.get(baseEn(cls.en ?? cls.name)) ?? 0) + (levels ?? 0));
  const feats = new Set();
  for (const f of d?.feats ?? []) {
    const b = lower(f.feat?.base ?? f.feat?.en ?? f.feat?.name);
    feats.add(b);
    if (f.choice?.label || f.choice?.value) feats.add(`${b} (${lower(f.choice.label ?? f.choice.value)})`);
  }
  const domains = new Set();
  for (const sp of Object.values(plan?.specs ?? {})) for (const u of sp?.domains ?? []) { const e = cat?.specs?.get?.(u); if (e) domains.add(domainName(e.en ?? e.name)); }
  const own = findDeity?.(cat?.deities, plan?.name);
  for (const x of own?.domains ?? []) domains.add(domainName(x));
  for (const x of plan?.divine?.abilities ?? []) if (x.key === "extraDomain" && x.choice) domains.add(domainName(x.choice));
  return { rank: divineRank(plan) ?? 0, abilities: d?.abilities ?? {}, bab: d?.bab ?? 0, cl: d?.cl?.any ?? 0, classLevels, feats,
    ranks: d?.ranks ?? {}, domains, alignment: plan?.alignment ?? "tn", sda: plan?.divine?.abilities ?? [] };
}
