// The region each Pokémon was caught in (or hatched in, or received as a starter). Saved as `c.region`
// when it joins the collection and never changed afterwards, so a traded Pokémon keeps the region of
// the trainer who caught it. Pokémon from before this was saved count as Kanto. It feeds the region
// pill on the details page once a second region opens (Johto plan, decision 12).
import { areaFor } from "./expeditions.js";
import { regionOpen } from "./region-content.js";

export const DEFAULT_REGION = "kanto";
// The region the player is playing in now. Only Kanto is open, so it is Kanto until regions unlock.
export const currentRegion = (p) => p?.currentRegion || DEFAULT_REGION;
// Moves the player to a region they have opened (Kanto is always open). Returns the region.
export function setCurrentRegion(p, region) {
  if (p.gymRun?.active && region !== p.gymRun.region) throw Error("Finish or leave your Gym run first.");
  if (!regionOpen(p, region)) throw Error("That region is not open yet.");
  p.currentRegion = region;
  return region;
}
// Gives `c` its caught-in region if it has none yet: the region of `area` when known, else the current one.
export function stampRegion(p, c, area) {
  if (!c) return c;
  c.acquiredAt = c.hatchedAt ?? p.momentClock ?? Date.now();
  if (c.region) return c;
  c.region = (area && areaFor(area)?.region) || currentRegion(p);
  return c;
}
export const caughtRegion = (c) => c?.region || DEFAULT_REGION;
