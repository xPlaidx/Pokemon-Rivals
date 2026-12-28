import { expeditionRegions, areasOf, METHOD_NAMES } from "./expeditions.js";
import { speciesLabel, speciesData, catalog } from "./game-data.js";
import { regionOpen } from "./region-content.js";
import { areaUnlocked, unlockedMethods } from "./trainer-progress.js";
import { GREAT_MARSH_ID, MARSH_DAILY_SLOTS, marshDailySpecies, safariAreas, safariModeBlock, SAFARI_MODES, isSafariLocation } from "./safari.js";
import { swarmFor, swarmDay } from "./swarms.js";
import { regionChampion } from "./region-content.js";
import { areaSightingIndex, knownSightingIds } from "./area-sightings.js";
import { legendaryQuestsFor } from "./research-quests.js";

const clean = text => String(text || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();
const methodsFor = (area, player, online) => isSafariLocation(area.id)
  ? Object.entries(SAFARI_MODES).filter(([mode]) => !safariModeBlock(player, area.id, mode)).map(([, value]) => value.method)
  : unlockedMethods(area, player, online);
const methodLabel = (area, method) => isSafariLocation(area.id)
  ? Object.values(SAFARI_MODES).find(mode => mode.method === method)?.label || METHOD_NAMES[method]
  : METHOD_NAMES[method];

/** Search the world map without changing the player's region or unlock state.
 * Permanent habitats include future unlocks, clearly distinguished from playable
 * routes and methods. Today's swarms and Great Marsh rotation are also included.
 */
export function expeditionSearch(player, input, { online = false, now = Date.now(), regionId = null } = {}) {
  const query = clean(input);
  if (!query) return [];
  const all = [];
  const knownIds = knownSightingIds(player), legends = legendaryQuestsFor(player);
  for (const region of expeditionRegions) {
    if (regionId && region.id !== regionId) continue;
    const opened = region.available || regionOpen(player, region.id);
    const swarm = opened ? swarmFor(player, region.id, now) : null;
    for (const area of areasOf(region.id)) {
      const byPlace = clean(area.name).includes(query);
      const rank = clean(area.name) === query ? 0 : byPlace ? 1 : 2;
      const possibles = new Map();
      const open = opened && areaUnlocked(player, area);
      const { tables, counts, investigations, entries, lockedIds } = areaSightingIndex(player, area, legends);
      const methods = open ? methodsFor(area, player, online) : [];
      const add = (species, method, accessible, swarm = false, kind = "habitat") => {
        const id = speciesData(species)?.id, name = speciesLabel(species);
        if (!id || !clean(name).includes(query)) return;
        // A silhouette without a name isn't a valid search hit. Named post-game locks
        // are the existing exception, but not in a region the player hasn't unlocked.
        if (!knownIds.has(id) && !(opened && lockedIds.has(id))) return;
        const entry = possibles.get(id) || { name, methods: new Set(), available: false, swarm: false, suggested: null, kind };
        if (method) entry.methods.add(methodLabel(area, method));
        entry.available ||= accessible;
        entry.swarm ||= swarm;
        if (accessible && !entry.suggested) entry.suggested = method;
        possibles.set(id, entry);
      };
      const safariMaps = isSafariLocation(area.id) ? new Set(safariAreas(area.id, player).map(a => a.map)) : null;
      for (const table of area.tables || []) {
        const accessible = open && tables.includes(table) && methods.includes(table.method) && (!safariMaps || safariMaps.has(table.map));
        const marshArea = area.id === GREAT_MARSH_ID && table.method === "land"
          ? safariAreas(area.id).find(a => a.map === table.map) : null;
        const daily = marshArea && marshDailySpecies(swarmDay(player, now), marshArea.id, regionChampion(player, "sinnoh"));
        table.slots.forEach((slot, i) => {
          const species = daily && MARSH_DAILY_SLOTS.includes(i) ? daily : slot.species;
          if (slot.weight > 0) add(species, table.method, accessible);
        });
      }
      if (swarm?.area === area.id) for (const method of swarm.methods) add(swarm.species, method, open && methods.includes(method), true);
      // Include the named entries a player can actually read in Area Sightings even
      // when the ordinary tables contain no such Pokémon (e.g. past daily visitors).
      for (const l of investigations) {
        const id = speciesData(l.species)?.id;
        if (!possibles.has(id)) add(l.species, null, false, false, "investigation");
      }
      for (const id of Object.keys(counts)) {
        if (!possibles.has(id) && catalog.pokemon[id])
          add(catalog.pokemon[id].name, null, false, false, "historical");
      }
      // The Safari list may include a named Pokémon whose rotating slot is not
      // currently active. Keep the sighting searchable without offering a method.
      for (const entry of entries)
        if (!possibles.has(entry.id)) add(entry.name, null, false, false, "sighting");
      const matches = [...possibles.values()].map(m => ({ ...m, methods: [...m.methods] }))
        .sort((a, b) => Number(clean(b.name) === query) - Number(clean(a.name) === query) || Number(b.available) - Number(a.available) || a.name.localeCompare(b.name));
      if (!byPlace && !matches.length && clean(region.name) !== query) continue;
      all.push({ area, region: region.id, regionName: region.name, opened, open, matches, byPlace, rank,
        available: open && (byPlace || !matches.length || matches.some(m => m.available)),
        suggested: matches.find(m => m.suggested)?.suggested || null });
    }
  }
  return all.sort((a,b) => a.rank - b.rank || Number(b.available) - Number(a.available));
}
