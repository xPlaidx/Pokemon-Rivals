import test from "node:test";
import assert from "node:assert/strict";
import { CHAINS, chainViews, claimResearch } from "../shared/research-quests.js";
import { trainerThreshold } from "../shared/trainer-progress.js";

const monday = Date.parse("2026-11-02T12:00:00Z");
const player = (extra = {}) => ({
  name: "Chain",
  trainerId: "chain-1",
  party: [{ id: "a", species: "Bulbasaur", level: 5, xp: 0 }],
  teamIds: ["a"],
  tickets: 2,
  balls: 0,
  great: 0,
  research: 0,
  candies: 0,
  trainer: { xp: trainerThreshold(10), sources: {}, areas: [], monLevels: {} },
  ...extra,
});
const view = (p, id) => chainViews(p, monday).find((c) => c.id === id);

test("there are the core chains, the long-haul ones and the later type, Tower, Safari, breeding and training ones", () => {
  assert.deepEqual(CHAINS.filter((c) => !c.region).map((c) => c.id), ["notes", "trail", "road", "rank", "away", "circuit", "sparkle", "eggstudy", "incubatortrials", "smaster", "lcatch", "lbattle", "lresearch", "lmaster",
    "xtypemaster", "xbattlestudy", "xtowerrecord", "xtowerbp", "xsafari", "xbreeding", "xnatures", "xflawless", "xpokerus", "xfriendship", "xevtrain", "xhyper", "xberries", "xballs", "xheld", "xstarters", "xtutor", "xgauntlet", "xsocial"]);
  for (const c of CHAINS) {
    const targets = c.steps.map((s) => s.target);
    assert.deepEqual([...targets].sort((a, b) => a - b), targets, c.id); // steps climb
  }
});

test("Away Team counts finished idle expeditions, and older saves count their history", () => {
  const p = player();
  assert.equal(view(p, "away").value, 0);
  p.quests = { totals: { idleRuns: 4 } };
  assert.equal(view(p, "away").value, 4);
  p.idleHistory = Array.from({ length: 7 }, () => ({}));
  assert.equal(view(p, "away").value, 7);
});

test("Trainer Circuit counts every trainer win, Gym trainers and the rival included", () => {
  const p = player({
    trainerBattles: {
      version: 1,
      trainers: { a: { wins: 2 }, b: { wins: 1 }, c: {} },
      rival: { done: ["rival-1", "rival-2"], last: 0 },
    },
  });
  assert.equal(view(p, "circuit").value, 5);
  assert.equal(view(p, "circuit").ready, true);
  assert.equal(view(p, "circuit").target, 1);
});

test("Shiny Hunter counts shiny Pokémon owned and pays tickets and a revive herb at the end", () => {
  const p = player();
  p.party.push({ id: "b", species: "Pidgey", level: 3, xp: 0, shiny: true }, { id: "c", species: "Rattata", level: 3, xp: 0, shiny: true });
  assert.equal(view(p, "sparkle").value, 2);
  claimResearch(p, { period: "chain", id: "sparkle" }, monday);
  assert.equal(p.tickets, 3);
  assert.equal(view(p, "sparkle").claimed, 1);
  assert.equal(view(p, "sparkle").target, 2);
  const last = CHAINS.find((c) => c.id === "sparkle").steps.at(-1);
  assert.equal(last.rewards.items.revivalherb, 1);
});

test("chain steps open one at a time and item rewards arrive", () => {
  const p = player({
    trainerBattles: { version: 1, trainers: { a: { wins: 20 } }, rival: { done: [], last: 0 } },
  });
  claimResearch(p, { period: "chain", id: "circuit" }, monday); // 1
  claimResearch(p, { period: "chain", id: "circuit" }, monday); // 5
  claimResearch(p, { period: "chain", id: "circuit" }, monday); // 15
  assert.equal(p.items.hyperpotion, 2);
  assert.throws(() => claimResearch(p, { period: "chain", id: "circuit" }, monday), /current step/);
  assert.equal(view(p, "circuit").target, 30);
});

test("finishing an idle expedition counts toward Away Team", async () => {
  const { createGuestClient } = await import("../src/guest.js");
  let raw;
  const store = { getItem: () => raw || null, setItem: (k, v) => (raw = v) };
  const c = createGuestClient(store, { simulated: true });
  c.start("Bulbasaur");
  c.api("idle/start", { region: "route-1", balls: 5, great: 0 });
  c.api("idle/finish", {});
  const p = JSON.parse(raw).player;
  assert.ok((p.quests.totals.idleRuns || 0) >= 1);
});

test("simulated accounts can finish the current step of every chain", async () => {
  const { simulateResearch, chainViews, claimResearch } = await import("../shared/research-quests.js");
  const p = player();
  p.simulated = true;
  assert.ok(chainViews(p).some((c) => !c.ready));
  simulateResearch(p, { period: "chain" });
  assert.ok(chainViews(p).filter((c) => !c.done).every((c) => c.ready));
  const first = chainViews(p).find((c) => c.id === "eggstudy");
  claimResearch(p, { period: "chain", id: "eggstudy" });
  const next = chainViews(p).find((c) => c.id === "eggstudy");
  assert.equal(next.claimed, 1);
  assert.equal(next.ready, false, "the next step needs its own test press");
  simulateResearch(p, { period: "chain" });
  assert.equal(chainViews(p).find((c) => c.id === "eggstudy").ready, true);
  assert.equal(first.claimed, 0);
  assert.throws(() => simulateResearch({ ...p, simulated: false }, { period: "chain" }), /Simulated/);
});

