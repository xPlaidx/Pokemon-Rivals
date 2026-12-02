import test from "node:test";
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import data from "../shared/data/johto-route-trainers.json" with { type: "json" };
import { trainersAt, trainerDef, displayName } from "../shared/trainers.js";
import { areaFor } from "../shared/expeditions.js";
import { catalog } from "../shared/game-data.js";
import { CLASS_VALUES } from "../shared/money.js";
import { createGuestClient } from "../src/guest.js";

test("Johto locations carry every HeartGold trainer, each with a real place, team and portrait", () => {
  const all = Object.values(data.areas).flat();
  assert.equal(all.length, 240);
  assert.deepEqual(trainersAt("johto-route-30").map((t) => displayName(t)).sort(), ["Bug Catcher Don", "Youngster Joey", "Youngster Mikey"]);
  assert.equal(trainersAt("johto-union-cave").length, 12, "no cap per location");
  for (const [area, list] of Object.entries(data.areas)) {
    assert.ok(areaFor(area), area);
    for (const entry of list) {
      const t = trainerDef(entry.id);
      assert.deepEqual([t.kind, t.area, t.region], ["route", area, "johto"], entry.id);
      assert.ok(t.name && t.class && t.party.length >= 1 && t.party.length <= 6, entry.id);
      for (const m of t.party) assert.ok(catalog.pokemon[m.species.toLowerCase().replace(/[^a-z0-9]/g, "")] && m.level >= 2 && m.level <= 100, `${entry.id} ${m.species}`);
      assert.ok(existsSync(new URL(`../public/emerald/trainers/${t.pic}.png`, import.meta.url)), `${entry.id} ${t.pic}`);
    }
  }
  assert.ok(all.some((t) => t.double), "double-battle pairs are included");
  assert.ok(CLASS_VALUES["Ace Trainer"]);
});

test("Lance and Clair fight together in the Dragon's Den, as a double battle after the Johto League", async () => {
  const { trainerStatus } = await import("../shared/trainers.js");
  const t = trainerDef("johto-lance-and-clair");
  assert.deepEqual([t.area, t.double, t.party.length], ["johto-dragons-den", true, 6]);
  assert.deepEqual(t.party.slice(0, 2).map((m) => m.species), ["Gyarados", "Dragonair"], "one lead each");
  const p = { regionsOpen: ["johto"], badges: [], trainer: { xp: 0 }, trainerBattles: { trainers: {}, rival: { done: ["champion"] } } };
  assert.equal(trainerStatus(p, t.id).state, "locked");
  let raw;
  const c = createGuestClient({ getItem: () => raw || null, setItem: (k, v) => (raw = v) }, { simulated: true });
  c.start("Bulbasaur");
  const d = JSON.parse(raw);
  d.player.party.push({ ...structuredClone(d.player.party[0]), id: "second" });
  d.player.teamIds.push("second");
  raw = JSON.stringify(d);
  assert.equal(c.api("trainer/battle", { id: t.id }).battle.format, "doubles");
});

test("Johto's Victory Road has trainers, and the League waits for all of them", async () => {
  const { roadTrainersLeft, leagueBlocked } = await import("../shared/trainers.js");
  const road = trainersAt("johto-victory-road-jk");
  assert.equal(road.length, 8);
  assert.ok(road.some((t) => t.double), "one double battle");
  for (const t of road) {
    const top = Math.max(...t.party.map((m) => m.level));
    assert.ok(top >= 38 && top <= 41, `${t.id} tops out at the Rising Badge cap (41)`);
  }
  const p = { simulated: true, trainerBattles: { version: 1, trainers: {}, rival: { done: [], last: 0 } } };
  assert.equal(roadTrainersLeft(p, "johto").length, 8);
  assert.match(leagueBlocked(p, "johto"), /Cross Victory Road first: beat its 8 trainers/);
  for (const t of road) p.trainerBattles.trainers[t.id] = { wins: 1 };
  assert.equal(roadTrainersLeft(p, "johto").length, 0);
});
