/**
 * A&M — names for random creatures (no Foundry code).
 *
 * A name is a word for where the creature lives (its terrain, else its climate) and a word for its type ("Dune
 * Lurker", "Rime Wight"); now and then a word from what it does takes the place word ("Venom Lurker", "Cinder Drake",
 * from its attacks, special abilities and templates), or it gets a coined name in the feel of a fantasy language that
 * suits its type (draconic for dragons, sylvan for fey, infernal or celestial for outsiders…). The Creature Builder's
 * New name button rolls another.
 */
const pickOf = (r, l) => l[Math.floor(r() * l.length)];

export const NAME_PARTS = {
  terrain: {
    forest: [/*t*/"Thicket", /*t*/"Bramble", /*t*/"Glade", /*t*/"Briar", /*t*/"Oak", /*t*/"Leaf", /*t*/"Root", /*t*/"Hollow", /*t*/"Grove", /*t*/"Thorn", /*t*/"Bark", /*t*/"Fern", /*t*/"Canopy", /*t*/"Wild", /*t*/"Timber", /*t*/"Sylvan", /*t*/"Shade", /*t*/"Elm"],
    hill: [/*t*/"Crag", /*t*/"Barrow", /*t*/"Tor", /*t*/"Knoll", /*t*/"Ridge", /*t*/"Heath", /*t*/"Cairn", /*t*/"Slope", /*t*/"Downs", /*t*/"Gorse", /*t*/"Rill", /*t*/"Bluff", /*t*/"Scree", /*t*/"Hillock", /*t*/"Heather", /*t*/"Brae", /*t*/"Mound"],
    mountain: [/*t*/"Peak", /*t*/"Cliff", /*t*/"Stone", /*t*/"Summit", /*t*/"Granite", /*t*/"Spire", /*t*/"Ledge", /*t*/"Pass", /*t*/"Boulder", /*t*/"Avalanche", /*t*/"Eyrie", /*t*/"Talus", /*t*/"Basalt", /*t*/"Highland", /*t*/"Cloud", /*t*/"Gorge", /*t*/"Rock", /*t*/"Slate"],
    plain: [/*t*/"Grass", /*t*/"Steppe", /*t*/"Dust", /*t*/"Prairie", /*t*/"Meadow", /*t*/"Wind", /*t*/"Field", /*t*/"Sod", /*t*/"Tallgrass", /*t*/"Barren", /*t*/"Plain", /*t*/"Horizon", /*t*/"Thistle", /*t*/"Sage", /*t*/"Range", /*t*/"Furrow", /*t*/"Chaff"],
    desert: [/*t*/"Dune", /*t*/"Sand", /*t*/"Sun", /*t*/"Mesa", /*t*/"Salt", /*t*/"Scorch", /*t*/"Mirage", /*t*/"Wadi", /*t*/"Sirocco", /*t*/"Bone", /*t*/"Glare", /*t*/"Waste", /*t*/"Cactus", /*t*/"Oasis", /*t*/"Erg", /*t*/"Scarab", /*t*/"Sandstorm", /*t*/"Ochre"],
    marsh: [/*t*/"Bog", /*t*/"Mire", /*t*/"Fen", /*t*/"Reed", /*t*/"Swamp", /*t*/"Murk", /*t*/"Silt", /*t*/"Bayou", /*t*/"Sedge", /*t*/"Quag", /*t*/"Peat", /*t*/"Slough", /*t*/"Moss", /*t*/"Rush", /*t*/"Ooze", /*t*/"Cypress", /*t*/"Leech", /*t*/"Mud"],
    aquatic: [/*t*/"Deep", /*t*/"Reef", /*t*/"Brine", /*t*/"Tide", /*t*/"Kelp", /*t*/"Wave", /*t*/"Coral", /*t*/"Shoal", /*t*/"Trench", /*t*/"Current", /*t*/"Foam", /*t*/"Abyssal", /*t*/"Lagoon", /*t*/"Pearl", /*t*/"Undertow", /*t*/"Salt", /*t*/"Fathom", /*t*/"Surf"],
    underground: [/*t*/"Cave", /*t*/"Gloom", /*t*/"Delve", /*t*/"Tunnel", /*t*/"Burrow", /*t*/"Stalactite", /*t*/"Fungus", /*t*/"Pit", /*t*/"Crypt", /*t*/"Chasm", /*t*/"Dark", /*t*/"Mine", /*t*/"Cavern", /*t*/"Vault", /*t*/"Sunless", /*t*/"Echo", /*t*/"Grotto", /*t*/"Under"],
    plane: [/*t*/"Void", /*t*/"Astral", /*t*/"Rift", /*t*/"Ether", /*t*/"Limbo", /*t*/"Star", /*t*/"Abyss", /*t*/"Nether", /*t*/"Portal", /*t*/"Chaos", /*t*/"Gate", /*t*/"Aether", /*t*/"Planar", /*t*/"Outer", /*t*/"Shadow", /*t*/"Radiant", /*t*/"Warp", /*t*/"Celestial"]
  },
  climate: {
    cold: [/*t*/"Frost", /*t*/"Rime", /*t*/"Ice", /*t*/"Snow", /*t*/"Winter", /*t*/"Hoar", /*t*/"Glacier", /*t*/"Blizzard", /*t*/"Tundra", /*t*/"Floe", /*t*/"Sleet", /*t*/"Icicle", /*t*/"Frozen", /*t*/"Boreal", /*t*/"Chill", /*t*/"Polar", /*t*/"Permafrost"],
    warm: [/*t*/"Ember", /*t*/"Scorch", /*t*/"Ash", /*t*/"Cinder", /*t*/"Sun", /*t*/"Jungle", /*t*/"Heat", /*t*/"Monsoon", /*t*/"Swelter", /*t*/"Blaze", /*t*/"Tropic", /*t*/"Smolder", /*t*/"Kiln", /*t*/"Flame", /*t*/"Pyre", /*t*/"Saffron", /*t*/"Solar"],
    temperate: [/*t*/"Moss", /*t*/"Mist", /*t*/"Thorn", /*t*/"Dew", /*t*/"Rain", /*t*/"Autumn", /*t*/"Willow", /*t*/"Hedge", /*t*/"Briar", /*t*/"Fog", /*t*/"Bramble", /*t*/"Barley", /*t*/"Oak", /*t*/"Rowan", /*t*/"Gloaming", /*t*/"Spring", /*t*/"Drizzle"]
  },
  type: {
    aberration: [/*t*/"Horror", /*t*/"Lurker", /*t*/"Gaze", /*t*/"Abomination", /*t*/"Thing", /*t*/"Maw", /*t*/"Watcher", /*t*/"Spawn", /*t*/"Aberrant", /*t*/"Writher", /*t*/"Gibberer", /*t*/"Mind", /*t*/"Eye", /*t*/"Dreadling", /*t*/"Twister", /*t*/"Brood", /*t*/"Ravener"],
    animal: [/*t*/"Beast", /*t*/"Hunter", /*t*/"Prowler", /*t*/"Stalker", /*t*/"Runner", /*t*/"Grazer", /*t*/"Hound", /*t*/"Cat", /*t*/"Boar", /*t*/"Bear", /*t*/"Hawk", /*t*/"Serpent", /*t*/"Ape", /*t*/"Wolf", /*t*/"Lizard", /*t*/"Bull", /*t*/"Rat", /*t*/"Elk"],
    construct: [/*t*/"Sentinel", /*t*/"Automaton", /*t*/"Warden", /*t*/"Golem", /*t*/"Engine", /*t*/"Guardian", /*t*/"Colossus", /*t*/"Effigy", /*t*/"Idol", /*t*/"Statue", /*t*/"Clockwork", /*t*/"Homunculus", /*t*/"Juggernaut", /*t*/"Servitor", /*t*/"Shell", /*t*/"Construct", /*t*/"Gearling"],
    dragon: [/*t*/"Drake", /*t*/"Wyrm", /*t*/"Wyvern", /*t*/"Dragon", /*t*/"Serpent", /*t*/"Scale", /*t*/"Wing", /*t*/"Lindwurm", /*t*/"Dragonet", /*t*/"Firedrake", /*t*/"Worm", /*t*/"Hatchling", /*t*/"Tyrant", /*t*/"Hoarder", /*t*/"Fang", /*t*/"Talon", /*t*/"Elder"],
    elemental: [/*t*/"Mote", /*t*/"Spirit", /*t*/"Surge", /*t*/"Elemental", /*t*/"Vortex", /*t*/"Shard", /*t*/"Gust", /*t*/"Torrent", /*t*/"Tremor", /*t*/"Flare", /*t*/"Essence", /*t*/"Storm", /*t*/"Wisp", /*t*/"Cyclone", /*t*/"Eddy", /*t*/"Monolith", /*t*/"Spark"],
    fey: [/*t*/"Sprite", /*t*/"Trickster", /*t*/"Piper", /*t*/"Pixie", /*t*/"Nymph", /*t*/"Dryad", /*t*/"Sylph", /*t*/"Will-o'-wisp", /*t*/"Faerie", /*t*/"Puck", /*t*/"Dancer", /*t*/"Glamour", /*t*/"Kelpie", /*t*/"Wanderer", /*t*/"Whisperer", /*t*/"Redcap", /*t*/"Brownie"],
    giant: [/*t*/"Brute", /*t*/"Hulk", /*t*/"Titanling", /*t*/"Giant", /*t*/"Ogre", /*t*/"Colossus", /*t*/"Behemoth", /*t*/"Thug", /*t*/"Stomper", /*t*/"Lord", /*t*/"Smasher", /*t*/"Jotun", /*t*/"Troll", /*t*/"Ettin", /*t*/"Boulderer", /*t*/"Chieftain", /*t*/"Goliath"],
    humanoid: [/*t*/"Raider", /*t*/"Stalker", /*t*/"Kin", /*t*/"Folk", /*t*/"Warrior", /*t*/"Reaver", /*t*/"Scout", /*t*/"Shaman", /*t*/"Marauder", /*t*/"Clan", /*t*/"Hunter", /*t*/"Brigand", /*t*/"Tribesman", /*t*/"Outcast", /*t*/"Skirmisher", /*t*/"Chief", /*t*/"Blade"],
    magicalBeast: [/*t*/"Stalker", /*t*/"Ravager", /*t*/"Prowler", /*t*/"Chimera", /*t*/"Manticore", /*t*/"Basilisk", /*t*/"Griffon", /*t*/"Hydra", /*t*/"Wyrmling", /*t*/"Mauler", /*t*/"Devourer", /*t*/"Hound", /*t*/"Strider", /*t*/"Shrieker", /*t*/"Wing", /*t*/"Fang", /*t*/"Mantis"],
    monstrousHumanoid: [/*t*/"Skulker", /*t*/"Hunter", /*t*/"Fiend", /*t*/"Harpy", /*t*/"Brute", /*t*/"Gorgon", /*t*/"Ravener", /*t*/"Sister", /*t*/"Hag", /*t*/"Minotaur", /*t*/"Centaur", /*t*/"Ghoul-kin", /*t*/"Strangler", /*t*/"Watcher", /*t*/"Ripper", /*t*/"Seer", /*t*/"Snake-folk"],
    ooze: [/*t*/"Slime", /*t*/"Jelly", /*t*/"Ooze", /*t*/"Pudding", /*t*/"Mold", /*t*/"Sludge", /*t*/"Blob", /*t*/"Cube", /*t*/"Glob", /*t*/"Puddle", /*t*/"Muck", /*t*/"Mucus", /*t*/"Film", /*t*/"Goo", /*t*/"Creep", /*t*/"Drip", /*t*/"Spawn"],
    outsider: [/*t*/"Watcher", /*t*/"Herald", /*t*/"Fiend", /*t*/"Angel", /*t*/"Devil", /*t*/"Envoy", /*t*/"Exile", /*t*/"Servant", /*t*/"Wraithlord", /*t*/"Hunter", /*t*/"Avenger", /*t*/"Tempter", /*t*/"Archon", /*t*/"Slaad", /*t*/"Guardian", /*t*/"Wanderer", /*t*/"Visitor"],
    plant: [/*t*/"Creeper", /*t*/"Bloom", /*t*/"Strangler", /*t*/"Vine", /*t*/"Thornling", /*t*/"Root", /*t*/"Shambler", /*t*/"Treant", /*t*/"Blight", /*t*/"Spore", /*t*/"Sapling", /*t*/"Bramble", /*t*/"Lasher", /*t*/"Pod", /*t*/"Thistle", /*t*/"Fungus", /*t*/"Willow"],
    undead: [/*t*/"Shade", /*t*/"Husk", /*t*/"Wight", /*t*/"Wraith", /*t*/"Ghoul", /*t*/"Specter", /*t*/"Revenant", /*t*/"Bones", /*t*/"Corpse", /*t*/"Lich", /*t*/"Mummy", /*t*/"Haunt", /*t*/"Phantom", /*t*/"Ghast", /*t*/"Dread", /*t*/"Banshee", /*t*/"Barrow-wight", /*t*/"Rot"],
    vermin: [/*t*/"Crawler", /*t*/"Skitterer", /*t*/"Swarmling", /*t*/"Spider", /*t*/"Beetle", /*t*/"Centipede", /*t*/"Scorpion", /*t*/"Wasp", /*t*/"Mantis", /*t*/"Tick", /*t*/"Worm", /*t*/"Leech", /*t*/"Locust", /*t*/"Weaver", /*t*/"Stinger", /*t*/"Grub", /*t*/"Hive"]
  },
};
/** Words from what a creature does, found in the names of its attacks, special abilities and templates. */
export const ABILITY_WORDS = [
  [/fire|flame|burn|heat|magma|lava|combust/i, [/*t*/"Cinder", /*t*/"Flame", /*t*/"Blaze", /*t*/"Pyre"]],
  [/cold|frost|ice|chill|freez|snow/i, [/*t*/"Frost", /*t*/"Chill", /*t*/"Rime", /*t*/"Hoarfrost"]],
  [/acid|corro|dissolv/i, [/*t*/"Acid", /*t*/"Gall", /*t*/"Etch", /*t*/"Caustic"]],
  [/electric|lightning|shock|spark/i, [/*t*/"Storm", /*t*/"Spark", /*t*/"Thunder", /*t*/"Volt"]],
  [/sonic|scream|shriek|howl|roar|moan|wail|song/i, [/*t*/"Howl", /*t*/"Shriek", /*t*/"Wail", /*t*/"Dirge"]],
  [/poison|venom|toxic/i, [/*t*/"Venom", /*t*/"Bane", /*t*/"Blight", /*t*/"Toxin"]],
  [/gaze|eye|stare/i, [/*t*/"Eye", /*t*/"Glare", /*t*/"Gazer", /*t*/"Stare"]],
  [/tentacle/i, [/*t*/"Tendril", /*t*/"Coil", /*t*/"Tentacle"]],
  [/wing|flyby|hover/i, [/*t*/"Wing", /*t*/"Sky", /*t*/"Gale"]],
  [/claw|rend|rake|talon/i, [/*t*/"Claw", /*t*/"Rend", /*t*/"Talon", /*t*/"Razor"]],
  [/bite|fang/i, [/*t*/"Fang", /*t*/"Maw", /*t*/"Tooth", /*t*/"Jaw"]],
  [/sting|stinger|barb|spike/i, [/*t*/"Sting", /*t*/"Barb", /*t*/"Spine"]],
  [/gore|horn|tusk|charge|trample/i, [/*t*/"Horn", /*t*/"Tusk", /*t*/"Ram", /*t*/"Thunder-hoof"]],
  [/swallow/i, [/*t*/"Maw", /*t*/"Gullet", /*t*/"Glutton"]],
  [/constrict|grab|grapple|crush/i, [/*t*/"Grip", /*t*/"Coil", /*t*/"Crusher"]],
  [/paraly|stun|hold/i, [/*t*/"Numbing", /*t*/"Still", /*t*/"Stun"]],
  [/drain|negative|life|level/i, [/*t*/"Soul", /*t*/"Grave", /*t*/"Hollow", /*t*/"Leech"]],
  [/fear|fright|terror|dread|horrif/i, [/*t*/"Dread", /*t*/"Terror", /*t*/"Fear"]],
  [/web/i, [/*t*/"Web", /*t*/"Silk"]],
  [/ray/i, [/*t*/"Beam", /*t*/"Ray"]],
  [/spell|magic|psionic/i, [/*t*/"Rune", /*t*/"Hex", /*t*/"Spell"]],
  [/regenerat|fast healing|undying/i, [/*t*/"Undying", /*t*/"Ever"]],
  [/invisib|blink|ethereal|incorporeal/i, [/*t*/"Ghost", /*t*/"Phantom", /*t*/"Unseen"]],
  [/disease|plague|rot/i, [/*t*/"Plague", /*t*/"Rot", /*t*/"Fever"]],
  [/petrif|stone|earth/i, [/*t*/"Stone", /*t*/"Basalt", /*t*/"Granite"]],
  [/blood/i, [/*t*/"Blood", /*t*/"Crimson"]],
  [/breath/i, [/*t*/"Smoke", /*t*/"Breath"]],
  [/swarm/i, [/*t*/"Swarm", /*t*/"Teeming"]],
];
/** Syllables for coined names: [beginnings, joins, endings] (original, in the feel of each language). */
const LANGS = {
  draconic: [["Vor", "Thrax", "Ix", "Kar", "Zur", "Ssar", "Drae", "Vex", "Rhaz", "Ul"], ["a", "ix", "o", "u", "ae"], ["thrax", "rix", "nax", "zhar", "ssith", "goth", "ryx", "vorn"]],
  elven: [["Ae", "Cael", "Ly", "Fae", "Syl", "El", "Thal", "Ny", "Ilu", "Vael"], ["a", "ia", "e", "\u00eb", "ae", "ira"], ["riel", "wyn", "thas", "lor", "dris", "nae", "viel", "rhen"]],
  dwarven: [["Bor", "Dur", "Grim", "Thor", "Kaz", "Brun", "Gar", "Mor", "Dol", "Hro"], ["a", "u", "o", "im"], ["dur", "grim", "rak", "din", "bek", "rum", "gar", "thul"]],
  giant: [["Hrun", "Gor", "Skal", "Jor", "Thrym", "Ulf", "Bol", "Grond", "Ymm", "Sko"], ["a", "o", "u"], ["mund", "gar", "heim", "drak", "thor", "rok", "nir", "vald"]],
  orc: [["Gro", "Ug", "Krag", "Mog", "Zug", "Thrak", "Gash", "Urz", "Bol", "Narg"], ["a", "u", "o"], ["gash", "nak", "ruk", "tuk", "gul", "zog", "dak", "mash"]],
  infernal: [["Bael", "Mal", "Az", "Zer", "Moloch", "Bel", "Ash", "Nyx", "Vas", "Gor"], ["a", "e", "o", "i"], ["zebul", "phor", "goth", "ael", "thiel", "rax", "mon", "baal"]],
  abyssal: [["Xor", "Yg", "Ka", "Ghu", "Zhu", "Vrok", "Shae", "Ob", "Nal", "Thraal"], ["u", "a", "ae", "o"], ["rog", "zuul", "gath", "nox", "ssa", "thul", "vex", "grath"]],
  celestial: [["Ser", "Aur", "Lu", "Cel", "Sol", "Rae", "Ith", "Am", "Va", "Eli"], ["a", "e", "ia", "ie"], ["phiel", "riel", "mel", "adiel", "thas", "lume", "sar", "ion"]],
  sylvan: [["Bri", "Fen", "Wil", "Thorn", "Pip", "Ash", "Fae", "Lil", "Rue", "Mos"], ["a", "i", "e", "y"], ["wick", "bloom", "dell", "thistle", "weave", "lin", "bramble", "fern"]],
  undercommon: [["Xun", "Ilth", "Dzr", "Vhal", "Qua", "Ssz", "Ryl", "Jhael", "Zau", "Kth"], ["a", "i", "u", "ae"], ["thra", "vrin", "ssk", "zaril", "dril", "ghul", "nyth", "vhar"]],
  primordial: [["Ign", "Aqu", "Aur", "Terr", "Kor", "Vel", "Hal", "Suur", "Mag", "Zeph"], ["a", "o", "i", "u"], ["rash", "ion", "dros", "gor", "lith", "phyr", "mar", "thane"]],
};
/** The languages a type's coined names take after. */
const TYPE_LANGS = {"aberration": ["undercommon", "abyssal"], "animal": ["sylvan", "giant"], "construct": ["dwarven", "primordial"], "dragon": ["draconic"], "elemental": ["primordial"], "fey": ["sylvan", "elven"], "giant": ["giant"], "humanoid": ["orc", "dwarven", "elven", "giant"], "magicalBeast": ["draconic", "sylvan", "undercommon"], "monstrousHumanoid": ["orc", "giant", "undercommon"], "ooze": ["undercommon", "primordial"], "outsider": ["infernal", "abyssal", "celestial"], "plant": ["sylvan", "elven"], "undead": ["infernal", "undercommon"], "vermin": ["undercommon", "sylvan"]};

