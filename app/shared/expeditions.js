import { withAreaProgression } from "./area-progression.js";
import data from "./data/kanto.json" with { type: "json" };
import registry from "./data/regions.json" with { type: "json" };
import johtoAreas from "./data/johto-areas.json" with { type: "json" };
import hoennAreas from "./data/hoenn-areas.json" with { type: "json" };
import sinnohAreas from "./data/sinnoh-areas.json" with { type: "json" };
import { regionOpen } from "./region-content.js";
// Region cards remain locked until the player unlocks them; simulation can preview loaded regions.
export const expeditionRegions = registry.regions;
// Kanto's tables come from FireRed and LeafGreen. FireRed is the base: its slots keep their exact weights and levels.
// Where LeafGreen has a Pokémon FireRed lacks in the same place and method (Bellsprout, Sandshrew, Slowpoke ...), it is
// added as extra slots at its LeafGreen weight, so every Kanto Pokémon can be found and nothing FireRed has is swapped out.
export function foldLeafGreen(area) {
  const tables = area.tables || [];
  const fr = tables.filter((t) => t.version === "firered"),
    lg = tables.filter((t) => t.version === "leafgreen");
  if (!lg.length) return area;
  const used = new Set();
  const merged = fr.map((table) => {
    const twin = lg.find((l) => l.method === table.method && l.map === table.map);
    if (!twin) return table;
    used.add(twin);
    const have = new Set(table.slots.map((sl) => sl.species)),
      extra = twin.slots.filter((sl) => !have.has(sl.species));
    return extra.length ? { ...table, slots: [...table.slots, ...extra] } : table;
  });
  // LeafGreen tables with no FireRed twin (a method only LeafGreen has) stay as they are.
  const alone = lg.filter((l) => !used.has(l));
  const other = tables.filter((t) => t.version !== "firered" && t.version !== "leafgreen");
  return { ...area, tables: [...merged, ...alone, ...other] };
}
// Authored in Kanto game order (see scripts/import-kanto.mjs); `order` is that order.
export const kantoAreas = data.areas.map(foldLeafGreen).map(withAreaProgression).sort((a, b) => a.order - b.order);
// Extra Rivals habitats: each added species has a 2% chance in its selected table.
// Scale the existing weights together to preserve their relative probabilities.
const RARE_FINDS = {
  "johto-route-37": [{ species: "Murkrow", methods: ["land"], time: "night" }],
  "johto-mt-mortar": [{ species: "Tyrogue", methods: ["land"] }],
  "hoenn-route-117": [{ species: "Azurill", methods: ["land"] }],
  "hoenn-route-114": [{ species: "Zangoose", methods: ["land"] }],
  "hoenn-meteor-falls": [{ species: "Lunatone", methods: ["land"] }, { species: "Beldum", methods: ["land"] }],
  "hoenn-route-119": [{ species: "Feebas", methods: ["old-rod", "good-rod", "super-rod"] }, { species: "Castform", methods: ["land"] }],
};
function withRareFinds(area) {
  const additions = RARE_FINDS[area.id];
  if (!additions) return area;
  return { ...area, tables: area.tables.map((table) => {
    const matches = additions.filter((entry) => entry.methods.includes(table.method) && (!entry.time || table.time === entry.time) && !table.slots.some((slot) => slot.species === entry.species));
    if (!matches.length) return table;
    const total = table.slots.reduce((sum, slot) => sum + slot.weight, 0);
    return { ...table, slots: [
      ...table.slots.map((slot) => ({ ...slot, weight: slot.weight * (50 - matches.length) })),
      ...matches.map(({ species }) => ({ species, minLevel: Math.min(...table.slots.map((s) => s.minLevel)), maxLevel: Math.max(...table.slots.map((s) => s.maxLevel)), weight: total })),
    ] };
  }) };
}
// Locations are loaded for shared lookups; player access is enforced by assertArea and assertApproach.
const withSplitRouteAccess = (area) => area.id !== "sinnoh-route-204" ? area : {
  ...area, tables: area.tables.map((t) => t.map === "MAP_SINNOH_ROUTE_204_NORTH" ? { ...t, requiredBadges: ["coal"] } : t),
};
const REGIONS = { kanto: kantoAreas, johto: johtoAreas.areas.map(withRareFinds).map(withAreaProgression).sort((a, b) => a.order - b.order), hoenn: hoennAreas.areas.map(withRareFinds).map(withAreaProgression).sort((a, b) => a.order - b.order), sinnoh: sinnohAreas.areas.map(withSplitRouteAccess).map(withAreaProgression).sort((a, b) => a.order - b.order) };
export const registerRegionAreas = (region, areas) => {
  REGIONS[region] = areas.map(withAreaProgression).sort((a, b) => a.order - b.order);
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
export const availableTables = (area, p) => (area?.tables || []).filter((t) =>
  (!t.requiresChampion || p?.simulated || p?.regionChampions?.includes(area.region)) &&
  (!t.requiredBadges?.length || p?.simulated || t.requiredBadges.every((id) => p?.badges?.includes(id)))
);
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
  if (p?.gymRun?.active) throw Error("Finish or leave your Gym run before exploring another location.");
  const area = areaFor(id);
  if (!area) throw Error("Unknown region or location.");
  const region = expeditionRegions.find((r) => r.id === area.region);
  if (region && !region.available && !(p && regionOpen(p, area.region) && REGIONS[area.region]?.length))
    throw Error(`${region.name} is coming soon.`);
  if (!tablesFor(id, method).length)
    throw Error("No Pokémon can be found here.");
  return area;
}
