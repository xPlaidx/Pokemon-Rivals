import test from "node:test";
import assert from "node:assert/strict";
import { addEgg, eggStatus, incubateEgg, TIERS } from "../shared/eggs.js";
import { leaveFrontier, settleFrontierResult } from "../shared/frontier-facilities.js";
import { recordResearch } from "../shared/research-quests.js";

const now = Date.UTC(2026, 11, 17, 15);
const facilities = ["tower", "factory", "hall"];
function fixture() {
  const p = {
    name: "FrontierHatchQA", party: [], box: [], badges: [],
    tower: {
      run: { wins: 0, team: [] },
      factory: { run: { wins: 0, opp: { trainer: 0, mons: [] } } },
      hall: { run: { wins: 0, ranks: {}, cur: { type: "Water", mon: { set: 1 } } } },
    },
  };
  const active = addEgg(p, { species: "Pidgey", tier: "common", now });
  const spare = addEgg(p, { species: "Rattata", tier: "common", now });
  incubateEgg(p, active.id, now);
  return { p, active, spare };
}

const entry = (facility, won, ended = true, kind = "tower") => ({
  kind, facility, battle: {
    ended,
    p2: { pokemon: Array.from({ length: facility === "hall" ? 1 : 3 }, (_, i) => ({ fainted: won || i === 0 && facility !== "hall" })) },
  },
});

for (const facility of facilities) {
  for (const won of [true, false]) {
    test(`${facility} ${won ? "win" : "loss"} gives one wild catch worth of progress once, only to incubating eggs`, () => {
      const { p, active, spare } = fixture();
      const before = eggStatus(active, now);
      const battle = entry(facility, won);
      assert.equal(settleFrontierResult(p, battle, now), true);
      assert.equal(Boolean(battle.result.tower.won), won);
      assert.equal(active.winsDone, 1);
      assert.equal(spare.winsDone, 0);
      const wild = fixture();
      recordResearch(wild.p, { kind: "defeat", species: "Rattata", level: 3, area: "route-1", active: true }, now);
      const after = eggStatus(active, now);
      assert.ok(after.progress > before.progress);
      assert.equal(after.winMs, eggStatus(wild.active, now).winMs);
      assert.equal(settleFrontierResult(p, battle, now), false);
      assert.equal(active.winsDone, 1);
    });
  }

  test(`${facility} gives no credit for a partial battle, leaving early, or a stale result`, () => {
    const { p, active } = fixture();
    assert.equal(settleFrontierResult(p, entry(facility, false, false), now), false);
    leaveFrontier(p, facility, now);
    settleFrontierResult(p, entry(facility, true), now);
    assert.equal(active.winsDone, 0);
  });
}

test("ordinary trainer battles are unchanged and Frontier credit stays capped", () => {
  const { p, active } = fixture();
  assert.equal(settleFrontierResult(p, entry("tower", true, true, "trainer"), now), false);
  assert.equal(active.winsDone, 0);
  active.winsDone = TIERS.common.winsToHatch;
  settleFrontierResult(p, entry("tower", true), now);
  assert.equal(active.winsDone, TIERS.common.winsToHatch);
});
