import test from "node:test";
import assert from "node:assert/strict";
import { PROJECTS, projectsFor, projectLock, projectReady, PROJECT_TRACKS } from "../shared/items.js";
import { MART, martLock } from "../shared/mart.js";
import { trainerThreshold } from "../shared/trainer-progress.js";
import { daycarePairs } from "../shared/eggs.js";

const player = (extra = {}) => ({
  name: "j", party: [], teamIds: [], items: {}, oak: { projects: {}, bonuses: {} }, pokedex: { seen: [], caught: Array.from({ length: 170 }, (_, i) => `x${i}`) },
  trainer: { xp: trainerThreshold(70), sources: {} }, badges: [], ...extra,
});
const JOHTO = ["jstones", "jitems", "jgear", "jlucky", "daycare3"];

test("Johto's five research projects cost 17,200 RP and are invisible until Johto opens", () => {
  const johto = PROJECTS.filter((g) => g.region === "johto");
  assert.deepEqual(johto.map((g) => g.id), JOHTO);
  assert.equal(johto.reduce((n, g) => n + g.cost, 0), 17200);
  const closed = player(), open = player({ regionsOpen: ["johto"] });
  assert.ok(projectsFor(closed).every((g) => !g.region));
  assert.deepEqual(projectsFor(open).filter((g) => g.region).map((g) => g.id), JOHTO);
  assert.ok(PROJECT_TRACKS.find((t) => t.id === "johto").ids.every((id) => JOHTO.includes(id)));
});
test("a Johto project needs Johto open, that many Johto badges (Kanto's do not count), its Trainer level and the one before it", () => {
  const g = (id) => PROJECTS.find((x) => x.id === id);
  const kantoBadges = ["boulder", "cascade", "thunder", "rainbow", "soul", "marsh", "volcano", "earth"];
  assert.equal(projectLock(player({ badges: kantoBadges }), g("jstones")), "A new region");
  const open = player({ regionsOpen: ["johto"], badges: kantoBadges });
  assert.match(projectLock(open, g("jstones")), /1 Johto badge/);
  open.badges.push("zephyr");
  assert.equal(projectLock(open, g("jstones")), null);
  assert.match(projectLock(open, g("jitems")), /Finish Johto stone research/);
  open.oak.projects.jstones = 1600;
  assert.match(projectLock(open, g("jitems")), /3 Johto badges/);
  assert.equal(projectLock(player({ simulated: true }), g("jlucky")), null, "simulated accounts skip every gate");
});
test("Johto's Mart stock is unlocked by Johto's projects, not Kanto's", () => {
  for (const id of ["sun_stone"]) assert.equal(MART[id].project, "jstones");
  for (const id of ["kingsrock", "dragonscale", "upgrade"]) assert.equal(MART[id].project, "jitems");
  for (const id of ["soothebell", "lightball", "thickclub", "stick", "luckypunch", "metalpowder"]) assert.equal(MART[id].project, "jgear");
  for (const id of ["luckyegg", "amuletcoin"]) assert.equal(MART[id].project, "jlucky");
  const p = player({ regionsOpen: ["johto"], badges: ["zephyr"] });
  p.oak.projects.mastery = 4800; // Kanto's Mastery no longer opens Lucky Egg
  assert.match(martLock(p, "luckyegg"), /Oak: Lucky research/);
  assert.match(martLock(p, "sun_stone"), /Oak: Johto stone research/);
});
test("a third Day Care pair comes with the Third Day Care pair project, and simulated accounts have three", () => {
  assert.equal(daycarePairs({ simulated: true }), 3);
  assert.equal(daycarePairs(player()), 0);
});
