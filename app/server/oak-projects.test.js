import { test } from "node:test";
import assert from "node:assert/strict";
import {
  PROJECTS,
  ITEMS,
  projectAvailable,
  projectLock,
  projectReady,
  donateResearch,
} from "../shared/items.js";
import { MART, buyItem, martLimit, martRemaining } from "../shared/mart.js";
import { MILESTONES, milestoneReached } from "../shared/milestones.js";
import {
  questGoals,
  chainViews,
  claimResearch,
  ensureResearch,
} from "../shared/research-quests.js";
import { trainerThreshold } from "../shared/trainer-progress.js";
const monday = Date.parse("2026-11-02T12:00:00Z");
// The Kanto Pokédex counts real Kanto species (the first n of the 151).
import { KANTO_DEX_IDS } from "../shared/kanto-dex.js";
const dex = (n) => ({ caught: [...KANTO_DEX_IDS].slice(0, n), seen: [] });
function player(over = {}) {
  return {
    name: "QA",
    party: [{ id: "a", species: "Bulbasaur", level: 5, xp: 0 }],
    teamIds: ["a"],
    tickets: 0,
    balls: 0,
    great: 0,
    research: 100000,
    items: {},
    badges: [],
    pokedex: dex(0),
    ...over,
  };
}
const level = (n) => ({ xp: trainerThreshold(n), sources: {} });
const fund = (p, id) => {
  const g = PROJECTS.find((g) => g.id === id);
  p.oak = { projects: { ...(p.oak?.projects || {}), [id]: g.cost }, trades: {} };
};

test("every Mart item has text and a real project", () => {
  for (const [id, e] of Object.entries(MART)) {
    // Tickets and balls are counters on the player, not bag items.
    if (!["ticket", "basic", "great", "ultra"].includes(id))
      assert.ok(ITEMS[id], `${id} is a defined item`);
    if (e.project) assert.ok(PROJECTS.some((g) => g.id === e.project), id);
  }
  for (const g of PROJECTS) {
    assert.ok(!g.requires || PROJECTS.some((x) => x.id === g.requires), g.id);
    assert.ok(!g.milestone || MILESTONES.some((m) => m.id === g.milestone), g.id);
  }
});

test("follow-up projects need their earlier project, level, badges and milestone", () => {
  const p = player({ trainer: level(30), pokedex: dex(100), badges: ["a", "b", "c", "d", "e"] });
  const rare = PROJECTS.find((g) => g.id === "rare");
  assert.match(projectLock(p, rare), /Elemental charms/);
  fund(p, "curios");
  fund(p, "elemental");
  p.oak.projects.curios = 2000;
  p.trainer = level(25);
  assert.match(projectLock(p, rare), /Lv\. 32/);
  p.trainer = level(32);
  p.badges = ["a", "b"];
  assert.match(projectLock(p, rare), /5 Gym badges/);
  p.badges = ["a", "b", "c", "d", "e"];
  assert.equal(projectLock(p, rare), null);
  assert.equal(projectAvailable(p, rare), true);
  assert.throws(
    () => donateResearch(player({ trainer: level(40) }), { id: "rare", amount: 50 }),
    /not open yet/,
  );
});

test("a milestone can gate a project", () => {
  const p = player({ trainer: level(25), pokedex: dex(60), badges: ["a", "b", "c"] });
  fund(p, "ultra");
  const logistics = PROJECTS.find((g) => g.id === "logistics");
  assert.match(projectLock(p, logistics), /Seasoned explorer/);
  p.quests = { totals: { areas: Array.from({ length: 10 }, (_, i) => "a" + i) } };
  assert.equal(projectLock(p, logistics), null);
});
test("a funded follow-up puts its items on sale in the Mart", () => {
  const p = player({ trainer: level(20), pokedex: dex(60), badges: ["a", "b"], money: 5000 });
  assert.throws(() => buyItem(p, "magnet", 1, monday), /Oak: Elemental charms/);
  fund(p, "curios");
  fund(p, "elemental");
  assert.equal(projectReady(p, "elemental"), true);
  buyItem(p, "magnet", 1, monday);
  assert.equal(p.items.magnet, 1);
  assert.equal(p.money, 4000);
  assert.equal(p.research, 100000, "research is spent on projects only");
});

test("Expedition logistics raises the daily ticket limit", () => {
  const p = player({ trainer: level(25), pokedex: dex(60), badges: ["a", "b", "c"] });
  p.quests = { totals: { areas: Array.from({ length: 12 }, (_, i) => "a" + i) } };
  assert.equal(martLimit(p, "ticket"), 3);
  fund(p, "ultra");
  fund(p, "logistics");
  assert.equal(projectReady(p, "logistics"), true);
  assert.equal(martLimit(p, "ticket"), 5);
  assert.equal(martRemaining(p, "basic", monday), 999, "balls have no daily limit; money is the limit");
});

