import { test } from "node:test";
import assert from "node:assert/strict";
import { levelNotices, progressSnapshot } from "../shared/level-notices.js";
import { trainerThreshold } from "../shared/trainer-progress.js";
import { ensureItems } from "../shared/items.js";
import { buyItem } from "../shared/mart.js";
test("level notifications report crossed approaches, legal learnsets and actual evolution once without reporting new catches", () => {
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
  assert.equal(events.length, 3);
  assert.ok(events[0].unlocks.some((x) => x.startsWith("Old Rod")));
  assert.ok(events[0].unlocks.some((x) => x.startsWith("Good Rod")));
  assert.ok(!events[0].unlocks.some((x) => x.startsWith("Surf")), "Surf comes with the Soul Badge, not a level");
  assert.ok(events[0].unlocks.some((x) => x.startsWith("Super Rod")));
  assert.ok(events[1].unlocks.some((x) => x.includes("Evolved")));
  assert.ok(events[1].unlocks.some((x) => x.includes("Leech Seed")));
  assert.deepEqual(events[2].unlocks, []);
  assert.deepEqual(levelNotices(after, after), []);
  assert.deepEqual(levelNotices(null, after), []);
});
test("a level-up move notice says learned when there is room, and asks when the Pokémon already knows four", () => {
  const before = { level: 5, projects: [], pokemon: [{ id: "a", species: "Charmander", level: 12 }] };
  const learned = {
    level: 5,
    projects: [],
    pokemon: [{ id: "a", species: "Charmander", level: 13, moves: ["scratch", "growl", "ember", "smokescreen"], pending: [] }],
  };
  const learnedText = levelNotices(before, learned)[0].unlocks;
  assert.ok(learnedText.some((x) => x === "Charmander learned Smokescreen!"), learnedText.join("|"));
  assert.ok(!learnedText.some((x) => /available in the level-up learnset/.test(x)));
  const full = {
    ...learned,
    pokemon: [{ ...learned.pokemon[0], moves: ["scratch", "growl", "ember", "leer"], pending: ["smokescreen"] }],
  };
  const asks = levelNotices(before, full)[0].unlocks;
  assert.ok(asks.some((x) => /wants to learn/.test(x)), asks.join("|"));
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
