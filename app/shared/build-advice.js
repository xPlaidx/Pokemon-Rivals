// Build advice for the Pokémon details page: up to three ways to build a Pokémon (a sweeper, a wall, a mixed attacker...), each with
// a nature, an EV spread, four moves, a held item and an ability, plus how well the Pokémon you own fits each one.
//
// Everything is worked out here from the game's own data (base stats, what the Pokémon can learn in Gen 3, move categories after the
// Gen 4 move split), so it never changes between players and never needs the network. A few popular Pokémon have hand-picked
// builds (CURATED) that come first; every other Pokémon gets builds from rules. Advice is for the FINAL form: an unevolved Pokémon
// is judged by what it grows into (and an Eevee shows its best builds across every Eeveelution it can become).
import { catalog, speciesData } from "./game-data.js";
import { natureEffect } from "./natures.js";
import { ITEMS } from "./items.js";

export const MAX_BUILDS = 3;
const STATS = ["hp", "atk", "def", "spa", "spd", "spe"];
export const STAT_LABEL = { hp: "HP", atk: "Attack", def: "Defense", spa: "Sp. Atk", spd: "Sp. Def", spe: "Speed" };

// --- evolutions ---------------------------------------------------------------------------------------------------------
// Every final form a Pokémon can end up as (itself when it does not evolve).
export function finalForms(species, seen = new Set()) {
  const data = speciesData(species);
  if (!data || seen.has(data.id)) return [];
  seen.add(data.id);
  const next = (data.evolutions || []).filter((e) => speciesData(e.target));
  if (!next.length) return [data.name];
  return [...new Set(next.flatMap((e) => finalForms(e.target, seen)))];
}

// --- moves a species can learn ------------------------------------------------------------------------------------------
const learnCache = new Map();
export function learnableMoves(species) {
  const data = speciesData(species);
  if (!data) return new Set();
  if (!learnCache.has(data.id)) {
    learnCache.set(data.id, new Set([...(data.levelUp || []).map((m) => m.move), ...(data.gen3Learnable || []).map((m) => m.move)].filter((id) => catalog.moves[id])));
  }
  return learnCache.get(data.id);
}
const SKIP = new Set(["explosion", "selfdestruct", "focuspunch", "dreameater", "hiddenpower", "frustration", "naturepower", "secretpower", "rollout", "counter", "mirrorcoat", "endeavor", "snore", "spitup", "present", "magnitude", "psywave", "seismictoss", "nightshade", "sonicboom", "dragonrage", "superfang", "flail", "reversal", "painsplit", "bide", "mimic", "metronome", "sleeptalk", "uproar", "lowkick", "eruption", "waterspout", "overheat", "outrage", "thrash", "petaldance"]);
const SETUP = ["swordsdance", "dragondance", "calmmind", "bulkup", "curse", "agility", "amnesia", "tailglow", "howl"];
const RECOVERY = ["recover", "softboiled", "moonlight", "morningsun", "synthesis", "milkdrink", "slackoff", "rest"];
const SUPPORT = ["toxic", "thunderwave", "willowisp", "reflect", "lightscreen", "protect", "substitute", "leechseed", "spikes", "roar", "whirlwind", "haze", "encore", "taunt", "stunspore", "sleeppowder", "hypnosis", "painsplit"];
const acc = (m) => (m.accuracy === true || m.accuracy == null ? 100 : m.accuracy);
function attackScore(move, types) {
  const m = catalog.moves[move];
  if (!m || m.category === "Status" || !m.power || m.power < 50 || SKIP.has(move)) return 0;
  const recharge = /RECHARGE|TWO_TURNS|SPEED_DOWN|RECOIL/i.test(m.effect || "") ? 0.8 : 1;
  return m.power * (acc(m) / 100) * (types.includes(m.type) ? 1.5 : 1) * recharge;
}
// The best attacks of one category a species can learn, strongest first, one per type after the first two.
function bestAttacks(species, category, count) {
  const data = speciesData(species);
  const pool = [...learnableMoves(species)].filter((id) => catalog.moves[id].category === category && attackScore(id, data.types) > 0).sort((a, b) => attackScore(b, data.types) - attackScore(a, data.types));
  const out = [];
  for (const id of pool) {
    if (out.length >= count) break;
    const type = catalog.moves[id].type;
    // Two attacks of the same type are a waste once there are two; the first of each other type is coverage.
    if (out.filter((o) => catalog.moves[o].type === type).length >= 1 && out.length >= 1) continue;
    out.push(id);
  }
  return out;
}
const firstOf = (species, list) => list.find((id) => learnableMoves(species).has(id));

