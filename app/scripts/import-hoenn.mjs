// Generate Hoenn expedition data (wild encounters, gyms, gym trainers, Elite Four,
// Champion, rivals) from the pinned pokeemerald decomp. Hoenn stays LOCKED; this only
// builds the backend data (shared/data/hoenn.json).
// Usage: node scripts/import-hoenn.mjs [/path/to/pokeemerald]
import { readFileSync, writeFileSync, readdirSync } from "node:fs";
import { createHash } from "node:crypto";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { join } from "node:path";
import { catalog } from "../shared/game-data.js";

const source =
  process.argv[2] ||
  fileURLToPath(new URL("../../../work/pokeemerald/", import.meta.url));
const revision = execFileSync("git", ["rev-parse", "HEAD"], {
  cwd: source,
  encoding: "utf8",
}).trim();
if (revision !== "731ad5bfd6e6f265508d0efcca0ba42f9dcf5881")
  throw Error("Unexpected Emerald source revision " + revision);
const sources = [];
function read(path) {
  const buf = readFileSync(join(source, path));
  if (!sources.some((s) => s.file === path))
    sources.push({
      version: "emerald",
      file: path,
      sha256: createHash("sha256").update(buf).digest("hex"),
      url: `https://github.com/pret/pokeemerald/blob/${revision}/${path}`,
    });
  return buf.toString("utf8");
}
const readJson = (p) => JSON.parse(read(p));

const small = new Set(["of", "the", "and"]);
const NAME_FIX = {
  "Mt Pyre": "Mt. Pyre",
  "Mt Chimney": "Mt. Chimney",
  "Abandoned Ship": "Abandoned Ship",
};
const titleOf = (constant) => {
  const s = constant
    .toLowerCase()
    .split("_")
    .map((w, i) => (small.has(w) && i ? w : w[0].toUpperCase() + w.slice(1)))
    .join(" ");
  return NAME_FIX[s] || s;
};
const properSpecies = (c) =>
  c
    .replace("SPECIES_", "")
    .toLowerCase()
    .split("_")
    .map((w) => w[0].toUpperCase() + w.slice(1))
    .join(" ");
const missing = new Map();
function speciesOf(c, where) {
  const id = c.replace("SPECIES_", "").toLowerCase().replaceAll("_", "");
  const name = catalog.pokemon[id]?.name;
  if (name) return name;
  const e = missing.get(c) || { name: properSpecies(c), places: new Set() };
  e.places.add(where);
  missing.set(c, e);
  return e.name;
}

// ---- map -> map section -----------------------------------------------------------
const mapSec = new Map();
for (const dir of readdirSync(join(source, "data/maps"), { withFileTypes: true })) {
  if (!dir.isDirectory()) continue;
  try {
    const m = readJson(`data/maps/${dir.name}/map.json`);
    mapSec.set(m.id, m.region_map_section.replace("MAPSEC_", ""));
  } catch {}
}

// ---- encounters -----------------------------------------------------------------
const encFile = "src/data/wild_encounters.json";
const group = readJson(encFile).wild_encounter_groups.find((g) => g.label === "gWildMonHeaders");
const METHODS = [
  ["land_mons", "land"],
  ["water_mons", "surf"],
  ["rock_smash_mons", "rock-smash"],
  ["fishing_mons", "old-rod"],
  ["fishing_mons", "good-rod"],
  ["fishing_mons", "super-rod"],
];
function slotsFor(encounter, field, method, where) {
  const data = encounter?.[field];
  if (!data?.encounter_rate) return null;
  const spec = group.fields.find((f) => f.type === field);
  const indices = spec.groups?.[method.replace("-", "_")] ?? data.mons.map((_, i) => i);
  const slots = indices.map((i) => {
    const mon = data.mons[i];
    return {
      species: speciesOf(mon.species, where),
      minLevel: mon.min_level,
      maxLevel: mon.max_level,
      weight: spec.encounter_rates[i],
    };
  });
  return slots.length ? { encounterRate: data.encounter_rate, slots } : null;
}
const bySec = new Map();
for (const row of group.encounters) {
  let sec = mapSec.get(row.map);
  if (!sec) continue;
  // The other eight Altering Cave headers require an event selection, absent in an ordinary Emerald save.
  if (row.map === "MAP_ALTERING_CAVE" && row.base_label !== "gAlteringCave1") continue;
  const underwater = /^UNDERWATER_(124|126)$/.exec(sec);
  if (/^UNDERWATER/.test(sec) && !underwater) continue;
  if (underwater) sec = `ROUTE_${underwater[1]}`;
  if (!bySec.has(sec)) bySec.set(sec, []);
  bySec.get(sec).push({ ...row, underwater: !!underwater });
}

