import test from "node:test";
import assert from "node:assert/strict";
import { addEgg, collectDaycareEgg, ensureEggState } from "../shared/eggs.js";
import { eggReceivedNotice } from "../src/egg-notice.js";
import {
  readFavorites,
  toggleFavorite,
  favoriteRank,
} from "../src/bag-favorites.js";
function storage() {
  const data = new Map();
  return {
    getItem: (k) => data.get(k) || null,
    setItem: (k, v) => data.set(k, v),
  };
}
test("favorites retain every pin, preserve legacy order and support fully unpinning", () => {
  const original = globalThis.window;
  globalThis.window = new EventTarget();
  try {
    const p = { trainerId: "favorite-qa" },
      store = storage();
    assert.deepEqual(readFavorites(p, store), ["basic", "great", "candy"]);
    for (const id of [
      "potion",
        "protein",
      "punchingbag",
      "ultra",
      "revive",
    ])
      toggleFavorite(p, id, store);
    const pins = readFavorites(p, store);
    assert.equal(pins.length, 8);
    assert.equal(new Set(pins).size, 8);
    assert.deepEqual(pins.slice(0, 3), ["revive", "ultra", "punchingbag"]);
    assert.equal(favoriteRank(pins, "rarecandy"), pins.indexOf("candy"));
    assert.equal(favoriteRank(pins, "antidote"), Infinity);
    for (const id of pins) toggleFavorite(p, id, store);
    assert.deepEqual(readFavorites(p, store), []);
    assert.deepEqual(readFavorites({ trainerId: "other" }, store), [
      "basic",
      "great",
      "candy",
    ]);
  } finally {
    globalThis.window = original;
  }
});
test("egg receipt alerts cover all egg sources and persist across refresh/reload", () => {
  const p = {
      name: "EggQA",
      trainerId: "egg-qa",
      party: [],
      badges: [],
      eggs: { list: [], counter: 0 },
    },
    store = storage(),
    seen = new Map();
  assert.equal(eggReceivedNotice(p, "guest", store, seen), null);
  for (const source of ["reward", "idle", "breeding"]) {
    addEgg(p, {
      species: "Bulbasaur",
      tier: "common",
      source,
      now: 100000,
      rand: () => 0.5,
    });
    const notice = eggReceivedNotice(p, "guest", store, seen);
    assert.match(notice.text, /received an egg/);
    assert.equal(notice.options.action, "go:eggs");
    assert.equal(notice.options.category, "unlock");
    assert.equal(eggReceivedNotice(p, "guest", store, seen), null);
    assert.equal(eggReceivedNotice(p, "guest", store, new Map()), null);
  }
  assert.equal(p.eggs.receivedCount, 3);
});
test("batched acquisitions survive egg removal and do not reannounce legacy owned eggs", () => {
  const p = {
      name: "EggQA",
      eggs: { list: [{ id: "old", tier: "common" }], counter: 1 },
    },
    store = storage(),
    seen = new Map();
  ensureEggState(p);
  assert.equal(eggReceivedNotice(p, "guest", store, seen), null);
  for (let i = 0; i < 4; i++)
    addEgg(p, { species: "Bulbasaur", tier: "common", rand: () => 0.5 });
  p.eggs.list = [];
  assert.match(
    eggReceivedNotice(p, "guest", store, seen).text,
    /received 4 eggs/,
  );
  assert.equal(eggReceivedNotice(p, "guest", store, new Map()), null);
  assert.ok(eggReceivedNotice(p, "account", store, new Map()));
});
test("blocked storage still announces egg receipt once in the current session", () => {
  const p = { name: "Offline", eggs: { receivedCount: 1 } },
    seen = new Map(),
    store = {
      getItem() {
        throw Error("blocked");
      },
      setItem() {
        throw Error("blocked");
      },
    };
  assert.ok(eggReceivedNotice(p, "guest", store, seen));
  assert.equal(eggReceivedNotice(p, "guest", store, seen), null);
});
