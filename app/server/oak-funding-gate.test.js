import test from "node:test";
import assert from "node:assert/strict";
import { donateResearch, projectLock, PROJECTS } from "../shared/items.js";
import { trainerThreshold } from "../shared/trainer-progress.js";

const base = (caught, level) => ({
  research: 1000,
  party: [],
  items: {},
  badges: [],
  pokedex: { seen: [], caught: Array.from({ length: caught }, (_, i) => `mon${i}`) },
  trainer: { xp: trainerThreshold(level), sources: {}, monLevels: {}, areas: [] },
  oak: { projects: {}, trades: {} },
});

test("Oak projects take funding only once their level and Pokédex requirements are met", () => {
  const project = PROJECTS.find((g) => g.dex && !g.requires && !g.badges && !g.milestone && !g.region);
  const few = base(Math.max(0, project.dex - 1), project.level);
  assert.match(projectLock(few, project) || "", /Pokédex/);
  assert.throws(() => donateResearch(few, { id: project.id, amount: 50 }), /not open yet/);
  assert.equal(few.research, 1000, "nothing was spent");
  const enough = base(project.dex, project.level);
  assert.equal(projectLock(enough, project), null);
  assert.equal(donateResearch(enough, { id: project.id, amount: 50 }), 50);
  const low = base(project.dex, 1);
  if (project.level > 1) assert.throws(() => donateResearch(low, { id: project.id, amount: 50 }), /not open yet/);
});
