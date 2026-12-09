import { test } from "node:test";
import assert from "node:assert/strict";
import {
  ensureResearch,
  recordResearch,
  claimResearch,
  questGoals,
  consumePermit,
  permitStatus,
  legendaryGoals,
  periodKeys,
} from "../shared/research-quests.js";
import { createGuestClient, GUEST_KEY } from "../src/guest.js";
import { catalog } from "../shared/game-data.js";
const monday = Date.parse("2026-11-02T12:00:00Z");
function player() {
  const p = {
    name: "QA",
    badges: ["boulder", "cascade", "thunder", "rainbow", "soul", "marsh", "volcano", "earth"],
    party: [{ id: "a", species: "Bulbasaur", level: 5, xp: 0 }],
    teamIds: ["a"],
    tickets: 7,
    balls: 10,
    great: 0,
    research: 20,
    candies: 0,
  };
  // These tests cover the investigations themselves, so every clue is already found.
  ensureResearch(p, monday);
  for (const s of Object.values(p.quests.legends)) s.clues = 5;
  return p;
}
function event(p, area = "power-plant", id = "a", active = true, now = monday) {
  recordResearch(
    p,
    {
      kind: "defeat",
      species: "Pikachu",
      level: 45,
      area,
      expeditionId: id,
      active,
    },
    now,
  );
}
function birdReady(p, now = monday) {
  for (let n = 0; n < 15; n++)
    event(p, "power-plant", "visit" + Math.floor(n / 5), n === 14, now);
}
function retryReady(p, now, area = "power-plant") {
  for (let n = 0; n < 5; n++)
    event(p, area, "next" + Math.floor(n / 3), true, now);
}
test("UTC daily/Monday resets preserve permanent investigations and permits; rewards claim once", () => {
  const p = player();
  ensureResearch(p, monday);
  p.quests.daily.picks = ["explore", "catch", "defeat", "water"];
  event(p, "route-1", "visit", true, monday);
  const before = p.research;
  claimResearch(
    p,
    { period: "daily", id: "explore", key: periodKeys(monday).day },
    monday,
  );
  assert.equal(p.research, before + 15); // the daily explore goal pays 10 research, x1.67 for its tier, rounded to a multiple of 5
  assert.equal(p.quests.weekly.stats.dailyClaims, 1);
  assert.equal(p.party[0].xp, 0); // Journal goals no longer pay Pokémon EXP
  assert.throws(
    () =>
      claimResearch(
        p,
        { period: "daily", id: "explore", key: periodKeys(monday).day },
        monday,
      ),
    /already/,
  );
  const next = monday + 86400000;
  ensureResearch(p, next);
  assert.equal(p.quests.daily.stats.defeats, 0);
  assert.equal(p.quests.weekly.stats.defeats, 1);
  ensureResearch(p, monday + 7 * 86400000);
  assert.equal(p.quests.weekly.stats.defeats, 0);
  assert.equal(p.quests.totals.defeats, 1);
  assert.throws(
    () =>
      claimResearch(p, { period: "daily", id: "explore", key: "old" }, next),
    /refreshed/,
  );
});
test("legendary investigations count idle results per encounter but visits once per expedition and require active work", () => {
  const p = player();
  for (let n = 0; n < 15; n++)
    event(p, "power-plant", "one-idle-session", false);
  assert.equal(p.quests.legends.zapdos.progress.visits, 1);
  assert.equal(p.quests.legends.zapdos.progress.typedDefeats, 15);
  assert.throws(() => consumePermit(p, "zapdos", monday), /investigation/);
  event(p, "power-plant", "second-session", false);
  event(p, "power-plant", "active-session", true);
  // Finishing the investigation unlocks the research; no permit is involved.
  assert.equal(p.quests.legends.zapdos.firstClaimed, true);
  assert.throws(() => consumePermit(p, "zapdos", monday), /objectives/);
  retryReady(p, monday);
  const research = p.research;
  consumePermit(p, "zapdos", monday);
  assert.equal(p.research, research);
  assert.equal(p.tickets, 6);
});
test("uncaught legendary encounters can be retried immediately but still require research and a ticket", () => {
  const p = player();
  birdReady(p);
  retryReady(p, monday);
  consumePermit(p, "zapdos", monday);
  assert.equal(p.quests.legends.zapdos.lastAttemptAt, monday);
  assert.equal(p.quests.legends.zapdos.caughtCount, 0);
  assert.equal(permitStatus(p, "zapdos", monday), null);
  p.encounter = { species: "Zapdos" };
  assert.throws(() => consumePermit(p, "zapdos", monday), /current encounter/);
  p.encounter = null;
  consumePermit(p, "zapdos", monday);
  assert.equal(p.quests.legends.zapdos.attempts, 2);
  assert.equal(p.tickets, 5);
  p.tickets = 0;
  assert.throws(() => consumePermit(p, "zapdos", monday), /one expedition ticket/);
  p.tickets = 5;
  recordResearch(
    p,
    {
      kind: "catch",
      species: "Zapdos",
      level: 50,
      area: "power-plant",
      legendary: "zapdos",
      active: true,
      expeditionId: "legend",
    },
    monday,
  );
  assert.equal(p.quests.legends.zapdos.caughtCount, 1);
  // A caught legendary can be challenged again for one ticket, with no waiting.
  assert.equal(permitStatus(p, "zapdos", monday), null);
  const tickets = p.tickets;
  consumePermit(p, "zapdos", monday);
  assert.equal(p.tickets, tickets - 1);
});
const catchZapdos = (p, now, shiny = false) =>
  recordResearch(p, { kind: "catch", species: "Zapdos", level: 50, area: "power-plant", legendary: "zapdos", active: true, expeditionId: "legend", shiny }, now);