const TERRAIN_RE = { forest: /forest|jungle|wood/, hill: /hill/, mountain: /mountain/, plain: /plain|grassland|steppe/, desert: /desert/, marsh: /marsh|swamp|bog/, aquatic: /aquatic|ocean|sea|water|lake|river/, underground: /underground|underdark|cave/, plane: /plane|astral|ethereal|abyss|hell/ };
/** The terrain and climate an environment line names ("Temperate forests" → forest, temperate). */
export function envKeys(env) {
  const e = String(env ?? "").toLowerCase();
  return { terrain: Object.keys(TERRAIN_RE).find((k) => TERRAIN_RE[k].test(e)) ?? "", climate: /cold|arctic|frozen/.test(e) ? "cold" : /warm|tropical|hot/.test(e) ? "warm" : /temperate/.test(e) ? "temperate" : "" };
}
/** The ability words a creature's parts suggest (each once). */
export function abilityWords(names = []) {
  const text = names.filter(Boolean).join(" | ").toLowerCase(), out = [];
  for (const [re, words] of ABILITY_WORDS) if (re.test(text)) for (const w of words) if (!out.includes(w)) out.push(w);
  return out;
}
/** A coined name in the feel of a language that suits the type ("Vorathrax", "Caelwyn", "Grimdur"). */
export function coinedName(type, r) {
  const lang = LANGS[pickOf(r, TYPE_LANGS[type] ?? Object.keys(LANGS))] ?? LANGS.draconic;
  let n = pickOf(r, lang[0]) + (r() < 0.45 ? pickOf(r, lang[1]) : "") + pickOf(r, lang[2]);
  n = n.replace(/(.)\1\1+/g, "$1$1").replace(/([aeiouyë]{2})[aeiouyë]+/gi, "$1");
  return n.charAt(0).toUpperCase() + n.slice(1).toLowerCase();
}
/**
 * A name for a creature: { type, terrain, climate, env, words } (words: the names of its attacks, special abilities and
 * templates). r: a random number generator (r() in [0, 1)); t: translate a word, fmt: translate "{place} {kind}".
 */
