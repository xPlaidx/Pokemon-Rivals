// Daily Pokémon swarms (Platinum style). Each region has one swarm a day: a species from shared/data/swarms.json that
// crowds one route the player has opened. Fishing or Surfing there finds it too if the species is a water one.
// While it lasts, SWARM_CHANCE of the encounters on that route with a matching method are the swarm species instead of the
// ordinary draw. The day rolls over at midnight on the player's own clock (their phone's, like time of day).
import data from "./data/swarms.json" with { type: "json" };
import { areasOf, encounterFor, areaFor } from "./expeditions.js";
import { areaUnlocked } from "./trainer-progress.js";
import { regionOpen } from "./region-content.js";

export const SWARM_CHANCE = 0.4;
export const SWARM_SPECIES = data.regions;
const isRoute = (a) => /(^|-)route-\d+/.test(a.id);
export const dayHash = (text) => {
  let h = 2166136261;
  for (const ch of text) h = Math.imul(h ^ ch.charCodeAt(0), 16777619) >>> 0;
  h ^= h >>> 15;
  h = Math.imul(h, 2246822519) >>> 0;
  h ^= h >>> 13;
  return h >>> 0;
};
/** The player's local calendar day number at `now`. */
export const swarmDay = (p, now = Date.now()) =>
  Math.floor((now - (Number.isFinite(p?.tzOffset) ? p.tzOffset : new Date(now).getTimezoneOffset()) * 60000) / 86400000);
const levels = (area, methods) => {
  const slots = area.tables.filter((t) => methods.includes(t.method) && !t.requiresChampion).flatMap((t) => t.slots);
  return slots.length ? { minLevel: Math.min(...slots.map((s) => s.minLevel)), maxLevel: Math.max(...slots.map((s) => s.maxLevel)) } : null;
};
/**
 * Today's swarm in a region for a player, or null: { region, species, area, areaName, methods, minLevel, maxLevel, day }.
 * The route is picked from the routes the player has opened, so a new swarm may appear after a badge.
 */
export function swarmFor(p, region = "kanto", now = Date.now()) {
  const pool = SWARM_SPECIES[region];
  if (!pool?.length || (p && !regionOpen(p, region))) return null;
  const day = swarmDay(p, now);
  const entry = pool[dayHash(`${region}:species:${day}`) % pool.length];
  const routes = areasOf(region).filter((a) => isRoute(a) && !a.id.includes("safari") && (!p || areaUnlocked(p, a)) && levels(a, entry.methods));
  if (!routes.length) return null;
  const area = routes[dayHash(`${region}:route:${day}`) % routes.length];
  return { region, species: entry.species, area: area.id, areaName: area.name, methods: entry.methods, day, ...levels(area, entry.methods) };
}
/** Whether a swarm is crowding this area right now for this player. */
export const swarmAt = (p, areaId, now = Date.now()) => {
  const region = areaFor(areaId)?.region || "kanto";
  const s = swarmFor(p, region, now);
  return s?.area === areaId ? s : null;
};
/**
 * encounterFor with the day's swarm: same options, plus `now` (the moment of the encounter). A swarm never overrides
 * a hunt target that is another species, nor a Repel that keeps its level away. Hunting the active swarm
 * intentionally targets it on every eligible draw, rather than only on the ordinary swarm chance.
 */
export function wildEncounter(id, randomInt, opts = {}) {
  const { method, target, minLevel = 0, player, now = Date.now() } = opts;
  const swarm = swarmAt(player, id, now);
  const used = method || areaFor(id)?.defaultMethod;
  if (swarm && swarm.methods.includes(used) && (!target || target === swarm.species) && swarm.maxLevel >= minLevel && (target === swarm.species || randomInt(100) < SWARM_CHANCE * 100)) {
    const low = Math.max(swarm.minLevel, minLevel);
    return { species: swarm.species, minLevel: low, maxLevel: swarm.maxLevel, weight: 1, level: low + randomInt(swarm.maxLevel - low + 1), method: used, swarm: true };
  }
  const { now: _now, ...rest } = opts;
  return encounterFor(id, randomInt, rest);
}