// --- items and abilities --------------------------------------------------------------------------------------------------
const TYPE_ITEM = { Fire: "charcoal", Water: "mysticwater", Grass: "miracleseed", Electric: "magnet", Ice: "nevermeltice", Rock: "hardstone", Ground: "softsand", Flying: "sharpbeak", Bug: "silverpowder", Dark: "blackglasses", Fighting: "blackbelt", Poison: "poisonbarb", Ghost: "spelltag", Psychic: "twistedspoon", Dragon: "dragonfang", Steel: "metalcoat" };
const ABILITY_RANK = ["Huge Power", "Pure Power", "Speed Boost", "Intimidate", "Guts", "Natural Cure", "Thick Fat", "Levitate", "Shed Skin", "Marvel Scale", "Water Absorb", "Volt Absorb", "Flash Fire", "Sturdy", "Clear Body", "Inner Focus", "Synchronize", "Early Bird", "Hustle"];
function bestAbility(species) {
  const list = speciesData(species).abilities || [];
  return ABILITY_RANK.map((a) => list.find((x) => x === a)).find(Boolean) || list[0] || "";
}

// --- rule-based builds ----------------------------------------------------------------------------------------------------
const NATURE_FOR = {
  "physical-fast": ["Jolly", "Adamant"], "physical-slow": ["Adamant", "Brave"],
  "special-fast": ["Timid", "Modest"], "special-slow": ["Modest", "Quiet"],
  "mixed-fast": ["Naive", "Hasty"], "mixed-slow": ["Hardy", "Serious"],
  "wall-physical": ["Bold", "Impish"], "wall-special": ["Calm", "Careful"], "wall-both": ["Bold", "Calm"],
};
function sweeperBuild(F, kind) {
  const d = speciesData(F), s = d.baseStats, category = kind === "physical" ? "Physical" : "Special";
  const key = kind === "physical" ? "atk" : "spa";
  const fast = s.spe >= 90;
  const attacks = bestAttacks(F, category, 3);
  const setup = firstOf(F, kind === "physical" ? ["swordsdance", "dragondance", "bulkup", "curse"] : ["calmmind", "tailglow", "amnesia"]);
  const moves = [...attacks.slice(0, setup ? 2 : 4)];
  if (setup) moves.push(setup);
  const filler = firstOf(F, RECOVERY) || firstOf(F, ["substitute", "protect"]);
  if (moves.length < 4 && filler) moves.push(filler);
  for (const id of bestAttacks(F, category, 4)) if (moves.length < 4 && !moves.includes(id)) moves.push(id);
  const main = catalog.moves[moves[0]]?.type;
  const item = kind === "physical" && !setup ? "choiceband" : TYPE_ITEM[main] || "leftovers";
  return {
    id: `${kind}-sweeper`,
    name: `${fast ? "Fast " : ""}${kind} ${setup ? "setup sweeper" : "attacker"}`.replace(/^./, (c) => c.toUpperCase()),
    kind, category, key: fast ? [key, "spe"] : [key, "hp"],
    natures: NATURE_FOR[`${kind}-${fast ? "fast" : "slow"}`],
    evs: fast ? { [key]: 252, spe: 252, hp: 6 } : { [key]: 252, hp: 252, [kind === "physical" ? "def" : "spd"]: 6 },
    moves: moves.slice(0, 4), item, ability: bestAbility(F), form: d.name,
    note: setup ? `Boost with ${catalog.moves[setup].name}, then attack.` : `Hits hard with ${category.toLowerCase()} moves${fast ? " and outspeeds many foes" : ""}.`,
    base: s[key] + (fast ? 18 : 0) + (setup ? 10 : 0),
  };
}
function mixedBuild(F) {
  const d = speciesData(F), s = d.baseStats, fast = s.spe >= 90;
  const phys = bestAttacks(F, "Physical", 2), spec = bestAttacks(F, "Special", 2);
  const moves = [phys[0], spec[0], phys[1], spec[1]].filter(Boolean).slice(0, 4);
  return {
    id: "mixed-attacker", name: `${fast ? "Fast " : ""}Mixed attacker`, kind: "mixed", category: "Mixed", key: ["atk", "spa", "spe"],
    natures: NATURE_FOR[`mixed-${fast ? "fast" : "slow"}`], evs: { spe: fast ? 252 : 0, atk: 128, spa: 128, hp: fast ? 0 : 252 },
    moves, item: TYPE_ITEM[catalog.moves[moves[0]]?.type] || "leftovers", ability: bestAbility(F), form: d.name,
    note: "Uses both attacking stats so walls on one side do not stop it.",
    base: Math.min(s.atk, s.spa) + 20,
  };
}
function wallBuild(F) {
  const d = speciesData(F), s = d.baseStats;
  const phys = s.def >= s.spd + 15, spec = s.spd >= s.def + 15;
  const kind = phys ? "wall-physical" : spec ? "wall-special" : "wall-both";
  const recovery = firstOf(F, RECOVERY);
  const support = SUPPORT.filter((id) => learnableMoves(F).has(id)).slice(0, 2);
  const category = s.atk >= s.spa ? "Physical" : "Special";
  const attack = bestAttacks(F, category, 2);
  const moves = [...attack.slice(0, 1), recovery, ...support, ...attack.slice(1)].filter(Boolean).filter((v, i, a) => a.indexOf(v) === i).slice(0, 4);
  const bulk = phys ? "def" : spec ? "spd" : s.def >= s.spd ? "def" : "spd";
  return {
    id: "wall", name: `${phys ? "Physical wall" : spec ? "Special wall" : "Bulky tank"}${recovery ? "" : " (no recovery)"}`,
    kind: "wall", category: "Wall", key: ["hp", "def", "spd"],
    natures: NATURE_FOR[kind], evs: { hp: 252, [bulk]: 252, [bulk === "def" ? "spd" : "def"]: 6 },
    moves, item: "leftovers", ability: bestAbility(F), form: d.name,
    note: recovery ? `Soaks up hits and heals with ${catalog.moves[recovery].name}.` : "Soaks up hits; pair it with a healer.",
    base: s.hp * 0.55 + Math.max(s.def, s.spd) * 0.7 + (recovery ? 25 : 0) - Math.max(s.atk, s.spa) * 0.15,
  };
}
export function rulesBuilds(F) {
  const s = speciesData(F).baseStats;
  const out = [];
  const off = Math.max(s.atk, s.spa);
  if (s.atk >= 80 && s.atk >= s.spa - 10) out.push(sweeperBuild(F, "physical"));
  if (s.spa >= 80 && s.spa >= s.atk - 10) out.push(sweeperBuild(F, "special"));
  if (s.atk >= 75 && s.spa >= 75 && Math.abs(s.atk - s.spa) <= 20) out.push(mixedBuild(F));
  if (s.hp + s.def + s.spd >= 230 || Math.max(s.def, s.spd) >= 100) out.push(wallBuild(F));
  if (!out.length) out.push(off >= s.def + s.spd - 60 ? sweeperBuild(F, s.atk >= s.spa ? "physical" : "special") : wallBuild(F));
  return out.filter((b) => b.moves.length >= 2).sort((a, b) => b.base - a.base);
}