test("a legendary's shiny chain only moves on catches and only a shiny catch resets it", async () => {
  const { legendaryShinyChance, legendEncounterChance } = await import("../shared/research-quests.js");
  const p = player();
  birdReady(p);
  const base = 1 / 4096;
  assert.equal(legendaryShinyChance(p, "zapdos"), base);
  catchZapdos(p, monday);
  assert.equal(p.quests.legends.zapdos.chain, 1);
  assert.ok(Math.abs(legendaryShinyChance(p, "zapdos") - 2 * base) < 1e-12);
  // Defeating it, other catches and other hunts never move or reset the chain.
  recordResearch(p, { kind: "defeat", species: "Zapdos", level: 50, area: "power-plant", legendary: "zapdos", active: true, expeditionId: "x" }, monday);
  recordResearch(p, { kind: "catch", species: "Rattata", level: 5, area: "route-1", active: true, expeditionId: "y", shiny: true }, monday);
  p.huntTarget = "Pidgey";
  p.huntChain = { species: "Pidgey", count: 12 };
  assert.equal(p.quests.legends.zapdos.chain, 1);
  catchZapdos(p, monday);
  catchZapdos(p, monday);
  assert.equal(p.quests.legends.zapdos.chain, 3);
  assert.ok(Math.abs(legendEncounterChance(p, { id: "zapdos", species: "Zapdos" }) - 4 * base) < 1e-12);
  // The Shiny Charm still multiplies, and the 1-in-25 ceiling holds.
  p.items = { ...(p.items || {}), shinycharm: 1 };
  assert.ok(Math.abs(legendaryShinyChance(p, "zapdos") - 8 * base) < 1e-12);
  p.quests.legends.zapdos.chain = 100000;
  assert.equal(legendaryShinyChance(p, "zapdos"), 1 / 25);
  p.quests.legends.zapdos.chain = 3;
  catchZapdos(p, monday, true);
  assert.equal(p.quests.legends.zapdos.chain, 0);
  assert.equal(p.quests.legends.zapdos.caughtCount, 4);
});
test("saves from before rematches get a legendary chain", () => {
  const p = player();
  birdReady(p);
  p.quests.legends.zapdos.caughtCount = 1;
  p.quests.caughtLegends = ["zapdos"];
  delete p.quests.legends.zapdos.chain;
  ensureR(p, monday);
  assert.equal(p.quests.legends.zapdos.chain, 1);
  assert.equal(permitStatus(p, "zapdos", monday), null);
  delete p.quests.legends.zapdos.chain;
  p.party = [{ id: "s", species: "Zapdos", shiny: true }];
  ensureR(p, monday);
  assert.equal(p.quests.legends.zapdos.chain, 0);
  // A legendary that was never caught keeps its normal research gate and has no rematch.
  const fresh = player();
  birdReady(fresh);
  assert.equal(fresh.quests.legends.zapdos.chain, 0);
});
test("legendaries use their cartridge levels", async () => {
  const { LEGENDARIES } = await import("../shared/research-quests.js");
  const levels = Object.fromEntries(LEGENDARIES.map((l) => [l.id, l.level]));
  assert.deepEqual(levels, {
    articuno: 50,
    zapdos: 50,
    moltres: 50,
    mewtwo: 70,
    mew: 30,
  });
});
test("weekly research no longer awards breakthroughs", () => {
  const p = player();
  ensureResearch(p, monday);
  p.quests.weekly.picks = ["explore", "daily", "types", "collector"];
  p.quests.weekly.stats.areas = Array.from({ length: questGoals(p, "weekly", monday).find(g => g.id === "explore").target }, (_, i) => `area-${i}`);
  claimResearch(
    p,
    { period: "weekly", id: "explore", key: periodKeys(monday).week },
    monday,
  );
  assert.equal(p.quests.breakthroughs, undefined);
});
test("Mewtwo and Mew keep permanent exploration, collection and legendary milestones", () => {
  const p = player();
  ensureResearch(p, monday);
  p.quests.totals.areas = Array.from({ length: 30 }, (_, i) => "area" + i);
  p.quests.totals.advancedWins = 10;
  p.quests.totals.types = [
    "Normal",
    "Flying",
    "Bug",
    "Poison",
    "Water",
    "Fire",
    "Electric",
    "Ground",
    "Psychic",
    "Ice",
  ];
  p.quests.totals.catches = 50;
  // Mewtwo counts Pokédex registrations, not the Pokémon currently owned.
  p.pokedex = {
    caught: Object.values(catalog.pokemon)
      .slice(0, 60)
      .map((c) => c.name),
    seen: [],
  };
  event(p, "cerulean-cave", "cave", true);
  // The investigation is done: permit research is unlocked, no permit yet.
  assert.equal(p.quests.legends.mewtwo.firstClaimed, true);
  assert.match(permitStatus(p, "mewtwo", monday), /objectives/);
  retryReady(p, monday, "cerulean-cave");
  assert.equal(permitStatus(p, "mewtwo", monday), null);
  assert.equal(p.quests.legends.mew.discovered, true);
  assert.ok(legendaryGoals(p, "mew", monday).some((g) => g.value < g.target));
  p.quests.caughtLegends = ["articuno", "zapdos", "moltres"];
  assert.equal(permitStatus(p, "mew", monday) !== null, true);
  assert.equal(p.quests.legends.mew.firstClaimed, true);
  retryReady(p, monday, "pallet-town");
  assert.equal(permitStatus(p, "mew", monday), null);
  ensureResearch(p, monday + 30 * 86400000);
});
test("guest legendary battles retry after fleeing, restore offline and keep repeat catches", () => {
  let raw;
  const store = { getItem: () => raw || null, setItem: (k, v) => (raw = v) },
    client = createGuestClient(store);
  client.start("Bulbasaur");
  client.api("me");
  const data = JSON.parse(raw);
  data.player.quests.legends.zapdos.discovered = true;
  data.player.quests.legends.zapdos.firstClaimed = true;
  data.player.quests.legends.zapdos.progress = { typedDefeats: 5, visits: 2, activeClears: 1, lastExpedition: "qa" };
  data.player.badges = ["boulder","cascade","thunder","rainbow","soul","marsh","volcano","earth"];
  data.player.party.push({
    id: "old-zapdos",
    species: "Zapdos",
    level: 50,
    xp: 0,
    shiny: false,
  });
  store.setItem(GUEST_KEY, JSON.stringify(data));
  const start = client.api("quests/encounter", {
    id: "zapdos",
    species: "Mewtwo",
    level: 100,
  });
  assert.equal(start.battle.opponent.species, "Zapdos");
  assert.equal(start.battle.opponent.level, 50);
  assert.equal(start.player.tickets, 6);
  const restored = createGuestClient(store);
  assert.equal(restored.api("battle").opponent.species, "Zapdos");
  restored.api("flee");
  const original = crypto.getRandomValues;
  try {
    crypto.getRandomValues = (a) => a.fill(100); // The first repeat encounter is non-shiny.
    const retry = restored.api("quests/encounter", { id: "zapdos" });
    assert.equal(retry.battle.opponent.species, "Zapdos");
    assert.equal(retry.player.tickets, 5);
    assert.equal(retry.player.encounter.shiny, false);
    crypto.getRandomValues = (a) => a.fill(0);
    const caught = restored.api("catch", { ball: "basic" });
    // A repeat catch keeps the new Pokémon and still pays the repeat-catch rewards.
    assert.match(caught.message, /Added to your collection/);
    assert.equal(
      caught.player.party.filter((c) => c.species === "Zapdos").length,
      2,
    );
    assert.equal(caught.player.quests.legends.zapdos.caughtCount, 1);
    assert.equal(caught.player.research, 15); // a repeat catch
    assert.equal(caught.player.items.rarecandy || 0, 0);
    assert.equal(caught.player.pokemonCandies.Zapdos, 1);
    assert.equal(caught.player.repeatCatchCandyProgress, 1);
    assert.throws(() => restored.api("catch", { ball: "basic" }), /no wild/);
  } finally {
    crypto.getRandomValues = original;
  }
  // The caught legendary can be challenged again for one ticket and its catch advances the chain.
  const rematch = restored.api("quests/encounter", { id: "zapdos" });
  assert.equal(rematch.battle.opponent.species, "Zapdos");
  assert.equal(rematch.player.tickets, 4);
  assert.equal(rematch.player.quests.legends.zapdos.chain, 1);
  // Simulate a shiny rematch with a shiny already owned, then reload the save.
  const active = JSON.parse(raw);
  active.player.encounter.shiny = true;
  active.player.party.find((c) => c.id === "old-zapdos").shiny = true;
  store.setItem(GUEST_KEY, JSON.stringify(active));
  const shinyClient = createGuestClient(store);
  try {
    crypto.getRandomValues = (a) => a.fill(0);
    const caught = shinyClient.api("catch", { ball: "basic" });
    assert.equal(caught.player.quests.legends.zapdos.chain, 0);
    const zapdos = createGuestClient(store).api("me").party.filter((c) => c.species === "Zapdos");
    assert.equal(zapdos.length, 3);
    assert.equal(zapdos.filter((c) => c.shiny).length, 2);
    assert.equal(new Set(zapdos.map((c) => c.id)).size, 3);
  } finally {
    crypto.getRandomValues = original;
  }
});

