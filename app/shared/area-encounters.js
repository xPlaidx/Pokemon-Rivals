import { areaFor } from "./expeditions.js";
import { speciesData } from "./game-data.js";
// Only internal encounter creation/settlement calls this; clients cannot submit counts.
export function recordAreaEncounter(p, location, species, source) {
  const area = areaFor(location),
    s = speciesData(species);
  if (!area || !s || !["active", "idle"].includes(source)) return;
  p.areaEncounters ??= { version: 1, counts: {} };
  p.areaEncounters.counts ??= {};
  const rows = (p.areaEncounters.counts[area.id] ??= {});
  const row = (rows[s.id] ??= { active: 0, idle: 0 });
  row[source] = Math.min(
    Number.MAX_SAFE_INTEGER,
    (Number.isSafeInteger(row[source]) && row[source] > 0 ? row[source] : 0) +
      1,
  );
}
export function areaEncounterCounts(p, area) {
  return p.areaEncounters?.counts?.[areaFor(area)?.id] || {};
}
