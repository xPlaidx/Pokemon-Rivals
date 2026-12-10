import test from "node:test";
import assert from "node:assert/strict";
import { addEgg, hatchEgg, incubateEgg, ensureEggs, eggSpeedFor, eggSpeed, incubatorSlots, shinySlotIndex, TIERS } from "../shared/eggs.js";
import { shinyChanceFor } from "../shared/trainer-actions.js";
import { grantRewards } from "../shared/rewards.js";
import { chainViews, claimResearch, CHAINS } from "../shared/research-quests.js";
import { shinyHunterTitle, earnedShinyFrames, topShinyFrame, shinyDexIds, shinyDexUnlocked } from "../shared/shiny-dex.js";
import { projectLock, PROJECTS, projectsFor } from "../shared/items.js";
import { trainerThreshold } from "../shared/trainer-progress.js";

const t0 = Date.parse("2026-11-02T12:00:00Z");
const player = (extra = {}) => ({
  name: "S",
  trainerId: "s-1",
  party: [{ id: "a", species: "Bulbasaur", level: 20, xp: 0, nature: "Jolly", gender: "M" }],
  teamIds: ["a"],
  tickets: 5, balls: 5, great: 0, ultra: 0, research: 0, candies: 0, badges: [],
  pokedex: { seen: [], caught: ["bulbasaur"], shiny: [] },
  trainer: { xp: trainerThreshold(30), sources: {}, areas: [], monLevels: {} },
  regionsOpen: ["johto", "hoenn"],
  ...extra,
});

test("the Shiny Incubator is one extra, last incubator: twice as slow, never chosen automatically", () => {
  const p = player();
  assert.equal(incubatorSlots(p), 1);
  assert.equal(shinySlotIndex(p), -1);
  grantRewards(p, { shinyIncubator: true });
  assert.equal(incubatorSlots(p), 2);
  assert.equal(shinySlotIndex(p), 1);
  const a = addEgg(p, { tier: "common", now: t0 }), b = addEgg(p, { tier: "common", now: t0 });
  incubateEgg(p, a.id, t0); // takes the ordinary slot
  assert.equal(a.slot, 0);
  assert.throws(() => incubateEgg(p, b.id, t0), /Choose the Shiny Incubator yourself|in use/);
  incubateEgg(p, b.id, t0, 1);
  assert.equal(eggSpeedFor(p, b), eggSpeed(p) * 0.5);
  assert.equal(eggSpeedFor(p, a), eggSpeed(p));
  // Same egg length, so b (in the Shiny Incubator) is not ready when a is.
  a.needMs = b.needMs = 1000;
  ensureEggs(p, t0 + 1500);
  assert.equal(p.party.filter((c) => c.hatched).length, 1, "the ordinary egg hatched");
  assert.ok(p.eggs.list.some((e) => e.id === b.id), "the Shiny Incubator egg is still warming");
  ensureEggs(p, t0 + 2100);
  assert.ok(!p.eggs.list.some((e) => e.id === b.id));
  assert.equal(p.party.filter((c) => c.hatched).length, 2, "the Shiny Incubator egg hatched");
});

test("the Shiny Incubator keeps the normal shiny roll and adds a separate 25% roll on a miss", () => {
  for (const [tier, perks] of [["common", {}], ["legendary", {
    items: { shinycharm: 4 }, huntTarget: "Pidgey", huntChain: { species: "Pidgey", count: 40 },
  }]]) {
    function hatch(normal, bonus) {
      const p = player({ grandChampionAt: 1, ...perks });
      const egg = addEgg(p, { tier, species: "Pidgey", exactSpecies: true, now: t0 });
      incubateEgg(p, egg.id, t0, shinySlotIndex(p));
      const bounds = [];
      const expectedNormalBound = Math.round(10 / (shinyChanceFor(p, egg.species) * TIERS[tier].shiny));
      const mon = hatchEgg(p, egg, t0 + egg.needMs * 2, (max) => {
        bounds.push(max);
        return bounds.length === 1 ? normal : bonus;
      });
      assert.deepEqual(bounds, normal < 10 ? [expectedNormalBound] : [expectedNormalBound, 40]);
      assert.equal(p.eggs.hatched.at(-1).shiny, mon.shiny);
      return mon.shiny;
    }
    assert.equal(hatch(9, undefined), true, "a normal shiny needs no bonus");
    for (let bonus = 0; bonus < 40; bonus++) {
      assert.equal(hatch(10, bonus), bonus < 10, `${tier}: bonus roll ${bonus}`);
    }
  }
});

