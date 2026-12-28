import { speciesData } from "./game-data.js";

const TYPES = { "heavy-rain": "Water", thunderstorm: "Electric" };
const BOOST = 3;

// Work on the native tables *before* the calendar/visitor add-on so ordinary
// event shares, layers of location/method gating, repel and held traits stay intact.
export function weightRegionalWeather(id, tables, event) {
  const type = TYPES[event?.kind];
  if (!type || event.areaId !== id || event.type !== type || event.method !== "land") return tables;
  return tables.map(table => {
    if (table.method !== event.method || !table.slots.length) return table;
    const nativeMatch = slot => speciesData(slot.species, slot.form)?.types?.includes(type);
    if (table.slots.some(nativeMatch)) {
      // Routes already home to the type favor the native Pokémon, no new visitor needed.
      return { ...table, slots: table.slots.map(s => nativeMatch(s) ? { ...s, weight: s.weight * BOOST } : s) };
    }
    const species = event.featuredSpecies;
    if (!speciesData(species)?.types?.includes(type)) return table;
    // A coastal route or thunderstorm without corresponding land natives gets
    // a visiting regional species at the ordinary table's level envelope.
    const total = table.slots.reduce((sum, s) => sum + s.weight, 0);
    return { ...table, slots: [
      ...table.slots.map(s => ({ ...s, weight: s.weight * 3 })),
      { species, minLevel: Math.min(...table.slots.map(s => s.minLevel)),
        maxLevel: Math.max(...table.slots.map(s => s.maxLevel)), weight: total },
    ] };
  });
}
