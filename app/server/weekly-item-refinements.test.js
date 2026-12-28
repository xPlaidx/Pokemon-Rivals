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
test("Guest archive is one-time, retains credit at the wallet cap, and never resets EVs", async () => {
  const {store}=setup(), d=JSON.parse(store.getItem(GUEST_KEY));
  d.player.simulated=false;
  d.player.money=999899;
  Object.assign(d.player.items,{evresetband:2,punchingbag:1});
  d.player.party[0].evs={hp:100,atk:100};
  store.setItem(GUEST_KEY,JSON.stringify(d));
  const p=await createGuestClient(store).api("me");
  assert.equal(p.money,999999);
  assert.equal(p.items.evresetband,undefined);
  assert.equal(p.items.punchingbag,undefined);
  assert.equal(p.retiredEVResetCredit,12900);
  const raw=JSON.parse(store.getItem(GUEST_KEY));
  assert.equal(raw.player.retiredEVResetCredit,12900);
  raw.player.money=0;
  store.setItem(GUEST_KEY,JSON.stringify(raw));
  for (let i=0;i<2;i++) {
    const next=await createGuestClient(store).api("me");
    assert.equal(next.money,12900);
    assert.equal(next.retiredEVResetCredit,undefined);
    assert.equal(next.party[0].evs.atk,100);
    assert.equal(next.party[0].evs.hp,100);
  }
});
