import { test } from "node:test";
import assert from "node:assert/strict";
import { logMoment, ensureTimeline, TIMELINE_MAX } from "../shared/timeline.js";
import { registerDex, addTrainerXP, trainerThreshold } from "../shared/trainer-progress.js";
import { recordCatch } from "../shared/trainer-actions.js";

const player = () => ({ party: [], teamIds: [], pokedex: { caught: [], seen: [] }, trainer: { xp: 0, sources: {}, monLevels: {}, areas: [] } });

test("the timeline records first catches, shinies and Trainer levels", () => {
  const p = player();
  ensureTimeline(p, 1);
  assert.deepEqual(p.timeline, [{ at: 1, kind: "start" }]);
  registerDex(p, "Pidgey", true);
  registerDex(p, "Pidgey", true);
  recordCatch(p, { species: "Rattata", shiny: true });
  addTrainerXP(p, trainerThreshold(3), "test");
  const kinds = p.timeline.map((m) => m.kind);
  assert.deepEqual(kinds.filter((k) => k === "dex").length, 2, "Pidgey once, then Rattata");
  assert.ok(kinds.includes("shiny"));
  assert.ok(p.timeline.some((m) => m.kind === "level" && m.level === 3));
  assert.equal(p.timeline.find((m) => m.kind === "dex").number, 1);
});

test("the timeline keeps the newest moments and uses a fixed clock while an expedition settles", () => {
  const p = player();
  for (let i = 0; i < TIMELINE_MAX + 5; i++) logMoment(p, "dex", { species: "Pidgey" }, i);
  assert.equal(p.timeline.length, TIMELINE_MAX);
  assert.equal(p.timeline[0].at, 5);
  p.momentClock = 42;
  logMoment(p, "shiny", {}, 999);
  assert.equal(p.timeline.at(-1).at, 42);
});
