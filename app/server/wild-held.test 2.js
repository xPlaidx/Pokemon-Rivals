import test from "node:test";
import assert from "node:assert/strict";
import { rollWildHeld, wildHeldTable } from "../shared/wild-held.js";

const fixed = (n) => () => n;
test("Pikachu carries an Oran Berry about half the time and a Light Ball 5% of the time (Emerald)", () => {
  assert.deepEqual(wildHeldTable("Pikachu"), [{ item: "oranberry", chance: 50 }, { item: "lightball", chance: 5 }]);
  assert.equal(rollWildHeld("Pikachu", fixed(44)), null);
  assert.equal(rollWildHeld("Pikachu", fixed(45)), "oranberry");
  assert.equal(rollWildHeld("Pikachu", fixed(94)), "oranberry");
  assert.equal(rollWildHeld("Pikachu", fixed(95)), "lightball");
});
test("a species whose two slots hold one item always carries it", () => {
  assert.equal(rollWildHeld("Snorlax", fixed(0)), "leftovers");
});
test("species with nothing listed hold nothing", () => {
  assert.equal(rollWildHeld("Rattata", fixed(99)) === null || wildHeldTable("Rattata").length > 0, true);
  assert.equal(rollWildHeld("MissingNo", fixed(99)), null);
});

test("every item a wild Pokémon can carry exists in the game, so nothing from the Emerald table is skipped", async () => {
  const { ITEMS } = await import("../shared/items.js");
  const table = (await import("../shared/data/wild-held-items.json", { with: { type: "json" } })).default;
  const stones = { moonstone: "moon_stone", sunstone: "sun_stone" };
  const missing = new Set();
  for (const slots of Object.values(table)) for (const [item] of slots) if (!ITEMS[stones[item] || item]) missing.add(item);
  assert.deepEqual([...missing], []);
});
