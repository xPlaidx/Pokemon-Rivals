import test from "node:test";
import assert from "node:assert/strict";
import { filterHeldItems } from "../src/held-item-filter.js";
import { ITEMS } from "../shared/items.js";

const held = Object.entries(ITEMS).filter(([, i]) => i.kind === "held");

test("held item search matches any part of the name, ignoring case and spacing", () => {
  assert.equal(filterHeldItems(held, "").length, held.length);
  assert.equal(filterHeldItems(held, "   ").length, held.length);
  const knot = filterHeldItems(held, "  DESTINY  knot ");
  assert.deepEqual(knot.map(([id]) => id), ["destinyknot"]);
  assert.ok(filterHeldItems(held, "stone").every(([, i]) => i.name.toLowerCase().includes("stone")));
  assert.deepEqual(filterHeldItems(held, "zzzz-no-such-item"), []);
  assert.equal(filterHeldItems(held, null).length, held.length);
});
