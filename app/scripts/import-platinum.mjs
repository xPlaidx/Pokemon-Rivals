/**
 * Pass 1 of Gen 4: Platinum's own data, from the pret/pokeplatinum decompilation (no licence file; keep the app private).
 *   shared/data/gen4-species.json  the 107 new species (#387-493), in the same shape as the Gen 3 species files
 *   shared/data/gen4-updates.json  what Platinum changes for #1-386: learnsets, abilities, new evolutions
 *   shared/data/gen4-moves.json    all 467 moves with Platinum's numbers and categories, and the TM/HM list
 *   shared/data/pokedex-gen4.json  Pokédex entries for the new species
 * Display names come from the battle engine's Gen 4 data, so both sides agree on spelling.
 * `gen3Learnable` keeps its old name: it is the app's list of every move a species can learn and how.
 * Usage: node scripts/import-platinum.mjs [path to pokeplatinum]
 */
import { readFile, writeFile, readdir } from "node:fs/promises";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { Dex } from "@pkmn/sim";

const source = process.argv[2] || fileURLToPath(new URL("../../../development/work/pokeplatinum", import.meta.url));
const dex = Dex.forGen(4);
const json = async (path) => JSON.parse(await readFile(`${source}/${path}`, "utf8"));
const list = async (name) => (await readFile(`${source}/generated/${name}.txt`, "utf8")).split("\n").map((l) => l.split("=")[0].trim()).filter(Boolean);
const bare = (constant, prefix) => constant.slice(prefix.length).toLowerCase().replace(/_/g, "");
const title = (constant, prefix) => constant.slice(prefix.length).toLowerCase().split("_").map((w) => w[0].toUpperCase() + w.slice(1)).join(" ");
const named = (record, id) => {
  if (!record.exists) throw Error(`The battle engine does not know ${id}`);
  return record;
};

// ---- ids ---------------------------------------------------------------------------------------------------------------
const speciesIds = await list("species"), moveIds = await list("moves");
const MOVE_ALIAS = { vicegrip: "visegrip", faintattack: "feintattack", smellingsalt: "smellingsalts", hijumpkick: "highjumpkick" };
const moveId = (constant) => {
  const raw = bare(constant, "MOVE_");
  const id = MOVE_ALIAS[raw] || raw;
  named(dex.moves.get(id), constant);
  return id;
};
const abilityName = (constant) => named(dex.abilities.get(bare(constant, "ABILITY_")), constant).name;
const dirOf = (constant) => constant.slice("SPECIES_".length).toLowerCase();
const speciesName = (constant) => {
  const id = bare(constant, "SPECIES_");
  if (id === "nidoranf") return "Nidoran-F";
  if (id === "nidoranm") return "Nidoran-M";
  return named(dex.species.get(id), constant).name;
};

// ---- items and TMs -----------------------------------------------------------------------------------------------------
const tmMove = {};
for (const file of await readdir(`${source}/res/items/data`)) {
  const m = /^(tm|hm)(\d+)\.json$/.exec(file);
  if (m) tmMove[`${m[1].toUpperCase()}${m[2]}`] = moveId((await json(`res/items/data/${file}`)).teachesMove);
}

// ---- moves -------------------------------------------------------------------------------------------------------------
const moves = {};
for (const constant of moveIds.slice(1, 468)) {
  const folder = constant.slice("MOVE_".length).toLowerCase();
  const m = await json(`res/moves/${folder}/data.json`);
  const id = moveId(constant);
  moves[id] = {
    id,
    number: moveIds.indexOf(constant),
    name: dex.moves.get(id).name,
    type: m.type === "TYPE_MYSTERY" ? "???" : title(m.type, "TYPE_"),
    category: title(m.class, "CLASS_"),
    power: m.power,
    accuracy: m.accuracy,
    pp: m.pp,
    priority: m.priority,
    effect: m.effect.type,
    secondaryEffectChance: m.effect.chance,
    target: m.range,
    flags: m.flags,
    description: m.description.join("").replace(/\n/g, " ").trim(),
  };
}

