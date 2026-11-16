import test from "node:test";
import assert from "node:assert/strict";
import {
  POOL,
  GOALS_PER_PERIOD,
  ensureResearch,
  questGoals,
  recordResearch,
  claimResearch,
} from "../shared/research-quests.js";
import { trainerThreshold } from "../shared/trainer-progress.js";

const day = (n) => Date.parse("2026-11-02T12:00:00Z") + n * 86400000;
const player = (lvl = 1, extra = {}) => ({
  name: "Pool",
  trainerId: "pool-1",
  party: [{ id: "a", species: "Bulbasaur", level: 5, xp: 0 }],
  teamIds: ["a"],
  tickets: 5,
  balls: 5,
  great: 0,
  research: 0,
  candies: 0,
  trainer: { xp: trainerThreshold(lvl), sources: {}, areas: [], monLevels: {} },
  ...extra,
});
const groupOf = (period, id) => POOL[period].find((g) => g.id === id).group;

test("each period shows 4 goals, one easy, never two on the same counter", () => {
  for (const lvl of [1, 8, 15, 30, 60]) {
    for (let d = 0; d < 20; d++) {
      const p = player(lvl);
      for (const period of ["daily", "weekly"]) {
        const picks = questGoals(p, period, day(d)).map((g) => g.id);
        assert.equal(picks.length, GOALS_PER_PERIOD, `${period} lv ${lvl} day ${d}`);
        assert.equal(new Set(picks.map((id) => groupOf(period, id))).size, picks.length, picks.join());
        assert.ok(picks.every((id) => POOL[period].find((g) => g.id === id).level <= lvl));
        assert.ok(picks.some((id) => POOL[period].find((g) => g.id === id).tier === "S") || period === "weekly" && lvl >= 1 && !POOL.weekly.some((g) => g.tier === "S" && g.level <= lvl), `${period} has an easy goal`);
      }
    }
  }
});

test("the set stays the same all day, varies across days, and avoids yesterday's set", () => {
  const p = player(20);
  const first = questGoals(p, "daily", day(0)).map((g) => g.id);
  assert.deepEqual(questGoals(p, "daily", day(0) + 5 * 3600000).map((g) => g.id), first);
  // Levelling up mid-day does not change the day's goals.
  p.trainer.xp = trainerThreshold(60);
  assert.deepEqual(questGoals(p, "daily", day(0) + 9 * 3600000).map((g) => g.id), first);
  const sets = new Set([first.join()]);
  let overlap = 0;
  let prev = first;
  for (let d = 1; d < 12; d++) {
    const next = questGoals(p, "daily", day(d)).map((g) => g.id);
    sets.add(next.join());
    overlap += next.filter((id) => prev.includes(id)).length;
    prev = next;
  }
  assert.ok(sets.size >= 8, "the day's set changes");
  assert.ok(overlap / 11 < 2, "yesterday's goals are mostly avoided");
});

test("different players can see different goals on the same day", () => {
  const a = questGoals(player(20, { trainerId: "a" }), "daily", day(3)).map((g) => g.id).join();
  const sets = new Set([a]);
  for (const id of ["b", "c", "d", "e", "f"]) sets.add(questGoals(player(20, { trainerId: id }), "daily", day(3)).map((g) => g.id).join());
  assert.ok(sets.size > 1);
});

test("catches and defeats feed the new counters", () => {
  const p = player(10);
  ensureResearch(p, day(0));
  const ev = (kind, species, level, area, active = true) =>
    recordResearch(p, { kind, species, level, area, active, expeditionId: `${kind}${species}${area}${active}` }, day(0));
  ev("catch", "Squirtle", 8, "route-1");
  ev("catch", "Bulbasaur", 8, "route-1", false);
  ev("defeat", "Rattata", 22, "route-1");
  const s = p.quests.daily.stats;
  assert.equal(s.byType.Water, 1);
  assert.equal(s.byType.Grass, 1);
  assert.equal(s.byType.Poison, 1);
  assert.deepEqual(s.species.sort(), ["Bulbasaur", "Squirtle"]);
  assert.equal(s.idleCatches, 1);
  assert.equal(s.defeatByType.Normal, 1);
  assert.equal(s.defeats20, 1);
  assert.ok(s.kinds.length >= 1);
  assert.equal(p.quests.weekly.stats.byType.Water, 1);
  assert.equal(p.quests.totals.idleCatches, 1);
});

