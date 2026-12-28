import test from "node:test";
import assert from "node:assert/strict";
import { shinyChanceFor, rollShiny, SHINY_CEILING } from "../shared/trainer-actions.js";
import { safariShinyChance } from "../shared/safari.js";
import { legendaryShinyChance } from "../shared/research-quests.js";
test("approved shiny odds matrix: every chain and charm count remains proportional", () => {
  for (let count = 0; count <= 60; count++) {
    for (let charms = 0; charms <= 4; charms++) {
      const p = { huntTarget: "Pikachu", huntChain: {species: "Pikachu", count}, items: {shinycharm: charms} };
      const chance = shinyChanceFor(p, "Pikachu");
      const expected = Math.min(0.04, 2 ** charms / (8192 - 194.8 * Math.min(count, 40)));
      assert.ok(Math.abs(chance - expected) < 1e-12, `chain ${count}, charms ${charms}`);
      assert.equal(chance <= SHINY_CEILING, true);
      assert.equal(shinyChanceFor(p, "Geodude"), 2 ** charms / 8192);
      assert.equal(safariShinyChance(p), 2 ** charms / 8192);
      assert.equal(legendaryShinyChance(p, "zapdos"), 2 ** charms / 8192);
      if (count < 40) assert.ok(chance < 0.04);
    }
  }
  for (let charms = 0; charms <= 4; charms++) {
    const p = {huntTarget: "Pikachu", huntChain: {species: "Pikachu", count: 40}, items: {shinycharm: charms}};
    const chance = shinyChanceFor(p, "Pikachu");
    assert.equal(chance, 2 ** charms / 400);
    assert.equal(rollShiny(chance, limit => { assert.equal(limit, 4000 / 2 ** charms); return 9; }), true);
    assert.equal(rollShiny(chance, () => 10), false);
  }
});
