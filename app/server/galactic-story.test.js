import { test, afterEach } from "node:test";
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { trainerList, trainerStatus, trainerDef, trainersAt, galacticAt, awardTrainerWin, ensureTrainerBattles, beginTrainerBattle } from "../shared/trainers.js";
import { GALACTIC_STORY, galacticStoryOn, setGalacticStory } from "../shared/galactic.js";
import { speciesData, catalog } from "../shared/game-data.js";
import { areaFor } from "../shared/expeditions.js";
import data from "../shared/data/sinnoh-galactic-trainers.json" with { type: "json" };
import routes from "../shared/data/sinnoh-route-trainers.json" with { type: "json" };
import { regionBadges } from "../shared/region-progress.js";

afterEach(() => setGalacticStory(null));
const badgeIds = regionBadges("sinnoh").map((b) => b.id);
const player = (badges = 0, extra = {}) => ({ regionsOpen: ["kanto", "sinnoh"], badges: badgeIds.slice(0, badges), items: {}, party: [], teamIds: [], ...extra });
const ids = (list) => list.map((t) => t.id);

test("Team Galactic's story ships switched on, and the flag still turns all of it off", () => {
  assert.equal(GALACTIC_STORY, true);
  assert.equal(galacticStoryOn(), true);
  assert.ok(galacticAt("sinnoh-valley-windworks").length > 0);
  setGalacticStory(false);
  assert.equal(galacticStoryOn(), false);
  const p = player(8, { trainerBattles: { version: 1, trainers: {}, rival: { done: ["champion-sinnoh"] } } });
  for (const area of new Set(data.trainers.map((t) => t.area))) {
    assert.deepEqual(galacticAt(area), [], area);
    assert.ok(!trainerList(p, area).some((t) => t.kind === "galactic"), area);
  }
  for (const t of data.trainers) assert.equal(trainerStatus(p, t.id).state, "locked");
  assert.throws(() => beginTrainerBattle(p, data.trainers[0].id), /Not available yet/);
  // The grunts the route build already places stay where they were.
  assert.ok(ids(trainersAt("sinnoh-lake-verity")).some((id) => id.includes("galactic_grunt_lake_verity")));
});

test("the data is Platinum's: legal teams, pictures, real places, no duplicates of route grunts", () => {
  const placed = new Set(Object.values(routes.areas).flat().map((t) => t.id));
  assert.equal(new Set(data.trainers.map((t) => t.id)).size, data.trainers.length);
  assert.equal(data.provenance.repository, "https://github.com/pret/pokeplatinum");
  assert.ok(data.trainers.some((t) => t.name === "Cyrus") && ["Mars", "Jupiter", "Saturn"].every((n) => data.trainers.some((t) => t.name === n)));
  for (const t of data.trainers) {
    assert.ok(!placed.has(t.id), t.id);
    assert.equal(t.kind, "galactic");
    assert.ok(areaFor(t.area), t.area);
    assert.ok(existsSync(new URL(`../public/emerald/trainers/${t.pic}.png`, import.meta.url)), t.pic);
    assert.ok(t.party.length >= 1 && t.party.length <= 6, t.id);
    for (const m of t.party) {
      const s = speciesData(m.species);
      assert.ok(s?.abilities.includes(m.ability), `${t.id} ${m.species}`);
      assert.ok(m.moveIds.length >= 1 && m.moveIds.length <= 4 && m.moveIds.every((id) => catalog.moves[id]), `${t.id} ${m.species}`);
    }
    for (const r of t.requires || []) assert.ok(data.trainers.some((o) => o.id === r), `${t.id} requires ${r}`);
    assert.equal(t.boss, t.class !== "Galactic Grunt");
  }
});

test("battles appear at their place, wait for their badges and their grunts, and are fought once", () => {
  const mars = "sinnoh-commander_mars_valley_windworks", grunt = "sinnoh-galactic_grunt_valley_windworks_1";
  assert.ok(ids(galacticAt("sinnoh-valley-windworks")).includes(mars));
  assert.ok(trainerList(player(1), "sinnoh-valley-windworks").some((t) => t.id === mars));
  assert.equal(trainerStatus(player(0), grunt).state, "locked");
  assert.equal(trainerStatus(player(1), grunt).state, "ready");
  assert.match(trainerStatus(player(1), mars).reason, /earlier Team Galactic/);
  const p = player(1);
  ensureTrainerBattles(p);
  const entry = { trainerId: grunt, party: trainerDef(grunt).party.map((m) => ({ ...m })), battle: {} };
  const win = awardTrainerWin(p, entry, [], () => 0);
  assert.ok(win.money > 0);
  assert.ok(p.trainerBattles.rival.done.includes(grunt));
  assert.equal(trainerStatus(p, grunt).state, "done");
  assert.equal(trainerStatus(p, mars).state, "ready");
  // Story battles are one-time: they carry no rematch.
  assert.equal(trainerList(p, "sinnoh-valley-windworks").find((t) => t.id === grunt).wins, 0);
});

test("Spear Pillar and the Distortion World come last, and Stark Mountain waits for the Champion", () => {
  const cyrus = "sinnoh-galactic_boss_cyrus_distortion_world", stark = "sinnoh-commander_mars_stark_mountain";
  const all = { trainerBattles: { version: 1, trainers: {}, rival: { done: data.trainers.filter((t) => t.id !== cyrus && !t.requiresChampion).map((t) => t.id) } } };
  assert.equal(trainerStatus(player(7, all), cyrus).state, "locked");
  assert.equal(trainerStatus(player(8, all), cyrus).state, "ready");
  assert.equal(trainerStatus(player(8), cyrus).state, "locked");
  assert.match(trainerStatus(player(8, all), stark).reason, /Champion/);
  const champion = { trainerBattles: { version: 1, trainers: {}, rival: { done: [...all.trainerBattles.rival.done, "champion-sinnoh"] } }, regionChampions: ["sinnoh"] };
  assert.equal(trainerStatus(player(8, champion), stark).state, "ready");
});

test("a Simulated account skips the order and shows every unfought battle at its place", () => {
  const list = trainerList(player(0, { simulated: true }), "sinnoh-spear-pillar");
  assert.ok(list.filter((t) => t.kind === "galactic").length >= 5);
  assert.ok(list.filter((t) => t.kind === "galactic").every((t) => t.state === "ready"));
});
