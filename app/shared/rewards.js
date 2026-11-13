// One place that pays rewards (quests, chains, Oak's requests, projects, badges).
// Rare things (Ultra Balls, Master Balls, tickets, Rare Candy, revives) go through
// here so the rules are the same everywhere:
// - Ultra Balls only work once Oak's Ultra Ball research is done, so until then
//   they arrive as two Great Balls each instead of sitting unusable.
// - Tickets never go above the 10 you can hold; every other stack stops at 99.
// - Whatever does not fit is not lost: it is paid back as research points at the
//   Supply Exchange price of that item.
import { projectReady, EXCHANGES } from "./items.js";
import { rewardEgg, ensureEggState } from "./eggs.js";

export const ultraUsable = (p) => !!p.simulated || projectReady(p, "ultra");
// Supply Exchange price of one unit; items that are never sold use a fixed value.
const UNSOLD_VALUE = {
  master: 30000,
  maxrevive: 250,
  revivalherb: 250,
  sacredash: 300,
  maxelixir: 200,
  shinycharm: 0,
};
const KEYS = { balls: "basic", great: "great", ultra: "ultra", master: "master", tickets: "ticket" };
export function overflowValue(key) {
  const id = KEYS[key] || key;
  return EXCHANGES[id]?.cost ?? UNSOLD_VALUE[id] ?? 100;
}
// Pays `n` research for units that did not fit; returns the points.
export function creditOverflow(p, key, n) {
  const points = Math.max(0, Math.floor(n)) * overflowValue(key);
  if (points > 0) p.research = (p.research || 0) + points;
  return points;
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
  if (rewards.research) {
    p.research = (p.research || 0) + rewards.research;
    put("research", rewards.research);
  }
  if (rewards.balls) fill("balls", "balls", rewards.balls, 99);
  let great = rewards.great || 0;
  if (rewards.ultra) {
    if (ultraUsable(p)) fill("ultra", "ultra", rewards.ultra, 99);
    else great += rewards.ultra * 2;
  }
  if (great) fill("great", "great", great, 99);
  if (rewards.master) fill("master", "master", rewards.master, 99);
  if (rewards.tickets) fill("tickets", "tickets", rewards.tickets, 10);
  for (const [id, n] of Object.entries(rewards.items || {})) {
    p.items ??= {};
    if (id === "shinycharm") {
      p.items[id] = 1; // a charm is only ever held once
      continue;
    }
    const room = Math.max(0, 99 - (p.items[id] || 0)),
      take = Math.min(n, room);
    p.items[id] = (p.items[id] || 0) + take;
    if (take) given.items = { ...(given.items || {}), [id]: (given.items?.[id] || 0) + take };
    back += creditOverflow(p, id, n - take);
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
  if (back) put("research", back);
  return given;
}
