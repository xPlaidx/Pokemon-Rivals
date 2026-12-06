import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { chainViews, CHAINS } from "../shared/research-quests.js";
import { readyLongTermGoals, readyResearchField } from "../src/quest-ready.js";

const src = (f) => readFileSync(new URL(`../src/${f}`, import.meta.url), "utf8");

test("Oak's ticket supplies show only on Research, never on Goals", () => {
  const goals = src("Goals.jsx");
  const uses = goals.match(/<AreaQuests[^>]*>/g) || [];
  assert.ok(uses.length >= 1);
  for (const u of uses) assert.match(u, /skipTickets/);
  assert.match(src("ResearchWallet.jsx"), /pallet-town/);
});

test("the ready-to-claim lists never overlap between Goals and Research", () => {
  const p = { name: "T", simulated: true, areaQuests: { ticketRuns: Array.from({ length: 80 }, (_, i) => `r${i}`) }, party: [], badges: [], pokedex: { caught: [], seen: [] }, items: {}, quests: {}, regionsOpen: [] };
  const research = readyResearchField(p);
  assert.ok(research.length > 0);
  const goalKeys = new Set(readyLongTermGoals(p).map((r) => r.goal.id));
  for (const r of research) assert.equal(goalKeys.has(r.goal.id), false);
});

test("chain views carry their region so Goals can group them", () => {
  const p = { simulated: true, regionsOpen: ["kanto", "johto", "hoenn", "sinnoh"], party: [], badges: [], pokedex: { caught: [], seen: [] }, items: {}, quests: {} };
  const views = chainViews(p);
  assert.ok(views.length > 0);
  for (const v of views) assert.equal(v.region, CHAINS.find((c) => c.id === v.id).region || null);
});

test("reward views skip static species reference data without mutating the save or changing badges", async () => {
  const { setup } = await import("./test-support/hoenn-journey.js");
  const { draftOf } = await import("../src/view-cache.js");
  const { readyGoals, readyOakRequests, shownReadyGoals, shownReadyLongTermGoals, shownReadyResearchField, shownReadyOakRequests } = await import("../src/quest-ready.js");
  const { speciesData } = await import("../shared/game-data.js");
  const p = setup().client.api("me");
  p.party = Array.from({ length: 300 }, (_, i) => {
    const m = p.party[i % p.party.length];
    return { ...m, id: `box-${i}`, shiny: i % 13 === 0, referenceData: speciesData(m.species, m.form) };
  });
  p.areaQuests.ticketRuns = Array.from({ length: 80 }, (_, i) => `run-${i}`);
  const saved = JSON.stringify(p);
  const copy = draftOf(p);
  assert.equal(copy.party.length, p.party.length);
  assert.ok(copy.party.every(mon => !Object.hasOwn(mon, "referenceData")));
  assert.deepEqual(shownReadyGoals(p), readyGoals(p));
  assert.deepEqual(shownReadyLongTermGoals(p), readyLongTermGoals(p));
  assert.deepEqual(shownReadyResearchField(p), readyResearchField(p));
  assert.deepEqual(shownReadyOakRequests(p), readyOakRequests(p));
  assert.equal(JSON.stringify(p), saved);
});
