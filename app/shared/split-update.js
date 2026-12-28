import { trainedEVs, rememberBuildTraits } from "./build-training.js";
// The Gen 4 move split update. Moves now have their own physical or special category (shared/move-split.js), which can change how
// a Pokémon trained for Gen 3 plays. To make that fair, every Pokémon a player owns on the day of the update gets a free retrain
// for two days: one redistribution of its EV points and one Nature change. The player also receives a Nature Mint.
// Pokémon that arrive later, including eggs that hatch afterwards, use the new rules and get nothing.
import { ensureItems, idleReserved } from "./items.js";
import { STAT_KEYS } from "./individuals.js";
import { NATURE_NAMES } from "./natures.js";
import { speciesData } from "./game-data.js";
import { STACK_MAX } from "./stack.js";

export const SPLIT_UPDATE_ID = "gen4-move-split";
export const RETRAIN_MS = 2 * 24 * 3600 * 1000;
import { EV_STAT_MAX, EV_TOTAL_MAX } from "./ev-limits.js";
export { EV_STAT_MAX, EV_TOTAL_MAX };

// Gives an account the update's gifts and retrain tokens the first time it is loaded. Returns true when something changed.
export function grantSplitUpdate(p, now = Date.now()) {
  if (!p || p.simulated || p.splitUpdate) return false;
  ensureItems(p);
  p.items.naturemint = Math.min(STACK_MAX, (p.items.naturemint || 0) + 1);
  for (const c of p.party || []) c.retrain = { evs: true, nature: true };
  p.splitUpdate = { id: SPLIT_UPDATE_ID, at: now, until: now + RETRAIN_MS, seen: false };
  return true;
}
// A brand-new trainer is never affected: nothing to compensate.
export function skipSplitUpdate(p, now = Date.now()) {
  p.splitUpdate = { id: SPLIT_UPDATE_ID, at: now, until: now, seen: true, skipped: true };
  return p;
}
export const markSplitSeen = (p) => {
  if (p.splitUpdate) p.splitUpdate.seen = true;
};
export const retrainOpen = (p, now = Date.now()) => !!p?.splitUpdate && !p.splitUpdate.skipped && now < p.splitUpdate.until;
// The popup offers the free retrain, so it is never shown once that window has closed.
export const splitPopupDue = (p, now = Date.now()) => retrainOpen(p, now) && !p.splitUpdate.seen;
// What this Pokémon can still do for free right now: { evs, nature, until } or null.
export function retrainFor(p, c, now = Date.now()) {
  if (!retrainOpen(p, now) || !c?.retrain || (!c.retrain.evs && !c.retrain.nature)) return null;
  return { evs: !!c.retrain.evs, nature: !!c.retrain.nature, until: p.splitUpdate.until };
}
function target(p, id, now) {
  const c = (p.party || []).find((x) => x.id === id);
  if (!c) throw Error("Choose one of your Pokémon.");
  if (!retrainFor(p, c, now)) throw Error("This Pokémon has no free retrain left.");
  if (idleReserved(p, id)) throw Error("Bring this Pokémon home from its expedition first.");
  return c;
}
// Moves a Pokémon's existing EV points between stats: the total stays exactly the same.
export function retrainEVs(p, id, evs, now = Date.now()) {
  const c = target(p, id, now);
  if (!c.retrain.evs) throw Error("This Pokémon already used its EV retrain.");
  const have = c.evs || {};
  const total = STAT_KEYS.reduce((n, k) => n + (have[k] || 0), 0);
  if (!evs || typeof evs !== "object") throw Error("Choose how to spread the EVs.");
  const next = {};
  for (const k of STAT_KEYS) {
    const v = evs[k];
    if (!Number.isInteger(v) || v < 0 || v > EV_STAT_MAX) throw Error(`Each stat can hold 0 to ${EV_STAT_MAX} EVs.`);
    next[k] = v;
  }
  if (STAT_KEYS.reduce((n, k) => n + next[k], 0) !== total) throw Error(`The EVs must add up to the same ${total}.`);
  c.trainedEvs = trainedEVs(c);
  c.evs = next;
  c.trainedEvs = trainedEVs(c);
  // The stored maximum HP follows the new HP EVs (never reviving or healing).
  if (c.cond) {
    const data = speciesData(c.species, c.form), level = Math.min(100, c.level);
    const maxhp = data.number === 292 ? 1 : Math.floor(((2 * data.baseStats.hp + (c.ivs?.hp ?? 31) + Math.floor(next.hp / 4)) * level) / 100) + level + 10;
    c.cond.hp = Math.min(c.cond.hp, maxhp);
    c.cond.maxhp = maxhp;
  }
  c.retrain.evs = false;
}
export function retrainNature(p, id, nature, now = Date.now()) {
  const c = target(p, id, now);
  if (!c.retrain.nature) throw Error("This Pokémon already used its Nature retrain.");
  if (!NATURE_NAMES.includes(nature)) throw Error("Choose a Nature.");
  if ((c.nature || "Serious") === nature) throw Error(`This Pokémon already has a ${nature} Nature.`);
  rememberBuildTraits(c);
  c.originalNature ??= c.nature || "Serious";
  c.nature = nature;
  rememberBuildTraits(c);
  c.retrain.nature = false;
}
