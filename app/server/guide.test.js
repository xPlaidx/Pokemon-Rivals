import test from "node:test";
import assert from "node:assert/strict";
import { pickGuide, guideCandidates, isNewcomer, firstSteps } from "../shared/guide.js";
import { trainerThreshold } from "../shared/trainer-progress.js";
import { gymTrainersLeft } from "../shared/trainers.js";

const newPlayer = (over = {}) => ({
  name: "Ash#4821",
  party: [{ id: "a", species: "Charmander", level: 5, xp: 0 }],
  pokedex: { seen: ["charmander"], caught: ["charmander"] },
  trainer: { xp: 0, sources: {}, monLevels: {}, areas: [] },
  tickets: 7,
  badges: [],
  ...over,
});
const afterBasics = (over = {}) =>
  newPlayer({
    pokedex: { seen: ["charmander", "pidgey"], caught: ["charmander", "pidgey"] },
    trainer: { xp: 0, sources: { trainers: 100 }, monLevels: {}, areas: ["route-1"] },
    idleSummary: { acknowledged: true },
    ...over,
  });

test("a brand-new trainer sees a Welcome card, never a Gym leader", () => {
  const p = newPlayer();
  assert.ok(isNewcomer(p));
  const card = pickGuide(p);
  assert.equal(card.kind, "welcome");
  assert.equal(card.title, "Welcome, Ash!", "the #number is not part of the greeting");
  assert.equal(card.species, "Charmander");
  assert.deepEqual(card.progress, { value: 0, target: 4 });
  assert.equal(card.go.page, "explore");
  assert.ok(!JSON.stringify(card).includes("Brock"));
});

test("the welcome card follows the first steps one at a time", () => {
  const p = newPlayer({ trainer: { xp: 0, sources: {}, monLevels: {}, areas: ["route-1"] } });
  let card = pickGuide(p);
  assert.match(card.title, /Catch a wild Pokémon/);
  assert.equal(card.progress.value, 1);
  p.pokedex.caught.push("pidgey");
  card = pickGuide(p);
  assert.match(card.title, /Win a trainer battle/);
  p.trainer.sources.trainers = 80;
  assert.ok(!isNewcomer(p), "after explore, catch and a trainer win the Welcome card is done");
  assert.equal(firstSteps(p).filter((s) => s.done).length, 3);
});

test("after the first steps it suggests what is relevant, and Brock only when the player is ready", () => {
  const far = pickGuide(afterBasics());
  assert.notEqual(far.kind, "welcome");
  assert.ok(!/Challenge Brock/.test(far.title), "not ready for Brock yet");
  assert.match(far.title, /Trainer Lv\. 3|Catch \d+ more/);

  // Level and Pokédex are enough, but the Gym trainers still come first
  const mid = afterBasics({
    trainer: { xp: trainerThreshold(3) + 10, sources: { trainers: 100 }, monLevels: {}, areas: ["route-1"] },
    pokedex: { seen: ["a", "b", "c"], caught: ["a", "b", "c"] },
  });
  assert.match(pickGuide(mid).title, /Gym trainers/);

  // Everything met: challenge the Gym leader
  const ready = structuredClone(mid);
  const rows = {};
  for (const t of gymTrainersLeft(ready, "pewter-gym")) rows[t.id] = { wins: 1 };
  ready.trainerBattles = { version: 1, trainers: rows, rival: { done: [], last: 0 } };
  ready.gymRun = { active: true, gym: "pewter-gym", step: gymTrainersLeft(ready, "pewter-gym").length };
  const card = pickGuide(ready);
  assert.equal(card.title, "Challenge Brock");
  assert.equal(card.go.area, "pewter-gym");
});

test("full tickets and new places are surfaced when they matter", () => {
  const p = afterBasics({ tickets: 10 });
  const ids = guideCandidates(p, { newAreas: 2, newAreaNames: ["Route 2", "Viridian Forest"] }).map((c) => c.id);
  assert.ok(ids.includes("tickets-full") && ids.includes("new-areas"));
  // an idle expedition that is already running means the tickets are not being wasted
  assert.ok(!guideCandidates(afterBasics({ tickets: 10, idleExpedition: { endsAt: Date.now() + 1000 } })).some((c) => c.id === "tickets-full"));
});

test("the guide learns: dismissed cards are hidden, and ignored kinds drop down", () => {
  const p = afterBasics({ tickets: 10 });
  const ctx = { now: 1_000_000, newAreas: 1, newAreaNames: ["Route 2"] };
  const first = pickGuide(p, ctx);
  // snoozing the top card ("Not now") shows the next one for a day, then it returns
  const snoozed = pickGuide(p, ctx, { snooze: { [first.id]: ctx.now + 86400000 } });
  assert.notEqual(snoozed.id, first.id);
  assert.equal(pickGuide(p, { ...ctx, now: ctx.now + 86400001 }, { snooze: { [first.id]: ctx.now + 86400000 } }).id, first.id);
  // a kind that was shown many times and never tapped loses to another
  const tiredTickets = pickGuide(p, ctx, { kinds: { tickets: { shown: 8, taps: 0 } } });
  assert.notEqual(tiredTickets.id, "tickets-full");
});

test("coming back after days away greets the player", () => {
  const card = pickGuide(afterBasics({ tickets: 10 }), { daysAway: 3 });
  assert.equal(card.eyebrow, "Welcome back");
  assert.match(card.subtitle, /3 days away/);
  assert.equal(pickGuide(newPlayer(), { daysAway: 5 }).eyebrow, "Getting started", "a new trainer still gets the plain welcome, not Welcome back");
});

test("simulated accounts skip the welcome card", () => {
  assert.notEqual(pickGuide({ ...newPlayer(), simulated: true }).kind, "welcome");
});

test("level-cap guidance checks every selected party member, not boxed Pokémon", async () => {
  const { partyAtCap } = await import("../shared/guide.js");
  const p = { teamIds: ["a", "b"], party: [
    { id: "a", level: 10 }, { id: "b", level: 11 }, { id: "boxed", level: 50 },
  ] };
  assert.equal(partyAtCap(p, 14), false);
  p.party[0].level = 14;
  assert.equal(partyAtCap(p, 14), false);
  p.party[1].level = 14;
  assert.equal(partyAtCap(p, 14), true);
  p.teamIds = [];
  assert.equal(partyAtCap(p, 14), false);
});
