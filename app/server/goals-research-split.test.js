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
