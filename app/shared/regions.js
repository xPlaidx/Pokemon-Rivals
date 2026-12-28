// Region backend for every region, open or locked.
//
// Kanto (FireRed/LeafGreen) is live. Johto (HeartGold/SoulSilver) and Hoenn (Emerald) are
// LOCKED: their data is imported and queryable here, but nothing in the player-facing app
// reads it, and `expeditions.js` (which the app bundle uses) refuses their areas. To open a
// region, finish `unlockReadiness(id)` and flip `available` in data/regions.json.
//
// This module is deliberately not imported by the frontend bundle while regions are locked.
import { withAreaProgression } from "./area-progression.js";
import registry from "./data/regions.json" with { type: "json" };
import kanto from "./data/kanto.json" with { type: "json" };
import johto from "./data/johto.json" with { type: "json" };
import hoenn from "./data/hoenn.json" with { type: "json" };
import kantoTrainers from "./data/trainers.json" with { type: "json" };
import { catalog } from "./game-data.js";
import later from "./data/gen3-later.json" with { type: "json" };
import { timeOfDayFor } from "./time-of-day.js";
import { regionOpen } from "./region-content.js";
import { METHOD_NAMES } from "./expeditions.js";

export const REGION_DATA = {
  kanto: {
    areas: kanto.areas,
    gyms: kantoTrainers.gyms,
    gymTrainers: kantoTrainers.gymTrainers,
    rival: kantoTrainers.rival,
  },
  johto,
  hoenn,
};
export const regionList = registry.regions;
export const regionInfo = (id) => regionList.find((r) => r.id === id);
export const isRegionAvailable = (id) => !!regionInfo(id)?.available;
export function assertRegionAvailable(id) {
  const region = regionInfo(id);
  if (!region) throw Error("Unknown region.");
  if (!region.available) throw Error(`${region.name} is coming soon.`);
  return region;
}
const REGION_AREAS = Object.fromEntries(Object.entries(REGION_DATA).map(([id, data]) =>
  [id, (data.areas || []).map(withAreaProgression).sort((a, b) => a.order - b.order)]));
export const regionAreas = (id) => [...(REGION_AREAS[id] || [])];
export const regionAreaFor = (id) =>
  Object.keys(REGION_DATA)
    .flatMap(regionAreas)
    .find((a) => a.id === id);
export const regionGyms = (id) => REGION_DATA[id]?.gyms || [];

const slotMatchesTime = (table, time) =>
  !time || !table.time || table.time === "any" || table.time.split("+").includes(time);
/** Tables of an area for one method, honouring the cartridge's time of day (morning/day/night) when given. */
export function areaTables(area, method, { time, version } = {}) {
  return (
    area?.tables.filter(
      (t) =>
        t.method === (method || area.defaultMethod) &&
        slotMatchesTime(t, time) &&
        (!version || t.version === version),
    ) || []
  );
}
/** Weighted draw from an area's tables; the same selection rules as Kanto's `encounterFor`. */
export function drawEncounter(area, randomInt, { method, target, time, version } = {}) {
  const tables = areaTables(area, method, { time, version })
    .map((t) => ({ ...t, slots: target ? t.slots.filter((s) => s.species === target) : t.slots }))
    .filter((t) => t.slots.length);
  if (!tables.length) {
    if (target) return drawEncounter(area, randomInt, { method, time, version });
    throw Error("No Pokémon can be found here.");
  }
  const table = tables[randomInt(tables.length)];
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

/**
 * A wild encounter for a player: only in a region they have opened, and from the morning, day or night tables for
 * the player's own clock (see time-of-day.js). `now` is the moment of the encounter (an idle expedition passes
 * the time each encounter happened).
 */
export function encounterForPlayer(p, area, randomInt, { method, target, now = Date.now(), version } = {}) {
  if (!regionOpen(p, area?.region)) throw Error(`${regionInfo(area?.region)?.name || "That region"} is coming soon.`);
  return drawEncounter(area, randomInt, { method, target, version, time: timeOfDayFor(p, now) });
}
/** The species that can appear at an area right now for a player (any method), in table order. */
export function appearingNow(p, area, now = Date.now()) {
  const time = timeOfDayFor(p, now);
  return [...new Set(area.tables.filter((t) => slotMatchesTime(t, time)).flatMap((t) => t.slots.map((s) => s.species)))];
}
const speciesId = (name) =>
  name
    .toLowerCase()
    .replace("♀", "f")
    .replace("♂", "m")
    .replace(/[^a-z0-9]/g, "");
const inRoster = (name) => !!catalog.pokemon[speciesId(name)];
// Species data for the later regions (#152-386) is imported into data/gen3-later.json and joins the live
// catalog when the region opens.
const hasLaterData = (name) => !!later.pokemon[speciesId(name)];
/** Every species a region's wild tables and trainers use that the Rivals roster does not have yet. */
export function rosterGaps(id) {
  const data = REGION_DATA[id];
  const used = new Set();
  for (const a of data?.areas || [])
    for (const t of a.tables) for (const s of t.slots) used.add(s.species);
  const trainerSets = [
    data?.gyms,
    ...Object.values(data?.gymTrainers || {}),
    data?.eliteFour,
    data?.champion && [data.champion],
    data?.rival,
  ];
  for (const set of trainerSets)
    for (const t of set || []) for (const p of t.party || (t.parties ? Object.values(t.parties).flat() : [])) used.add(p.species);
  return [...used].filter((n) => !inRoster(n)).sort();
}
/** Species a region uses that are in neither the live roster nor the imported later-region data. */
export const speciesWithoutData = (id) => rosterGaps(id).filter((n) => !hasLaterData(n));
/** What still blocks a region from opening. Used by tests and the future unlock checklist. */
export function unlockReadiness(id) {
  const info = regionInfo(id);
  const areas = regionAreas(id);
  const gaps = rosterGaps(id);
  const methods = [...new Set(areas.flatMap((a) => a.methods))];
  return {
    id,
    available: !!info?.available,
    areas: areas.length,
    areasWithPokemon: areas.filter((a) => a.tables.length).length,
    gyms: regionGyms(id).length,
    methodsWithoutNames: methods.filter((m) => !METHOD_NAMES[m]),
    speciesMissingFromRoster: gaps,
    speciesWithoutData: gaps.filter((n) => !hasLaterData(n)),
    ready: !!info && gaps.length === 0,
  };
}
