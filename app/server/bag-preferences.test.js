import { test } from "node:test";
import assert from "node:assert/strict";
import { bagOpeningCategory, readBagPreferences, writeBagPreferences } from "../src/bag-preferences.js";
import { rememberBagInventory, recentBagRank } from "../src/bag-recent.js";

const storage = () => {
  const map = new Map();
  return { getItem: (k) => map.get(k) ?? null, setItem: (k, v) => map.set(k, v) };
};
const trainer = { guest: true, trainerId: "guest-1" };

test("Bag filter and sort are independent, persisted and scoped; a shortcut does not replace the saved filter", () => {
  const store = storage();
  store.setItem("rivals.bagSort", "name");
  assert.deepEqual(readBagPreferences(trainer, store), { category: "All", sort: "name" });
  writeBagPreferences(trainer, { category: "Healing" }, store);
  writeBagPreferences(trainer, { sort: "recent" }, store);
  const prefs = readBagPreferences(trainer, store);
  assert.deepEqual(prefs, { category: "Healing", sort: "recent" });
  assert.equal(bagOpeningCategory("Battle", prefs.category), "Battle");
  assert.equal(bagOpeningCategory("All", prefs.category), "Healing");
  assert.equal(readBagPreferences({ ...trainer, simulated: true }, store).category, "All");
});

test("Recent tracks acquisitions, not baseline stock, spending, or released expedition reservations", () => {
  const store = storage();
  const snap = (fields) => rememberBagInventory({ ...trainer, ...fields }, store);
  assert.deepEqual(snap({ items: { potion: 2 }, ultra: 4 }), {});
  const first = snap({ items: { potion: 2, antidote: 1 }, ultra: 3, idleExpedition: { ultra: 1 } });
  const next = snap({ items: { potion: 3, antidote: 1 }, ultra: 4 });
  assert(recentBagRank(next, "potion") > recentBagRank(first, "antidote"));
  assert.equal(recentBagRank(next, "ultra"), 0);
  const spent = snap({ items: { potion: 1 }, ultra: 3 });
  assert.deepEqual(spent, next);
  assert.equal(recentBagRank(spent, "constructor"), 0);
  assert.deepEqual(rememberBagInventory({ trainerId: "another", items: { potion: 10 } }, store), {});
});
