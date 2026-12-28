import { test } from "node:test";
import assert from "node:assert/strict";
import { openRegion, regionReady, levelCapIn, regionalDex, dexProgress, REGION_STARTERS } from "../shared/region-progress.js";
import { trainerLevelCap, approachBlock, fieldMethodUnlocks } from "../shared/trainer-progress.js";
import { nextGoal } from "../shared/next-goal.js";
import { avatarAvailable } from "../shared/trainer-portraits.js";
import { grandChampion } from "../shared/trainers.js";
import { JOURNEY_LEGS } from "../shared/location-journey.js";
import { areasOf } from "../shared/expeditions.js";
import { speciesData } from "../shared/game-data.js";

const champion = () => ({
  name: "QA", party: [{ id: "a", species: "Bulbasaur", level: 50, xp: 0 }], teamIds: ["a"], items: {}, badges: [],
  pokedex: { seen: [], caught: [] }, trainer: { xp: 0, sources: {}, areas: [], monLevels: {} },
  trainerBattles: { version: 1, trainers: {}, rival: { done: ["champion"], last: 0 } },
  regionsOpen: ["johto", "hoenn"], regionChampions: ["johto", "hoenn"],
});

test("Sinnoh opens only to a Hoenn Champion, with one of its three partners", () => {
  const early = { ...champion(), regionChampions: ["johto"] };
  assert.equal(regionReady(early, "sinnoh"), false);
  const p = champion();
  assert.equal(regionReady(p, "sinnoh"), true);
  assert.equal(avatarAvailable(p, "dawn"), false);
  assert.equal(trainerLevelCap(p), 150);
  assert.deepEqual(REGION_STARTERS.sinnoh, ["Turtwig", "Chimchar", "Piplup"]);
  openRegion(p, "sinnoh", "Piplup", { id: "new", species: "Pikachu", level: 5, xp: 0 });
  assert.equal(p.party.at(-1).species, "Piplup");
  assert.equal(p.currentRegion, "sinnoh");
  assert.equal(trainerLevelCap(p), 200);
  assert.ok(avatarAvailable(p, "dawn") && avatarAvailable(p, "lucas"));
  assert.equal(levelCapIn(p, "sinnoh"), 14);
  assert.equal(nextGoal(p, "sinnoh").region, "sinnoh");
  // Grand Champion stays Kanto, Johto and Hoenn.
  assert.equal(grandChampion(p), true);
});

test("Sinnoh has its Pokédex, field-move badges and journey order", () => {
  assert.equal(regionalDex("sinnoh").length, 210);
  for (const id of regionalDex("sinnoh")) assert.ok(speciesData(id), id);
  assert.equal(dexProgress({ pokedex: { seen: ["turtwig"], caught: ["turtwig"] } }, "sinnoh").caught, 1);
  const p = { ...champion(), regionsOpen: ["johto", "hoenn", "sinnoh"] };
  assert.match(approachBlock(p, "surf", { region: "sinnoh" }) || "", /Fen Badge|Trainer Lv|Rod/);
  assert.ok(fieldMethodUnlocks(p).sinnoh.includes("land"));
  const listed = JOURNEY_LEGS.sinnoh.join(" ").split(" ");
  assert.equal(new Set(listed).size, areasOf("sinnoh").length);
});