export function creatureName({ type, terrain = "", climate = "", env = "", words = [] } = {}, r = Math.random, t = (s) => s, fmt = null) {
  if (r() < 0.25) return coinedName(type, r);
  const k = envKeys(env);
  const T = terrain || k.terrain, C = climate || k.climate;
  const places = [...(T ? NAME_PARTS.terrain[T] ?? [] : []), ...(C ? NAME_PARTS.climate[C] ?? [] : [])];
  const ability = abilityWords(words);
  const kinds = NAME_PARTS.type[type] ?? NAME_PARTS.type.animal;
  const kind = pickOf(r, kinds);
  let place = ability.length && r() < 0.35 ? pickOf(r, ability) : pickOf(r, places.length ? places : NAME_PARTS.climate.temperate);
  for (let i = 0; i < 5 && place === kind; i++) place = pickOf(r, places.length ? places : NAME_PARTS.climate.temperate);
  return fmt ? fmt(t(place), t(kind)) : `${t(place)} ${t(kind)}`;
}

/* ---------- Simple descriptions ---------- */
// A few sentences from what the creature is: its size and type, a hide coloured by where it lives, the body parts its
// attacks and movement show, what its abilities do, and where it is found. Plain, short and easy to rewrite.
const COVER = { aberration: /*t*/"rubbery, glistening hide", animal: /*t*/"coarse fur", construct: /*t*/"body of stone and metal", dragon: /*t*/"armour of overlapping scales", elemental: /*t*/"shifting, elemental form",
  fey: /*t*/"slender, graceful form", giant: /*t*/"hulking, weathered body", humanoid: /*t*/"lean, scarred body", magicalBeast: /*t*/"thick hide", monstrousHumanoid: /*t*/"twisted, half-human form",
  ooze: /*t*/"quivering, translucent mass", outsider: /*t*/"unearthly, perfect form", plant: /*t*/"bark-like skin and trailing tendrils", undead: /*t*/"withered, grave-cold flesh", vermin: /*t*/"hard, segmented chitin" };
