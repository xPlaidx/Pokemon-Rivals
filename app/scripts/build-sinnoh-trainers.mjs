/**
 * Sinnoh's trainers from pret/pokeplatinum (no licence file; keep the app private): the 8 Gyms and their trainers,
 * route and landmark trainers (placed by the maps' events), Barry, the Elite Four and Cynthia.
 * Teams and levels are Platinum's; moves are Platinum's own set where the trainer has one, otherwise the species' level-up
 * learnset at its level, as the other regions' trainers do. Usage: node scripts/build-sinnoh-trainers.mjs
 */
import { readFile, writeFile, readdir } from "node:fs/promises";
import { existsSync } from "node:fs";
import { createHash } from "node:crypto";
import { fileURLToPath } from "node:url";
import { execFileSync } from "node:child_process";
import { speciesData } from "../shared/game-data.js";
import { movesFor } from "../shared/battle.js";
import { Dex } from "@pkmn/sim";
import areasData from "../shared/data/sinnoh-areas.json" with { type: "json" };

const source = fileURLToPath(new URL("../../../development/work/pokeplatinum", import.meta.url));
const json = async (path) => JSON.parse(await readFile(`${source}/${path}`, "utf8"));
const dex = Dex.forGen(4);
const NATURES = ["Hardy", "Lonely", "Brave", "Adamant", "Naughty", "Bold", "Docile", "Relaxed", "Impish", "Lax", "Timid", "Hasty", "Serious", "Jolly", "Naive", "Modest", "Mild", "Quiet", "Bashful", "Rash", "Calm", "Gentle", "Sassy", "Careful", "Quirky"];
const CLASS_NAMES = { LEADER: "Gym Leader", ELITE_FOUR: "Elite Four", CHAMPION: "Champion" };
const classId = (constant) => constant.slice("TRAINER_CLASS_".length).toLowerCase();
const className = (constant) => {
  const id = constant.slice("TRAINER_CLASS_".length);
  for (const [prefix, name] of Object.entries(CLASS_NAMES)) if (id.startsWith(prefix)) return name;
  return id.replace(/_(MALE|FEMALE|M|F)$/, "").toLowerCase().split("_").map((w) => w[0].toUpperCase() + w.slice(1)).join(" ").replace("Pokemon", "Pokémon").replace("Pkmn", "PKMN").replace("Poke Kid", "Poké Kid");
};

async function picture(constant) {
  const id = classId(constant);
  for (const candidate of [id, id.replace(/_m$/, "_male").replace(/_f$/, "_female"), `${id}_male`, id.replace(/_(male|female)$/, "")])
    if (existsSync(`${source}/res/trainers/classes/${candidate}/front.png`)) return candidate;
  return "youngster";
}

function member(entry, seed) {
  const constant = entry.species.slice("SPECIES_".length).toLowerCase().replace(/_/g, "");
  const data = speciesData(constant);
  if (!data) throw Error(`Unknown species ${entry.species}`);
  const roll = createHash("sha256").update(seed).digest().readUInt32LE(0);
  const iv = Math.floor((entry.iv_scale * 31) / 255);
  const abilitySlot = roll % data.abilities.length;
  const female = data.genderThreshold === 254 || (data.genderThreshold !== 255 && data.genderThreshold !== 0 && ((roll >>> 8) & 255) < data.genderThreshold);
  // Platinum gives Gym leaders, the Elite Four, Cynthia and many others a hand-picked moveset; the rest get their level-up moves.
  const MOVE_ALIAS = { faintattack: "feintattack", hijumpkick: "highjumpkick", vicegrip: "visegrip", smellingsalt: "smellingsalts" };
  const explicit = (entry.moves || []).map((m) => m.replace(/^MOVE_/, "").toLowerCase().replace(/_/g, "")).map((m) => MOVE_ALIAS[m] || m);
  const moves = explicit.length ? explicit : movesFor(data.name, entry.level);
  const item = entry.item && entry.item !== "ITEM_NONE" ? dex.items.get(entry.item.slice(5).replace(/_/g, "")).name : null;
  return {
    species: data.name,
    level: entry.level,
    moves,
    moveIds: moves,
    personality: roll,
    nature: NATURES[roll % 25],
    gender: data.genderThreshold === 255 ? "N" : female ? "F" : "M",
    abilitySlot,
    ability: data.abilities[abilitySlot],
    ivs: Object.fromEntries(["hp", "atk", "def", "spa", "spd", "spe"].map((k) => [k, iv])),
    evs: { hp: 0, atk: 0, def: 0, spa: 0, spd: 0, spe: 0 },
    ...(item ? { item } : {}),
  };
}

