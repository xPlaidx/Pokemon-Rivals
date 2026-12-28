import { experienceNeeded } from "../shared/pokemon-growth.js";
import { test } from "node:test";
import assert from "node:assert/strict";
import { refresh, gain, catchChance } from "./game.js";
test("daily bank caps at ten", () =>
  assert.equal(refresh({ day: "2020-01-01", tickets: 7 }).tickets, 10));
test("party XP respects level cap", () => {
  const p = {
    party: [
      { species: "Rattata", level: 99, xp: 0, growthVersion: 1 },
      { species: "Rattata", level: 5, xp: 0 },
    ],
    trainerBattles: { rival: { done: ["champion"] } },
  };
  const needed = experienceNeeded(p.party[0]);
  gain(p, needed + 25);
  assert.equal(p.party[0].level, 100);
  assert.equal(p.party[0].xp, 0);
  assert.ok(p.party[1].level > 5);
});
test("shiny chance doubles without guaranteed capture", () => {
  const wild = { hp: 30, maxhp: 30 };
  const basic = catchChance("Pikachu", wild, "basic");
  assert.equal(catchChance("Pikachu", wild, "basic", true), 2 * basic);
  assert.ok(catchChance("Pikachu", wild, "great") > basic);
  assert.ok(
    catchChance("Pikachu", { ...wild, hp: 1, status: "slp" }, "basic") > basic,
  );
  assert.equal(
    catchChance("Pidgey", { ...wild, hp: 1, status: "slp" }, "ultra"),
    1,
  );
});
test("collection members outside the active party do not gain expedition XP", () => {
  const p = {
    teamIds: ["active"],
    party: [
      { id: "active", species: "Rattata", level: 5, xp: 0 },
      { id: "bench", level: 8, xp: 10 },
    ],
  };
  gain(p, 25);
  assert.equal(p.party[0].xp, 25);
  assert.equal(p.party[1].xp, 10);
});