test("the Next card follows the player's main progress: gyms, then the League, then the Pokédex", async () => {
  const { nextGoal } = await import("../shared/next-goal.js");
  const p = player();
  p.badges = [];
  assert.equal(nextGoal(p).kind, "gym");
  assert.equal(nextGoal(p).title, "Brock");
  assert.equal(nextGoal(p).area, "pewter-gym", "tapping the card opens that Gym");
  p.badges = ["boulder"];
  assert.equal(nextGoal(p).title, "Misty");
  p.badges = ["boulder", "cascade", "thunder", "rainbow", "soul", "marsh", "volcano", "earth"];
  assert.equal(nextGoal(p).kind, "road");
  const { trainersAt } = await import("../shared/trainers.js");
  p.trainerBattles = { rival: { done: [] }, trainers: Object.fromEntries(trainersAt("victory-road").map(t => [t.id, { wins: 1 }])) };
  assert.equal(nextGoal(p).kind, "league");
  assert.equal(nextGoal(p).area, "pokemon-league");
  p.trainerBattles = { rival: { done: ["champion"] }, trainers: {} };
  p.pokedex = { seen: [], caught: ["a", "b"] };
  assert.equal(nextGoal(p).kind, "dex");
  assert.equal(nextGoal(p, "nowhere").kind, "dex", "an unknown region falls back to Kanto");
});

test("generic quests rotate through a small list of pictures, steady within a day", async () => {
  const { questArt, QUEST_ART } = await import("../src/quest-ready.js");
  const key = (a) => JSON.stringify(a);
  assert.ok(Array.isArray(QUEST_ART.catch) && QUEST_ART.catch.length >= 4);
  assert.equal(key(questArt("catch", "daily:2026-11-13")), key(questArt("catch", "daily:2026-11-13")));
  const week = new Set(Array.from({ length: 14 }, (_, d) => key(questArt("catch", `daily:2026-11-${10 + d}`))));
  assert.ok(week.size >= 3, "the picture changes from day to day");
  assert.equal(key(questArt("road")), key({ trainer: "leader_brock" }), "a chain keeps its own picture");
});

import { regionOpen } from "../shared/region-content.js";
import { JOHTO_CHAINS, JOHTO_RANK_STEPS, noteJohtoCatch, noteBabyHatched, noteEvolved } from "../shared/johto-journal.js";
test("Johto's chains and Trainer Rank steps 60-100 exist only for a player who has opened Johto", () => {
  const closed = player();
  const open = player();
  open.regionsOpen = ["johto"];
  assert.ok(!regionOpen(closed, "johto"));
  const ids = (p) => chainViews(p, 0).map((c) => c.id);
  for (const c of JOHTO_CHAINS) {
    assert.ok(!ids(closed).includes(c.id), `${c.id} hidden before Johto`);
    assert.ok(ids(open).includes(c.id), `${c.id} shown once Johto is open`);
  }
  const rank = (p) => chainViews(p, 0).find((c) => c.id === "rank");
  assert.equal(rank(closed).total, 5, "Kanto's Trainer Rank ends at Lv. 50");
  assert.equal(rank(open).total, 5 + JOHTO_RANK_STEPS.length);
  // Johto's research adds up to about 8,350 RP (Gym Road and Circuit pay Pokédollars).
  const research = [...JOHTO_CHAINS.filter((c) => !["jroad", "jcircuit"].includes(c.id)).flatMap((c) => c.steps), ...JOHTO_RANK_STEPS].reduce((n, s) => n + (s.rewards.research || 0), 0);
  assert.equal(research, 8350);
});
test("Johto's counters: time of day per catch, babies hatched and Gen II evolutions are each counted once", () => {
  const p = player();
  p.regionsOpen = ["johto"];
  noteJohtoCatch(p, "route-1", 0); // a Kanto place does not count
  assert.equal(p.quests?.johto, undefined);
  noteJohtoCatch(p, "johto-route-29", Date.parse("2026-11-02T08:00:00Z"));
  assert.equal(Object.values(p.quests.johto.tod).reduce((a, b) => a + b, 0), 1);
  noteBabyHatched(p, "Pichu"); noteBabyHatched(p, "Pichu"); noteBabyHatched(p, "Pikachu");
  assert.deepEqual(p.quests.johto.babies, ["pichu"]);
  noteEvolved(p, "Crobat"); noteEvolved(p, "Crobat"); noteEvolved(p, "Raichu"); noteEvolved(p, "Espeon");
  assert.deepEqual(p.quests.johto.evolved, ["crobat", "espeon"]);
  assert.equal(chainViews(p, 0).find((c) => c.id === "jbaby").value, 1);
  assert.equal(chainViews(p, 0).find((c) => c.id === "jevo").value, 2);
});
