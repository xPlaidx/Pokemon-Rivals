import { test } from "node:test";
import assert from "node:assert/strict";
import { advanceHomeGoals } from "../src/home-goal-selection.js";

const row = (id, value, target = 100, extra = {}) => ({ id, value, target, ...extra });
const names = (state) => state.rows.map(r => r.rowKey || r.id);

test("Home ignores completed and claimed goals, and has a real empty state", () => {
  const rows = [row("milestone", 100, 100, { done: true }), row("claimed", 100, 100, { claimedOut: true })];
  assert.deepEqual(names(advanceHomeGoals(null, rows, { visit: true })), []);
});

test("A ready reward does not crowd out the player's active goal", () => {
  const rows = [row("reward1", 100, 100, { ready: true }), row("reward2", 60, 60, { ready: true }),
    row("fishing", 12, 30), row("unstarted", 0)];
  const first = advanceHomeGoals(null, rows, { visit: true });
  assert.deepEqual(names(first), ["reward1", "fishing"]);
  assert.equal(first.readyCount, 2);
  const next = advanceHomeGoals(first, rows, { visit: true });
  assert.deepEqual(names(next), ["reward2", "fishing"]);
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