// --- hand-picked builds for popular Pokémon ----------------------------------------------------------------------------------
const B = (name, kind, natures, evs, moves, item, ability, note) => ({ id: name.toLowerCase().replace(/[^a-z]+/g, "-"), name, kind, natures, evs, moves, item, ability, note, curated: true });
export const CURATED = {
  alakazam: [B("Fast special sweeper", "special", ["Timid", "Modest"], { spe: 252, spa: 252, hp: 6 }, ["psychic", "firepunch", "thunderpunch", "recover"], "twistedspoon", "Synchronize", "Fragile but nothing outspeeds it. Hit with Psychic and punch for coverage."), B("Calm Mind attacker", "special", ["Modest", "Timid"], { spa: 252, spe: 252, hp: 6 }, ["calmmind", "psychic", "recover", "firepunch"], "leftovers", "Synchronize", "Boost Sp. Atk and Sp. Def with Calm Mind and heal with Recover.")],
  gengar: [B("Fast special attacker", "special", ["Timid", "Modest"], { spe: 252, spa: 252, hp: 6 }, ["shadowball", "thunderbolt", "icepunch", "hypnosis"], "spelltag", "Levitate", "Shadow Ball for STAB, Thunderbolt and Ice Punch for coverage, Hypnosis to put things to sleep."), B("Mixed attacker", "mixed", ["Naive", "Hasty"], { spe: 252, atk: 128, spa: 128 }, ["shadowball", "thunderbolt", "firepunch", "icepunch"], "leftovers", "Levitate", "Hits both sides with punches and special moves.")],
  gyarados: [B("Dragon Dance sweeper", "physical", ["Adamant", "Jolly"], { atk: 252, spe: 252, hp: 6 }, ["dragondance", "waterfall", "earthquake", "bite"], "leftovers", "Intimidate", "Boost Attack and Speed, then sweep."), B("Mixed attacker", "mixed", ["Naive", "Hasty"], { atk: 128, spa: 128, spe: 252 }, ["hydropump", "earthquake", "icebeam", "bite"], "mysticwater", "Intimidate", "Surprises walls with special Water and Ice moves.")],
  snorlax: [B("Curse tank", "wall", ["Careful", "Adamant"], { hp: 252, spd: 252, atk: 6 }, ["curse", "bodyslam", "rest", "sleeptalk"], "leftovers", "Immunity", "Curse raises Attack and Defense; Rest and Sleep Talk keep it going."), B("Physical attacker", "physical", ["Adamant", "Impish"], { hp: 252, atk: 252, def: 6 }, ["bodyslam", "earthquake", "shadowball", "brickbreak"], "choiceband", "Immunity", "Huge HP and strong Normal moves with coverage.")],
  blissey: [B("Special wall", "wall", ["Bold", "Calm"], { hp: 252, def: 252, spd: 6 }, ["softboiled", "thunderwave", "icebeam", "toxic"], "leftovers", "Natural Cure", "Nearly immune to special hits; spreads status and heals."), B("Calm Mind attacker", "special", ["Calm", "Bold"], { hp: 252, spd: 252, def: 6 }, ["calmmind", "softboiled", "icebeam", "thunderbolt"], "leftovers", "Natural Cure", "Calm Mind boosts it until nothing can break it.")],
  tyranitar: [B("Physical attacker", "physical", ["Adamant", "Jolly"], { atk: 252, spe: 252, hp: 6 }, ["earthquake", "crunch", "rockslide", "firepunch"], "choiceband", "Sand Stream", "Huge Attack and great coverage; Sand Stream also chips foes."), B("Special attacker", "special", ["Modest", "Quiet"], { spa: 252, hp: 252, def: 6 }, ["flamethrower", "icebeam", "thunderbolt", "crunch"], "leftovers", "Sand Stream", "Special coverage that catches physical walls off guard.")],
  salamence: [B("Physical attacker", "physical", ["Adamant", "Jolly"], { atk: 252, spe: 252, hp: 6 }, ["dragonclaw", "earthquake", "fireblast", "brickbreak"], "dragonfang", "Intimidate", "Intimidate weakens physical foes, then Dragon Claw and Earthquake finish."), B("Mixed attacker", "mixed", ["Naive", "Hasty"], { atk: 128, spa: 128, spe: 252 }, ["dragonclaw", "earthquake", "flamethrower", "rockslide"], "leftovers", "Intimidate", "Fast and hard to wall.")],
  metagross: [B("Physical attacker", "physical", ["Adamant", "Impish"], { atk: 252, hp: 252, def: 6 }, ["meteormash", "earthquake", "rockslide", "shadowball"], "leftovers", "Clear Body", "Meteor Mash and Earthquake; very sturdy."), B("Choice Band attacker", "physical", ["Adamant", "Jolly"], { atk: 252, spe: 252, hp: 6 }, ["meteormash", "earthquake", "rockslide", "shadowball"], "choiceband", "Clear Body", "Hits hard enough to break most walls.")],
  swampert: [B("Bulky attacker", "physical", ["Adamant", "Relaxed"], { hp: 252, atk: 252, def: 6 }, ["earthquake", "waterfall", "icebeam", "rest"], "leftovers", "Torrent", "Strong Ground and Water STAB with great bulk."), B("Special wall", "wall", ["Calm", "Bold"], { hp: 252, spd: 252, def: 6 }, ["surf", "icebeam", "rest", "toxic"], "leftovers", "Torrent", "Outlasts special attackers.")],
  starmie: [B("Fast special attacker", "special", ["Timid", "Modest"], { spe: 252, spa: 252, hp: 6 }, ["surf", "icebeam", "thunderbolt", "recover"], "mysticwater", "Natural Cure", "Super fast with reliable healing."), B("Support", "wall", ["Timid", "Bold"], { spe: 252, hp: 252, def: 6 }, ["recover", "rapidspin", "reflect", "surf"], "leftovers", "Natural Cure", "Removes Spikes and sets up Reflect.")],
  skarmory: [B("Physical wall", "wall", ["Impish", "Careful"], { hp: 252, def: 252, spd: 6 }, ["roar", "spikes", "rest", "drillpeck"], "leftovers", "Keen Eye", "Walls physical attackers and lays Spikes."), B("Bulky attacker", "physical", ["Impish", "Careful"], { hp: 252, def: 252, atk: 6 }, ["drillpeck", "steelwing", "rest", "toxic"], "leftovers", "Keen Eye", "Hits with Flying and Steel while staying healthy.")],
  suicune: [B("Calm Mind tank", "special", ["Calm", "Bold"], { hp: 252, def: 252, spd: 6 }, ["calmmind", "surf", "icebeam", "rest"], "leftovers", "Pressure", "Calm Mind makes it nearly unbreakable."), B("Special wall", "wall", ["Calm", "Bold"], { hp: 252, spd: 252, def: 6 }, ["surf", "rest", "sleeptalk", "toxic"], "leftovers", "Pressure", "Outlasts special attackers and spreads poison.")],
  raikou: [B("Fast special attacker", "special", ["Timid", "Modest"], { spe: 252, spa: 252, hp: 6 }, ["thunderbolt", "crunch", "calmmind", "rest"], "leftovers", "Pressure", "Fast Electric STAB with Calm Mind to boost."), B("Mixed attacker", "mixed", ["Naive", "Hasty"], { spe: 252, spa: 128, atk: 128 }, ["thunderbolt", "crunch", "return", "reflect"], "magnet", "Pressure", "Keeps walls guessing.")],
  heracross: [B("Physical sweeper", "physical", ["Adamant", "Jolly"], { atk: 252, spe: 252, hp: 6 }, ["swordsdance", "megahorn", "brickbreak", "earthquake"], "leftovers", "Guts", "Swords Dance then Megahorn."), B("Choice Band attacker", "physical", ["Adamant", "Jolly"], { atk: 252, spe: 252, hp: 6 }, ["megahorn", "brickbreak", "earthquake", "rocktomb"], "choiceband", "Guts", "Very strong with a Choice Band.")],
  dragonite: [B("Physical attacker", "physical", ["Adamant", "Jolly"], { atk: 252, spe: 252, hp: 6 }, ["dragonclaw", "earthquake", "firepunch", "agility"], "dragonfang", "Inner Focus", "Agility doubles its Speed so Dragon Claw lands first."), B("Mixed attacker", "mixed", ["Naive", "Hasty"], { atk: 128, spa: 128, spe: 252 }, ["dragonclaw", "earthquake", "fireblast", "icebeam"], "leftovers", "Inner Focus", "Wide coverage on both sides.")],
  charizard: [B("Fast special attacker", "special", ["Timid", "Modest"], { spe: 252, spa: 252, hp: 6 }, ["flamethrower", "fireblast", "hiddenpower", "earthquake"], "charcoal", "Blaze", "Strong Fire STAB; weak to Rock and Water."), B("Mixed attacker", "mixed", ["Naive", "Hasty"], { atk: 128, spa: 128, spe: 252 }, ["flamethrower", "earthquake", "rockslide", "dragonclaw"], "charcoal", "Blaze", "Rock Slide and Earthquake catch what Fire cannot.")],
  blastoise: [B("Bulky attacker", "special", ["Modest", "Bold"], { hp: 252, spa: 252, def: 6 }, ["surf", "icebeam", "rest", "toxic"], "leftovers", "Torrent", "Solid bulk with Water and Ice STAB."), B("Physical wall", "wall", ["Bold", "Impish"], { hp: 252, def: 252, spd: 6 }, ["surf", "rest", "toxic", "roar"], "leftovers", "Torrent", "Soaks up physical hits and wears foes down with Toxic.")],
  machamp: [B("Physical sweeper", "physical", ["Adamant", "Brave"], { atk: 252, hp: 252, def: 6 }, ["crosschop", "earthquake", "rockslide", "bulkup"], "leftovers", "Guts", "Cross Chop with coverage; Bulk Up to boost."), B("Choice Band attacker", "physical", ["Adamant", "Brave"], { atk: 252, hp: 252, def: 6 }, ["crosschop", "earthquake", "rockslide", "firepunch"], "choiceband", "Guts", "Very strong Fighting STAB.")],
  gardevoir: [B("Special attacker", "special", ["Modest", "Timid"], { spa: 252, spe: 252, hp: 6 }, ["psychic", "thunderbolt", "shadowball", "calmmind"], "twistedspoon", "Synchronize", "Strong Psychic STAB with Calm Mind."), B("Calm Mind tank", "special", ["Modest", "Calm"], { spa: 252, hp: 252, spd: 6 }, ["calmmind", "psychic", "thunderbolt", "reflect"], "leftovers", "Synchronize", "Boosts until it can sweep.")],
  milotic: [B("Special wall", "wall", ["Bold", "Calm"], { hp: 252, def: 252, spd: 6 }, ["recover", "surf", "icebeam", "toxic"], "leftovers", "Marvel Scale", "Great bulk and strong Water STAB."), B("Special attacker", "special", ["Modest", "Calm"], { hp: 252, spa: 252, def: 6 }, ["surf", "icebeam", "hydropump", "recover"], "mysticwater", "Marvel Scale", "Strong Water STAB that heals itself.")],
  flygon: [B("Physical attacker", "physical", ["Jolly", "Adamant"], { atk: 252, spe: 252, hp: 6 }, ["earthquake", "dragonclaw", "rockslide", "fireblast"], "dragonfang", "Levitate", "Fast Ground and Dragon STAB."), B("Mixed attacker", "mixed", ["Naive", "Hasty"], { atk: 128, spa: 128, spe: 252 }, ["earthquake", "dragonclaw", "fireblast", "rockslide"], "leftovers", "Levitate", "Fast and hard to wall.")],
  umbreon: [B("Special wall", "wall", ["Calm", "Careful"], { hp: 252, spd: 252, def: 6 }, ["moonlight", "toxic", "pursuit", "shadowball"], "leftovers", "Synchronize", "Outlasts almost anything and wears foes down."), B("Physical wall", "wall", ["Bold", "Impish"], { hp: 252, def: 252, spd: 6 }, ["moonlight", "toxic", "pursuit", "rest"], "leftovers", "Synchronize", "Poison and healing to wear foes down.")],
  jolteon: [B("Fast special attacker", "special", ["Timid", "Modest"], { spe: 252, spa: 252, hp: 6 }, ["thunderbolt", "shadowball", "agility", "thunderwave"], "magnet", "Volt Absorb", "Very fast; paralyze foes and Agility to outspeed everything."), B("Special attacker", "special", ["Timid", "Modest"], { spe: 252, spa: 252, hp: 6 }, ["thunderbolt", "shadowball", "toxic", "protect"], "leftovers", "Volt Absorb", "Speed control and chip damage.")],
  scizor: [B("Physical sweeper", "physical", ["Adamant", "Jolly"], { atk: 252, hp: 252, def: 6 }, ["swordsdance", "steelwing", "aerialace", "pursuit"], "leftovers", "Swarm", "Swords Dance with strong Steel and Flying hits."), B("Physical attacker", "physical", ["Adamant", "Impish"], { atk: 252, hp: 252, def: 6 }, ["steelwing", "aerialace", "pursuit", "doubleedge"], "choiceband", "Swarm", "Great bulk and hard hits.")],
  houndoom: [B("Fast special attacker", "special", ["Timid", "Modest"], { spe: 252, spa: 252, hp: 6 }, ["flamethrower", "crunch", "fireblast", "shadowball"], "charcoal", "Flash Fire", "Fast Fire and Dark STAB."), B("Mixed attacker", "mixed", ["Naive", "Hasty"], { atk: 128, spa: 128, spe: 252 }, ["flamethrower", "crunch", "doubleedge", "toxic"], "leftovers", "Flash Fire", "Hits both sides.")],
  arcanine: [B("Special attacker", "special", ["Modest", "Timid"], { spa: 252, spe: 252, hp: 6 }, ["flamethrower", "fireblast", "extremespeed", "toxic"], "charcoal", "Intimidate", "Fire STAB with priority from Extreme Speed."), B("Mixed attacker", "mixed", ["Naive", "Hasty"], { atk: 128, spa: 128, spe: 252 }, ["flamethrower", "extremespeed", "bite", "aerialace"], "leftovers", "Intimidate", "Intimidate then hit both sides.")],
};