const TINT = { forest: /*t*/"moss and bark", hill: /*t*/"heather and stone", mountain: /*t*/"grey granite", plain: /*t*/"dry grass", desert: /*t*/"sand", marsh: /*t*/"peat and murky water", aquatic: /*t*/"deep water",
  underground: /*t*/"cave stone", plane: /*t*/"starless night", cold: /*t*/"fresh snow", warm: /*t*/"ash and ember", temperate: /*t*/"autumn leaves" };
const PLACE = { forest: /*t*/"deep in the forests", hill: /*t*/"among the hills and barrows", mountain: /*t*/"on high, rocky peaks", plain: /*t*/"roaming the open plains", desert: /*t*/"among the dunes and dry wastes",
  marsh: /*t*/"in fens and swamps", aquatic: /*t*/"in the depths of the sea", underground: /*t*/"in caves and tunnels far below", plane: /*t*/"beyond the mortal world", cold: /*t*/"in frozen lands", warm: /*t*/"in hot, sun-baked lands", temperate: /*t*/"in temperate lands" };
const BODY = [[/wing|fly/i, /*t*/"wings"], [/tentacle/i, /*t*/"writhing tentacles"], [/claw|rake|rend|talon/i, /*t*/"hooked claws"], [/bite|fang/i, /*t*/"a fanged maw"], [/sting/i, /*t*/"a barbed stinger"],
  [/gore|horn|tusk/i, /*t*/"horns"], [/tail/i, /*t*/"a heavy tail"], [/hoof|hooves/i, /*t*/"hooves"], [/slam/i, /*t*/"massive fists"], [/pincer/i, /*t*/"snapping pincers"]];
