import test from "node:test";
import assert from "node:assert/strict";
import { gain } from "../shared/economy.js";
import { isFaintedNow, RECOVERY_MS } from "../shared/condition.js";

const mon = (id, cond) => ({ id, species: "Pikachu", level: 10, xp: 0, ...(cond ? { cond } : {}) });

test("a fainted party Pokémon does not count as fainted once it has recovered, and earns no EXP while down", () => {
  const now = Date.now();
  const down = mon("a", { hp: 0, maxhp: 30, pp: {}, at: now });
  const healed = mon("b", { hp: 0, maxhp: 30, pp: {}, at: now - RECOVERY_MS - 1000 });
  const fine = mon("c");
  assert.equal(isFaintedNow(down, now), true);
  assert.equal(isFaintedNow(healed, now), false);
  assert.equal(isFaintedNow(fine, now), false);
  const p = { party: [down, healed, fine], teamIds: ["a", "b", "c"] };
  gain(p, 200);
  assert.equal(down.level === 10 && down.xp === 0, true, "the fainted Pokémon gained nothing");
  assert.ok(fine.level > 10 || fine.xp > 0, "a healthy one did");
});
