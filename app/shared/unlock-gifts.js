// One-time gifts that arrive the moment a lock opens.
//  - Nature Mint: the first one is free when the Johto Champion reaches Trainer Lv. 60 (the Poké Mart sells more).
import { ensureItems } from "./items.js";
import { regionChampion } from "./region-content.js";
import { trainerLevel } from "./trainer-progress.js";
import { STACK_MAX } from "./stack.js";
export const NATURE_MINT_LEVEL = 60;
export function grantUnlockGifts(p, now = Date.now()) {
  if (!p || p.simulated || p.unlockGifts?.naturemint) return false;
  if (!regionChampion(p, "johto") || trainerLevel(p) < NATURE_MINT_LEVEL) return false;
  ensureItems(p);
  p.items.naturemint = Math.min(STACK_MAX, (p.items.naturemint || 0) + 1);
  p.unlockGifts = { ...(p.unlockGifts || {}), naturemint: { at: now } };
  return true;
}
