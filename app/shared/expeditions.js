import data from "./data/kanto.json" with { type: "json" };
import registry from "./data/regions.json" with { type: "json" };
import johtoAreas from "./data/johto-areas.json" with { type: "json" };
import hoennAreas from "./data/hoenn-areas.json" with { type: "json" };
import { regionOpen } from "./region-content.js";
// Region cards remain locked until the player unlocks them; simulation can preview loaded regions.
export const expeditionRegions = registry.regions;
// Authored in Kanto game order (see scripts/import-kanto.mjs); `order` is that order.
export const kantoAreas = [...data.areas].sort((a, b) => a.order - b.order);
// Locations are loaded for shared lookups; player access is enforced by assertArea and assertApproach.
const REGIONS = { kanto: kantoAreas, johto: [...johtoAreas.areas].sort((a, b) => a.order - b.order), hoenn: [...hoennAreas.areas].sort((a, b) => a.order - b.order) };
export const registerRegionAreas = (region, areas) => {
  REGIONS[region] = [...areas].sort((a, b) => a.order - b.order);
};
export const areasOf = (region = "kanto") => REGIONS[region] || [];
export const METHOD_NAMES = {
  land: "Land / interior",
  surf: "Surf",
  "old-rod": "Old Rod",
  "good-rod": "Good Rod",
  "super-rod": "Super Rod",
  "rock-smash": "Rock Smash",
  dive: "Dive",
};
export function areaFor(id) {
  const wanted = id === "coast" ? "route-19" : id;
  for (const areas of Object.values(REGIONS)) {
    const found = areas.find((a) => a.id === wanted);
    if (found) return found;
  }
  return undefined;
}
// Johto's tables say when they apply (morning, day, night, or a mix such as "morning+day"); Kanto's say nothing.
const matchesTime = (table, time) => !time || !table.time || table.time === "any" || table.time.split("+").includes(time);
export const availableTables = (area, p) => (area?.tables || []).filter((t) => !t.requiresChampion || p?.simulated || p?.regionChampions?.includes(area.region));
// Discovery, search and draws share the same postgame table restrictions.
export const speciesAt = (area, p) => [...new Set(availableTables(area, p).flatMap(t => t.slots.map(s => s.species)))];
export function tablesFor(id, method, time, player) {
  const area = areaFor(id);
  return (
    (player ? availableTables(area, player) : area?.tables)?.filter((t) => t.method === (method || area.defaultMethod) && matchesTime(t, time)) ||
    []
  );
}
// `minLevel` (a Repel): only Pokémon at least that level, as in Gen 3.
export function encounterFor(id, randomInt, { method, target, minLevel = 0, time, player } = {}) {
  const tables = tablesFor(id, method, time, player)
    .map((t) => ({
      ...t,
      slots: (target ? t.slots.filter((s) => s.species === target) : t.slots)
        .filter((s) => s.maxLevel >= minLevel)
        .map((s) => (minLevel > s.minLevel ? { ...s, minLevel } : s)),
    }))
    .filter((t) => t.slots.length);
  if (!tables.length) {
    if (target) return encounterFor(id, randomInt, { method, minLevel, time, player });
    if (minLevel) throw Error("Your Repel is keeping every wild Pokémon here away.");
    throw Error("No Pokémon can be found here.");
  }
  const table = tables[randomInt(tables.length)],
    sum = table.slots.reduce((n, s) => n + s.weight, 0);
  let draw = randomInt(sum);
  for (const slot of table.slots) {
    if (draw < slot.weight)
      return {
        ...slot,
        level:
          slot.minLevel === slot.maxLevel
            ? slot.minLevel
            : slot.minLevel + randomInt(slot.maxLevel - slot.minLevel + 1),
        method: table.method,
        version: table.version,
        map: table.map,
      };
    draw -= slot.weight;
  }
  throw Error("Invalid encounter table.");
}
export function assertArea(id, method, p) {
  const area = areaFor(id);
  if (!area) throw Error("Unknown region or location.");
  const region = expeditionRegions.find((r) => r.id === area.region);
  if (region && !region.available && !(p && regionOpen(p, area.region) && REGIONS[area.region]?.length))
    throw Error(`${region.name} is coming soon.`);
  if (!tablesFor(id, method).length)
    throw Error("No Pokémon can be found here.");
  return area;
}
