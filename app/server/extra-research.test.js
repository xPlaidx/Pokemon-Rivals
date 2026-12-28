import test from "node:test";
import assert from "node:assert/strict";
import { POOL, ensureResearch, questGoals, recordResearch, claimResearch, chainViews, demandingWeeklyGoal } from "../shared/research-quests.js";
import { trainerThreshold } from "../shared/trainer-progress.js";
import { bump, counters, noteBall, ballsUsed } from "../shared/research-extra.js";
import { recordItemUse } from "../shared/item-usage.js";
import { EXTRA_CHAINS } from "../shared/extra-journal.js";

const monday = Date.parse("2026-11-02T12:00:00Z");
const player = (lvl = 30, extra = {}) => ({
  name: "Extra",
  trainerId: "extra-1",
  party: [{ id: "a", species: "Bulbasaur", level: 5, xp: 0 }],
  teamIds: ["a"],
  tickets: 5, balls: 5, great: 0, research: 0, candies: 0,
  trainer: { xp: trainerThreshold(lvl), sources: {}, areas: [], monLevels: {} },
  ...extra,
});
const forcePick = (p, period, ids, now = monday) => {
  const q = ensureResearch(p, now);
  q[period].picks = ids;
  return questGoals(p, period, now);
};

test("every new daily and weekly goal builds for any trainer without errors", () => {
  for (const lvl of [1, 10, 30, 60, 150]) {
    for (const period of ["daily", "weekly"]) {
      const p = player(lvl, { simulated: true });
      const goals = forcePick(p, period, POOL[period].map((g) => g.id));
      assert.equal(goals.length, POOL[period].length);
      for (const g of goals) {
        assert.ok(g.title && g.text && g.target >= 1 && g.value >= 0, `${period} ${g.id}`);
        assert.equal(typeof g.textFor, "undefined");
      }
    }
  }
});

test("weekly goals that count things are tripled and their text says the final target", () => {
  const p = player(30);
  const goals = forcePick(p, "weekly", ["typetour", "dualweek", "eggweek", "shinywatch"]);
  const by = Object.fromEntries(goals.map((g) => [g.id, g]));
  assert.equal(by.typetour.target, 6);
  assert.match(by.typetour.text, /6 different types/);
  assert.equal(by.dualweek.target, 6);
  assert.equal(by.eggweek.target, 3);
  assert.equal(by.shinywatch.target, 1); // one shiny a week is already a rare week
  assert.equal(demandingWeeklyGoal({ id: "x", target: 2, fixed: true, text: "t" }, {}, 1).target, 2);
});

test("recordResearch fills the new counters from a catch", () => {
  const p = player(30);
  recordResearch(p, { kind: "catch", species: "Charizard", level: 36, area: "route-1", expeditionId: "e1", active: true, shiny: true, ball: "great", held: true }, monday);
  const day = counters(p, "daily", monday), life = counters(p, "life", monday);
  assert.equal(day.dual, 1);
  assert.equal(day.fresh, 1);
  assert.equal(day.catch30, 1);
  assert.equal(life.shinies, 1);
  assert.equal(life.heldCatches, 1);
  assert.ok(ballsUsed(p) === 1);
  // the same species again is not fresh
  recordResearch(p, { kind: "catch", species: "Charizard", level: 36, area: "route-1", expeditionId: "e2", active: true }, monday);
  assert.equal(counters(p, "daily", monday).fresh, 1);
  assert.equal(counters(p, "daily", monday).dual, 2);
});

test("daily and weekly counters reset with their period but the lifetime counter keeps going", () => {
  const p = player(30);
  bump(p, "evolved", 2, monday);
  assert.equal(counters(p, "daily", monday).evolved, 2);
  assert.equal(counters(p, "daily", monday + 86400000).evolved || 0, 0);
  assert.equal(counters(p, "weekly", monday + 86400000).evolved, 2);
  assert.equal(counters(p, "weekly", monday + 8 * 86400000).evolved || 0, 0);
  assert.equal(counters(p, "life").evolved, 2);
});

test("a daily goal can be finished and claimed from the new counters", () => {
  const p = player(30);
  forcePick(p, "daily", ["dualcatch"]);
  recordResearch(p, { kind: "catch", species: "Pidgey", level: 3, area: "route-1", expeditionId: "e1", active: true }, monday);
  const q = ensureResearch(p, monday);
  const goal = questGoals(p, "daily", monday).find((g) => g.id === "dualcatch");
  assert.ok(goal.value >= 1);
  const given = claimResearch(p, { period: "daily", key: q.daily.key, id: "dualcatch" }, monday);
  assert.ok(given);
});

test("training items and berries are counted when used", () => {
  const p = player(30);
  recordItemUse(p, "protein", 2);
  recordItemUse(p, "oranberry");
  recordItemUse(p, "potion");
  assert.equal(counters(p, "life").training, 2);
  assert.equal(counters(p, "life").berries, 1);
});

