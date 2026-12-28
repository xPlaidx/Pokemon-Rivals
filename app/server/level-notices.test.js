import { test } from "node:test";
import assert from "node:assert/strict";
import { levelNotices, progressSnapshot } from "../shared/level-notices.js";
import { trainerThreshold } from "../shared/trainer-progress.js";
import { ensureItems } from "../shared/items.js";
import { buyItem } from "../shared/mart.js";
test("trainer level notifications report unlocks without Pokémon progress notifications", () => {
  const before = {
    level: 2,
    projects: [],
    pokemon: [
      { id: "a", species: "Bulbasaur", level: 6 },
      { id: "b", species: "Charmander", level: 8 },
    ],
  };
  const after = {
    level: 20,
    projects: ["supplies"],
    pokemon: [
      { id: "a", species: "Ivysaur", level: 16 },
      { id: "b", species: "Charmander", level: 9 },
      { id: "new", species: "Mew", level: 50 },
    ],
  };
  const events = levelNotices(before, after);
  assert.equal(events.length, 1);
  assert.ok(events[0].unlocks.some((x) => x.startsWith("Old Rod")));
  assert.ok(events[0].unlocks.some((x) => x.startsWith("Good Rod")));
  assert.ok(!events[0].unlocks.some((x) => x.startsWith("Surf")), "Surf comes with the Soul Badge, not a level");
  assert.ok(events[0].unlocks.some((x) => x.startsWith("Super Rod")));
  assert.deepEqual(levelNotices(after, after), []);
  assert.deepEqual(levelNotices(null, after), []);
});
test("Pokémon level-ups, learned moves and evolutions do not create drop-down notices", () => {
  const before = { level: 5, projects: [], pokemon: [{ id: "a", species: "Charmander", level: 9 }] };
  const learned = { ...before, pokemon: [{ id: "a", species: "Charmander", level: 10, moves: ["smokescreen"] }] };
  const evolved = { ...before, pokemon: [{ id: "a", species: "Charmeleon", level: 16 }] };
  assert.deepEqual(levelNotices(before, learned), []);
  assert.deepEqual(levelNotices(before, evolved), []);
});
test("Mart purchases apply bounded quantities and limits atomically at authoritative unit prices", () => {
  const p = {
    research: 1000,
    money: 10000,
    party: [],
    badges: ["boulder", "cascade"],
    trainer: { xp: trainerThreshold(30) },
    pokedex: { caught: Array(40).fill("seen") },
  };
  ensureItems(p);
  p.oak.projects = { supplies: 600, ultra: 1000, curios: 2000 };
  p.oak.bonuses = { supplies: true, ultra: true, curios: true }; // completion bonuses are tested in rewards.test.js
  buyItem(p, "potion", 1, 0);
  assert.equal(p.items.potion, 1);
  assert.equal(p.money, 9700);
  buyItem(p, "fullheal", 3, 0);
  assert.equal(p.items.fullheal, 3);
  assert.equal(p.money, 7900);
  assert.equal(p.research, 1000, "the Mart never touches research points");
  for (const n of [0, -1, 1.2, 1000, "3", NaN]) {
    const before = structuredClone(p);
    assert.throws(() => buyItem(p, "potion", n, 0));
    assert.deepEqual(p, before);
  }
  let before = structuredClone(p);
  assert.throws(() => buyItem(p, "rarecandy", 1, 0), /doesn't sell/);
  assert.deepEqual(p, before);
  p.items.potion = 998;
  before = structuredClone(p);
  assert.throws(() => buyItem(p, "potion", 2, 0));
  assert.deepEqual(p, before);
  p.money = 1;
  before = structuredClone(p);
  assert.throws(() => buyItem(p, "fullheal", 2, 0), /enough money/);
  assert.deepEqual(p, before);
});

test("reaching the League trainer level announces the Elite Four and Champion even before badges are earned", () => {
  const before = { level: 31, challenges: [], methods: [], stock: [], research: [], projects: [], pokemon: [] };
  const after = { ...before, level: 32, challenges: [{ id: "league:kanto", name: "Kanto Elite Four and Champion", level: 32 }] };
  const [notice] = levelNotices(before, after);
  assert.ok(notice.unlocks.includes("Kanto Elite Four and Champion"));
});