test("milestones are read from the save", () => {
  const p = player({ badges: ["a"], pokedex: dex(50) });
  assert.equal(milestoneReached(p, "firstBadge"), true);
  assert.equal(milestoneReached(p, "dex50"), true);
  assert.equal(milestoneReached(p, "lv50"), false);
  p.party[0].level = 50;
  p.party[0].shiny = true;
  assert.equal(milestoneReached(p, "lv50"), true);
  assert.equal(milestoneReached(p, "shiny"), true);
  assert.equal(milestoneReached(p, "legend"), false);
  p.quests = { caughtLegends: ["zapdos"] };
  assert.equal(milestoneReached(p, "legend"), true);
});

test("level-gated daily and weekly objectives open and grow with the trainer", async () => {
  const { POOL } = await import("../shared/research-quests.js");
  const ids = (p, period) => questGoals(p, period, monday).map((g) => g.id);
  const gate = (period, id) => POOL[period].find((g) => g.id === id).level;
  const make = (period, id, lv) => POOL[period].find((g) => g.id === id).make(
    { catches: 0, defeats: 0, areas: [], types: [], advancedWins: 0, byType: {}, species: [], kinds: [] }, lv, 0);
  // A new trainer only draws goals whose level gate is 1.
  let p = player({ trainer: level(1) });
  assert.equal(ids(p, "daily").length, 4);
  assert.equal(ids(p, "weekly").length, 4);
  assert.ok(ids(p, "daily").every((id) => gate("daily", id) <= 1));
  assert.ok(ids(p, "weekly").every((id) => gate("weekly", id) <= 1));
  // Higher gates open as the trainer levels up, and targets grow.
  assert.ok(gate("daily", "sweep") === 8 && gate("daily", "specialist") === 12 && gate("daily", "veteran") === 20);
  assert.ok(gate("weekly", "marathon") === 15 && gate("weekly", "survey") === 30);
  assert.equal(make("daily", "veteran", 20).target, 5);
  assert.equal(make("daily", "veteran", 40).target, 8, "grows faster now that Kanto tops out at Trainer Lv. 50");
  assert.equal(make("weekly", "marathon", 40).target, 25);
  // An extra objective can be completed and claimed like any other.
  p = player({ trainer: level(12) });
  ensureResearch(p, monday);
  p.quests.daily.picks = ["sweep", "catch", "defeat", "water"];
  p.quests.daily.stats.areas = ["x", "y"];
  const key = p.quests.daily.key;
  claimResearch(p, { period: "daily", id: "sweep", key }, monday);
  assert.ok(p.quests.daily.claimed.includes("sweep"));
  assert.throws(() => claimResearch(p, { period: "daily", id: "sweep", key }, monday), /already/);
});

test("quest chains open one step at a time and pay each step once", () => {
  const p = player({ pokedex: dex(26), badges: ["a"] });
  let notes = chainViews(p, monday).find((c) => c.id === "notes");
  assert.equal(notes.target, 10);
  assert.equal(notes.ready, true);
  const first = claimResearch(p, { period: "chain", id: "notes" }, monday);
  assert.equal(first.balls, 5);
  assert.equal(p.balls, 5);
  notes = chainViews(p, monday).find((c) => c.id === "notes");
  assert.equal(notes.claimed, 1);
  assert.equal(notes.target, 25);
  claimResearch(p, { period: "chain", id: "notes" }, monday);
  notes = chainViews(p, monday).find((c) => c.id === "notes");
  assert.equal(notes.target, 50);
  assert.equal(notes.ready, false);
  assert.throws(() => claimResearch(p, { period: "chain", id: "notes" }, monday), /Complete the current step/);
  assert.throws(() => claimResearch(p, { period: "chain", id: "nope" }, monday), /not found/);
  const road = claimResearch(p, { period: "chain", id: "road" }, monday);
  assert.equal(road.great, 3);
});

test("the Shiny Charm doubles the final shiny odds and stacks with the chain", async () => {
  const { shinyChanceFor, hasShinyCharm, SHINY_CHARM_MULTIPLIER } = await import("../shared/trainer-actions.js");
  const plain = player();
  const charmed = player({ items: { shinycharm: 1 } });
  assert.equal(hasShinyCharm(plain), false);
  assert.equal(hasShinyCharm(charmed), true);
  const base = shinyChanceFor(plain, "Pikachu");
  assert.ok(Math.abs(shinyChanceFor(charmed, "Pikachu") - base * SHINY_CHARM_MULTIPLIER) < 1e-12);
  plain.huntTarget = charmed.huntTarget = "Pikachu";
  plain.huntChain = charmed.huntChain = { species: "Pikachu", count: 40 };
  assert.ok(shinyChanceFor(charmed, "Pikachu") > shinyChanceFor(plain, "Pikachu") * 1.99);
});

test("completing the Kanto Pokédex chain awards one Shiny Charm", () => {
  const p = player({ pokedex: dex(151), items: {} });
  for (let i = 0; i < 5; i++) claimResearch(p, { period: "chain", id: "notes" }, monday);
  assert.equal(p.items.shinycharm, 1);
  assert.equal(chainViews(p, monday).find((c) => c.id === "notes").done, true);
  assert.equal(ITEMS.shinycharm.kind, "charm");
});
