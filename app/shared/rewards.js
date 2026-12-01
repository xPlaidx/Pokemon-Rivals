// One place that pays rewards (quests, chains, Oak's requests, projects, badges).
// Rare things (Ultra Balls, Master Balls, tickets, Rare Candy, revives) go through
// here so the rules are the same everywhere:
// - Ultra Balls only work once Oak's Ultra Ball research is done, so until then
//   they arrive as two Great Balls each instead of sitting unusable.
// - Tickets never go above the player’s earned capacity; every other stack stops at 999.
// - Whatever does not fit is not lost: it is paid out in Pokédollars at the Poké
//   Mart sell price (half its price), as if you had sold it.
// - `money` pays Pokédollars (capped at ₽999,999).
import { STACK_MAX } from "./stack.js";
import { MAX_SHINY_CHARMS } from "./charms.js";
import { projectReady } from "./items.js";
import { rewardEgg, ensureEggState } from "./eggs.js";
import { sellPrice } from "./mart-data.js";
import { addMoney } from "./money.js";
import { itemAvailable } from "./region-content.js";

export const ultraUsable = (p) => !!p.simulated || projectReady(p, "ultra");
const KEYS = { balls: "basic", great: "great", ultra: "ultra", master: "master", tickets: "ticket" };
export function overflowValue(key) {
  return sellPrice(KEYS[key] || key);
}
// Pays Pokédollars for `n` units that did not fit; returns the amount.
export function creditOverflow(p, key, n) {
  return addMoney(p, Math.max(0, Math.floor(n)) * overflowValue(key));
}
// What a reward really is for this player (shown in the Journal and Oak's Lab).
export function shownRewards(p, r) {
  if (!r?.ultra || ultraUsable(p)) return r;
  const { ultra, ...rest } = r;
  return { ...rest, great: (rest.great || 0) + ultra * 2 };
}
// Pays `rewards` and returns what was really given (after the Ultra Ball swap and any overflow).
export function grantRewards(p, rewards = {}) {
  const given = {};
  let back = 0;
  const put = (key, n) => {
    if (n > 0) given[key] = (given[key] || 0) + n;
  };
  const fill = (field, key, n, cap) => {
    const room = Math.max(0, cap - (p[field] || 0)),
      take = Math.min(n, room);
    p[field] = (p[field] || 0) + take;
    put(key, take);
    back += creditOverflow(p, key, n - take);
  };
  if (rewards.money) put("money", addMoney(p, rewards.money));
  if (rewards.research) {
    p.research = (p.research || 0) + rewards.research;
    put("research", rewards.research);
  }
  if (rewards.balls) fill("balls", "balls", rewards.balls, STACK_MAX);
  let great = rewards.great || 0;
  if (rewards.ultra) {
    if (ultraUsable(p)) fill("ultra", "ultra", rewards.ultra, STACK_MAX);
    else great += rewards.ultra * 2;
  }
  if (great) fill("great", "great", great, STACK_MAX);
  if (rewards.master) fill("master", "master", rewards.master, STACK_MAX);
  // Tickets from rewards are never capped: they can take the pouch above its capacity (e.g. 12/10). Only the daily
  // refill and Mart purchases stop at the capacity, and neither ever lowers an over-capacity balance.
  if (rewards.tickets > 0) {
    p.tickets = (p.tickets || 0) + rewards.tickets;
    put("tickets", rewards.tickets);
  }
  for (const [id, n] of Object.entries(rewards.items || {})) {
    // A region's items are never given before that region is open.
    if (!itemAvailable(p, id)) continue;
    p.items ??= {};
    if (id === "shinycharm") {
      // Four charms exist (one per Pokédex and one for the Grand Champion); each reward is claimed once.
      const before = p.items[id] || 0;
      p.items[id] = Math.min(MAX_SHINY_CHARMS, before + n);
      if (p.items[id] > before) given.items = { ...(given.items || {}), [id]: p.items[id] - before };
      continue;
    }
    const room = Math.max(0, STACK_MAX - (p.items[id] || 0)),
      take = Math.min(n, room);
    p.items[id] = (p.items[id] || 0) + take;
    if (take) given.items = { ...(given.items || {}), [id]: (given.items?.[id] || 0) + take };
    back += creditOverflow(p, id, n - take);
  }
  // The Grand Champion's eggs: always hatch shiny (they do not say so until they hatch).
  if (rewards.shinyEggs) {
    let made = 0;
    for (let i = 0; i < rewards.shinyEggs.n; i++) {
      const egg = rewardEgg(p, rewards.shinyEggs.tier);
      if (egg) {
        egg.guaranteedShiny = true;
        made++;
      }
    }
    if (made) given.shinyEggs = { tier: rewards.shinyEggs.tier, n: made };
  }
  // The Shiny Incubator: one extra incubator that always hatches a shiny, but takes twice as long.
  if (rewards.shinyIncubator) {
    ensureEggState(p).shinyIncubator = true;
    given.shinyIncubator = true;
  }
  // The Grand Champion's Shiny Charm, on top of the ones from the Pokédexes.
  if (rewards.extraCharm) {
    p.items ??= {};
    const before = p.items.shinycharm || 0;
    p.items.shinycharm = Math.min(MAX_SHINY_CHARMS, before + 1);
    if (p.items.shinycharm > before) given.items = { ...(given.items || {}), shinycharm: 1 };
  }
  if (rewards.egg) {
    // There is no limit on eggs, so nothing overflows.
    if (rewardEgg(p, rewards.egg)) given.egg = rewards.egg;
  }
  // Oak's egg studies: a permanent step up in egg rarity, and incubator grades (1 Silver, 2 Gold).
  if (rewards.eggLuck) {
    const state = ensureEggState(p);
    state.luck = Math.max(state.luck || 0, rewards.eggLuck);
    given.eggLuck = rewards.eggLuck;
  }
  if (rewards.incubator) {
    const state = ensureEggState(p);
    state.incubator = Math.max(state.incubator || 0, rewards.incubator);
    given.incubator = rewards.incubator;
  }
  if (back) put("money", back);
  return given;
}
