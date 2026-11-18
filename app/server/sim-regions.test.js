import test from "node:test";
import assert from "node:assert/strict";
import { runTestTool, lockSimulatedRegions } from "../shared/test-tools.js";
import { regionOpen } from "../shared/region-content.js";
import { nextRegionReady, championBeaten } from "../shared/region-progress.js";

const sim = (extra = {}) => ({ simulated: true, party: [], teamIds: [], ...extra }); // no badges array, like a fresh save

test("an old simulated save is locked to Kanto once, then keeps what the tools open", () => {
  const p = sim({ regionsOpen: ["johto", "hoenn"], regionChampions: ["johto"] });
  assert.equal(lockSimulatedRegions(p), true);
  assert.equal(regionOpen(p, "johto"), false);
  assert.equal(regionOpen(p, "hoenn"), false);
  assert.equal(regionOpen(p, "kanto"), true);
  runTestTool(p, "unlock-regions");
  assert.equal(lockSimulatedRegions(p), false, "the lock only runs once");
  assert.equal(regionOpen(p, "hoenn"), true);
});

test("beating the Kanto Champion makes Oak offer Johto; Johto's Champion then offers Hoenn", () => {
  const p = sim();
  lockSimulatedRegions(p);
  assert.equal(nextRegionReady(p), null);
  assert.match(runTestTool(p, "beat-champion", { region: "kanto" }), /Kanto's Champion/);
  assert.equal(championBeaten(p, "kanto"), true);
  assert.equal(nextRegionReady(p), "johto");
  assert.throws(() => runTestTool(p, "beat-champion", { region: "johto" }), /Open that region first/);
  p.regionsOpen = ["johto"];
  runTestTool(p, "beat-champion", { region: "johto" });
  assert.equal(nextRegionReady(p), "hoenn");
});

test("locking again clears the Champion records, and real accounts are untouched", () => {
  const p = sim();
  lockSimulatedRegions(p);
  runTestTool(p, "beat-champion", { region: "kanto" });
  runTestTool(p, "lock-regions");
  assert.equal(championBeaten(p, "kanto"), false);
  assert.equal(nextRegionReady(p), null);
  const real = { badges: [], regionsOpen: ["johto"] };
  assert.equal(lockSimulatedRegions(real), false);
  assert.equal(regionOpen(real, "johto"), true);
  assert.throws(() => runTestTool(real, "unlock-regions"), /Simulated/);
});
