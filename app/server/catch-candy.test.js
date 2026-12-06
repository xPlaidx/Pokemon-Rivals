import assert from "node:assert/strict";
import { test } from "node:test";
import { awardCatchCandy, isRepeatCatch } from "../shared/catch-candy.js";
import { applyCatchRewards, catchMessage } from "../shared/catch-rewards.js";
import { Battle, Dex } from "@pkmn/sim";
import { catalog, speciesData } from "../shared/game-data.js";
import { startIdle, settleIdle, IDLE_DURATION, IDLE_ENCOUNTERS_PER_CANDY } from "../shared/idle.js";
import { startSafari, safariSearch, safariAct, safariAreas } from "../shared/safari.js";
import { trainerThreshold } from "../shared/trainer-progress.js";

const empty = { candy: 0, familyCandy: null };

test("only repeats advance the five-catch cycle, across species and serialized saves", () => {
  let p = { items: { rarecandy: 9 }, pokemonCandies: { Bulbasaur: 2 }, huntChain: { species: "Ivysaur", count: 200 } };
  assert.deepEqual(awardCatchCandy(p, "Zubat", false), empty);
  assert.equal(p.repeatCatchCandyProgress, undefined);
  for (const [species, family] of [["Ivysaur", "Bulbasaur"], ["Golbat", "Zubat"], ["Bulbasaur", "Bulbasaur"], ["Zubat", "Zubat"]]) {
    assert.deepEqual(awardCatchCandy(p, species, true), { candy: 0, familyCandy: family });
  }
  assert.equal(p.repeatCatchCandyProgress, 4);
  p = JSON.parse(JSON.stringify(p));
  assert.deepEqual(awardCatchCandy(p, "Rattata", false), empty);
  assert.deepEqual(awardCatchCandy(p, "Ivysaur", true), { candy: 1, familyCandy: null });
  assert.equal(p.items.rarecandy, 10);
  assert.equal(p.pokemonCandies.Bulbasaur, 4);
  assert.deepEqual(awardCatchCandy(p, "Zubat", true), { candy: 0, familyCandy: "Zubat" });
  assert.equal(p.repeatCatchCandyProgress, 1);
  assert.deepEqual(p.huntChain, { species: "Ivysaur", count: 200 });
});

test("a previously registered species still counts after leaving the collection", () => {
  const p = { party: [{ species: "Rattata" }], pokedex: { caught: ["ivysaur", "Pikachu"], seen: ["zubat"] } };
  for (const species of ["Ivysaur", "Rattata", "Pikachu"]) assert.equal(isRepeatCatch(p, species), true);
  assert.equal(isRepeatCatch(p, "Zubat"), false);
  const reward = applyCatchRewards(p, { species: "Ivysaur", level: 10 });
  assert.equal(reward.first, false);
  assert.equal(p.pokemonCandies.Bulbasaur, 1);
  assert.match(catchMessage("Ivysaur", reward), /\+1 Bulbasaur Family Candy/);
});

test("Safari shares the active-catch cycle and does not advance on failed throws", () => {
  const p = { simulated: true, party: [], teamIds: [], pokedex: { caught: [], seen: [] }, items: {} };
  const run = startSafari(p, { now: 123 });
  const area = safariAreas(run.location)[0].id;
  const randomInt = () => 0;
  let id = 0;
  const deps = { randomInt, creature: (species, level) => ({ id: `candy-safari-${++id}`, species, level, shiny: false, xp: 0 }) };
  safariSearch(p, { area, mode: "grass" }, deps);
  const { species } = run.encounter.mon;
  p.pokedex.caught.push(speciesData(species).id);
  p.repeatCatchCandyProgress = 3;
  safariAct(p, "ball", { randomInt: (max) => max - 1 });
  assert.equal(p.repeatCatchCandyProgress, 3);
  if (!run.encounter) safariSearch(p, { area, mode: "grass" }, deps);
  safariAct(p, "ball", deps);
  assert.equal(p.repeatCatchCandyProgress, 4);
  assert.match(run.log, /Family Candy/);
  safariSearch(p, { area, mode: "grass" }, deps);
  safariAct(p, "ball", deps);
  assert.equal(p.repeatCatchCandyProgress, 0);
  assert.match(run.log, /\+1 Rare Candy/);
  assert.equal(p.items.rarecandy, 1);
});

test("idle settlement preserves its encounter bonus and carries the shared catch cycle forward", () => {
  const runtime = { Battle, dex: Dex.mod("gen4") };
  for (const startingProgress of [3, 4]) {
    const p = {
      name: "idle-candy",
      tickets: 7,
      balls: 99,
      ultra: 40,
      party: [{ id: "lead", species: "Bulbasaur", level: 5, xp: 0 }],
      teamIds: ["lead"],
      items: { shinycharm: 4 },
      huntTarget: "Pikachu",
      huntChain: { species: "Pikachu", count: 40 },
      badges: ["boulder", "cascade", "thunder", "rainbow", "soul", "marsh", "volcano", "earth"],
      trainer: { xp: trainerThreshold(50), sources: {}, areas: [], monLevels: {} },
      pokedex: { caught: Object.keys(catalog.pokemon), seen: [] },
      repeatCatchCandyProgress: startingProgress,
    };
    const when = 0;
    startIdle(p, { region: "forest", balls: 20, great: 0 }, when, "expiry-candy", 2162, runtime.dex);
    assert.equal(p.repeatCatchCandyProgress, startingProgress);
    assert.equal(settleIdle(p, runtime, when + IDLE_DURATION), true);
    const summary = p.idleSummary;
    const duplicates = summary.catches.filter((c) => c.duplicate).length;
    assert.ok(duplicates > 0);
    const repeatRareCandy = Math.floor((duplicates + startingProgress) / 5);
    assert.equal(summary.candies, repeatRareCandy);
    const familyTotal = Object.values(summary.familyCandies).reduce((sum, n) => sum + n, 0);
    assert.equal(familyTotal, duplicates - repeatRareCandy);
    assert.deepEqual(p.pokemonCandies || {}, summary.familyCandies);
    assert.ok((summary.items.rarecandy || 0) >= Math.floor(summary.encounters.length / IDLE_ENCOUNTERS_PER_CANDY));
    assert.equal(p.repeatCatchCandyProgress, (duplicates + startingProgress) % 5);
    const settled = JSON.stringify(p);
    assert.equal(settleIdle(p, runtime, when + IDLE_DURATION), false);
    assert.equal(JSON.stringify(p), settled);
  }
});
