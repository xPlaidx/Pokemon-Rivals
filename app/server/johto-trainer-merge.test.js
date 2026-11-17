import test from "node:test";
import assert from "node:assert/strict";
import { trainerStatus, trainerList, gymAt, gymLeadersOf, leagueInfo, leagueBlocked, startLeagueRun, awardTrainerWin, trainerDef, partyFor, rivalStepsOf, readTrainerBattles } from "../shared/trainers.js";
import { levelCapIn, championBeaten } from "../shared/region-progress.js";

const johtoPlayer = (extra = {}) => ({
  name: "t", badges: [], party: [{ id: "a", species: "Chikorita", level: 20 }, { id: "b", species: "Pidgey", level: 20 }, { id: "c", species: "Rattata", level: 20 }],
  teamIds: ["a", "b", "c"], regionsOpen: ["johto"], currentRegion: "johto", regionStarters: { johto: "Chikorita" }, tickets: 3,
  trainer: { xp: 99999, sources: {} }, pokedex: { seen: [], caught: [] }, items: {}, trainerBattles: { rival: { done: [] }, trainers: {} },
  ...extra,
});

test("Johto's eight Gyms are real places with their trainers before the leader", () => {
  assert.equal(gymLeadersOf("johto").length, 8);
  assert.equal(gymLeadersOf("kanto").length, 8);
  const gym = gymAt("violet-gym");
  assert.equal(gym.name, "Falkner");
  const list = trainerList(johtoPlayer(), "violet-gym");
  assert.equal(list.at(-1).id, "violet-gym");
  assert.ok(list.length >= 2, "gym trainers come first");
  assert.equal(list.at(-1).state, "locked", "the leader waits for the Gym's trainers");
});

test("Silver brings the starter that beats the Johto starter, at the right places", () => {
  const p = johtoPlayer();
  const first = rivalStepsOf("johto")[0];
  assert.equal(partyFor(p, first)[0].species, "Cyndaquil");
  assert.equal(partyFor({ ...p, regionStarters: { johto: "Totodile" } }, first)[0].species, "Chikorita");
  assert.equal(trainerList(p, "johto-cherrygrove-city")[0].id, first.id);
  assert.equal(trainerStatus(p, first.id).state, "ready");
  assert.equal(trainerStatus(p, rivalStepsOf("johto")[1].id).state, "locked");
});

test("the Johto League needs all eight Johto badges, is its own ladder, and crowns a Johto Champion", () => {
  const p = johtoPlayer();
  assert.match(leagueBlocked(p), /8 Gym badges/);
  p.badges = ["zephyr", "hive", "plain", "fog", "storm", "mineral", "glacier", "rising"];
  p.trainerBattles.rival.done = rivalStepsOf("johto").filter((r) => r.kind === "rival").slice(0, 6).map((r) => r.id);
  assert.equal(leagueBlocked(p), null);
  const info = leagueInfo(p);
  assert.equal(info.region, "johto");
  assert.equal(info.total, 5);
  startLeagueRun(p);
  assert.equal(p.leagueRun.region, "johto");
  for (const step of rivalStepsOf("johto").filter((r) => r.kind === "elite" || r.kind === "champion")) {
    assert.equal(trainerStatus(p, step.id).state, "ready", step.id);
    awardTrainerWin(p, { trainerId: step.id, party: step.party }, [], () => 0);
  }
  assert.ok(championBeaten(p, "johto"));
  assert.ok(!p.trainerBattles.rival.done.includes("champion"), "Kanto's Champion record is untouched");
  assert.equal(levelCapIn(p, "johto"), 100);
  assert.equal(trainerStatus(p, rivalStepsOf("johto").at(-1).id).state, "ready", "Silver's last fight opens after the Champion");
});

test("Kanto's Bruno and Johto's Bruno are different trainers; Kanto is unchanged", () => {
  assert.notEqual(trainerDef("elite-bruno").region, "johto");
  assert.equal(trainerDef("elite-bruno-johto").region, "johto");
  assert.equal(readTrainerBattles({}).rival.done.length, 0);
});

import { regionReady, openRegion } from "../shared/region-progress.js";
import { regionOpen } from "../shared/region-content.js";
import { assertArea } from "../shared/expeditions.js";
test("Oak offers Johto only to Kanto's Champion; opening gives the chosen partner once and moves the player there", () => {
  const p = johtoPlayer({ regionsOpen: [], currentRegion: "kanto", regionStarters: undefined, party: [{ id: "k1", species: "Charizard", level: 60 }], teamIds: ["k1"] });
  assert.equal(regionReady(p, "johto"), false);
  assert.throws(() => openRegion(p, "johto", "Chikorita", { id: "s1" }), /Champion/);
  assert.throws(() => assertArea("johto-route-29", "land", p), /coming soon/);
  p.trainerBattles.rival.done.push("champion");
  assert.equal(regionReady(p, "johto"), true);
  assert.throws(() => openRegion(p, "johto", "Charmander", { id: "s1" }), /starters/);
  const { given, swaps } = openRegion(p, "johto", "Totodile", { id: "s1" });
  assert.equal(given.level, 5);
  assert.ok(regionOpen(p, "johto"));
  assert.equal(p.currentRegion, "johto");
  assert.equal(swaps.length, 1, "the Lv. 60 Charizard is over Johto's cap, so a swap is offered");
  assert.doesNotThrow(() => assertArea("johto-route-29", "land", p));
  assert.equal(regionReady(p, "johto"), false);
  assert.throws(() => openRegion(p, "johto", "Totodile", { id: "s2" }), /already open/);
});
