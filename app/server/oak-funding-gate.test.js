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

test("Oak contributions never spend more than the project still needs", () => {
  const project = PROJECTS.find((g) => g.dex && !g.requires && !g.badges && !g.milestone && !g.region);
  const mk = (funded, research) => {
    const p = base(project.dex, project.level);
    p.research = research;
    p.oak.projects[project.id] = funded;
    return p;
  };
  const p = mk(project.cost - 50, 1000);
  assert.equal(donateResearch(p, { id: project.id, amount: 250 }), 50, "+250 with 50 left spends 50");
  assert.equal(p.research, 950);
  assert.equal(p.oak.projects[project.id], project.cost);
  const a = mk(project.cost - 50, 1000);
  assert.equal(donateResearch(a, { id: project.id, amount: 100 }), 50);
  const m = mk(project.cost - 50, 1000);
  assert.equal(donateResearch(m, { id: project.id, amount: "max" }), 50, "Max fills what is needed");
  assert.equal(m.research, 950);
  const few = mk(0, 30);
  assert.equal(donateResearch(few, { id: project.id, amount: "max" }), 30, "Max pours in every point held");
  assert.equal(few.research, 0);
  assert.throws(() => donateResearch(mk(0, 0), { id: project.id, amount: "max" }), /Not enough/);
  assert.throws(() => donateResearch(mk(project.cost, 99), { id: project.id, amount: "max" }), /fully funded/);
  assert.throws(() => donateResearch(mk(0, 99), { id: project.id, amount: 75 }), /Choose/);
  assert.throws(() => donateResearch(mk(0, 10), { id: project.id, amount: 50 }), /Not enough/);
});
