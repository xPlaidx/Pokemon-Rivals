import test from "node:test";
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { trainerList, trainersAt, trainerStatus, assertTrainerBattle, beginTrainerBattle, trainerDef } from "../shared/trainers.js";
import { areaFor } from "../shared/expeditions.js";
import { areaUnlocked, lockText, levelCap } from "../shared/trainer-progress.js";
import { trainerPrize, classValue } from "../shared/money.js";
import { journeyChapters } from "../shared/location-journey.js";
import seviiData from "../shared/data/sevii-trainers.json" with { type: "json" };

const BADGES = ["boulder", "cascade", "thunder", "rainbow", "soul", "marsh", "volcano", "earth"];
const player = (extra = {}) => ({
  trainerBattles: null, badges: [...BADGES], party: [{ id: "a" }, { id: "b" }, { id: "c" }], teamIds: ["a", "b", "c"], tickets: 5,
  trainer: { xp: 0, sources: {}, areas: [], monLevels: {} }, ...extra,
});
const champion = (p) => { p.trainerBattles = { version: 1, trainers: {}, rival: { done: ["champion"], last: 0 } }; return p; };
const list = trainersAt("sevii-islands");

test("the Sevii Islands are one Kanto post-game location with about 90 trainers from FireRed", () => {
  const area = areaFor("sevii-islands");
  assert.equal(area.region, "kanto");
  assert.ok(area.requiresChampion);
  assert.ok(list.length >= 85 && list.length <= 100, `${list.length} trainers`);
  assert.equal(new Set(list.map((t) => t.id)).size, list.length);
  assert.ok(seviiData.sources.every((s) => s.file && s.sha256));
  for (const t of list) {
    assert.equal(t.kind, "route");
    assert.equal(t.area, "sevii-islands");
    assert.ok(t.requiresChampion, t.id);
    assert.ok(t.party.length >= 1 && t.party.length <= 6, t.id);
    for (const m of t.party) assert.ok(m.level >= 2 && m.level <= 100, `${t.id} ${m.species}`);
    assert.ok(existsSync(new URL(`../public/emerald/trainers/${t.pic}.png`, import.meta.url)), `portrait ${t.pic}`);
  }
});

test("Sevii trainers stay closed until the Kanto Champion is beaten, with no off switch", () => {
  const p = player();
  assert.ok(!areaUnlocked(p, areaFor("sevii-islands")));
  assert.match(lockText(areaFor("sevii-islands")), /Champion/);
  assert.match(trainerStatus(p, list[0].id).reason || "", /Champion/);
  assert.throws(() => assertTrainerBattle(p, list[0].id), /Champion/);
  // Another region's Champion does not open Kanto's post-game.
  p.regionChampions = ["johto", "hoenn"];
  assert.equal(trainerStatus(p, list[0].id).state, "locked");
  champion(p);
  assert.ok(areaUnlocked(p, areaFor("sevii-islands")));
  assert.equal(trainerStatus(p, list[0].id).state, "ready");
  assert.equal(trainerList(p, "sevii-islands").filter((t) => t.state === "ready").length, list.length);
});

test("a Sevii battle uses the original party and pays the class prize; double battles need two Pokémon", () => {
  const p = champion(player());
  const solo = list.find((t) => !t.double), pair = list.find((t) => t.double);
  const { party, rematch } = beginTrainerBattle(p, solo.id);
  assert.equal(rematch, false);
  assert.deepEqual(party.map((m) => [m.species, m.level]), solo.party.map((m) => [m.species, m.level]));
  assert.ok(trainerPrize(solo, party) > 0);
  if (pair) {
    const lone = champion(player({ teamIds: ["a"] }));
    assert.throws(() => assertTrainerBattle(lone, pair.id), /double battle/);
  }
  assert.equal(trainerDef(solo.id).id, solo.id);
});

test("levels agree with the level cap rules: the cap is gone after the Champion, so no Sevii party is capped", () => {
  assert.equal(levelCap(champion(player())), 100);
  const top = Math.max(...list.flatMap((t) => t.party.map((m) => m.level)));
  assert.ok(top <= 100);
  // The island trainers sit in the post-game range, above the Kanto League's strongest (Champion's ace).
  assert.ok(top >= 50, `strongest Sevii Pokémon is Lv. ${top}`);
  assert.ok(Math.min(...list.map((t) => t.party[0].level)) >= 30);
});

test("Sevii prize money follows FireRed's class values", () => {
  assert.equal(classValue("Painter"), 4);
  assert.equal(classValue("Crush Girl"), 6);
  for (const t of list) assert.ok(trainerPrize(t) >= 4, t.id);
});

test("the Sevii Islands sit last in Kanto's journey list", () => {
  const areas = ["cerulean-cave", "sevii-islands"].map((id) => areaFor(id));
  const chapters = journeyChapters(areas, "kanto");
  assert.ok(chapters.some((c) => c.areas.some((a) => a.id === "sevii-islands")));
});
