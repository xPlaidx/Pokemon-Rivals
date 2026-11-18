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
  // From a locked account, beating a later Champion takes care of what comes before it.
  const msg = runTestTool(p, "beat-champion", { region: "johto" });
  assert.match(msg, /Opened Johto/);
  assert.equal(regionOpen(p, "johto"), true);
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

import { grandChampion } from "../shared/trainers.js";
test("beating Hoenn after Kanto and Johto makes a Grand Champion, once, with the research bonus", () => {
  const p = sim({ research: 0 });
  lockSimulatedRegions(p);
  runTestTool(p, "beat-champion", { region: "kanto" });
  runTestTool(p, "unlock-regions");
  runTestTool(p, "beat-champion", { region: "johto" });
  assert.equal(grandChampion(p), false);
  runTestTool(p, "beat-champion", { region: "hoenn" });
  assert.equal(grandChampion(p), true);
  assert.equal(p.research, 1000);
  assert.equal(p.items.shinycharm, 1, "a trainer without the first charm gets it");
  const eggs = p.eggs.list.filter((e) => e.guaranteedShiny);
  assert.equal(eggs.length, 1);
  assert.equal(p.eggs.shinyIncubator, true, "the Shiny Incubator is part of the bonus");
  assert.ok(eggs.every((e) => e.tier === "legendary"));
  runTestTool(p, "beat-champion", { region: "hoenn" });
  assert.equal(p.research, 1000, "the bonus is paid once");
  assert.equal(p.eggs.list.filter((e) => e.guaranteedShiny).length, 1);
});


import { shinyChanceFor, shinyChance, charmMultiplier } from "../shared/trainer-actions.js";
test("charms raise the shiny odds x2, x4, x8 and x16, never more", () => {
  const base = shinyChance(0);
  assert.equal(shinyChanceFor({}, "Pidgey"), base);
  assert.equal(shinyChanceFor({ items: { shinycharm: 1 } }, "Pidgey"), base * 2);
  assert.equal(shinyChanceFor({ items: { shinycharm: 2 } }, "Pidgey"), base * 4);
  assert.equal(shinyChanceFor({ items: { shinycharm: 3 } }, "Pidgey"), base * 8);
  assert.equal(shinyChanceFor({ items: { shinycharm: 4 } }, "Pidgey"), base * 16);
  assert.equal(charmMultiplier({ items: { shinycharm: 9 } }), 16);
});
import { grantRewards } from "../shared/rewards.js";
test("each charm reward adds one (Pokédexes and the Grand Champion), capped at four", () => {
  const p = { items: { shinycharm: 1 }, eggs: { list: [], counter: 0 } };
  grantRewards(p, { items: { shinycharm: 1 } });
  assert.equal(p.items.shinycharm, 2);
  grantRewards(p, { extraCharm: true });
  assert.equal(p.items.shinycharm, 3);
  grantRewards(p, { items: { shinycharm: 1 } });
  grantRewards(p, { extraCharm: true });
  assert.equal(p.items.shinycharm, 4);
});

import { recordCatch, SHINY_CEILING } from "../shared/trainer-actions.js";
test("with all four charms and a full chain the shiny chance stops at 1 in 25", () => {
  const p = { items: { shinycharm: 4 }, huntTarget: "Pikachu", party: [{ species: "Pikachu" }] };
  for (let n = 0; n < 40; n++) recordCatch(p, { species: "Pikachu" });
  assert.equal(SHINY_CEILING, 1 / 25);
  assert.equal(shinyChanceFor(p, "Pikachu"), 1 / 25);
  const three = { ...p, items: { shinycharm: 3 } };
  assert.ok(shinyChanceFor(three, "Pikachu") <= 1 / 25 + 1e-12);
});

test("beating the Hoenn Champion from a fresh locked account beats Kanto and Johto, opens both and makes a Grand Champion", () => {
  const p = sim();
  lockSimulatedRegions(p);
  const msg = runTestTool(p, "beat-champion", { region: "hoenn" });
  assert.match(msg, /Opened Johto and Hoenn/);
  assert.match(msg, /Grand Champion/);
  assert.equal(grandChampion(p), true);
  assert.equal(regionOpen(p, "hoenn"), true);
  assert.match(runTestTool(p, "beat-champion", { region: "hoenn" }), /already/);
});

test("locking again lets you become a Grand Champion again (the title is cleared, so Hoenn can be beaten a second time)", () => {
  const p = sim();
  lockSimulatedRegions(p);
  runTestTool(p, "beat-champion", { region: "hoenn" });
  const first = p.grandChampionAt;
  assert.ok(first);
  runTestTool(p, "lock-regions");
  assert.equal(p.grandChampionAt, undefined);
  assert.equal(grandChampion(p), false);
  const again = runTestTool(p, "beat-champion", { region: "hoenn" }, undefined, first + 1000);
  assert.match(again, /Grand Champion/);
  assert.equal(p.grandChampionAt, first + 1000);
});
