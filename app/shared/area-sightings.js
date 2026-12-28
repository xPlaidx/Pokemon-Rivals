import { availableTables, lockedSpeciesAt } from "./expeditions.js";
import { areaEncounterCounts } from "./area-encounters.js";
import { catalog, speciesData } from "./game-data.js";
import { legendaryQuestsFor } from "./research-quests.js";

// Area sightings reveal names for the seen, caught, or currently owned species.
// The caught/owned fallback also keeps older saves with incomplete seen lists visible.
export function knownSightingIds(p) {
  return new Set([
    ...(p?.pokedex?.seen || []), ...(p?.pokedex?.caught || []),
    ...(p?.party || []).map(c => speciesData(c.species)?.id).filter(Boolean),
  ]);
}

// Match the Area Sightings list: native habitats, scripted investigations and
// actual recorded encounters (including visitors that have since moved on).
// Post-game-only rows deliberately display their name with a lock.
export function areaSightingIndex(p, area, legends = legendaryQuestsFor(p)) {
  const tables = availableTables(area, p);
  const counts = areaEncounterCounts(p, area.id);
  const investigations = legends.filter(l => l.area === area.id);
  const ids = new Set([
    ...tables.flatMap(t => t.slots.map(s => speciesData(s.species)?.id)),
    ...investigations.map(l => speciesData(l.species)?.id),
    ...Object.keys(counts),
  ]);
  const lockedIds = new Set(lockedSpeciesAt(area, p).map(n => speciesData(n)?.id).filter(id => id && !ids.has(id)));
  lockedIds.forEach(id => ids.add(id));
  const entries = [...ids].map(id => catalog.pokemon[id]).filter(Boolean).sort((a,b) => a.number-b.number);
  return { tables, counts, investigations, entries, lockedIds };
}