async function trainer(file, extra = {}) {
  const t = await json(`res/trainers/data/${file}.json`);
  const pic = await picture(t.class);
  return {
    id: `sinnoh-${file}`,
    class: className(t.class),
    name: t.name,
    party: t.party.map((m, i) => member(m, `${file}:${i}:${m.species}`)),
    region: "sinnoh",
    pic: `sinnoh_${pic}`,
    sourcePic: pic,
    items: (t.items || []).filter((i) => i !== "ITEM_NONE").map((i) => i.slice(5).toLowerCase().replace(/_/g, "")),
    ...(t.double_battle ? { double: true } : {}),
    ...extra,
  };
}

// Trainers standing on a map, in the order the map lists them.
async function onMap(folder) {
  const path = `${source}/res/field/maps/${folder}/events.json`;
  if (!existsSync(path)) return [];
  const events = await json(`res/field/maps/${folder}/events.json`);
  const found = [];
  for (const object of events.object_events || []) {
    const id = object.trainer?.id;
    if (!id) continue;
    const file = id.slice("TRAINER_".length).toLowerCase();
    if (existsSync(`${source}/res/trainers/data/${file}.json`) && !found.includes(file) && !/^(rival|leader|elite_four|champion)_/.test(file)) found.push(file);
  }
  return found;
}

const folders = await readdir(`${source}/res/field/maps`);
const inGym = (city) => folders.filter((f) => f.startsWith(`${city}_city_gym`) && !f.includes("_dp_")).sort();
const used = new Set();
const take = (files) => files.filter((f) => !used.has(f) && (used.add(f), true));

const GYMS = [["oreburgh", "roark", "coal", "Coal Badge"], ["eterna", "gardenia", "forest", "Forest Badge"], ["hearthome", "fantina", "relic", "Relic Badge"], ["veilstone", "maylene", "cobble", "Cobble Badge"], ["pastoria", "wake", "fen", "Fen Badge"], ["canalave", "byron", "mine", "Mine Badge"], ["snowpoint", "candice", "icicle", "Icicle Badge"], ["sunyshore", "volkner", "beacon", "Beacon Badge"]];
const gyms = [], gymTrainers = {};
for (const [index, [city, leader, badge, badgeName]] of GYMS.entries()) {
  const id = `${city}-gym`;
  gyms.push(await trainer(`leader_${leader}`, { id, area: id, badge, badgeName, number: index + 1, kind: "gym" }));
  if (leader === "wake") gyms.at(-1).name = "Crasher Wake";
  const files = [];
  for (const folder of inGym(city)) {
    files.push(...(await onMap(folder)));
    // Some Gym trainers are started by a script, not by line of sight.
    const script = `${source}/res/field/maps/${folder}/scripts.s`;
    if (!existsSync(script)) continue;
    for (const [, name] of (await readFile(script, "utf8")).matchAll(/TRAINER_([A-Z0-9_]+)/g)) {
      const file = name.toLowerCase();
      if (!files.includes(file) && !/^(leader|score)_?/.test(file) && existsSync(`${source}/res/trainers/data/${file}.json`)) files.push(file);
    }
  }
  // Weakest first, as the other Gyms are fought.
  const list = [];
  for (const file of take(files)) list.push(await trainer(file, { kind: "gymtrainer" }));
  gymTrainers[id] = list.sort((a, b) => Math.max(...a.party.map((m) => m.level)) - Math.max(...b.party.map((m) => m.level)));
}