test("new chains read their values and open their steps", () => {
  const p = player(60, { simulated: true });
  p.party = [
    { id: "a", species: "Bulbasaur", level: 60, nature: "Adamant", ivs: { hp: 31, atk: 31, def: 31, spa: 31, spd: 31, spe: 31 }, evs: { hp: 252, atk: 252 }, friendship: 255 },
    { id: "b", species: "Pikachu", level: 60, nature: "Timid", ivs: {}, evs: {} },
  ];
  p.pokedex = { seen: [], caught: ["bulbasaur", "venusaur", "charmander"] };
  p.itemUsage = { oranberry: 20, sitrusberry: 10, potion: 99 };
  p.quests = { totals: { byType: { Grass: 60, Fire: 10 }, defeatByType: { Water: 120, Fire: 5 } }, caughtLegends: [] };
  p.tower = { bp: 0, best: 15, symbols: {} };
  bump(p, "hyper", 3);
  bump(p, "rematches", 5);
  noteBall(p, "basic"); noteBall(p, "great"); noteBall(p, "great");
  const views = Object.fromEntries(chainViews(p, monday).map((v) => [v.id, v]));
  assert.equal(views.xnatures.value, 2);
  assert.equal(views.xflawless.value, 1);
  assert.equal(views.xfriendship.value, 1);
  assert.equal(views.xevtrain.value, 1);
  assert.equal(views.xstarters.value, 3);
  assert.equal(views.xberries.value, 30);
  assert.equal(views.xbattlestudy.value, 120);
  assert.equal(views.xtypemaster.value, 1);
  assert.equal(views.xtowerrecord.value, 15);
  assert.equal(views.xhyper.value, 3);
  assert.equal(views.xgauntlet.value, 5);
  assert.equal(views.xballs.value, 2);
  assert.ok(views.xgauntlet.ready);
  assert.equal(EXTRA_CHAINS.every((c) => c.steps.every((s, i, a) => !i || s.target > a[i - 1].target)), true);
});

import { PROJECTS, projectLock } from "../shared/items.js";
import { MART, buyItem, sellItem, martLock, sellPrice } from "../shared/mart.js";
import { registerDex } from "../shared/trainer-progress.js";
import { KANTO_DEX_IDS } from "../shared/kanto-dex.js";

const shopper = (over = {}) => ({
  name: "Shop",
  party: [{ id: "a", species: "Bulbasaur", level: 5, xp: 0 }],
  teamIds: ["a"],
  tickets: 0, balls: 0, great: 0, research: 100000, money: 1000000,
  items: {}, badges: ["a", "b", "c", "d", "e", "f", "g", "h"],
  pokedex: { caught: [...KANTO_DEX_IDS].slice(0, 150), seen: [] },
  trainer: { xp: trainerThreshold(50), sources: {} },
  ...over,
});
const fund = (p, ...ids) => {
  p.oak = { projects: {}, trades: {} };
  for (const id of ids) p.oak.projects[id] = PROJECTS.find((g) => g.id === id).cost;
};

test("the three new Oak projects stock berries, revival items and the Destiny Knot only once finished", () => {
  for (const id of ["orchard", "revival", "knot"]) assert.ok(PROJECTS.some((g) => g.id === id), id);
  const p = shopper();
  assert.match(martLock(p, "maxrevive") || "", /Revival ward|Oak/);
  assert.equal(MART.rarecandy, undefined, "Rare Candy stays a reward only");
  assert.throws(() => buyItem(p, "sitrusberry", 1), /./);
  fund(p, "supplies", "fieldkit", "orchard", "revival", "daycare", "daycare2", "knot");
  assert.equal(projectLock(p, PROJECTS.find((g) => g.id === "knot")), null);
  buyItem(p, "sitrusberry", 2);
  buyItem(p, "maxrevive", 1);
  buyItem(p, "destinyknot", 1);
  assert.equal(p.items.sitrusberry, 2 + 3); // plus the project bonus
  assert.throws(() => buyItem(p, "sacredash", 2), /limit|week|more/i);
  assert.throws(() => buyItem(p, "destinyknot", 1), /limit|week|more/i);
});

test("items the Mart now stocks still sell back at their old worth, so buying and selling gains nothing", () => {
  const p = shopper({ money: 0 });
  const before = p.money;
  p.items.maxrevive = 1;
  sellItem(p, "maxrevive", 1);
  assert.equal(p.money - before, 2000);
  // The buying price is always above the selling price, whatever the item.
  for (const id of ["maxrevive", "revivalherb", "maxelixir", "sacredash", "oranberry", "sitrusberry", "lumberry", "leppaberry", "destinyknot"]) assert.ok(MART[id].price > sellPrice(id), id);
});

test("registering a new Pokémon counts a sighting and a Pokédex entry", () => {
  const p = shopper({ pokedex: { caught: [], seen: [] } });
  registerDex(p, "Bulbasaur", false);
  assert.equal(counters(p, "life").sightings, 1);
  assert.equal(counters(p, "life").newdex || 0, 0);
  registerDex(p, "Bulbasaur", true);
  assert.equal(counters(p, "life").sightings, 1);
  assert.equal(counters(p, "life").newdex, 1);
});
