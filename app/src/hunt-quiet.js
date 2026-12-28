import { chainCountFor } from "../shared/trainer-actions.js";
// Shiny hunting: when to skip the full "Caught" screen, and when to offer to.
export const HUNT_CHAIN_TO_ASK = 3;
// Skip the full screen for this catch? Only while the quiet hunt (target + place) is still going, never for a shiny.
export const suppressCatch = (quiet, mon, player) =>
  !!quiet && !!mon && !mon.shiny && player?.huntTarget === quiet.target && player?.expeditionLocation === quiet.area;
// Offer to skip them? After a few catches in a row of the tracked Pokémon at one place, once per target and place.
export function huntOffer(quiet, mon, player, declined = new Set()) {
  if (quiet || !mon || mon.shiny || !player?.huntTarget || mon.species !== player.huntTarget) return null;
  if (chainCountFor(player) < HUNT_CHAIN_TO_ASK) return null;
  const key = `${player.huntTarget}@${player.expeditionLocation || ""}`;
  return declined.has(key) ? null : { target: player.huntTarget, area: player.expeditionLocation, key };
}
