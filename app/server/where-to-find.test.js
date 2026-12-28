import test from "node:test";
import assert from "node:assert/strict";
import { areaFor, tablesFor } from "../shared/expeditions.js";
import { BADGES, trainerThreshold, assertApproach } from "../shared/trainer-progress.js";
import { regionBadges } from "../shared/region-progress.js";
import { researchLocationFor, wildLocationsFor } from "../shared/where-to-find.js";

const starter = { badges: [], regionsOpen: [] };
const pro = { ...starter, badges: BADGES.map(b => b.id), trainer: { xp: trainerThreshold(50) },
  areaQuests: { legacyRods: ["old-rod", "good-rod", "super-rod"] }, trainerBattles: { rival: { done: ["champion"] } } };
const locations = (p, pokemon, options) => wildLocationsFor(p, pokemon, options).flatMap(r => r.locations);

test("ordinary habitats only show locations the trainer can open, grouped by real region", () => {
  const rows = wildLocationsFor(starter, "Pidgey");
  assert.deepEqual(rows.map(r => r.name), ["Kanto"]);
  assert.deepEqual(rows[0].locations.map(r => [r.areaId, r.method]), [["route-1", "land"], ["route-2", "land"]]);
  assert.equal(locations(starter, "Sneasel").length, 0);
  const johto = { ...pro, regionsOpen: ["johto"], regionChampions: ["johto"], badges: [...pro.badges, ...regionBadges("johto").map(b => b.id)] };
  assert(wildLocationsFor(johto, "Sneasel").some(r => r.region === "johto" &&
    r.locations.some(row => row.areaId === "johto-route-28" && row.method === "land")));
  assert(!wildLocationsFor({ ...johto, regionsOpen: [] }, "Sneasel").length);
});

test("route methods obey current rod gate, authoritative account methods and eligible encounter tables", () => {
  assert.deepEqual(locations({ ...pro, areaQuests: { legacyRods: [] } }, "Magikarp"), []);
  const account = { ...pro, fieldMethods: { kanto: ["land", "old-rod"] } };
  const rows = locations(account, "Magikarp", { online: true });
  assert(rows.some(row => row.areaId === "pallet-town" && row.method === "old-rod"));
  for (const row of rows.filter(row => !row.safari)) {
    assert.equal(row.method, "old-rod");
    assert.doesNotThrow(() => assertApproach(account, row.areaId, row.method));
    assert(tablesFor(row.areaId, row.method, undefined, account).some(t => t.slots.some(s => s.species === "Magikarp")));
  }
  const sat = locations(pro, "Magikarp").filter(row => row.areaId === "pallet-town");
  assert.deepEqual(sat.map(row => row.method), ["old-rod", "good-rod"]);
});

test("Safari is reported as Safari, not as an ordinary wild expedition", () => {
  assert.deepEqual(locations(pro, "Scyther"), [{
    areaId: "safari-zone", name: "Safari Zone", method: "land", label: "Safari · Grass", safari: true,
  }]);
  assert(!locations(starter, "Scyther").some(row => row.safari));
  assert(!locations({ ...pro, areaQuests: { legacyRods: [] } }, "Dratini").some(row => row.safari));
});

test("research-only encounters retain Journal guidance without revealing locked destinations", () => {
  assert.deepEqual(locations(pro, "Mewtwo"), []);
  assert.deepEqual(researchLocationFor(starter, "Mewtwo"), { location: null });
  const revealed = { ...pro, quests: { legends: { mewtwo: { discovered: true } } } };
  assert.deepEqual(researchLocationFor(revealed, "Mewtwo"), { location: areaFor("cerulean-cave").name });
  assert.equal(researchLocationFor(starter, "Pidgey"), null);
  assert.equal(researchLocationFor(starter, "Lugia"), null);
});