const DOES = [[/fire|flame|burn|heat|magma/i, /*t*/"fire is its weapon"], [/cold|frost|ice|freez/i, /*t*/"a deathly chill surrounds it"], [/acid|corro/i, /*t*/"acid drips from it"],
  [/electric|lightning|shock/i, /*t*/"lightning crackles about it"], [/poison|venom/i, /*t*/"its attacks carry venom"], [/gaze|eye/i, /*t*/"its gaze is dangerous to meet"], [/fear|fright|terror|dread|horrif/i, /*t*/"it fills its foes with dread"],
  [/drain|negative|level/i, /*t*/"it feeds on the life of its victims"], [/swallow/i, /*t*/"it swallows its prey whole"], [/constrict|grab|grapple/i, /*t*/"it seizes and crushes its prey"],
  [/paraly/i, /*t*/"its touch leaves victims paralyzed"], [/web/i, /*t*/"it spins sticky webs"], [/regenerat|fast healing/i, /*t*/"its wounds close as you watch"], [/invisib|blink|ethereal/i, /*t*/"it can vanish from sight"],
  [/disease|rot|plague/i, /*t*/"it spreads disease"], [/breath/i, /*t*/"it breathes a deadly blast"], [/sonic|scream|shriek|howl|moan|wail/i, /*t*/"its cry is a weapon"], [/charm|dominat|suggestion|enthrall/i, /*t*/"it bends minds to its will"], [/spell|psionic|magic/i, /*t*/"it wields strange magic"], [/trample|charge/i, /*t*/"it charges headlong into its foes"]];