test("type, collector and idle goals complete and claim from those counters", () => {
  const p = player(10);
  ensureResearch(p, day(0));
  p.quests.daily.picks = ["water", "defeat", "catch", "explore"];
  p.quests.weekly.picks = ["collector", "explore", "daily", "types"];
  recordResearch(p, { kind: "catch", species: "Squirtle", level: 8, area: "route-1", active: true, expeditionId: "w" }, day(0));
  const water = questGoals(p, "daily", day(0)).find((g) => g.id === "water");
  assert.equal(water.value, 1);
  claimResearch(p, { period: "daily", id: "water", key: p.quests.daily.key }, day(0));
  assert.ok(p.quests.daily.claimed.includes("water"));
  const collector = questGoals(p, "weekly", day(0)).find((g) => g.id === "collector");
  assert.equal(collector.value, 1);
  assert.throws(() => claimResearch(p, { period: "weekly", id: "collector", key: p.quests.weekly.key }, day(0)), /objectives/);
});

test("saves from before the pool get their counters and keep what they already claimed", () => {
  const p = player(10);
  p.quests = {
    totals: { catches: 3, defeats: 3, areas: [], types: [], dailyClaims: 0, advancedWins: 0 },
    daily: { key: "2026-11-02", stats: { catches: 1, defeats: 0, areas: [], types: [], dailyClaims: 0, advancedWins: 0 }, claimed: ["explore"] },
    weekly: { key: "2026-11-02", stats: { catches: 0, defeats: 0, areas: [], types: [], dailyClaims: 0, advancedWins: 0 }, claimed: [] },
    legends: {},
    caughtLegends: [],
  };
  ensureResearch(p, day(0));
  assert.deepEqual(p.quests.daily.stats.byType, {});
  assert.ok(p.quests.daily.picks.includes("explore"), "an already claimed goal stays in the list");
  assert.equal(questGoals(p, "daily", day(0)).length, GOALS_PER_PERIOD);
});

test("count goals grow with the trainer, others stay fixed", () => {
  const goal = (lvl, id) => {
    const p = player(lvl);
    ensureResearch(p, day(0));
    p.quests.daily.picks = ["catch", "defeat", "water", "normalfoe"];
    return questGoals(p, "daily", day(0)).find((g) => g.id === id);
  };
  const catchAt = (lvl) => goal(lvl, "catch").target;
  const defeatAt = (lvl) => goal(lvl, "defeat").target;
  assert.ok(catchAt(1) <= 2 && catchAt(50) === 5, "the most by Trainer Lv. 50 (Kanto's cap)");
  assert.ok(defeatAt(1) <= 3 && defeatAt(50) === 8);
  assert.ok(catchAt(41) >= catchAt(1) + 2 - 1);
  assert.equal(goal(1, "water").target, goal(100, "water").target);
  assert.equal(goal(1, "normalfoe").target, goal(100, "normalfoe").target);
});

test("rewards grow with level, balls become Great Balls from Lv. 30 and Rare Candy joins at Lv. 40", async () => {
  const { tunedRewards } = await import("../shared/research-quests.js");
  const small = { balls: 3, research: 15, xp: 10 };
  assert.deepEqual(tunedRewards(small, 1, "S"), small);
  const mid = tunedRewards(small, 31, "S");
  assert.equal(mid.balls, undefined);
  assert.equal(mid.great, 2);
  assert.equal(mid.research, 29); // 1.9x
  const high = tunedRewards({ great: 3, research: 50 }, 50, "L");
  assert.equal(high.research, 125); // 2.5x
  assert.equal(high.items.rarecandy, 2);
  assert.equal(tunedRewards({ great: 2, research: 25 }, 45, "M").items.rarecandy, 1);
  assert.equal(tunedRewards(small, 60, "S").items, undefined); // easy goals never pay candy
});

test("a tuned reward with Rare Candy is paid when the goal is claimed", () => {
  const p = player(50);
  ensureResearch(p, day(0));
  p.quests.daily.picks = ["level20", "catch", "defeat", "water"];
  p.quests.daily.stats.defeats20 = 1;
  const before = p.research, cash = p.money || 0;
  const goal = questGoals(p, "daily", day(0)).find((g) => g.id === "level20");
  assert.equal(goal.rewards.research, undefined, "a battle goal pays Pokédollars");
  claimResearch(p, { period: "daily", id: "level20", key: p.quests.daily.key }, day(0));
  assert.equal(p.research, before);
  assert.equal(p.money, cash + goal.rewards.money);
  assert.equal(p.items.rarecandy, 1);
});
