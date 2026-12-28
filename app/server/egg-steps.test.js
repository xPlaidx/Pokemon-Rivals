import test from "node:test";
import assert from "node:assert/strict";
import { addEgg, incubateEgg, eggStatus, HOUR, ensureEggState } from "../shared/eggs.js";
import { applyEggSteps, stepSummary, STEPS_PER_HOUR, DAILY_STEP_CAP } from "../shared/egg-steps.js";

const NOW = Date.UTC(2026, 10, 23, 18, 0, 0);
function player() {
  const p = { name: "T", items: {}, party: [], teamIds: [], regionsOpen: [] };
  ensureEggState(p);
  return p;
}
const withEgg = (p, since = NOW - 2 * HOUR) => {
  const egg = addEgg(p, { species: "Pidgey", tier: "common", now: since });
  incubateEgg(p, egg.id, since);
  return egg;
};

test("1,000 steps are worth an hour of incubation for an egg that was in an incubator while you walked", () => {
  const p = player(), egg = withEgg(p);
  const before = eggStatus(egg, NOW).timeMs;
  const r = applyEggSteps(p, { steps: 3000, from: NOW - 2 * HOUR, to: NOW }, NOW);
  assert.equal(r.credited, 3000);
  assert.equal(eggStatus(egg, NOW).timeMs - before, 3 * HOUR);
});
test("an egg only counts the steps walked after it went into an incubator", () => {
  const p = player();
  p.simulated = true; // three incubators
  const early = withEgg(p, NOW - 4 * HOUR), late = withEgg(p, NOW - 1 * HOUR);
  const r = applyEggSteps(p, { steps: 4000, from: NOW - 4 * HOUR, to: NOW }, NOW);
  assert.equal(early.doneMs, 4 * HOUR, "all four hours of walking");
  assert.equal(Math.round(late.doneMs / HOUR * 100) / 100, 1, "a quarter of the walk, so 1,000 steps' worth");
  assert.ok(r.credited > 0);
});
test("eggs not in an incubator gain nothing", () => {
  const p = player();
  const egg = addEgg(p, { species: "Pidgey", tier: "common", now: NOW - HOUR });
  applyEggSteps(p, { steps: 5000, from: NOW - HOUR, to: NOW }, NOW);
  assert.equal(egg.doneMs || 0, 0);
});
test("a window of time is never counted twice", () => {
  const p = player(), egg = withEgg(p);
  applyEggSteps(p, { steps: 2000, from: NOW - 2 * HOUR, to: NOW }, NOW);
  const once = egg.doneMs;
  applyEggSteps(p, { steps: 2000, from: NOW - 2 * HOUR, to: NOW }, NOW);
  assert.equal(egg.doneMs, once, "the same window again adds nothing");
  applyEggSteps(p, { steps: 1000, from: NOW - HOUR, to: NOW }, NOW);
  assert.equal(egg.doneMs, once, "an overlapping window adds nothing either");
});
test("at most 20,000 steps count each day, and a new day starts fresh", () => {
  const p = player(), egg = withEgg(p, NOW - 20 * HOUR);
  const r = applyEggSteps(p, { steps: 30000, from: NOW - 20 * HOUR, to: NOW }, NOW);
  assert.equal(r.credited, DAILY_STEP_CAP);
  assert.equal(r.capped, true);
  assert.equal(egg.doneMs, 20 * HOUR);
  assert.equal(stepSummary(p, NOW).today, DAILY_STEP_CAP);
  const tomorrow = NOW + 24 * HOUR;
  applyEggSteps(p, { steps: 1000, from: NOW, to: tomorrow }, tomorrow);
  assert.equal(stepSummary(p, tomorrow).today, 1000);
});
test("nonsense is rejected", () => {
  const p = player();
  for (const body of [{ steps: -1, from: 0, to: 1 }, { steps: 1.5, from: 0, to: 1 }, { steps: 10, from: NOW, to: NOW - 1 }, { steps: 10, from: NOW - 10 * 24 * HOUR, to: NOW }, { steps: 10, from: NOW, to: NOW + HOUR }, {}, null])
    assert.throws(() => applyEggSteps(p, body, NOW), /step/i);
  assert.equal(STEPS_PER_HOUR, 1000);
});

import { createGuestClient, GUEST_KEY } from "../src/guest.js";
test("a Local save takes steps through the same eggs/steps route", () => {
  const m = new Map(), storage = { getItem: (k) => m.get(k) || null, setItem: (k, v) => m.set(k, v) };
  const client = createGuestClient(storage);
  client.start("Bulbasaur");
  const save = JSON.parse(m.get(GUEST_KEY));
  const now = Date.now();
  const egg = addEgg(save.player, { species: "Pidgey", tier: "common", now: now - 3 * HOUR });
  incubateEgg(save.player, egg.id, now - 3 * HOUR);
  m.set(GUEST_KEY, JSON.stringify(save));
  const view = client.api("eggs/steps", { steps: 2000, from: now - 3 * HOUR, to: now });
  const after = view.eggs.list.find((e) => e.id === egg.id);
  assert.ok(after.doneMs >= 2 * HOUR - 1000, `the egg gained about two hours (${after.doneMs})`);
  assert.equal(view.eggs.steps.today, 2000);
  assert.throws(() => client.api("eggs/steps", { steps: -5, from: now, to: now }), /step/i);
});

test("the steps question is asked once: after the answer (or if it was already on) it is never asked again", async () => {
  const mem = new Map();
  globalThis.localStorage = { getItem: (k) => (mem.has(k) ? mem.get(k) : null), setItem: (k, v) => mem.set(k, String(v)), removeItem: (k) => mem.delete(k) };
  const steps = await import("../src/steps.js");
  assert.equal(steps.stepsAsked(), false);
  steps.markStepsAsked();
  assert.equal(steps.stepsAsked(), true);
  mem.clear();
  mem.set("rivals.steps.on", "1"); // turned on in the earlier beta
  assert.equal(steps.stepsAsked(), true, "someone who already has it on is not asked");
  assert.equal(steps.stepsAvailable(), false, "no native bridge outside the iPhone app, so nobody there is asked");
  delete globalThis.localStorage;
});