// --- putting it together -------------------------------------------------------------------------------------------------
// The builds for a species' final form(s): hand-picked first, then rule-based, at most MAX_BUILDS, only legal moves.
const CATEGORY = { physical: "Physical", special: "Special", mixed: "Mixed", wall: "Wall" };
export function buildsFor(species) {
  const finals = finalForms(species);
  const all = [];
  for (const F of finals) {
    const id = speciesData(F)?.id;
    const picked = (CURATED[id] || []).map((b, i) => ({ ...b, base: 1000 - i, form: F }));
    const legal = learnableMoves(F);
    const clean = (b) => ({ ...b, category: b.category || CATEGORY[b.kind] || "Mixed", moves: b.moves.filter((m) => legal.has(m) && catalog.moves[m]), key: b.key || keyOf(b) });
    const rules = rulesBuilds(F).map(clean);
    const built = [...picked.map(clean), ...rules.filter((r) => !picked.some((p) => p.kind === r.kind && p.id === r.id))];
    // One of each kind per form, strongest first.
    const seen = new Set();
    for (const b of built) {
      if (seen.has(b.kind)) continue;
      seen.add(b.kind);
      all.push(b);
    }
  }
  // Several final forms (Eevee): the best build of each first, then the rest.
  const byForm = new Map();
  for (const b of all) (byForm.get(b.form) || byForm.set(b.form, []).get(b.form)).push(b);
  const picked = [];
  for (let round = 0; picked.length < MAX_BUILDS; round++) {
    let added = false;
    for (const list of byForm.values()) if (list[round] && picked.length < MAX_BUILDS) { picked.push(list[round]); added = true; }
    if (!added) break;
  }
  return { finals, builds: picked.map((b, i) => ({ ...b, id: `${b.id}-${i}` })) };
}
function keyOf(b) {
  return Object.entries(b.evs || {}).filter(([, v]) => v >= 100).map(([k]) => k);
}

