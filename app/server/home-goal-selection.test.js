import { test } from "node:test";
import assert from "node:assert/strict";
import { advanceHomeGoals, speciesGoalRow } from "../src/home-goal-selection.js";

const row = (id, value, target = 100, extra = {}) => ({ id, value, target, ...extra });
const names = (state) => state.rows.map(r => r.rowKey || r.id);

test("Home ignores completed and claimed goals, and has a real empty state", () => {
  const rows = [row("milestone", 100, 100, { done: true }), row("claimed", 100, 100, { claimedOut: true })];
  assert.deepEqual(names(advanceHomeGoals(null, rows, { visit: true })), []);
});

test("Completed thresholds stay out of preview even with a reward waiting or a missing flag", () => {
  const rows = [row("reward1", 100, 100, { ready: true }), row("reward2", 60, 60, { ready: true }),
    row("points-met", 350, 350), row("points-exceeded", 500, 350),
    row("fishing", 12, 30), row("unstarted", 0)];
  const first = advanceHomeGoals(null, rows, { visit: true });
  assert.deepEqual(names(first), ["fishing"]);
  assert.equal(first.readyCount, 2);
  assert.deepEqual(names(advanceHomeGoals(first, rows, { visit: true })), ["fishing"]);
});

test("Max species points show the remaining level progress rather than 350/350", () => {
  const torkoal = speciesGoalRow({ family: "Torkoal", rank: 4, ranks: 5, claimed: 4, ready: 0,
    raised: false, points: 350, level: 38, next: 350 });
  assert.deepEqual([torkoal.text, torkoal.value, torkoal.target], ["Raise one to Lv. 50", 38, 50]);
  assert.deepEqual(names(advanceHomeGoals(null, [torkoal])), ["species:Torkoal"]);
  const ready = speciesGoalRow({ family: "Torkoal", rank: 5, ranks: 5, claimed: 4, ready: 1,
    raised: true, points: 350, level: 50, next: 350 });
  assert.deepEqual(names(advanceHomeGoals(null, [ready])), []);
  assert.equal(advanceHomeGoals(null, [ready]).readyCount, 1);
});

test("Normal refreshes stay steady, but recent progress gets a slot", () => {
  const rows = [row("collector", 80), row("eggs", 70), row("battle", 50), row("fishing", 1)];
  const first = advanceHomeGoals(null, rows, { visit: true });
  assert.deepEqual(names(advanceHomeGoals(first, rows.map(r => ({ ...r })))), names(first));
  const next = advanceHomeGoals(first, [...rows.slice(0, -1), row("fishing", 2)]);
  assert.equal(names(next)[0], "fishing");
  assert.deepEqual(names(advanceHomeGoals(next, [...rows.slice(0,-1), row("fishing", 2)])), names(next));
});

test("Revisiting Home rotates the relevant set even when nothing changed", () => {
  const rows = [row("collector", 80), row("eggs", 80), row("species-research", 65, 100, { rowKey: "eevee" }),
    row("species-research", 50, 100, { rowKey: "staryu" }), row("not-started", 0)];
  let state;
  const seen = new Set();
  for (let i = 0; i < 4; i++) {
    state = advanceHomeGoals(state, rows, { visit: true });
    assert.equal(new Set(names(state)).size, 2);
    for (const n of names(state)) seen.add(n);
  }
  assert.deepEqual([...seen].sort(), ["collector", "eevee", "eggs", "staryu"]);
});