// ---- species -----------------------------------------------------------------------------------------------------------
const GROWTH = { EXP_RATE_MEDIUM_FAST: "medium_fast", EXP_RATE_ERRATIC: "erratic", EXP_RATE_FLUCTUATING: "fluctuating", EXP_RATE_MEDIUM_SLOW: "medium_slow", EXP_RATE_FAST: "fast", EXP_RATE_SLOW: "slow" };
const GENDER = { GENDER_RATIO_MALE_ONLY: 0, GENDER_RATIO_FEMALE_12_5: 31, GENDER_RATIO_FEMALE_25: 63, GENDER_RATIO_FEMALE_50: 127, GENDER_RATIO_FEMALE_75: 191, GENDER_RATIO_FEMALE_87_5: 223, GENDER_RATIO_FEMALE_ONLY: 254, GENDER_RATIO_NO_GENDER: 255 };
const STATS = { hp: "hp", attack: "atk", defense: "def", special_attack: "spa", special_defense: "spd", speed: "spe" };
const stats = (block) => Object.fromEntries(Object.entries(STATS).map(([theirs, ours]) => [ours, block[theirs]]));
const itemParam = (constant) => ({ thunderstone: "thunder_stone", firestone: "fire_stone", leafstone: "leaf_stone" })[bare(constant, "ITEM_")] || constant.slice("ITEM_".length).toLowerCase();

function evolution([method, ...args]) {
  const target = speciesName(args.at(-1)), arg = args.length > 1 ? args[0] : null;
  const make = (name, parameter = 0) => ({ method: name, parameter: String(parameter), target, inRoster: true });
  switch (method) {
    case "EVO_LEVEL": return make("level", arg);
    case "EVO_LEVEL_HAPPINESS": return make("friendship");
    case "EVO_LEVEL_HAPPINESS_DAY": return make("friendship_day");
    case "EVO_LEVEL_HAPPINESS_NIGHT": return make("friendship_night");
    case "EVO_TRADE": return make("trade");
    case "EVO_TRADE_WITH_HELD_ITEM": return make("trade_item", itemParam(arg));
    case "EVO_USE_ITEM": return make("item", itemParam(arg));
    case "EVO_USE_ITEM_MALE": return make("item_male", itemParam(arg));
    case "EVO_USE_ITEM_FEMALE": return make("item_female", itemParam(arg));
    case "EVO_LEVEL_ATK_GT_DEF": return make("level_atk_gt_def", arg);
    case "EVO_LEVEL_ATK_EQ_DEF": return make("level_atk_eq_def", arg);
    case "EVO_LEVEL_ATK_LT_DEF": return make("level_atk_lt_def", arg);
    case "EVO_LEVEL_PID_LOW": return make("level_silcoon", arg);
    case "EVO_LEVEL_PID_HIGH": return make("level_cascoon", arg);
    case "EVO_LEVEL_NINJASK": return make("level_ninjask", arg);
    case "EVO_LEVEL_SHEDINJA": return make("level_shedinja", arg);
    case "EVO_LEVEL_BEAUTY": return make("beauty", arg);
    case "EVO_LEVEL_MALE": return make("level_male", arg);
    case "EVO_LEVEL_FEMALE": return make("level_female", arg);
    case "EVO_LEVEL_WITH_HELD_ITEM_DAY": return make("held_item_day", itemParam(arg));
    case "EVO_LEVEL_WITH_HELD_ITEM_NIGHT": return make("held_item_night", itemParam(arg));
    case "EVO_LEVEL_KNOW_MOVE": return make("know_move", moveId(arg));
    case "EVO_LEVEL_SPECIES_IN_PARTY": return make("party_species", speciesName(arg));
    case "EVO_LEVEL_MAGNETIC_FIELD": return make("magnetic_field");
    case "EVO_LEVEL_MOSS_ROCK": return make("moss_rock");
    case "EVO_LEVEL_ICE_ROCK": return make("ice_rock");
    default: throw Error(`Unknown evolution method ${method}`);
  }
}

function learnable(set) {
  const methods = new Map();
  const add = (move, how) => methods.set(move, [...new Set([...(methods.get(move) || []), how])]);
  for (const [, move] of set.by_level) add(moveId(move), "level");
  for (const tm of set.by_tm || []) {
    if (!tmMove[tm]) throw Error(`Unknown machine ${tm}`);
    add(tmMove[tm], "machine");
  }
  for (const move of set.by_tutor || []) add(moveId(move), "tutor");
  for (const move of set.egg_moves || []) add(moveId(move), "egg");
  return [...methods].map(([move, how]) => ({ move, methods: how }));
}

