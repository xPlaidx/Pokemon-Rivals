import test from "node:test";
import assert from "node:assert/strict";
import { setup } from "./test-support/hoenn-journey.js";
import { GUEST_KEY, createGuestClient } from "../src/guest.js";
import {
  ensureResearch,
  questGoals,
  periodKeys,
  claimResearch,
} from "../shared/research-quests.js";
import { useGrowthItem, PROJECTS } from "../shared/items.js";
import { buyItem, martLock } from "../shared/mart.js";
import {
  unlockedMethods,
  fieldMethodUnlocks,
  trainerThreshold,
} from "../shared/trainer-progress.js";
import { areaFor } from "../shared/expeditions.js";
// These cover the Poké Mart sale of the EV tools; once the Tower is open they are Battle Tower prizes (see battle-tower.test.js).
process.env.RIVALS_TOWER_LIVE = "0";
const now = Date.UTC(2026, 10, 16, 12);
const player = () => JSON.parse(setup().store.getItem(GUEST_KEY)).player;
test("new weekly goals have triple targets, quadruple rewards, finite terrain counters, and frozen level", () => {
  const p = player();
  ensureResearch(p, now);
  p.quests.weekly.balanceVersion = 2; // Existing V2 weeks retain their published balance.
  p.quests.weekly.picks = ["explore", "daily", "types", "terrain"];
  let goals = questGoals(p, "weekly", now);
  assert.deepEqual(
    goals.map((g) => g.target),
    [24, 12, 12, 9],
  );
  const legacy = structuredClone(p);
  legacy.quests.weekly.balanceVersion = 1;
  const old = questGoals(legacy, "weekly", now);
  for (let i = 0; i < 3; i++) {
    assert.equal(goals[i].rewards.great, old[i].rewards.great * 4);
    assert.equal(goals[i].rewards.research, old[i].rewards.research * 4);
  }
  p.quests.weekly.stats.terrainClears = {
    route: 30,
    settlement: 2,
    landmark: 1,
  };
  assert.equal(questGoals(p, "weekly", now)[3].value, 6);
  p.trainer.xp = trainerThreshold(1);
  assert.deepEqual(
    questGoals(p, "weekly", now).map((g) => g.target),
    goals.map((g) => g.target),
  );
});
test("active legacy weeks keep progress, requirements and rewards; next Monday adopts new rules", () => {
  const p = player();
  ensureResearch(p, now);
  delete p.quests.weekly.balanceVersion;
  p.quests.weekly.picks = ["explore"];
  p.quests.weekly.stats.areas = ["one", "two"];
  const before = questGoals(p, "weekly", now)[0];
  assert.equal(before.target, 8);
  ensureResearch(p, now + 1000);
  const after = questGoals(p, "weekly", now + 1000)[0];
  assert.deepEqual(after, before);
  assert.equal(after.value, 2);
  ensureResearch(p, now + 7 * 86400000);
  assert.equal(p.quests.weekly.balanceVersion, 3);
  assert.equal(p.quests.weekly.stats.areas.length, 0);
});
test("new weekly claims are once-only and pay the richer published rewards", () => {
  const p = player();
  ensureResearch(p, now);
  p.quests.weekly.picks = ["explore"];
  const g = questGoals(p, "weekly", now)[0];
  p.quests.weekly.stats.areas = Array.from(
    { length: g.target },
    (_, i) => `area${i}`,
  );
  const great = p.great || 0;
  claimResearch(
    p,
    { period: "weekly", id: "explore", key: periodKeys(now).week },
    now,
  );
  assert.equal(p.great, great + g.rewards.great);
  assert.throws(
    () =>
      claimResearch(
        p,
        { period: "weekly", id: "explore", key: periodKeys(now).week },
        now,
      ),
    /already/,
  );
});
test("EV Reset Band costs 3000 and shares Punching Bag unlock", () => {
  const p = player();
  p.money = 99999;
  p.oak = { projects: {} };
  assert.ok(martLock(p, "evresetband"));
  p.simulated = true;
  p.oak.projects.evreset = 4000;
  p.oak.projects.vitamins = PROJECTS.find((g) => g.id === "vitamins").cost;
  p.items = {};
  assert.equal(martLock(p, "evresetband"), null);
  const result = buyItem(p, "evresetband", 1);
  assert.equal(result.cost, 3000);
  assert.equal(p.items.evresetband, 1);
});
test("band clears only the chosen EV stat, validates atomically, and clamps HP without reviving", () => {
  const p = player(),
    c = p.party[0];
  p.items.evresetband = 3;
  c.evs = { hp: 200, atk: 100, def: 60, spa: 20, spd: 10, spe: 10 };
  c.cond = { hp: 0, maxhp: 999, at: now, pp: { psychic: 2 } };
  const original = structuredClone(c);
  useGrowthItem(p, c.id, "evresetband", 1, "atk");
  assert.deepEqual(c.evs, { ...original.evs, atk: 0 });
  assert.equal(c.cond.maxhp, 999);
  assert.equal(p.items.evresetband, 2);
  assert.throws(() => useGrowthItem(p, c.id, "evresetband", 1, "atk"));
  assert.equal(p.items.evresetband, 2);
  useGrowthItem(p, c.id, "evresetband", 1, "hp");
  assert.equal(c.cond.hp, 0);
  assert.ok(c.cond.maxhp < 999);
  assert.deepEqual(c.cond.pp, original.cond.pp);
  assert.equal(c.nature, original.nature);
  p.idleExpedition = { team: [c] };
  assert.throws(() => useGrowthItem(p, c.id, "evresetband", 1, "def"));
  assert.equal(p.items.evresetband, 1);
});
test("usable rods require level and earned quest; legacy account selectors use old server thresholds", () => {
  const p = player(),
    area = areaFor("vermilion-city");
  p.areaQuests = { version: 2, legacyRods: [], claimed: {} };
  p.trainer.xp = trainerThreshold(12);
  assert.ok(!unlockedMethods(area, p).includes("good-rod"));
  p.areaQuests.claimed["vermilion-fisherman"] = { at: now };
  assert.ok(unlockedMethods(area, p).includes("good-rod"));
  assert.ok(!unlockedMethods(area, p, true).includes("good-rod"));
  p.fieldMethods = fieldMethodUnlocks(p);
  assert.ok(unlockedMethods(area, p, true).includes("good-rod"));
  p.fieldMethods.kanto = [];
  assert.deepEqual(unlockedMethods(area, p, true), []);
});
test("Guest single-stat reset persists across reload and never spends on invalid stat", async () => {
  const { store } = setup(),
    d = JSON.parse(store.getItem(GUEST_KEY));
  d.player.items.evresetband = 2;
  d.player.party[0].evs = { hp: 100, atk: 100 };
  store.setItem(GUEST_KEY, JSON.stringify(d));
  let client = createGuestClient(store);
  await assert.rejects(async () =>
    client.api("items/candy", {
      id: "qa-0",
      item: "evresetband",
      stat: "bogus",
    }),
  );
  await client.api("items/candy", {
    id: "qa-0",
    item: "evresetband",
    stat: "atk",
  });
  client = createGuestClient(store);
  const p = await client.api("me");
  assert.equal(p.party[0].evs.hp, 100);
  assert.equal(p.party[0].evs.atk, 0);
  assert.equal(p.items.evresetband, 1);
});
