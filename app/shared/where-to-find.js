import { areaFor, areasOf, availableTables, expeditionRegions, METHOD_NAMES } from "./expeditions.js";
import { speciesData } from "./game-data.js";
import { openRegionsOf } from "./region-content.js";
import { cluesFound, legendaryQuestsFor } from "./research-quests.js";
import { GREAT_MARSH_ID, MARSH_DAILY_SLOTS, isSafariLocation, safariAreas, safariModeBlock, SAFARI_MODES } from "./safari.js";
import { areaUnlocked, unlockedMethods } from "./trainer-progress.js";

const methodsFor = (area, p, online) => {
  if (!isSafariLocation(area.id)) return unlockedMethods(area, p, online);
  // Safari has its own approach rules: rods have to be earned, but Surf and
  // Rock Smash don't use the ordinary field-method picker.
  return Object.entries(SAFARI_MODES).filter(([mode]) => !safariModeBlock(p, area.id, mode))
    .map(([, { method }]) => method);
};
const match = (tables, method, id, skipDailySlots) => tables.some(t => t.method === method &&
  t.slots.some((slot, i) => (!skipDailySlots || !MARSH_DAILY_SLOTS.includes(i)) && slot.weight > 0 && speciesData(slot.species)?.id === id));
const methodLabel = (area, method) => {
  if (isSafariLocation(area.id)) {
    const name = Object.values(SAFARI_MODES).find(s => s.method === method)?.label ?? METHOD_NAMES[method];
    return `Safari · ${name}`;
  }
  return method === "land" && area.kind === "Route" ? "Tall grass" : METHOD_NAMES[method];
};
/**
 * A read-only guide to permanent wild habitats, not a promise about the
 * next draw. Uses shared region, route, table and method restrictions, but
 * deliberately doesn't list clocks, one-off world events, or battle odds.
 */
export function wildLocationsFor(player, species, { online = false } = {}) {
  const id = speciesData(species)?.id;
  if (!id) return [];
  return openRegionsOf(player).flatMap(region => {
    const locations = areasOf(region).flatMap(area => {
      if (!areaUnlocked(player, area) || !area.tables?.length) return [];
      const safari = isSafariLocation(area.id),
        maps = safari ? new Set(safariAreas(area.id, player).map(a => a.map)) : null,
        tables = availableTables(area, player).filter(t => !maps || maps.has(t.map));
      return methodsFor(area, player, online).filter(method =>
        match(tables, method, id, area.id === GREAT_MARSH_ID && method === "land")
      ).map(method => ({ areaId: area.id, name: area.name, method, label: methodLabel(area, method), safari }));
    });
    return locations.length ? [{ region, name: expeditionRegions.find(g => g.id === region)?.name ?? region, locations }] : [];
  });
}

export function researchLocationFor(player, species) {
  const id = speciesData(species)?.id;
  if (!id) return null;
  return legendaryQuestsFor(player).filter(quest => speciesData(quest.species)?.id === id)
    .map(quest => {
      const area = areaFor(quest.area), state = player?.quests?.legends?.[quest.id];
      const caught = state?.caughtCount > 0 || player?.quests?.caughtLegends?.includes(quest.id);
      return area && areaUnlocked(player, area) && (caught || cluesFound(player, quest, state))
        ? { location: quest.location } : { location: null };
    }).sort((a,b) => Number(!!b.location) - Number(!!a.location))[0] ?? null;
}
