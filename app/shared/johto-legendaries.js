// Johto's legendary research quests, in the same shape as Kanto's `LEGENDARIES` (research-quests.js). They are kept
// apart so nothing of Johto shows in the Journal, the Pokédex or area sightings before the region opens: use
// `legendariesFor(p)` wherever the live list is read. Levels are HeartGold/SoulSilver's. The places, titles and the
// Gym badges each quest waits for are Rivals' own choices (the roaming beasts open with the Burned Tower, the
// Mineral and Glacier-era places for Lugia, the League for Ho-Oh), to be reviewed when Johto is playtested.
import { LEGENDARIES } from "./research-quests.js";
import { regionOpen } from "./region-content.js";

export const JOHTO_LEGENDARIES = [
  { id: "raikou", species: "Raikou", title: "Thunder Over the Plains", area: "johto-route-38", location: "Route 38", level: 40, minBadges: 4, types: ["Electric"], region: "johto" },
  { id: "entei", species: "Entei", title: "A Fire That Runs", area: "johto-route-37", location: "Route 37", level: 40, minBadges: 4, types: ["Fire"], region: "johto" },
  { id: "suicune", species: "Suicune", title: "The Clear Wind", area: "johto-route-42", location: "Route 42", level: 40, minBadges: 6, types: ["Water"], region: "johto" },
  { id: "lugia", species: "Lugia", title: "The Guardian of the Whirl Islands", area: "johto-whirl-islands", location: "Whirl Islands", level: 45, minBadges: 7, types: ["Water", "Flying"], region: "johto" },
  { id: "hooh", species: "Ho-Oh", title: "The Rainbow Above the Tower", area: "johto-bell-tower", location: "Bell Tower", level: 45, minBadges: 8, types: ["Fire", "Flying"], region: "johto" },
];
// The legendary quests a player can see: Kanto's always, Johto's once Johto is open.
export const legendariesFor = (p) => (regionOpen(p, "johto") ? [...LEGENDARIES, ...JOHTO_LEGENDARIES] : LEGENDARIES);
