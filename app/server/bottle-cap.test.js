import test from "node:test";
import assert from "node:assert/strict";
import { martLock, buyItem } from "../shared/mart.js";
import { ensureItems, useGrowthItem } from "../shared/items.js";

const mon = (extra = {}) => ({ id: "a", species: "Pikachu", level: 50, xp: 0, ivs: { hp: 10, atk: 31, def: 5, spa: 31, spd: 31, spe: 31 }, evs: {}, ...extra });
const player = (extra = {}) => ({ name: "T", items: {}, party: [mon()], teamIds: ["a"], regionsOpen: [], money: 100000, badges: [], pokedex: { seen: [], caught: [] }, ...extra });

test("Silver and Gold Bottle Caps are sold only to a Kanto Champion at Trainer Lv. 50", () => {
  const p = player();
  assert.match(martLock(p, "bottlecap"), /Kanto Champion/);
  const champion = player({ trainerBattles: { rival: { done: ["champion-kanto"] } } });
  assert.notEqual(martLock(champion, "bottlecap"), null);
  assert.equal(martLock(player({ simulated: true }), "bottlecap"), null);
});
test("a Bottle Cap sets one stat's IV to 31 and is used up", () => {
  const p = player({ items: { bottlecap: 2 } });
  ensureItems(p);
  useGrowthItem(p, "a", "bottlecap", 1, "def");
  assert.equal(p.party[0].ivs.def, 31);
  assert.equal(p.party[0].ivs.hp, 10, "other IVs are unchanged");
  assert.equal(p.items.bottlecap, 1);
  assert.throws(() => useGrowthItem(p, "a", "bottlecap", 1, "atk"), /already 31/);
  assert.throws(() => useGrowthItem(p, "a", "bottlecap", 1, null), /Choose one stat/);
});

test("hyper training needs a Pokémon of Lv. 50 or higher, and the Gold Bottle Cap perfects every IV", () => {
  const p = player({ items: { bottlecap: 1, goldbottlecap: 1 } });
  ensureItems(p);
  p.party[0].level = 49;
  assert.throws(() => useGrowthItem(p, "a", "bottlecap", 1, "def"), /Lv\. 50/);
  p.party[0].level = 49;
  assert.throws(() => useGrowthItem(p, "a", "goldbottlecap", 1), /Lv\. 50/);
  p.party[0].level = 50;
  useGrowthItem(p, "a", "goldbottlecap", 1);
  assert.deepEqual(Object.values(p.party[0].ivs), [31, 31, 31, 31, 31, 31]);
  assert.equal(p.items.goldbottlecap, 0);
  assert.throws(() => useGrowthItem(p, "a", "bottlecap", 1, "hp"), /already 31/);
});

import { NATURE_NAMES } from "../shared/natures.js";
test("a Nature Mint changes the Nature to the chosen one, once per mint, and is locked behind the Johto Champion at Lv. 60", () => {
  const p = player({ items: { naturemint: 1 } });
  ensureItems(p);
  p.party[0].nature = "Hardy";
  assert.throws(() => useGrowthItem(p, "a", "naturemint", 1, "Hardy"), /already/);
  assert.throws(() => useGrowthItem(p, "a", "naturemint", 1, "Nope"), /Choose a Nature/);
  useGrowthItem(p, "a", "naturemint", 1, "Timid");
  assert.equal(p.party[0].nature, "Timid");
  assert.equal(p.party[0].originalNature, "Hardy");
  assert.equal(p.items.naturemint, 0);
  assert.equal(NATURE_NAMES.length, 25);
  assert.match(martLock(player(), "naturemint"), /Johto Champion/);
  assert.equal(martLock(player({ simulated: true }), "naturemint"), null);
});

import { grantUnlockGifts } from "../shared/unlock-gifts.js";
test("the first Nature Mint is a one-time gift when the Johto Champion reaches Trainer Lv. 60", () => {
  const rich = { trainer: { xp: 10_000_000 }, regionsOpen: ["johto"], regionChampions: ["johto"], trainerBattles: { rival: { done: ["champion"] } } };
  assert.equal(grantUnlockGifts(player(rich)), true, "level and champion met");
  const p = player(rich);
  assert.equal(grantUnlockGifts(p), true);
  assert.equal(p.items.naturemint, 1);
  assert.equal(grantUnlockGifts(p), false, "only once");
  assert.equal(grantUnlockGifts(player({ ...rich, regionChampions: [] })), false, "not before the Johto Champion title");
  assert.equal(grantUnlockGifts(player({ ...rich, trainer: { xp: 0 } })), false, "not below Lv. 60");
});
