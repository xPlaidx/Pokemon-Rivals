// Fossils and rare route finds.
//  - A cave or mountain encounter has a 1% chance to turn up a fossil (each fossil only once per trainer).
//  - Professor Oak revives one fossil at a time into an egg of its Pokémon.
//  - A Snorlax can wander onto a Route during an idle expedition (5% per expedition, until one is registered).
import { areaFor } from "./expeditions.js";
import { speciesData } from "./game-data.js";
import { speciesAvailable } from "./species-availability.js";
import { addEgg } from "./eggs.js";
import { recordItemUse } from "./item-usage.js";

export const FOSSILS = [
  { id: "helixfossil", name: "Helix Fossil", species: "Omanyte" },
  { id: "domefossil", name: "Dome Fossil", species: "Kabuto" },
  { id: "oldamber", name: "Old Amber", species: "Aerodactyl" },
  { id: "rootfossil", name: "Root Fossil", species: "Lileep" },
  { id: "clawfossil", name: "Claw Fossil", species: "Anorith" },
  { id: "skullfossil", name: "Skull Fossil", species: "Cranidos" },
  { id: "armorfossil", name: "Armor Fossil", species: "Shieldon" },
];
export const FOSSIL_CHANCE_PERCENT = 1;
export const FOSSIL_REVIVE_MS = 6 * 3600000;
export const FOSSIL_REVIVE_COST = 500; // legacy-client research-point fee
export const FOSSIL_REVIVE_TICKETS = 1;
export const fossilById = (id) => FOSSILS.find((f) => f.id === id);
// Caves, tunnels and mountains in every region.
const FOSSIL_AREAS = new Set([
  "cave", "digletts-cave", "rock-tunnel", "seafoam-islands", "victory-road", "cerulean-cave",
  "johto-union-cave", "johto-slowpoke-well", "johto-whirl-islands", "johto-mt-mortar", "johto-ice-path", "johto-dragons-den",
  "johto-tohjo-falls", "johto-victory-road-jk", "johto-dark-cave", "johto-mt-silver-cave", "johto-cliff-cave", "johto-mt-silver",
  "hoenn-rusturf-tunnel", "hoenn-granite-cave", "hoenn-fiery-path", "hoenn-jagged-pass", "hoenn-meteor-falls", "hoenn-mt-pyre",
  "hoenn-shoal-cave", "hoenn-cave-of-origin", "hoenn-seafloor-cavern", "hoenn-sky-pillar", "hoenn-victory-road", "hoenn-artisan-cave",
  "hoenn-altering-cave",
  "sinnoh-oreburgh-gate", "sinnoh-oreburgh-mine", "sinnoh-ravaged-path", "sinnoh-wayward-cave", "sinnoh-mt-coronet",
  "sinnoh-solaceon-ruins", "sinnoh-maniac-tunnel", "sinnoh-ruin-maniac-cave", "sinnoh-iron-island", "sinnoh-victory-road",
  "sinnoh-stark-mountain",
]);
export const fossilArea = (areaId) => FOSSIL_AREAS.has(areaId);

export function ensureFossils(p) {
  const f = (p.fossils ||= {});
  f.found = Array.isArray(f.found) ? f.found : [];
  f.held = Array.isArray(f.held) ? f.held : [];
  f.revived = Array.isArray(f.revived) ? f.revived : [];
  f.project ??= null;
  return f;
}
// One encounter's chance of a fossil; returns the fossil id found (already added to the bag) or null.
export function rollFossil(p, areaId, rand) {
  if (!fossilArea(areaId) || rand(100) >= FOSSIL_CHANCE_PERCENT) return null;
  const state = ensureFossils(p);
  const pool = FOSSILS.filter((f) => !state.found.includes(f.id) && speciesAvailable(p, f.species));
  if (!pool.length) return null;
  const fossil = pool[rand(pool.length)];
  state.found.push(fossil.id);
  state.held.push(fossil.id);
  return fossil.id;
}
export function startFossilRevival(p, id, now = Date.now(), { ticket = false } = {}) {
  const state = ensureFossils(p), fossil = fossilById(id);
  if (!fossil || !state.held.includes(id)) throw Error("You do not have that fossil.");
  if (state.project) throw Error("Professor Oak is already working on a fossil.");
  if (ticket) {
    if (!p.simulated) {
      if (!Number.isSafeInteger(p.tickets) || p.tickets < FOSSIL_REVIVE_TICKETS)
        throw Error("You need 1 Expedition Ticket to revive a fossil.");
      p.tickets -= FOSSIL_REVIVE_TICKETS;
      recordItemUse(p, "ticket", FOSSIL_REVIVE_TICKETS);
    }
  } else {
    if ((p.research || 0) < FOSSIL_REVIVE_COST) throw Error("Not enough research points.");
    p.research -= FOSSIL_REVIVE_COST;
  }
  state.held.splice(state.held.indexOf(id), 1);
  state.project = { fossil: id, startedAt: now, endsAt: now + FOSSIL_REVIVE_MS };
  return state.project;
}
export function collectFossilEgg(p, now = Date.now()) {
  const state = ensureFossils(p), job = state.project;
  if (!job) throw Error("Nothing is being revived.");
  if (now < job.endsAt) throw Error("The fossil is not ready yet.");
  const fossil = fossilById(job.fossil);
  const egg = addEgg(p, { species: fossil.species, exactSpecies: true, tier: "rare", source: "reward", now });
  state.revived.push(job.fossil);
  state.project = null;
  return egg;
}

// ── Snorlax ──────────────────────────────────────────────────────────────────────────────────────────────────
export const SNORLAX_CHANCE_PERCENT = 5;
export const SNORLAX_LEVEL = 30;
const hash = (text) => {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619);
  return h >>> 0;
};
// Which encounter (0-based) of an idle expedition is a wandering Snorlax, or -1. Decided from the expedition id so it never
// touches the expedition's random draws; a Route walked on foot only, and only until a Snorlax is registered.
export function snorlaxEncounter(p, session, count) {
  const area = areaFor(session.region);
  if (!area || area.kind !== "Route" || session.method !== "land" || !(count > 0)) return -1;
  const snorlax = speciesData("Snorlax");
  if (!snorlax || !speciesAvailable(p, "Snorlax") || p.pokedex?.caught?.includes(snorlax.id)) return -1;
  if (hash(`${session.id}:snorlax`) % 100 >= SNORLAX_CHANCE_PERCENT) return -1;
  return hash(`${session.id}:snorlax-at`) % count;
}
