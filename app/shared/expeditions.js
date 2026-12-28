import { withAreaProgression } from "./area-progression.js";
import { filterSlots } from "./field-abilities.js";
import data from "./data/kanto.json" with { type: "json" };
import registry from "./data/regions.json" with { type: "json" };
import johtoAreas from "./data/johto-areas.json" with { type: "json" };
import johtoSafari from "./data/johto-safari.json" with { type: "json" };
import johtoSpecialFinds from "./data/johto-special-finds.json" with { type: "json" };
import hoennAreas from "./data/hoenn-areas.json" with { type: "json" };
import sinnohAreas from "./data/sinnoh-areas.json" with { type: "json" };
import { regionOpen, regionChampion } from "./region-content.js";
import { applyEvents } from "./area-events.js";
import { weightRegionalWeather } from "./regional-weather.js";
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
  "hoenn-route-119": [{ species: "Feebas", methods: ["old-rod", "good-rod", "super-rod"], minLevel: 20, maxLevel: 25 }, { species: "Castform", methods: ["land"] }],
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
      ...matches.map(({ species, minLevel, maxLevel }) => ({ species, minLevel: minLevel ?? Math.min(...table.slots.map((s) => s.minLevel)), maxLevel: maxLevel ?? Math.max(...table.slots.map((s) => s.maxLevel)), weight: total })),
    ] };
  }) };
}
// Locations are loaded for shared lookups; player access is enforced by assertArea and assertApproach.
// Platinum places whose halves open at different badges. The place opens at its early half's badge count (area-progression.json);
// the other half's wild tables, and its trainers (trainers.js), wait for the named badges. Each choice is checked against
// Platinum's maps by scripts/check-sinnoh-gates.py: Route 204 North and Oreburgh Gate B1F sit behind Rock Smash rocks (Coal
// Badge); Route 211 East is the Celestic Town side, which opens with the fifth badge like Celestic Town itself.
const SINNOH_FIVE_BADGES = ["coal", "forest", "relic", "cobble", "fen"];
export const SPLIT_TABLE_BADGES = {
  "sinnoh-route-204": { MAP_SINNOH_ROUTE_204_NORTH: ["coal"] },
  "sinnoh-oreburgh-gate": { MAP_SINNOH_OREBURGH_GATE_B1F: ["coal"] },
  "sinnoh-route-211": { MAP_SINNOH_ROUTE_211_EAST: SINNOH_FIVE_BADGES },
};
const withSplitRouteAccess = (area) => {
  const split = SPLIT_TABLE_BADGES[area.id];
  return !split ? area : { ...area, tables: area.tables.map((t) => split[t.map] ? { ...t, requiredBadges: split[t.map] } : t) };
};
const withJohtoSafari = (area) => area.id !== "johto-safari-zone" ? area : {
  ...area,
  tables: johtoSafari.tables,
  methods: [...new Set(johtoSafari.tables.map(t => t.method))],
  defaultMethod: "land",
  minLevel: Math.min(...johtoSafari.tables.flatMap(t => t.slots.map(s => s.minLevel))),
  maxLevel: Math.max(...johtoSafari.tables.flatMap(t => t.slots.map(s => s.maxLevel))),
};
// Former Headbutt, radio and swarm encounters are rare finds. Towns without
// land encounters use the nearest route's ordinary grass as their base pool.
function withJohtoSpecialFinds(area) {
  const additions = johtoSpecialFinds.areas[area.id];
  if (!additions?.length) return area;
  let tables = area.tables;
  if (additions.some(e => e.method === "land") && !tables.some(t => t.method === "land")) {
    const route = johtoAreas.areas.filter(a => a.id.startsWith("johto-route-") && a.tables.some(t => t.method === "land"))
      .sort((a, b) => Math.abs(a.order - area.order) - Math.abs(b.order - area.order))[0];
    const special = new Set(additions.filter(e => e.method === "land").map(e => e.species));
    tables = [...tables, ...route.tables.filter(t => t.method === "land").map(t => ({ ...t, map: `MAP_${area.id.toUpperCase().replaceAll("-", "_")}`, slots: t.slots.filter(s => !special.has(s.species)) }))];
  }
  tables = tables.map(table => {
    const matches = additions.filter(e => e.method === table.method && !table.slots.some(s => s.species === e.species));
    if (!matches.length) return table;
    const oldTotal = table.slots.reduce((sum, slot) => sum + slot.weight, 0);
    // Keep previously authored 2% finds at 2% when adding more rare slots.
    const preserved = (RARE_FINDS[area.id] || []).filter(e => e.methods.includes(table.method) && (!e.time || e.time === table.time))
      .flatMap(e => {
        const slots = table.slots.filter(s => s.species === e.species);
        return slots.length && slots.reduce((sum, s) => sum + s.weight, 0) / oldTotal === 0.02 ? [slots[0]] : [];
      });
    const preservedNames = new Set(preserved.map(s => s.species));
    const base = table.slots.filter(s => !preservedNames.has(s.species));
    const total = base.reduce((sum, slot) => sum + slot.weight, 0);
    return { ...table, slots: [
      ...base.map(slot => ({ ...slot, weight: slot.weight * (50 - matches.length - preserved.length) })),
      ...preserved.map(slot => ({ ...slot, weight: total })),
      ...matches.map(e => ({ species: e.species, minLevel: e.minLevel ?? Math.min(...table.slots.map(s => s.minLevel)), maxLevel: e.maxLevel ?? Math.max(...table.slots.map(s => s.maxLevel)), weight: total })),
    ] };
  });
  const slots = tables.flatMap(t => t.slots);
  return { ...area, tables, methods: [...new Set(tables.map(t => t.method))], defaultMethod: area.defaultMethod || "land", minLevel: Math.min(...slots.map(s => s.minLevel)), maxLevel: Math.max(...slots.map(s => s.maxLevel)) };
}
const REGIONS = { kanto: kantoAreas, johto: johtoAreas.areas.map(withJohtoSafari).map(withRareFinds).map(withJohtoSpecialFinds).map(withAreaProgression).sort((a, b) => a.order - b.order), hoenn: hoennAreas.areas.map(withRareFinds).map(withAreaProgression).sort((a, b) => a.order - b.order), sinnoh: sinnohAreas.areas.map(withSplitRouteAccess).map(withAreaProgression).sort((a, b) => a.order - b.order) };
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
// A table marked `requiresChampion` is post-game for its own region: it opens once that region's Champion is beaten
// (regionChampion reads both the regionChampions list and the older per-region Champion battle record, so saves
// made before the list existed keep working). Pokémon already caught are never taken back.
export const availableTables = (area, p) => (area?.tables || []).filter((t) =>
  (!t.requiresChampion || p?.simulated || regionChampion(p, area.region || "kanto")) &&
  (!t.requiredBadges?.length || p?.simulated || t.requiredBadges.every((id) => p?.badges?.includes(id)))
);
// Species this area offers only through post-game tables the player has not opened yet (never ones also found now).
export function lockedSpeciesAt(area, p) {
  const open = new Set(speciesAt(area, p));
  return [...new Set((area?.tables || []).flatMap((t) => t.slots.map((s) => s.species)))].filter((s) => !open.has(s));
}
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
// `at` (ms): when the encounter happens. Given, today's weekday visitor and calendar events join the place's tables
// (area-events.js); left out, the ordinary tables are used unchanged.
export function encounterFor(id, randomInt, { method, target, minLevel = 0, time, player, field, at, livingWorld, regionalCondition, weightSpecies } = {}) {
  const native = tablesFor(id, method, time, player);
  const base = target ? native : weightRegionalWeather(id, native, regionalCondition);
  const encounterTables = Number.isFinite(at) ? applyEvents(areaFor(id), base, player, at, { livingWorld, time }) : base;
  const targeted = target ? encounterTables.map((t) => ({
    ...t,
    slots: t.slots.filter((s) => s.species === target),
  })).filter((t) => t.slots.length) : encounterTables;
  if (target && !targeted.length)
    throw Error(`${target} can’t be found here right now with this encounter method. Your hunt is still saved.`);
  let tables = targeted.map((t) => ({
    ...t,
    slots: t.slots.filter((s) => s.maxLevel >= minLevel)
      .map((s) => (minLevel > s.minLevel ? { ...s, minLevel } : s)),
  })).filter((t) => t.slots.length);
  if (!tables.length) {
    if (minLevel) throw Error(target
      ? `Your Repel is keeping ${target} away. Your hunt is still saved.`
      : "Your Repel is keeping every wild Pokémon here away.");
    throw Error("No Pokémon can be found here.");
  }
  // A lead with an outside-battle ability (Static, Keen Eye, Pressure...) can steer which Pokémon turn up.
  tables=filterSlots(tables, field, randomInt);
  const selected=tables[randomInt(tables.length)];
  // Scanner adds only weight to a naturally present slot, never a species or another encounter.
  const table=weightSpecies && native.some(t=>t.slots.some(s=>s.species===weightSpecies&&s.weight>0))
    ? {...selected, slots:selected.slots.map(s=>s.species===weightSpecies?{...s,weight:s.weight*2}:s)}
    : selected;
  const sum = table.slots.reduce((n, s) => n + s.weight, 0);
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