const GYMS = [
  ["rustboro-gym", "Rustboro Gym", "RUSTBORO_CITY", ["ROXANNE_1"], "stone", "Stone Badge", ["RustboroCity_Gym"]],
  ["dewford-gym", "Dewford Gym", "DEWFORD_TOWN", ["BRAWLY_1"], "knuckle", "Knuckle Badge", ["DewfordTown_Gym"]],
  ["mauville-gym", "Mauville Gym", "MAUVILLE_CITY", ["WATTSON_1"], "dynamo", "Dynamo Badge", ["MauvilleCity_Gym"]],
  ["lavaridge-gym", "Lavaridge Gym", "LAVARIDGE_TOWN", ["FLANNERY_1"], "heat", "Heat Badge", ["LavaridgeTown_Gym_1F", "LavaridgeTown_Gym_B1F"]],
  ["petalburg-gym", "Petalburg Gym", "PETALBURG_CITY", ["NORMAN_1"], "balance", "Balance Badge", ["PetalburgCity_Gym"]],
  ["fortree-gym", "Fortree Gym", "FORTREE_CITY", ["WINONA_1"], "feather", "Feather Badge", ["FortreeCity_Gym"]],
  ["mossdeep-gym", "Mossdeep Gym", "MOSSDEEP_CITY", ["TATE_AND_LIZA_1"], "mind", "Mind Badge", ["MossdeepCity_Gym"]],
  ["sootopolis-gym", "Sootopolis Gym", "SOOTOPOLIS_CITY", ["JUAN_1"], "rain", "Rain Badge", ["SootopolisCity_Gym_1F", "SootopolisCity_Gym_B1F"]],
];
// Hoenn story order (Emerald). Sections not listed come after, in cartridge order.
const ORDER = [
  "LITTLEROOT_TOWN", "ROUTE_101", "OLDALE_TOWN", "ROUTE_102", "PETALBURG_CITY",
  "ROUTE_104", "PETALBURG_WOODS", "RUSTBORO_CITY", "RUSTBORO_GYM",
  "ROUTE_116", "RUSTURF_TUNNEL", "ROUTE_105", "ROUTE_106", "DEWFORD_TOWN",
  "DEWFORD_GYM", "GRANITE_CAVE", "ROUTE_107", "ROUTE_108", "ROUTE_109",
  "SLATEPORT_CITY", "ROUTE_110", "ROUTE_103", "MAUVILLE_CITY", "MAUVILLE_GYM",
  "ROUTE_117", "ROUTE_111", "ROUTE_112", "FIERY_PATH", "JAGGED_PASS",
  "LAVARIDGE_TOWN", "LAVARIDGE_GYM", "ROUTE_113", "ROUTE_114", "METEOR_FALLS",
  "ROUTE_115", "PETALBURG_GYM", "ROUTE_118", "ROUTE_119", "ROUTE_120",
  "ROUTE_121", "FORTREE_CITY", "FORTREE_GYM", "SAFARI_ZONE", "ROUTE_122",
  "MT_PYRE", "ROUTE_123", "LILYCOVE_CITY", "ROUTE_124", "ROUTE_125",
  "SHOAL_CAVE", "MOSSDEEP_CITY", "MOSSDEEP_GYM", "ROUTE_126", "SOOTOPOLIS_CITY",
  "SOOTOPOLIS_GYM", "CAVE_OF_ORIGIN", "ROUTE_127", "ROUTE_128", "SEAFLOOR_CAVERN",
  "ROUTE_129", "ROUTE_130", "ROUTE_131", "SKY_PILLAR", "ROUTE_132", "ROUTE_133",
  "ROUTE_134", "PACIFIDLOG_TOWN", "ABANDONED_SHIP", "VICTORY_ROAD", "EVER_GRANDE_CITY",
];
const seenOrder = new Set();
const orderList = ORDER.filter((s) => (seenOrder.has(s) ? false : seenOrder.add(s)));
const artFor = (sec) =>
  /ROUTE_(105|106|107|108|109|122|124|125|126|127|128|129|130|131|132|133|134)$|DEWFORD|SLATEPORT|LILYCOVE|MOSSDEEP|PACIFIDLOG|SHIP/.test(sec)
    ? "coast"
    : /CAVE|TUNNEL|PATH|PASS|FALLS|PYRE|PILLAR|VICTORY|CAVERN|TOWER|UNDERPASS/.test(sec)
      ? "cave"
      : "forest";