// Barry: the file is named for YOUR starter, and he brings the one that beats it.
const STARTERS = ["turtwig", "chimchar", "piplup"];
const STAGES = [["route_201", "sinnoh-route-201", 0], ["route_203", "sinnoh-route-203", 0], ["route_209", "sinnoh-route-209", 3], ["pastoria_city", "sinnoh-pastoria-city", 4], ["canalave_city", "sinnoh-canalave-city", 5], ["pokemon_league", "sinnoh-pokemon-league", 8], ["fight_area", "sinnoh-fight-area", 8]];
const rival = [];
for (const [stage, [file, area, minBadges]] of STAGES.entries()) {
  const parties = {};
  for (const starter of STARTERS) parties[starter] = (await trainer(`rival_${file}_${starter}`)).party;
  const base = await trainer(`rival_${file}_turtwig`, { id: `rival-sinnoh-${stage + 1}`, kind: "rival", area, minBadges });
  rival.push({ ...base, name: "Barry", class: "Rival", party: parties.turtwig, parties });
}
const league = [];
for (const [file, id, kind] of [["elite_four_aaron", "sinnoh-aaron", "elite"], ["elite_four_bertha", "sinnoh-bertha", "elite"], ["elite_four_flint", "sinnoh-flint", "elite"], ["elite_four_lucian", "sinnoh-lucian", "elite"], ["champion_cynthia", "champion-sinnoh", "champion"]])
  league.push(await trainer(file, { id, kind, area: "sinnoh-pokemon-league", minBadges: 8 }));

// Route and landmark trainers, by place.
// The highest level the next Gym Leader (or Cynthia) brings after 0 to 8 badges.
const CAPS = [...gyms.map((g) => Math.max(...g.party.map((m) => m.level))), Math.max(...league.at(-1).party.map((m) => m.level))];
const areas = {};
for (const area of areasData.areas) {
  if (area.id.endsWith("-gym") || area.id === "sinnoh-pokemon-league") continue;
  const own = area.id.slice("sinnoh-".length).replace(/-/g, "_");
  // Places that are split in two (build-sinnoh-areas.py): each half keeps its own trainers.
  const lower = ["mt_coronet_1f_south", "mt_coronet_1f_north_room_1"];
  const split = {
    "sinnoh-route-210": (f) => f === "route_210_south",
    "sinnoh-route-210-north": (f) => f === "route_210_north",
    "sinnoh-mt-coronet": (f) => lower.includes(f),
    "sinnoh-coronet-summit": (f) => f.startsWith("mt_coronet") && !lower.includes(f),
  }[area.id];
  const matching = folders.filter((f) => (split ? split(f) : f === own || f.startsWith(`${own}_`)) && !/gym|pokecenter|house|mart|gate_to/.test(f)).sort();
  const files = [];
  for (const folder of matching) files.push(...(await onMap(folder)));
  const list = [];
  for (const file of take(files)) {
    const found = await trainer(file, { kind: "route" });
    // Some stand where you pass early but only fight on a later visit (their levels say when).
    const level = Math.max(...found.party.map((m) => m.level));
    // Lake Verity's grunts arrive with the attack on the lakes, after the Mine Badge.
    if (area.id === "sinnoh-lake-verity") found.minBadges = 6;
    else if (!area.requiresChampion && level > CAPS[area.badges]) {
      const badges = CAPS.findIndex((cap) => cap >= level);
      if (badges < 0) found.requiresChampion = true;
      else found.minBadges = badges;
    }
    list.push(found);
  }
  if (list.length) areas[area.id] = list;
}

const commit = execFileSync("git", ["-C", source, "rev-parse", "HEAD"]).toString().trim();
const provenance = { repository: "https://github.com/pret/pokeplatinum", commit, notice: "Generated by scripts/build-sinnoh-trainers.mjs." };
const write = (file, data) => writeFile(new URL(`../shared/data/${file}`, import.meta.url), JSON.stringify(data, null, 1) + "\n");
await write("sinnoh-trainers.json", { provenance, gyms, gymTrainers, rival, league, post: [] });
await write("sinnoh-route-trainers.json", { provenance, areas });
console.log(`${gyms.length} Gyms, ${Object.values(gymTrainers).flat().length} Gym trainers, ${rival.length} Barry battles, ${league.length} League, ${Object.values(areas).flat().length} route trainers in ${Object.keys(areas).length} places`);
