// Generate Kanto expedition slots from the pinned FireRed cartridge data.
import { readFileSync, writeFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { execFileSync } from "node:child_process";
import { catalog } from "../shared/game-data.js";

const source = process.argv[2];
if (!source)
  throw Error(
    "Usage: node scripts/import-kanto.mjs /path/to/pokefirered (git checkout) or wild_encounters.json",
  );
const revision = "ce6406d8c2eaf46d543c8a2606de0c3cb1951982";
const file = "src/data/wild_encounters.json";
const input = source.endsWith(".json")
  ? readFileSync(source)
  : execFileSync("git", ["show", revision + ":" + file], { cwd: source });
const group = JSON.parse(input).wild_encounter_groups.find(
  (g) => g.label === "gWildMonHeaders",
);
const encountersFor = (suffix) =>
  new Map(
    group.encounters
      .filter((row) => row.base_label.endsWith(suffix))
      .map((row) => [row.map, row]),
  );
const encounters = encountersFor("_FireRed");
const leafGreen = encountersFor("_LeafGreen");
const methods = [
  ["land_mons", "land"],
  ["water_mons", "surf"],
  ["fishing_mons", "old-rod"],
  ["fishing_mons", "good-rod"],
  ["fishing_mons", "super-rod"],
];
const areas = [];
const usedMaps = new Set();
// Badges needed to travel to a location = gyms listed before it (a gym needs the
// badges before its own). Gym order follows the story: Brock to Giovanni.
let gymsBeforeHere = 0;

function slotsFor(encounter, field, method) {
  const data = encounter?.[field];
  if (!data?.encounter_rate) return null;
  const spec = group.fields.find((f) => f.type === field);
  const indices =
    spec.groups?.[method.replace("-", "_")] ?? data.mons.map((_, i) => i);
  const slots = indices.flatMap((i) => {
    const mon = data.mons[i];
    const id = mon.species.slice(8).toLowerCase().replaceAll("_", "");
    const species = catalog.pokemon[id];
    if (!species) {
      if (id === "wobbuffet") return [];
      throw Error("Unexpected out-of-roster encounter " + mon.species);
    }
    return [
      {
        species: species.name,
        minLevel: mon.min_level,
        maxLevel: mon.max_level,
        weight: spec.encounter_rates[i],
      },
    ];
  });
  return slots.length ? { encounterRate: data.encounter_rate, slots } : null;
}
// Two tables are the same encounter if species, levels and weights all match.
const signature = (slots) =>
  JSON.stringify(
    Object.entries(
      slots.reduce((m, s) => {
        const key = `${s.species}|${s.minLevel}|${s.maxLevel}`;
        m[key] = (m[key] || 0) + s.weight;
        return m;
      }, {}),
    ).sort(),
  );

function add(id, name, kind, maps, art) {
  const tables = maps.flatMap((map) => {
    const encounter = encounters.get(map);
    if (!encounter || usedMaps.has(map))
      throw Error("Invalid FireRed map " + map);
    usedMaps.add(map);
    return methods.flatMap(([field, method]) => {
      const fr = slotsFor(encounter, field, method);
      // LeafGreen differences are merged in as extra tables; the Safari Zone is
      // not playable yet, so its LeafGreen exclusives are rehomed below.
      const lg =
        id === "safari-zone" ? null : slotsFor(leafGreen.get(map), field, method);
      const out = [];
      if (fr) out.push({ version: "firered", map, method, ...fr });
      if (lg && (!fr || signature(lg.slots) !== signature(fr.slots)))
        out.push({ version: "leafgreen", map, method, ...lg });
      return out;
    });
  });
  const slots = tables.flatMap((table) => table.slots);
  const available = [...new Set(tables.map((table) => table.method))];
  areas.push({
    id,
    name,
    kind,
    region: "kanto",
    order: areas.length + 1,
    badges: gymsBeforeHere,
    art,
    tables,
    methods: available,
    defaultMethod: available[0] ?? null,
    minLevel: slots.length ? Math.min(...slots.map((s) => s.minLevel)) : null,
    maxLevel: slots.length ? Math.max(...slots.map((s) => s.maxLevel)) : null,
  });
}
const mapNames = (names) => names.map((name) => "MAP_" + name);
function town(id, name) {
  const map = "MAP_" + id.toUpperCase().replaceAll("-", "_");
  add(id, name, "City / town", encounters.has(map) ? [map] : [], "forest");
}
function route(n) {
  const maps = n === 21 ? ["ROUTE21_NORTH", "ROUTE21_SOUTH"] : ["ROUTE" + n];
  add(
    "route-" + n,
    "Route " + n,
    "Route",
    mapNames(maps),
    n >= 19 && n <= 21 ? "coast" : "forest",
  );
}
function landmark(id, name, maps = [], art = "cave") {
  add(id, name, "Landmark", mapNames(maps), art);
  if (id.endsWith("-gym")) gymsBeforeHere++;
}
// Authored journey order follows the Kanto main journey; optional fishing tables retain their actual levels.
// Only places a player can actually expedition to are listed: locations with wild
// Pokémon, the eight gyms (battles coming) and the Pokémon League (unlocks after
// eight badges). Buildings with nothing to do are omitted; Day Care will live elsewhere.
town("pallet-town", "Pallet Town");
route(1);
town("viridian-city", "Viridian City");
route(22);
route(2);
landmark("forest", "Viridian Forest", ["VIRIDIAN_FOREST"], [], "forest");
landmark("pewter-gym", "Pewter Gym");
route(3);
landmark("cave", "Mt. Moon", ["MT_MOON_1F", "MT_MOON_B1F", "MT_MOON_B2F"]);
route(4);
town("cerulean-city", "Cerulean City");
route(24);
route(25);
landmark("cerulean-gym", "Cerulean Gym", [], "coast");
route(5);
route(6);
town("vermilion-city", "Vermilion City");
landmark("ss-anne", "S.S. Anne", ["SSANNE_EXTERIOR"], "coast");
landmark("vermilion-gym", "Vermilion Gym");
route(11);
landmark("digletts-cave", "Diglett’s Cave", ["DIGLETTS_CAVE_B1F"]);
route(9);
route(10);
landmark("rock-tunnel", "Rock Tunnel", ["ROCK_TUNNEL_1F", "ROCK_TUNNEL_B1F"]);
route(8);
route(7);
town("celadon-city", "Celadon City");
landmark("celadon-gym", "Celadon Gym");
// The Silph Scope from the Rocket Hideout is needed to enter the Tower.
landmark(
  "pokemon-tower",
  "Pokémon Tower",
  Array.from({ length: 5 }, (_, i) => `POKEMON_TOWER_${i + 3}F`),
);
route(12);
route(13);
route(14);
route(15);
route(16);
route(17);
route(18);
town("fuchsia-city", "Fuchsia City");
landmark(
  "safari-zone",
  "Safari Zone",
  [
    "SAFARI_ZONE_CENTER",
    "SAFARI_ZONE_EAST",
    "SAFARI_ZONE_NORTH",
    "SAFARI_ZONE_WEST",
  ],
  "forest",
);
landmark("fuchsia-gym", "Fuchsia Gym");
landmark("saffron-gym", "Saffron Gym");
landmark("power-plant", "Power Plant", ["POWER_PLANT"]);
route(19);
route(20);
landmark("seafoam-islands", "Seafoam Islands", [
  "SEAFOAM_ISLANDS_1F",
  "SEAFOAM_ISLANDS_B1F",
  "SEAFOAM_ISLANDS_B2F",
  "SEAFOAM_ISLANDS_B3F",
  "SEAFOAM_ISLANDS_B4F",
]);
town("cinnabar-island", "Cinnabar Island");
landmark("pokemon-mansion", "Pokémon Mansion", [
  "POKEMON_MANSION_1F",
  "POKEMON_MANSION_2F",
  "POKEMON_MANSION_3F",
  "POKEMON_MANSION_B1F",
]);
landmark("cinnabar-gym", "Cinnabar Gym");
route(21);
landmark("viridian-gym", "Viridian Gym");
route(23);
landmark("victory-road", "Victory Road", [
  "VICTORY_ROAD_1F",
  "VICTORY_ROAD_2F",
  "VICTORY_ROAD_3F",
]);
landmark("pokemon-league", "Pokémon League");
landmark("cerulean-cave", "Cerulean Cave", [
  "CERULEAN_CAVE_1F",
  "CERULEAN_CAVE_2F",
  "CERULEAN_CAVE_B1F",
]);
// The Safari Zone is not playable yet, so Pokémon that only its LeafGreen
// tables offer (Nidoran♀, Nidorina, Pinsir) are added to Route 15 beside Fuchsia.
{
  const known = new Set(
    areas.flatMap((a) => a.tables.flatMap((t) => t.slots.map((s) => s.species))),
  );
  const exclusive = new Map();
  for (const map of [
    "MAP_SAFARI_ZONE_CENTER",
    "MAP_SAFARI_ZONE_EAST",
    "MAP_SAFARI_ZONE_NORTH",
    "MAP_SAFARI_ZONE_WEST",
  ]) {
    const found = slotsFor(leafGreen.get(map), "land_mons", "land");
    for (const s of found?.slots || [])
      if (!known.has(s.species)) {
        const row = exclusive.get(s.species) || { ...s, weight: 3 };
        row.minLevel = Math.min(row.minLevel, s.minLevel);
        row.maxLevel = Math.max(row.maxLevel, s.maxLevel);
        exclusive.set(s.species, row);
      }
  }
  const route15 = areas.find((a) => a.id === "route-15"),
    table = route15.tables.find(
      (t) => t.version === "leafgreen" && t.method === "land",
    );
  table.slots.push(...exclusive.values());
  const levels = route15.tables.flatMap((t) => t.slots);
  route15.minLevel = Math.min(...levels.map((s) => s.minLevel));
  route15.maxLevel = Math.max(...levels.map((s) => s.maxLevel));
  console.log("Rehomed Safari LeafGreen exclusives to Route 15:", [...exclusive.keys()].join(", "));
}
const data = {
  notice:
    "FireRed and LeafGreen encounter slots for Kanto (LeafGreen tables are added where they differ). Rivals selects grouped maps uniformly, supports its existing encounter methods, and excludes species outside the original 151. LeafGreen Safari Zone exclusives live on Route 15 until the Safari Zone is playable.",
  regions: [
    { id: "kanto", name: "Kanto", generation: "Gen I", available: true },
    { id: "johto", name: "Johto", generation: "Gen II", available: false },
    { id: "hoenn", name: "Hoenn", generation: "Gen III", available: false },
  ],
  areas,
  sources: [
    {
      version: "firered+leafgreen",
      file,
      sha256: createHash("sha256").update(input).digest("hex"),
      url: `https://github.com/pret/pokefirered/blob/${revision}/${file}`,
    },
  ],
};
writeFileSync(
  new URL("../shared/data/kanto.json", import.meta.url),
  JSON.stringify(data, null, 2) + "\n",
);
console.log(
  `Kanto: ${areas.length} destinations, ${areas.filter((a) => a.tables.length).length} with wild encounters`,
);