test("ordinary incubators retain rarity odds; guaranteed-shiny eggs never roll", () => {
  for (const [tier, denominator] of [["common", 32768], ["legendary", 10240]]) {
    const p = player({ grandChampionAt: 1 });
    const egg = addEgg(p, { tier, species: "Pidgey", exactSpecies: true, now: t0 });
    incubateEgg(p, egg.id, t0, 0);
    assert.equal(hatchEgg(p, egg, t0 + egg.needMs, (max) => {
      assert.equal(max, denominator);
      return 10;
    }).shiny, false);
  }
  for (const slot of [0, 1]) {
    const p = player({ grandChampionAt: 1 });
    const egg = addEgg(p, { tier: "legendary", now: t0 });
    egg.guaranteedShiny = true;
    incubateEgg(p, egg.id, t0, slot);
    assert.equal(hatchEgg(p, egg, t0 + egg.needMs * 2, () => assert.fail("guaranteed eggs do not roll")).shiny, true);
  }
});

test("Grand Champions already have the Shiny Incubator, even from before it existed", () => {
  const p = player({ grandChampionAt: 1 });
  assert.equal(incubatorSlots(p), 2);
  assert.equal(shinySlotIndex(p), 1);
});

test("Shiny Dex chains appear with the first charm, pay research (not money) and a shiny egg for completing a region", () => {
  const p = player();
  assert.equal(chainViews(p, t0).some((c) => c.id === "snotes"), false, "hidden before the first charm");
  p.items = { shinycharm: 1 };
  assert.equal(shinyDexUnlocked(p), true);
  const ids = chainViews(p, t0).map((c) => c.id);
  for (const id of ["snotes", "jsnotes", "hsnotes", "smaster"]) assert.ok(ids.includes(id), id);
  p.pokedex.shiny = shinyDexIds("kanto").slice(0, 10);
  const v = chainViews(p, t0).find((c) => c.id === "snotes");
  assert.equal(v.value, 10);
  assert.equal(v.ready, true);
  const before = p.research;
  claimResearch(p, { period: "chain", id: "snotes" }, t0);
  assert.equal(p.research - before, 60, "research points, not Pokédollars");
  // Finishing the regional Shiny Dex pays a Shiny Legendary Egg.
  p.pokedex.shiny = shinyDexIds("kanto");
  for (let i = 0; i < 3; i++) claimResearch(p, { period: "chain", id: "snotes" }, t0);
  const eggsBefore = (p.eggs?.list || []).filter((e) => e.guaranteedShiny).length;
  claimResearch(p, { period: "chain", id: "snotes" }, t0);
  const shinyEggs = p.eggs.list.filter((e) => e.guaranteedShiny);
  assert.equal(shinyEggs.length - eggsBefore, 1);
  assert.equal(shinyEggs.at(-1).tier, "legendary");
  assert.equal(chainViews(p, t0).find((c) => c.id === "snotes").done, true);
  assert.deepEqual(CHAINS.find((c) => c.id === "hsnotes").steps.map((s) => s.target), [10, 25, 50, 100, 200]);
});

test("Shiny Hunter titles at 25, 100 and 250 shinies; frames for each completed Shiny Dex and a Master frame for all", () => {
  const p = player();
  assert.equal(shinyHunterTitle(p), null);
  p.pokedex.shiny = shinyDexIds("johto").slice(0, 25);
  assert.equal(shinyHunterTitle(p), "Shiny Hunter I");
  p.pokedex.shiny = shinyDexIds("johto").slice(0, 100);
  assert.equal(shinyHunterTitle(p), "Shiny Hunter II");
  p.pokedex.shiny = shinyDexIds("johto");
  assert.equal(shinyHunterTitle(p), "Shiny Hunter III");
  assert.deepEqual(earnedShinyFrames(p).map((f) => f.id), ["kanto", "johto"], "Johto's 251 include Kanto's 151");
  p.pokedex.shiny = [...new Set([...shinyDexIds("johto"), ...shinyDexIds("hoenn")])];
  assert.deepEqual(earnedShinyFrames(p).map((f) => f.id), ["kanto", "johto", "hoenn", "master"]);
  assert.equal(topShinyFrame(p).id, "master");
});

test("Oak's Shiny research opens with 10 shinies and a charm, and is hidden before the charm", () => {
  const g = PROJECTS.find((x) => x.id === "shinyresearch");
  const p = player();
  assert.equal(projectsFor(p).some((x) => x.id === "shinyresearch"), false);
  p.items = { shinycharm: 1 };
  assert.equal(projectsFor(p).some((x) => x.id === "shinyresearch"), true);
  assert.match(projectLock(p, g) || "", /10 different shinies|incubator|Lv\.|Third|First/i);
  p.pokedex.shiny = shinyDexIds("kanto").slice(0, 10);
  assert.doesNotMatch(projectLock(p, g) || "", /different shinies/);
});
