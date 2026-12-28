import { EV_KEYS, trainedEVs } from "./build-training.js";
import { EV_TOTAL_MAX } from "./ev-limits.js";
import { valuesFor } from "./pokemon-details.js";
import { idleReserved } from "./items.js";
import { inDaycare } from "./daycare.js";

// Choose the normal (non-build) EV distribution from this individual Pokémon's
// permanently earned bank. A lower active allocation must never erase its bank.
// The caller owns the normal live-battle lock; these guards also protect the
// saved encounter and the long-running adventures.
export function allocateActiveEVs(p, id, evs, dex) {
  if (p.encounter || p.gymRun?.active || p.leagueRun?.active) {
    throw Error("Finish your current encounter, Gym or League run before allocating EVs.");
  }
  const c = p.party?.find(mon => mon.id === id);
  if (!c) throw Error("Choose one of your Pokémon.");
  if (idleReserved(p, id) || inDaycare(p, id)) throw Error("Bring this Pokémon home before allocating EVs.");
  if (!evs || typeof evs !== "object" || Array.isArray(evs) || Object.keys(evs).length !== EV_KEYS.length
    || EV_KEYS.some(k => !Object.hasOwn(evs, k))) throw Error("Choose all six active EV values.");
  const bank = trainedEVs(c);
  const next = {};
  for (const k of EV_KEYS) {
    const value = evs[k];
    if (!Number.isInteger(value) || value < 0 || value > bank[k]) throw Error("Allocate only EVs this Pokémon has trained.");
    next[k] = value;
  }
  if (Object.values(next).reduce((n, value) => n + value, 0) > EV_TOTAL_MAX) throw Error("An active spread uses at most 510 EVs.");

  // Compute the next HP before mutating so even invalid catalog data cannot
  // partially change an owned Pokémon. Unlike level gains, EV redistribution
  // cannot grant HP or revive a fainted Pokémon; PP/status/timers stay intact.
  let nextHp, oldHp;
  if (c.cond) {
    oldHp = valuesFor(c, dex, false).stats.hp;
    nextHp = valuesFor({ ...c, evs: next }, dex, false).stats.hp;
  }
  c.trainedEvs = bank;
  c.evs = next;
  c.activeEVAllocationManual = true;
  if (c.cond) {
    c.cond.hp = Math.max(0, Math.min(c.cond.hp ?? oldHp, nextHp));
    c.cond.maxhp = nextHp;
  }
  return c;
}
