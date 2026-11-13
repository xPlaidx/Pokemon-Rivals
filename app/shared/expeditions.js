import data from "./data/kanto.json" with { type: "json" };
export const expeditionRegions = data.regions;
// Authored in Kanto game order (see scripts/import-kanto.mjs); `order` is that order.
export const kantoAreas = [...data.areas].sort((a, b) => a.order - b.order);
export const METHOD_NAMES = {
  land: "Land / interior",
  surf: "Surf",
  "old-rod": "Old Rod",
  "good-rod": "Good Rod",
  "super-rod": "Super Rod",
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
export function encounterFor(id, randomInt, { method, target } = {}) {
  const tables = tablesFor(id, method)
    .map((t) => ({
      ...t,
      slots: target ? t.slots.filter((s) => s.species === target) : t.slots,
    }))
    .filter((t) => t.slots.length);
  if (!tables.length) {
    if (target) return encounterFor(id, randomInt, { method });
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
  if (!tablesFor(id, method).length)
    throw Error("No Pokémon can be found here.");
  return area;
}
