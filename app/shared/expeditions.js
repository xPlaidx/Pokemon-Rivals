import data from "./data/kanto.json" with { type: "json" };
import registry from "./data/regions.json" with { type: "json" };
// Region registry (Kanto open; Johto and Hoenn locked). Locked regions' data lives in shared/regions.js,
// kept out of this file so the app bundle does not carry it until they unlock.
export const expeditionRegions = registry.regions;
// Authored in Kanto game order (see scripts/import-kanto.mjs); `order` is that order.
export const kantoAreas = [...data.areas].sort((a, b) => a.order - b.order);
export const METHOD_NAMES = {
  land: "Land / interior",
  surf: "Surf",
  "old-rod": "Old Rod",
  "good-rod": "Good Rod",
  "super-rod": "Super Rod",
  "rock-smash": "Rock Smash",
};
export function areaFor(id) {
  return kantoAreas.find((a) => a.id === (id === "coast" ? "route-19" : id));
}
export function tablesFor(id, method) {
  const area = areaFor(id);
  return (
    area?.tables.filter((t) => t.method === (method || area.defaultMethod)) ||
    []
  );
}
// `minLevel` (a Repel): only Pokémon at least that level, as in Gen 3.
export function encounterFor(id, randomInt, { method, target, minLevel = 0 } = {}) {
  const tables = tablesFor(id, method)
    .map((t) => ({
      ...t,
      slots: (target ? t.slots.filter((s) => s.species === target) : t.slots)
        .filter((s) => s.maxLevel >= minLevel)
        .map((s) => (minLevel > s.minLevel ? { ...s, minLevel } : s)),
    }))
    .filter((t) => t.slots.length);
  if (!tables.length) {
    if (target) return encounterFor(id, randomInt, { method, minLevel });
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
export function assertArea(id, method) {
  const area = areaFor(id);
  if (!area) throw Error("Unknown region or location.");
  const region = expeditionRegions.find((r) => r.id === area.region);
  if (region && !region.available) throw Error(`${region.name} is coming soon.`);
  if (!tablesFor(id, method).length)
    throw Error("No Pokémon can be found here.");
  return area;
}