test("permit research needs Gym badges: an extra objective and a clear message until they are earned", () => {
  const p = player();
  p.badges = ["boulder", "cascade", "thunder"];
  birdReady(p);
  const goals = legendaryGoals(p, "zapdos", monday);
  assert.match(goals[0].text, /Earn 3 Gym badges/);
  assert.equal(goals[0].value, 3);
  assert.match(permitStatus(p, "zapdos", monday), /Soul Badge/);
  assert.throws(() => consumePermit(p, "zapdos", monday), /Soul Badge/);
  p.badges = ["boulder", "cascade", "thunder", "rainbow", "soul", "marsh"];
  assert.doesNotMatch(permitStatus(p, "zapdos", monday) || "", /Gym badges/);
  // A simulated account skips the gate.
  const sim = player();
  sim.simulated = true;
  sim.badges = [];
  birdReady(sim);
  assert.ok(!legendaryGoals(sim, "zapdos", monday).some((g) => /Gym badges/.test(g.text)));
});

import { CHAINS, questGoals as goalsOf, ensureResearch as ensureR, EXTRA_GOALS } from "../shared/research-quests.js";
import { RESEARCH_REWARDS } from "../shared/trainer-actions.js";
import { requestResearch } from "../shared/research-gain.js";
import { trainerThreshold as thresholdOf } from "../shared/trainer-progress.js";
test("research rewards are always multiples of 5: goals at every Trainer level, chain steps, wild rewards and Oak's requests", () => {
  const day0 = Date.parse("2026-11-02T12:00:00Z");
  for (const level of [1, 3, 7, 12, 18, 23, 29, 34, 41, 47, 50, 63, 88, 100]) {
    for (let i = 0; i < 20; i++) {
      const p = { name: "m", trainerId: `m${level}-${i}`, party: [{ id: "a", species: "Bulbasaur", level: 20, xp: 0 }], teamIds: ["a"], research: 0, badges: ["boulder"], pokedex: { seen: [], caught: [] }, trainer: { xp: thresholdOf(level), sources: {}, areas: [], monLevels: {} }, regionsOpen: ["johto"] };
      const now = day0 + i * 86400000;
      ensureR(p, now);
      for (const period of ["daily", "weekly"])
        for (const g of goalsOf(p, period, now))
          if (g.rewards.research) assert.equal(g.rewards.research % 5, 0, `${g.id} at Lv. ${level} pays ${g.rewards.research}`);
    }
  }
  for (const c of CHAINS) for (const s of c.steps) assert.equal((s.rewards.research || 0) % 5, 0, `${c.id}:${s.target}`);
  for (const n of Object.values(RESEARCH_REWARDS)) assert.equal(n % 5, 0);
  for (const base of [30, 35, 40, 45, 50, 55, 60, 65]) assert.equal(requestResearch(base) % 5, 0);
});
