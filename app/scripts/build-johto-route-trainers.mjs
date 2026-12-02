// Every normal trainer HeartGold places in a Johto location (the line-of-sight trainers of its map events), in the shape
// of Kanto's route trainers. Writes shared/data/johto-route-trainers.json. Like the other Johto trainers, species and
// levels are HeartGold's and the moves come from the Gen III level-up learnset at that level.
// Usage: node scripts/build-johto-route-trainers.mjs [/path/to/pokeheartgold]   (run from the app folder)
import { readFileSync, writeFileSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { join } from "node:path";
import { catalog } from "../shared/game-data.js";

const source = process.argv[2] || "../../development/work/pokeheartgold";
const revision = execFileSync("git", ["-C", source, "rev-parse", "HEAD"], { encoding: "utf8" }).trim();
const read = (path) => readFileSync(join(source, path), "utf8");
const json = (path) => JSON.parse(read(path));

const trainers = json("files/poketool/trainer/trainers.json").trainers;
const numbers = new Map([...read("include/constants/trainers.h").matchAll(/#define (TRAINER_\w+)\s+(\d+)/g)].map((m) => [m[1], Number(m[2])]));
const places = new Set(JSON.parse(readFileSync("shared/data/johto-areas.json")).areas.map((a) => a.id));
const gyms = JSON.parse(readFileSync("shared/data/johto-trainers.json"));
const inGyms = new Set([...gyms.gyms, ...Object.values(gyms.gymTrainers).flat()].map((t) => t.trainerIndex));
// Buildings with no location of their own in the game belong to the town they stand in.
const WITHIN = { RADIO_TOWER: "goldenrod-city", GOLDENROD_TUNNEL: "goldenrod-city", LIGHTHOUSE: "olivine-city", TEAM_ROCKET_HQ: "mahogany-town", SS_AQUA: "olivine-city" };
// Class name shown in game, and the portrait used (the closest one the app has).
const CLASSES = {
  ACE_TRAINER_F: ["Ace Trainer", "cooltrainer_f"], ACE_TRAINER_M: ["Ace Trainer", "cooltrainer_m"], BEAUTY: ["Beauty", "beauty"],
  BIKER: ["Biker", "biker"], BIRD_KEEPER_GS: ["Bird Keeper", "bird_keeper"], BLACK_BELT: ["Black Belt", "black_belt"], BOARDER: ["Boarder", "boarder"],
  BUG_CATCHER: ["Bug Catcher", "bug_catcher"], BURGLAR: ["Burglar", "burglar"], CAMPER: ["Camper", "camper"], DOUBLE_TEAM: ["Double Team", "cooltrainer_m"],
  EXECUTIVE_ARIANA: ["Executive", "rocket_grunt_m"], EXECUTIVE_PROTON: ["Executive", "rocket_grunt_m"], FIREBREATHER: ["Firebreather", "hoenn_kindler"],
  FISHERMAN: ["Fisherman", "fisherman"], GENTLEMAN: ["Gentleman", "gentleman"], GUITARIST: ["Guitarist", "hoenn_guitarist"], HIKER: ["Hiker", "hiker"],
  JUGGLER: ["Juggler", "juggler"], LASS: ["Lass", "lass"], MEDIUM: ["Medium", "medium"], PICNICKER: ["Picnicker", "picnicker"],
  POKEFAN: ["Pokéfan", "hoenn_pokefan_f"], POKEFAN_M: ["Pokéfan", "gentleman"], POKE_MANIAC: ["Pokémaniac", "pokemaniac"],
  POLICEMAN: ["Policeman", "gentleman"], PSYCHIC_M: ["Psychic", "psychic_m"], SAGE: ["Sage", "sage"], SAILOR: ["Sailor", "sailor"],
  SCHOOL_KID_M: ["School Kid", "youngster"], SCIENTIST_GS: ["Scientist", "super_nerd"], SKIER: ["Skier", "skier"], SUPER_NERD: ["Super Nerd", "super_nerd"],
  SWIMMER_F: ["Swimmer♀", "swimmer_f"], SWIMMER_M: ["Swimmer♂", "swimmer_m"], TEACHER: ["Teacher", "beauty"], TEAM_ROCKET: ["Team Rocket", "rocket_grunt_m"],
  TEAM_ROCKET_F: ["Team Rocket", "rocket_grunt_m"], TWINS: ["Twins", "twins"], YOUNGSTER: ["Youngster", "youngster"], YOUNG_COUPLE: ["Young Couple", "hoenn_young_couple"],
  EXECUTIVE_ARCHER: ["Executive", "rocket_grunt_m"], EXECUTIVE_PETREL: ["Executive", "rocket_grunt_m"], ELDER: ["Elder", "sage"],
  KIMONO_GIRL: ["Kimono Girl", "kimono_girl"], MYSTERY_MAN: ["Mystery Man", "eusine"], PKMN_TRAINER_RED: ["Pokémon Trainer", "cooltrainer_m"],
};
// Three trainers have a Gen IV Pokémon, which the game does not have: a similar Gen III one stands in at its level.
const STAND_INS = { SPECIES_BRONZOR: () => "baltoy", SPECIES_CHINGLING: () => "chimecho", SPECIES_CHATOT: (level) => (level >= 22 ? "swellow" : "taillow") };
// Story battles the cartridge starts from a script: Team Rocket, the Kimono Girls, Elder Li, Eusine, Red and others.
const STORY = {
  "sprout-tower": ["ELDER_LI"], "slowpoke-well": ["EXECUTIVE_PROTON_PROTON"], "route-34": ["ACE_TRAINER_F_IRENE", "ACE_TRAINER_F_JENN", "ACE_TRAINER_F_KATE"],
  "ecruteak-city": ["KIMONO_GIRL_KUNI", "KIMONO_GIRL_MIKI", "KIMONO_GIRL_NAOKO", "KIMONO_GIRL_SAYO", "KIMONO_GIRL_ZUKI", "TEAM_ROCKET_GRUNT_26"],
  "olivine-city": ["BEAUTY_CHARLOTTE", "SAILOR_STANLY"], "cianwood-city": ["MYSTERY_MAN_EUSINE"], "mt-mortar": ["BLACK_BELT_KIYO"],
  "goldenrod-city": ["TEAM_ROCKET_GRUNT_3", "TEAM_ROCKET_F_GRUNT_4", "EXECUTIVE_PETREL_PETREL", "EXECUTIVE_ARCHER_ARCHER"],
  "mahogany-town": ["TEAM_ROCKET_GRUNT_20", "TEAM_ROCKET_GRUNT_21", "TEAM_ROCKET_GRUNT_25", "EXECUTIVE_ARIANA_ARIANA_2", "EXECUTIVE_PETREL_PETREL_2"],
  "mt-silver": ["PKMN_TRAINER_RED_RED"],
};
const skipped = [];
function build(constant) {
  const index = numbers.get(constant);
  if (index === undefined) throw Error("Unknown trainer " + constant);
  const def = trainers[index];
  const cls = CLASSES[def.class.replace("TRAINERCLASS_", "")];
  if (!cls) throw Error("Unmapped class " + def.class);
  const party = [];
  for (const mon of def.party) {
    const species = catalog.pokemon[STAND_INS[mon.species]?.(mon.level) ?? mon.species.replace("SPECIES_", "").toLowerCase().replaceAll("_", "")];
    if (!species) {
      skipped.push(`${constant}: ${mon.species}`);
      return null;
    }
    const ids = (mon.moves || []).filter((x) => x !== "MOVE_NONE").map((x) => x.replace(/^MOVE_/, "").toLowerCase().replace(/[^a-z0-9]/g, "")).map((x) => ({ faintattack: "feintattack", hijumpkick: "highjumpkick", vicegrip: "visegrip", smellingsalt: "smellingsalts" })[x] || x);
    party.push({ species: species.name, level: mon.level, ...(ids.length ? { moveIds: ids } : {}) });
  }
  return {
    id: "johto-" + constant.replace(/^TRAINER_/, "").toLowerCase().replaceAll("_", "-"),
    trainerIndex: index,
    name: def.name.replace(/\{TRNAME\}/g, ""),
    class: cls[0],
    pic: cls[1],
    region: "johto",
    ...(def.double ? { double: true } : {}),
    party,
  };
}
const found = new Map(); // trainer constant -> area (the two halves of a double battle are one trainer)
for (const [, map, body] of read("src/data/map_headers.h").matchAll(/\[(MAP_\w+)\]\s*=\s*\{([\s\S]*?)\n\s*\},/g)) {
  if (/GYM/.test(map)) continue;
  const section = body.match(/\.mapsec\s*=\s*MAPSEC_(\w+)/)?.[1];
  const events = body.match(/\.eventsBank\s*=\s*NARC_zone_event_(\w+?)_bin/)?.[1];
  const area = section && "johto-" + (WITHIN[section] || section.toLowerCase().replaceAll("_", "-"));
  if (!events || !places.has(area)) continue;
  for (const object of json(`files/fielddata/eventdata/zone_event/${events}.json`).objects || []) {
    const constant = String(object.scriptId ?? "").match(/^std_trainer(?:_2)?\((TRAINER_\w+)\)/)?.[1];
    if (constant && !found.has(constant) && !inGyms.has(numbers.get(constant))) found.set(constant, area);
  }
}
for (const [area, constants] of Object.entries(STORY))
  for (const name of constants) {
    if (!places.has("johto-" + area)) throw Error("No location " + area);
    const constant = "TRAINER_" + name;
    if (!found.has(constant)) found.set(constant, "johto-" + area);
  }
const byArea = {};
for (const [constant, area] of found) {
  const trainer = build(constant);
  if (trainer) (byArea[area] ??= []).push(trainer);
}
// After the League, Lance and Clair take you on together in the Dragon's Den. (On the cartridge Silver is your partner in
// this battle; the game has no partner battles, so you bring both Pokémon.) The leads are one of each trainer's.
const team = (constant) => trainers[numbers.get(constant)].party.map((m) => ({ species: catalog.pokemon[m.species.replace("SPECIES_", "").toLowerCase()].name, level: m.level }));
const lance = team("TRAINER_CHAMPION_LANCE_3"), clair = team("TRAINER_LEADER_CLAIR_CLAIR_3");
(byArea["johto-dragons-den"] ??= []).push({
  id: "johto-lance-and-clair",
  name: "Lance & Clair",
  class: "Dragon Masters",
  pic: "champion_lance",
  region: "johto",
  double: true,
  requiresChampion: true,
  ai: 0b111, // the smart tier: check bad moves, try to faint, check viability
  items: ["fullrestore", "fullrestore", "fullrestore", "fullrestore"],
  party: lance.flatMap((mon, i) => [mon, clair[i]]),
});
// HeartGold and Crystal place no trainers on Victory Road itself (only Silver, a rival stage), so Rivals adds its own to match the other regions.
const road = JSON.parse(readFileSync("scripts/data/johto-victory-road-trainers.json", "utf8")).trainers;
(byArea["johto-victory-road-jk"] ??= []).push(...road);
const total = (t) => t.party.reduce((n, m) => n + m.level, 0);
for (const list of Object.values(byArea)) list.sort((a, b) => total(a) - total(b) || a.id.localeCompare(b.id));
const ordered = Object.fromEntries([...places].filter((id) => byArea[id]).map((id) => [id, byArea[id]]));
writeFileSync(
  "shared/data/johto-route-trainers.json",
  JSON.stringify({ provenance: { source: "pret/pokeheartgold", revision, note: "Every map-event trainer in each Johto location, built by scripts/build-johto-route-trainers.mjs" }, areas: ordered }, null, 1) + "\n",
);
const all = Object.values(ordered).flat();
console.log(`${all.length} trainers (${all.filter((t) => t.double).length} double) in ${Object.keys(ordered).length} places`);
console.log(Object.entries(ordered).map(([a, l]) => `${a.replace("johto-", "")} ${l.length}`).join(", "));
if (skipped.length) console.log("skipped:", skipped.join("; "));