const species = {}, updates = {}, entries = {};
for (let number = 1; number <= 493; number++) {
  const constant = speciesIds[number];
  const d = await json(`res/pokemon/${dirOf(constant)}/data.json`);
  const name = speciesName(constant), id = dex.species.get(name).id;
  const abilities = [...new Set(d.abilities.filter((a) => a !== "ABILITY_NONE").map(abilityName))];
  const shared = {
    abilities,
    levelUp: d.learnset.by_level.map(([level, move]) => ({ level, move: moveId(move) })),
    gen3Learnable: learnable(d.learnset),
    evolutions: (d.evolutions || []).map(evolution),
    // Emerald's names, as shared/data/egg-groups.json uses them.
    eggGroups: [...new Set(d.egg_groups.map((g) => g.replace("EGG_GROUP_", "").replace("UNDISCOVERED", "NO_EGGS_DISCOVERED")))],
    evYield: stats(d.ev_yields),
    baseExperience: d.base_exp_reward,
    heldItems: [d.held_items.common, d.held_items.rare].map((item, i) => item !== "ITEM_NONE" && [item.slice(5).toLowerCase().replace(/_/g, ""), d.held_items.common === d.held_items.rare ? 100 : i ? 5 : 50]).filter(Boolean),
  };
  if (number <= 386) {
    updates[id] = shared;
    continue;
  }
  const dexData = d.pokedex_data;
  species[id] = {
    id,
    name,
    number,
    types: [...new Set(d.types.map((t) => title(t, "TYPE_")))],
    baseStats: stats(d.base_stats),
    ...shared,
    height: Math.round(dexData.height_inches * 0.254) / 10,
    weight: Math.round(dexData.weight_pounds * 4.5359237) / 10,
    catchRate: d.catch_rate,
    genderThreshold: GENDER[d.gender_ratio],
    baseFriendship: d.base_friendship,
    growthRate: GROWTH[d.exp_rate],
    hatchCycles: d.hatch_cycles,
    reference: `https://pokemondb.net/pokedex/${id}`,
    learnsetReference: `https://pokemondb.net/pokedex/${id}/moves/4`,
  };
  for (const field of ["genderThreshold", "growthRate"]) if (species[id][field] === undefined) throw Error(`${name}: bad ${field}`);
  entries[id] = {
    category: dexData.en.category.replace(/ Pokémon$/, ""),
    description: dexData.en.entry_text.join("").replace(/\n/g, " ").replace(/\s+/g, " ").trim(),
    trainerScale: dexData.trainer_scale_m,
    pokemonScale: dexData.pokemon_scale_m,
  };
}

const commit = execFileSync("git", ["-C", source, "rev-parse", "HEAD"]).toString().trim();
const provenance = { repository: "https://github.com/pret/pokeplatinum", commit, notice: "Generated by scripts/import-platinum.mjs. The source repository has no licence file." };
const abilities = {};
for (const s of [...Object.values(species), ...Object.values(updates)])
  for (const name of s.abilities) abilities[dex.abilities.get(name).id] = { id: dex.abilities.get(name).id, name };
const write = (file, data) => writeFile(new URL(`../shared/data/${file}`, import.meta.url), JSON.stringify(data, null, 1) + "\n");
await write("gen4-species.json", { ...provenance, ids: Object.keys(species), pokemon: species, abilities });
await write("gen4-updates.json", { ...provenance, pokemon: updates });
await write("gen4-moves.json", { ...provenance, machines: tmMove, moves });
await write("pokedex-gen4.json", { ...provenance, entries });
// Descriptions the app shows: Platinum's own text for every move and ability.
const appText = async (file, entries) => {
  const url = new URL(`../src/${file}`, import.meta.url);
  const current = JSON.parse(await readFile(url));
  await writeFile(url, JSON.stringify({ ...current, ...entries }, null, 1) + "\n");
};
await appText("move-descriptions.json", Object.fromEntries(Object.entries(moves).map(([id, m]) => [id, m.description])));
const abilityNames = (await json("res/text/ability_names.json")).messages, abilityText = (await json("res/text/ability_descriptions.json")).messages;
const flat = (v) => (Array.isArray(v) ? v.join("") : v).replace(/\n/g, " ").replace(/\s+/g, " ").trim();
const described = {};
for (let i = 1; i < abilityNames.length; i++) {
  const record = dex.abilities.get(flat(abilityNames[i].en_US));
  if (record.exists && abilityText[i]) described[record.name] = flat(abilityText[i].en_US);
}
await appText("ability-descriptions.json", described);
console.log(`${Object.keys(species).length} new species, ${Object.keys(updates).length} updated, ${Object.keys(moves).length} moves, ${Object.keys(abilities).length} abilities, ${Object.keys(tmMove).length} machines`);
