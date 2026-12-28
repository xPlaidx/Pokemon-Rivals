// Regional conditions stay off Home; existing location events have priority.
// The Central game date is authoritative for Guest and account play, including DST.
import { areaFor, areasOf, availableTables, tablesFor } from "./expeditions.js";
import { areaUnlocked } from "./trainer-progress.js";
import { openRegionsOf } from "./region-content.js";
import { speciesData } from "./game-data.js";
import { gameDay, nextReset } from "./reset-clock.js";
import { dayHash, swarmFor } from "./swarms.js";
import { activeEvents } from "./area-events.js";

import { pickRegionalSites } from "./pick-regional-sites.js";

const DAY_MS = 86400000;
export function nextRegionalRefresh(player, now) {
  const offset = player?.tzOffset;
  const localMidnight = Number.isFinite(offset)
    ? (Math.floor((now - offset * 60000) / DAY_MS) + 1) * DAY_MS + offset * 60000
    : new Date(new Date(now).setHours(24, 0, 0, 0)).valueOf();
  return Math.min(nextReset(now), localMidnight);
}

function occupiedByLocationEvent(player, area, now, swarmArea) {
  if (area.id === swarmArea) return true;
  if (globalThis.process?.env?.RIVALS_NO_EVENTS) return false;
  // Reserve the location for the day's event, even if it only runs at night.
  // Ignore events on tables the player cannot access; do not change old event odds.
  const tables = availableTables(area, player).filter(t => t.slots.length);
  return activeEvents(player, area, now, { livingWorld: true }).some(e =>
    tables.some(t => e.methods.includes(t.method) &&
      (!e.time || !t.time || t.time === "any" || e.time.some(time => t.time.split("+").includes(time)))));
}

export const REGIONAL_CONDITIONS_VERSION = 1;
export const REGIONAL_CONDITION_KINDS = Object.freeze(["heavy-rain", "thunderstorm", "bug-contest", "trainer-convention"]);

const DETAILS = Object.freeze({
  "heavy-rain": { title: "Heavy Rainfall", type: "Water", method: "land", note: "More Water-type Pokémon appear on land." },
  thunderstorm: { title: "Thunderstorm", type: "Electric", method: "land", note: "More Electric-type Pokémon appear on land." },
  "bug-contest": { title: "Bug-Catching Contest", type: "Bug", method: "land", note: "Enter to see how your best Bug-type catch ranks." },
  "trainer-convention": { title: "Trainer Convention", type: null, method: null, note: "Battle a visiting trainer with a rotating team." },
});

const weatherVisitors = {
  "heavy-rain": {
    kanto: ["Poliwag", "Psyduck"],
    johto: ["Marill", "Wooper"],
    hoenn: ["Lotad", "Wingull"],
    sinnoh: ["Buizel", "Shellos"],
  },
  thunderstorm: {
    kanto: ["Pikachu", "Voltorb"],
    johto: ["Mareep", "Chinchou"],
    hoenn: ["Electrike", "Plusle"],
    sinnoh: ["Shinx", "Pachirisu"],
  },
};

const isRoute = a => a.kind === "Route" && /(^|-)route-\d+/.test(a.id);
const bugLandmarks = new Set([
  "forest", "johto-ilex-forest", "johto-national-park", "hoenn-petalburg-woods", "sinnoh-eterna-forest",
]);
const climateSites = new Map();
function regionSites(region) {
  const areas = areasOf(region);
  if (climateSites.get(region)?.areas === areas) return climateSites.get(region).sites;
  const routes = areas.filter(a => isRoute(a) && a.tables.some(t => t.method === "land"));
  const wet = routes.filter(a => a.tables.some(t => t.method === "surf" || t.method.endsWith("-rod")));
  const bugs = areas.filter(a => (isRoute(a) || bugLandmarks.has(a.id)) &&
    a.tables.some(t => t.method === "land" && t.slots.some(s => speciesData(s.species, s.form)?.types?.includes("Bug"))));
  const sites = {
    "heavy-rain": routes,
    wet: new Set(wet.map(a => a.id)),
    thunderstorm: routes,
    "bug-contest": bugs,
    "trainer-convention": areas.filter(a => a.kind === "City / town"),
  };
  climateSites.set(region, { areas, sites });
  return sites;
}

/** Place at most one of each condition across the currently unlocked world. */
export function worldRegionalConditions(player, now = Date.now()) {
  if (!player || !Number.isFinite(now) || globalThis.process?.env?.RIVALS_NO_REGIONAL_CONDITIONS) return [];
  const day = gameDay(now), endsAt = nextReset(now), seed = `regional-v2:${day}`;
  const regions = openRegionsOf(player);
  const candidates = [];
  for (const region of regions) {
    const sites = regionSites(region), swarmArea = swarmFor(player, region, now)?.area;
    const occupied = new Map();
    const eligible = area => {
      if (!occupied.has(area.id))
        occupied.set(area.id, areaUnlocked(player, area) && !occupiedByLocationEvent(player, area, now, swarmArea));
      return occupied.get(area.id);
    };
    for (const kind of REGIONAL_CONDITION_KINDS) {
      const { method, type } = DETAILS[kind];
      for (const area of sites[kind]) {
        if (!eligible(area) || (method && !tablesFor(area.id, method, undefined, player).some(t => t.slots.length &&
            (kind !== "bug-contest" || t.slots.some(s => speciesData(s.species, s.form)?.types?.includes(type)))))) continue;
        candidates.push({
          areaId: area.id, areaName: area.name, region, kind,
          rank: dayHash(`${seed}:${kind}:${area.id}`),
          fallback: kind === "heavy-rain" && !sites.wet.has(area.id),
        });
      }
    }
  }
  return pickRegionalSites(REGIONAL_CONDITION_KINDS, regions, candidates)
    .sort((a,b) => REGIONAL_CONDITION_KINDS.indexOf(a.kind) - REGIONAL_CONDITION_KINDS.indexOf(b.kind))
    .map(({kind, region, areaId, areaName}) => {
      const visitors = weatherVisitors[kind]?.[region];
      const featuredSpecies = visitors?.[dayHash(`${seed}:${kind}:${region}:species`) % visitors.length];
      return { id: `${seed}:${region}:${kind}:${areaId}`, kind, region, areaId, areaName,
        ...DETAILS[kind], endsAt, ...(featuredSpecies ? { featuredSpecies } : {}) };
    });
}

export function regionalConditionsFor(player, region = "kanto", now = Date.now()) {
  return worldRegionalConditions(player, now).filter(event => event.region === region);
}

export function regionalConditionForArea(player, areaId, now = Date.now()) {
  if (!areaFor(areaId)) return null;
  return worldRegionalConditions(player, now).find(event => event.areaId === areaId) || null;
}
