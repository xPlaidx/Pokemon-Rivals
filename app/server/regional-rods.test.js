import test from "node:test";
import assert from "node:assert/strict";
import { ROD_QUESTS, rodChain, recordAreaCatch, areaQuestsAt, ensureAreaQuests } from "../shared/area-quests.js";
import { claimAreaQuest } from "../shared/area-quest-rewards.js";
import { approachBlock, trainerThreshold } from "../shared/trainer-progress.js";
import { areaFor, tablesFor } from "../shared/expeditions.js";
import { regionBadges } from "../shared/region-progress.js";

const badges = (region, n) => regionBadges(region).slice(0, n).map((b) => b.id);
const player = (extra = {}) => ({
  name: "Rod", party: [], teamIds: [], tickets: 5, pokedex: { seen: [], caught: [] }, regionsOpen: ["johto", "hoenn"], badges: badges("kanto", 8),
  trainer: { xp: trainerThreshold(60), sources: {}, areas: [], monLevels: {} },
  areaQuests: { version: 2, legacyRods: ["old-rod", "good-rod", "super-rod"], baitCatches: [], catches: [], superCatches: [], claimed: {} },
  ...extra,
});

test("Kanto rods do not work in Johto or Hoenn: each region has its own three, behind its badges", () => {
  const p = player();
  for (const method of ["old-rod", "good-rod", "super-rod"]) {
    assert.equal(approachBlock(p, method, { region: "kanto" }), null);
    for (const region of ["johto", "hoenn"]) assert.match(approachBlock(p, method, { region }), new RegExp(`${region === "johto" ? "Johto" : "Hoenn"} .*Rod`));
  }
  for (const region of ["johto", "hoenn"]) {
    assert.deepEqual(rodChain(region).map((q) => q.badges), [1, 4, 6]);
    // Every lesson is possible: the place exists and has what it asks for.
    for (const q of rodChain(region)) {
      assert.ok(areaFor(q.area), q.area);
      const species = [...new Set(tablesFor(q.area, q.count.method).flatMap((t) => t.slots.map((s) => s.species)))];
      assert.ok(species.length >= (q.count.variety || 1), `${q.id}: ${species}`);
      if (q.count.species) assert.ok(species.includes(q.count.species), q.id);
    }
  }
  assert.equal(ROD_QUESTS.length, 12);
});

test("a regional rod needs its catches, its badges and the rod before it", () => {
  const p = player({ badges: badges("kanto", 8) });
  const area = "johto-route-32";
  for (let i = 0; i < 3; i++) recordAreaCatch(p, { id: `c${i}`, species: "Mareep", area, method: "land" });
  assert.equal(areaQuestsAt(p, area)[0].value, 3);
  assert.equal(areaQuestsAt(p, area)[0].ready, false, "no Johto badge yet");
  assert.throws(() => claimAreaQuest(p, "johto-old-rod"), /Falkner|badge/);
  p.badges.push(...badges("johto", 1));
  claimAreaQuest(p, "johto-old-rod");
  assert.equal(approachBlock(p, "old-rod", { region: "johto" }), null);
  assert.ok(approachBlock(p, "good-rod", { region: "johto" }));
  assert.ok(approachBlock(p, "old-rod", { region: "hoenn" }), "the Johto rod stays in Johto");
  for (let i = 0; i < 8; i++) recordAreaCatch(p, { id: `m${i}`, species: "Magikarp", area: "johto-olivine-city", method: "old-rod" });
  assert.equal(areaQuestsAt(p, "johto-olivine-city")[0].ready, false, "four badges first");
  p.badges.push(...badges("johto", 4).slice(1));
  claimAreaQuest(p, "johto-good-rod");
  const sp = ["Magikarp", "Krabby", "Corsola"];
  for (let i = 0; i < 14; i++) recordAreaCatch(p, { id: `s${i}`, species: i < 12 ? "Magikarp" : sp[i - 11], area: "johto-cianwood-city", method: "good-rod" });
  p.badges.push(...badges("johto", 6).slice(4));
  assert.equal(areaQuestsAt(p, "johto-cianwood-city")[0].ready, true);
  claimAreaQuest(p, "johto-super-rod");
  assert.equal(approachBlock(p, "super-rod", { region: "johto" }), null);
  assert.deepEqual(areaQuestsAt({ ...player(), regionsOpen: [] }, area), [], "hidden until the region opens");
});

test("Johto's Rock Smash waits for the Plain Badge", () => {
  assert.match(approachBlock(player(), "rock-smash", { region: "johto" }), /Plain Badge/);
  assert.equal(approachBlock(player({ badges: badges("johto", 3) }), "rock-smash", { region: "johto" }), null);
});
