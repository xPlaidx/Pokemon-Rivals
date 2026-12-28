// Friendship (0-255), FireRed's rules (pokefirered src/pokemon.c AdjustFriendship, sFriendshipEventDeltas).
// A Pokémon starts at its species' base friendship (70 for most). Each event changes it by an amount that
// depends on how friendly it already is: under 100, 100-199, or 200 and up. It powers Return and
// Frustration in battle, and friendship evolutions once Johto/Hoenn species arrive.
import { speciesData } from "./game-data.js";
import { soothedFriendship } from "./held-effects.js";

export const MAX_FRIENDSHIP = 255;
export const FRIENDSHIP_EVENTS = {
  levelUp: [5, 3, 2], // FRIENDSHIP_EVENT_GROW_LEVEL (Rare Candy too)
  vitamin: [5, 3, 2],
  evBerry: [10, 5, 2], // Emerald EV_BERRY_FRIENDSHIP_CHANGE
  battleItem: [1, 1, 0], // X items used on it in battle
  leagueBattle: [3, 2, 1], // the start of a Gym Leader, Elite Four or Champion battle (whole team)
  learnTMHM: [1, 1, 0],
  walking: [1, 1, 1], // a 50% chance; here, exploring stands in for walking
  faintSmall: [-1, -1, -1],
  faintLarge: [-5, -5, -10], // fainting to a foe 30 or more levels higher
};
export const friendshipOf = (c) => c?.friendship ?? speciesData(c?.species || "")?.baseFriendship ?? 70;
// Applies one event; `rand` is only needed for walking (50%). Returns the change.
export function adjustFriendship(c, event, rand = null) {
  const deltas = FRIENDSHIP_EVENTS[event];
  if (!c || !deltas) return 0;
  if (event === "walking" && rand && rand(2) === 0) return 0;
  const before = friendshipOf(c),
    tier = before >= 200 ? 2 : before >= 100 ? 1 : 0;
  // Rivals rule: maxed friendship stays maxed through fainting, so Return keeps its full power.
  if (deltas[tier] < 0 && before >= MAX_FRIENDSHIP) return 0;
  // A Pokémon caught in a Luxury Ball gains one extra point whenever it gains friendship (FireRed).
  const delta = soothedFriendship(c, deltas[tier]) + (deltas[tier] > 0 && c.ball === "luxuryball" ? 1 : 0);
  c.friendship = Math.max(0, Math.min(MAX_FRIENDSHIP, before + delta));
  return c.friendship - before;
}
// FireRed's fainting rule: -1, or the large drop when the foe was 30+ levels higher.
export const faintEvent = (monLevel, foeLevel) => (foeLevel - monLevel > 29 ? "faintLarge" : "faintSmall");

// How the Pokémon feels about you, in seven steps (FireRed's GetLeadMonFriendship tiers).
export function friendshipMood(value) {
  if (value >= 255) return "It couldn't be happier with you.";
  if (value >= 200) return "It loves being with you.";
  if (value >= 150) return "It's very friendly toward you.";
  if (value >= 100) return "It's friendly toward you.";
  if (value >= 50) return "It's getting used to you.";
  if (value > 0) return "It's wary of you.";
  return "It doesn't trust you at all.";
}