const KIND = (sec) =>
  /^ROUTE_/.test(sec) ? "Route" : /(TOWN|CITY)$/.test(sec) ? "City / town" : "Landmark";

function tablesFor(sec) {
  const tables = [];
  for (const row of bySec.get(sec) || [])
    for (const [field, method] of METHODS) {
      if (row.underwater && field !== "water_mons") continue;
      const found = slotsFor(row, field, method, titleOf(sec));
      if (found) tables.push({ version: "emerald", map: row.map, method: row.underwater ? "dive" : method, ...found });
    }
  return tables;
}
const areas = [];
let badges = 0;
function addArea(sec, id, name, kind, art) {
  const tables = tablesFor(sec);
  const slots = tables.flatMap((t) => t.slots);
  const methodOrder = ["land", "surf", "old-rod", "good-rod", "super-rod", "rock-smash", "dive"];
  tables.sort((a, b) => methodOrder.indexOf(a.method) - methodOrder.indexOf(b.method));
  const methods = [...new Set(tables.map((t) => t.method))];
  areas.push({
    id,
    name,
    kind,
    region: "hoenn",
    order: areas.length + 1,
    badges,
    art,
    tables,
    methods,
    defaultMethod: methods[0] ?? null,
    minLevel: slots.length ? Math.min(...slots.map((s) => s.minLevel)) : null,
    maxLevel: slots.length ? Math.max(...slots.map((s) => s.maxLevel)) : null,
  });
}
const used = new Set();
for (const sec of orderList) {
  used.add(sec);
  if (/_GYM$/.test(sec)) {
    const g = GYMS.find((x) => x[0] === sec.toLowerCase().replaceAll("_", "-"));
    addArea(sec, g[0], g[1], "Landmark", "forest");
    badges++;
  } else if (sec === "VICTORY_ROAD") addArea(sec, "hoenn-victory-road", "Victory Road", "Landmark", "cave");
  else if (sec === "EVER_GRANDE_CITY") {
    badges = 8;
    addArea(sec, "hoenn-pokemon-league", "Pokémon League", "Landmark", "cave");
  } else addArea(sec, "hoenn-" + sec.toLowerCase().replaceAll("_", "-"), titleOf(sec), KIND(sec), artFor(sec));
}
const prevBadges = badges;
badges = 8;
const leftovers = [...bySec.keys()].filter((s) => !used.has(s));
for (const sec of leftovers)
  addArea(sec, "hoenn-" + sec.toLowerCase().replaceAll("_", "-"), titleOf(sec), KIND(sec), artFor(sec));

