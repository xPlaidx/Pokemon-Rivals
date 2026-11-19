import { test } from "node:test";
import assert from "node:assert/strict";
import { createGuestClient, GUEST_KEY } from "../src/guest.js";
import { battleEnvironment } from "../shared/battle-environment.js";
import { awardExpeditionBonus } from "../shared/wild-result.js";
const memory = () => {
  const map = new Map();
  return {
    getItem: (k) => map.get(k) || null,
    setItem: (k, v) => map.set(k, v),
    removeItem: (k) => map.delete(k),
  };
};
test("running away gives no entry or flee XP, research, supplies, items or candy, including after resume", () => {
  const storage = memory(),
    c = createGuestClient(storage);
  c.start("Bulbasaur");
  const before = c.api("me");
  const e = c.api("expedition", { region: "route-1" });
  assert.equal(e.player.party[0].xp, before.party[0].xp);
  assert.equal(e.player.great, before.great);
  assert.equal(e.player.tickets, before.tickets); // active play is free
  assert.ok(e.player.encounter.expeditionBonusPending);
  const resumed = createGuestClient(storage);
  const after = resumed.api("flee", {});
  for (const key of ["research", "balls", "great", "candies"])
    assert.equal(after[key], before[key], key);
  assert.deepEqual(after.items, before.items);
  assert.deepEqual(
    after.party.map((c) => [c.id, c.level, c.xp, c.evs]),
    before.party.map((c) => [c.id, c.level, c.xp, c.evs]),
  );
  assert.equal(after.trainer.xp, before.trainer.xp);
  assert.equal(after.encounter, null);
});
test("the expedition bonus settles once (no flat EXP any more) and legacy encounters do not receive it twice", () => {
  const p = {
    party: [{ id: "a", species: "Bulbasaur", level: 5, xp: 0 }],
    teamIds: ["a"],
    great: 0,
    encounter: { expeditionBonusPending: true },
  };
  awardExpeditionBonus(p, () => 0);
  assert.equal(p.party[0].xp, 0);
  assert.equal(p.great, 1);
  awardExpeditionBonus(p, () => 0);
  assert.equal(p.party[0].xp, 0);
  assert.equal(p.great, 1);
});
test("rods and Surf choose water; land locations use corresponding original environments", () => {
  for (const method of ["old-rod", "good-rod", "super-rod", "surf"])
    assert.equal(
      battleEnvironment({ area: "forest", method }).background,
      "water",
    );
  assert.equal(
    battleEnvironment({ area: "cave", method: "land" }).background,
    "cave",
  );
  assert.equal(
    battleEnvironment({ area: "power-plant", method: "land" }).background,
    "building",
  );
  assert.equal(
    battleEnvironment({ area: "forest", method: "land" }).background,
    "tall-grass",
  );
  assert.equal(
    battleEnvironment({ area: "route-3", method: "land" }).background,
    "rock",
  );
});