// --- how well a Pokémon you own fits a build ------------------------------------------------------------------------------
const grade = (n) => (n >= 85 ? "Great fit" : n >= 65 ? "Good fit" : n >= 45 ? "Okay fit" : "Poor fit");
export function fitFor(mon, build) {
  const reasons = [];
  const key = (build.key || keyOf(build)).filter((k) => STATS.includes(k));
  const eff = natureEffect(mon.nature || "Serious");
  let nature = 14;
  if (build.natures?.includes(mon.nature)) { nature = 30; reasons.push({ ok: true, text: `${mon.nature} is a great Nature for this build.` }); }
  else if (eff.minus && key.includes(eff.minus) && eff.minus !== "hp") { nature = 0; reasons.push({ ok: false, text: `${mon.nature} lowers ${STAT_LABEL[eff.minus]}, which this build needs. Try ${build.natures?.[0]}.` }); }
  else if (eff.plus && key.includes(eff.plus)) { nature = 24; reasons.push({ ok: true, text: `${mon.nature} raises ${STAT_LABEL[eff.plus]}, which this build uses.` }); }
  else { reasons.push({ ok: false, text: `${mon.nature || "Your"} Nature does not help this build (better: ${build.natures?.join(" or ")}).` }); }
  const ivKeys = key.filter((k) => k !== "hp").length ? key.filter((k) => k !== "hp") : key;
  const ivAvg = ivKeys.reduce((n, k) => n + (mon.ivs?.[k] ?? 15), 0) / Math.max(1, ivKeys.length);
  let iv = ivAvg >= 28 ? 25 : ivAvg >= 22 ? 20 : ivAvg >= 15 ? 12 : 5;
  reasons.push({ ok: ivAvg >= 22, text: ivAvg >= 28 ? `Excellent IVs in ${ivKeys.map((k) => STAT_LABEL[k]).join(" and ")}.` : ivAvg >= 22 ? `Good IVs in ${ivKeys.map((k) => STAT_LABEL[k]).join(" and ")}.` : `Low IVs in ${ivKeys.map((k) => STAT_LABEL[k]).join(" and ")} (average ${Math.round(ivAvg)}).` });
  const evTotal = STATS.reduce((n, k) => n + (mon.evs?.[k] || 0), 0);
  const evKey = Object.entries(build.evs || {}).filter(([, v]) => v >= 100).map(([k]) => k);
  const evShare = evTotal ? evKey.reduce((n, k) => n + (mon.evs?.[k] || 0), 0) / evTotal : 0;
  let ev = evTotal < 60 ? 8 : evShare >= 0.7 ? 20 : evShare >= 0.45 ? 14 : 6;
  reasons.push({ ok: evTotal >= 60 && evShare >= 0.45, text: evTotal < 60 ? "Barely any EVs trained yet." : evShare >= 0.7 ? "EVs are in the right stats." : `Only ${Math.round(evShare * 100)}% of its EVs are in ${evKey.map((k) => STAT_LABEL[k]).join(" and ")}.` });
  const known = (mon.moves || mon.moveIds || []).map((m) => (typeof m === "string" ? m : m.id)).filter(Boolean);
  const have = build.moves.filter((m) => known.includes(m));
  const dmg = (id) => catalog.moves[id]?.category !== "Status" && (catalog.moves[id]?.power || 0) >= 50;
  const wanted = build.category === "Physical" || build.category === "Special" ? build.category : null;
  const good = wanted ? known.filter((m) => dmg(m) && catalog.moves[m].category === wanted).length : known.filter((m) => dmg(m)).length;
  const wrong = wanted ? known.filter((m) => dmg(m) && catalog.moves[m].category !== wanted && catalog.moves[m].category !== "Status").length : 0;
  let moves = Math.round(25 * Math.min(1, (have.length / Math.max(1, build.moves.length)) * 0.6 + (good >= 2 ? 0.4 : good === 1 ? 0.2 : 0)) - Math.min(8, wrong * 4));
  moves = Math.max(0, moves);
  reasons.push({ ok: have.length >= 2 || good >= 2, text: have.length ? `Knows ${have.length} of the 4 suggested moves (${have.map((m) => catalog.moves[m].name).join(", ")}).` : "Knows none of the suggested moves yet." });
  if (wanted && wrong) reasons.push({ ok: false, text: `${wrong} of its attacking moves ${wrong > 1 ? "use" : "uses"} the other attacking stat (${wrong > 1 ? "they are" : "it is"} weaker for this build).` });
  const score = Math.max(0, Math.min(100, nature + iv + ev + moves));
  const extras = [];
  if (build.ability && mon.ability && mon.ability !== build.ability) extras.push(`Ability: ${build.ability} suits this build (yours is ${mon.ability}).`);
  if (build.item && mon.heldItem !== build.item) extras.push(`Held item: ${ITEMS[build.item]?.name || build.item}.`);
  return { score, grade: grade(score), reasons, extras };
}

// Everything the details page shows: the builds, and how the Pokémon you own fits each one.
export function buildAdvice(mon) {
  const { finals, builds } = buildsFor(mon.species);
  const own = speciesData(mon.species)?.name;
  const note = finals.length === 1 && finals[0] === own ? null : finals.length === 1 ? `Builds are for ${finals[0]}, what ${own} grows into.` : `Builds are for what ${own} can grow into: ${finals.join(", ")}.`;
  return { note, builds: builds.map((b) => ({ ...b, fit: fitFor(mon, b) })) };
}