// ---- trainers -------------------------------------------------------------------
const trainersH = read("src/data/trainers.h");
const partiesH = read("src/data/trainer_parties.h");
const title = (s) =>
  s
    .toLowerCase()
    .replace(/(^|[ '\-.])([a-z])/g, (_, a, b) => a + b.toUpperCase())
    .replace(/\{pkmn\}/gi, "Pokémon");
const classNames = new Proxy(
  {},
  { get: (_, k) => (typeof k === "string" ? title(k.replace("TRAINER_CLASS_", "").replaceAll("_", " ")) : undefined) },
);
const parties = new Map();
for (const m of partiesH.matchAll(/static const struct TrainerMon\w+ (\w+)\[\] = \{([\s\S]*?)\n\};/g)) {
  const mons = [...m[2].matchAll(/\{([\s\S]*?)\n\s*\}/g)].map((b) => b[1]);
  parties.set(
    m[1],
    mons.map((body) => ({
      species: body.match(/\.species\s*=\s*(SPECIES_\w+)/)?.[1],
      level: +body.match(/\.lvl\s*=\s*(\d+)/)?.[1],
      item: body.match(/\.heldItem\s*=\s*ITEM_(\w+)/)?.[1],
      moves: (body.match(/\.moves\s*=\s*\{([^}]*)\}/)?.[1] || "")
        .split(",")
        .map((x) => x.trim().replace("MOVE_", "").toLowerCase())
        .filter((x) => x && x !== "none"),
    })),
  );
}
const trainerDefs = new Map();
for (const m of trainersH.matchAll(/\[(TRAINER_\w+)\]\s*=\s*\{([\s\S]*?)\n    \},/g)) {
  const body = m[2];
  const partyName = body.match(/\.party\s*=\s*\w+\((\w+)\)/)?.[1];
  trainerDefs.set(m[1], {
    cls: classNames[body.match(/\.trainerClass\s*=\s*(\w+)/)?.[1]] || "Trainer",
    name: title(body.match(/\.trainerName\s*=\s*_\("([^"]*)"\)/)?.[1] || ""),
    double: /\.doubleBattle\s*=\s*TRUE/.test(body),
    party: partyName,
  });
}
function trainer(c) {
  const def = trainerDefs.get("TRAINER_" + c) || trainerDefs.get(c);
  if (!def) throw Error("Unknown trainer " + c);
  return {
    id: c.toLowerCase(),
    class: def.cls,
    name: def.name.replace(/^Tate&liza$/, "Tate & Liza"),
    ...(def.double ? { double: true } : {}),
    party: (parties.get(def.party) || []).map((p) => ({
      species: speciesOf(p.species, "trainer: " + def.name),
      level: p.level,
      ...(p.item && p.item !== "NONE" ? { item: p.item.toLowerCase() } : {}),
      moves: p.moves,
    })),
  };
}
const gyms = GYMS.map(([id, , , leaders, badge, badgeName], i) => ({
  ...trainer(leaders[0]),
  id,
  area: id,
  badge,
  badgeName,
  number: i + 1,
  class: "Gym Leader",
}));
const gymTrainers = {};
for (const [id, , , leaders, , , mapNames] of GYMS) {
  const seen = new Set();
  gymTrainers[id] = mapNames
    .flatMap((n) => [...read(`data/maps/${n}/scripts.inc`).matchAll(/trainerbattle(?:_single|\s+TRAINER_BATTLE_\w+,)\s+TRAINER_(\w+)/g)].map((m) => m[1]))
    .filter((c) => !leaders.includes(c) && !seen.has(c) && seen.add(c))
    .map(trainer);
}
const eliteFour = ["SIDNEY", "PHOEBE", "GLACIA", "DRAKE"].map(trainer);
const champion = trainer("WALLACE");
const steven = trainer("STEVEN");
const rival = [...trainerDefs.keys()]
  .filter((k) => /^TRAINER_(BRENDAN|MAY|WALLY)_/.test(k))
  .map((k) => trainer(k.slice(8)));

const data = {
  notice:
    "Emerald wild encounter slots for Hoenn (map sections group maps; underwater maps and Battle Frontier extras excluded), the eight Hoenn Gyms, their trainers, the Elite Four, Wallace, Steven and the rival battles. Hoenn is LOCKED in the app: this data is not used by any live feature yet. Species outside the current 151-Pokémon roster keep their cartridge names and are listed in rosterNeeds.",
  region: { id: "hoenn", name: "Hoenn", generation: "Gen III", game: "Emerald" },
  areas,
  gyms,
  gymTrainers,
  eliteFour,
  champion,
  steven,
  rival,
  rosterNeeds: [...missing.values()]
    .map((m) => ({ species: m.name, places: [...m.places].sort().slice(0, 6), placeCount: m.places.size }))
    .sort((a, b) => a.species.localeCompare(b.species)),
  sources,
};
writeFileSync(
  new URL("../shared/data/hoenn.json", import.meta.url),
  JSON.stringify(data, null, 2) + "\n",
);
void prevBadges;
console.log(
  `Hoenn: ${areas.length} destinations (${areas.filter((a) => a.tables.length).length} with wild encounters), ${gyms.length} gyms, ${Object.values(gymTrainers).flat().length} gym trainers, ${data.rosterNeeds.length} species outside the roster`,
);
console.log("Leftover sections:", leftovers.join(", "));