/**
 * A short description: { size, type, terrain, climate, env, speeds, words } (words: names of its attacks, abilities,
 * templates and subtypes); t(s, data) translates, label(kind, key) gives a size or type label.
 */
export function describeCreature({ size, type, terrain = "", climate = "", env = "", speeds = {}, words = [] } = {}, t = (s) => s, label = (k, v) => v) {
  const k = envKeys(env), T = terrain || k.terrain, C = climate || k.climate;
  const text = words.filter(Boolean).join(" | ");
  const fill = (s, d) => Object.entries(d).reduce((a, [x, v]) => a.replaceAll(`{${x}}`, v), s);
  const tr = (s, d = {}) => { const o = t(s, d); return o.includes("{") ? fill(o, d) : o; };
  const list = (xs) => (xs.length < 2 ? xs.join("") : tr("{a} and {b}", { a: xs.slice(0, -1).join(", "), b: xs.at(-1) }));
  const out = [];
  const tint = TINT[T] ?? TINT[C];
  out.push(tr(tint ? "A {size} {type}, its {cover} the colour of {tint}." : "A {size} {type}.", { size: label("size", size).toLowerCase(), type: label("type", type).toLowerCase(), cover: t(COVER[type] ?? COVER.magicalBeast), tint: tint ? t(tint) : "" }));
  const body = BODY.filter(([re]) => re.test(text) || (re.source.startsWith("wing") && Number(speeds.fly) > 0)).map(([, w]) => t(w)).slice(0, 3);
  if (body.length) out.push(tr("It has {parts}.", { parts: list(body) }));
  const does = DOES.filter(([re]) => re.test(text)).map(([, w]) => t(w)).slice(0, 3);
  if (does.length) { const s = list(does); out.push(s.charAt(0).toUpperCase() + s.slice(1) + "."); }
  const place = PLACE[T] ?? PLACE[C];
  if (place) out.push(tr("It is found {place}.", { place: t(place) }));
  return out.join(" ");
}
