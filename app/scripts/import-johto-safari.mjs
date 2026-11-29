// Adapt the pinned HeartGold/SoulSilver Safari encounter data to four Rivals
// habitats. Run with the path to files/arc/safari_enc.json from that revision.
import { readFileSync, writeFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { catalog } from "../shared/game-data.js";

const input = process.argv[2];
if (!input) throw Error("Pass the cartridge safari_enc.json path.");
const raw = readFileSync(input);
const rows = JSON.parse(raw).encounters;
const groups = {
  grassland: ["PLAINS", "SAVANNAH", "DESERT"],
  woodland: ["MEADOW", "FOREST", "SWAMP"],
  highlands: ["PEAK", "MOUNTAIN", "WASTELAND"],
  wetlands: ["MARSHLAND", "WETLAND", "ROCKY_BEACH"],
};
// Only these cartridge areas have accessible water, despite the unused
// placeholder water tables present in every area of the source archive.
const waterAreas = new Set(["MEADOW", "SWAMP", "MARSHLAND", "WETLAND", "ROCKY_BEACH"]);
const methods = { land: "land", surf: "surf", oldrod: "old-rod", goodrod: "good-rod", superrod: "super-rod" };
const times = { morn: "morning", day: "day", nite: "night" };
const sources = new Map(rows.map(row => [row.area.replace("SAFARI_ZONE_AREA_", ""), row]));
const nameOf = (species) => {
  const id = species.replace("SPECIES_", "").replaceAll("_", "").toLowerCase();
  const name = catalog.pokemon[id]?.name;
  if (!name) throw Error(`Missing Pokémon data: ${species}`);
  return name;
};
const tables = [];
for (const [group, areas] of Object.entries(groups)) for (const [field, method] of Object.entries(methods)) {
  const usable = areas.filter(area => field === "land" || waterAreas.has(area));
  if (!usable.length) continue;
  for (const [sourceTime, time] of Object.entries(times)) {
    const slots = [], bonusSeen = new Set();
    for (const area of usable) {
      const fieldData = sources.get(area)?.[field];
      if (!fieldData) throw Error(`Missing Safari data for ${area}/${field}`);
      for (const mon of fieldData.mons[sourceTime]) {
        slots.push({ species: nameOf(mon.species), minLevel: mon.level, maxLevel: mon.level, weight: 10 });
      }
      // Block-only encounters are available as rare finds. Keep their original
      // level and time, without requiring a 100+ day decoration grind.
      for (const entry of fieldData.bonus_mons) {
        const mon = entry[sourceTime], species = nameOf(mon.species);
        const key = `${species}:${mon.level}`;
        if (!bonusSeen.has(key)) {
          bonusSeen.add(key);
          slots.push({ species, minLevel: mon.level, maxLevel: mon.level, weight: 1 });
        }
      }
    }
    tables.push({ version: "heartgold+soulsilver", map: `MAP_JOHTO_SAFARI_${group.toUpperCase()}`, method, time, encounterRate: 100, slots });
  }
}
const output = {
  source: { url: "https://github.com/ctrl-cheeb-del/pokeheartgold/blob/6d2947303134256e90144b6aaedc5c3cf6a593d2/files/arc/safari_enc.json", sha256: createHash("sha256").update(raw).digest("hex") },
  note: "Cartridge Safari areas combined into four habitats. Original time-specific encounters retained; block encounters are rare finds.",
  groups, tables,
};
writeFileSync(new URL("../shared/data/johto-safari.json", import.meta.url), JSON.stringify(output, null, 2) + "\n");
console.log(`Imported ${tables.length} Johto Safari tables.`);
