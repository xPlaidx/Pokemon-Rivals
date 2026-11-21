import test from "node:test";
import assert from "node:assert/strict";
import { areaUnlocked, trainerThreshold } from "../shared/trainer-progress.js";
import { areasOf } from "../shared/expeditions.js";
import { regionBadges } from "../shared/region-progress.js";
import { gymAt } from "../shared/trainers.js";
import { journeyChapters } from "../shared/location-journey.js";
for (const region of ["kanto", "johto", "hoenn"])
  test(`${region} Game Order preserves every location and ends each Gym leg at the next badge`, () => {
    const areas = areasOf(region),
      before = structuredClone(areas),
      chapters = journeyChapters(areas, region);
    const flattened = chapters.flatMap((c) => c.areas),
      ids = flattened.map((a) => a.id);
    assert.equal(chapters.length, 10);
    assert.equal(new Set(ids).size, ids.length);
    assert.deepEqual([...ids].sort(), areas.map((a) => a.id).sort());
    assert.deepEqual(
      chapters.slice(0, 8).map((c) => gymAt(c.areas.at(-1).id)?.badge),
      regionBadges(region).map((b) => b.id),
    );
    assert.ok(chapters[8].areas.at(-1).id.endsWith("pokemon-league"));
    assert.deepEqual(
      areas,
      before,
      "display ordering cannot rewrite unlock requirements or encounter data",
    );
  });
test("main journey milestones retain key transitions and optional routes", () => {
  const ids = (r) =>
    journeyChapters(areasOf(r), r)
      .flatMap((c) => c.areas)
      .map((a) => a.id);
  const k = ids("kanto"),
    j = ids("johto"),
    h = ids("hoenn");
  assert.ok(k.indexOf("digletts-cave") < k.indexOf("vermilion-gym"));
  assert.ok(j.indexOf("azalea-gym") < j.indexOf("johto-ilex-forest"));
  assert.ok(j.indexOf("cianwood-gym") < j.indexOf("olivine-gym"));
  assert.ok(j.indexOf("johto-bell-tower") < j.indexOf("johto-pokemon-league"));
  assert.ok(h.indexOf("hoenn-meteor-falls") < h.indexOf("lavaridge-gym"));
  assert.ok(h.indexOf("hoenn-sky-pillar") < h.indexOf("sootopolis-gym"));
});

test("every chapter title names its actual first and last destination without repeating a single stop", () => {
  for (const region of ["kanto", "johto", "hoenn"]) {
    for (const chapter of journeyChapters(areasOf(region), region)) {
      const first = chapter.areas[0],
        last = chapter.areas.at(-1);
      assert.equal(
        chapter.title,
        first.id === last.id ? first.name : `${first.name} → ${last.name}`,
      );
    }
  }
  assert.equal(
    journeyChapters(areasOf("kanto"))[1].title,
    "Route 3 → Cerulean Gym",
  );
});

test("Game Order never places a destination before its regional badge requirements can be met", () => {
  for (const region of ["kanto", "johto", "hoenn"]) {
    const badges = regionBadges(region).map((b) => b.id);
    for (const chapter of journeyChapters(areasOf(region), region)) {
      const player = {
        badges: badges.slice(0, Math.min(chapter.badges, 8)),
        regionsOpen: ["johto", "hoenn"],
        regionChampions: chapter.badges >= 9 ? [region] : [],
        // Kanto's Champion marker is kept in the original trainer record.
        trainerBattles: {
          rival: { done: chapter.badges >= 9 ? ["champion"] : [] },
        },
        trainer: { xp: trainerThreshold(100) },
      };
      for (const area of chapter.areas)
        assert.ok(
          areaUnlocked(player, area.id),
          `${region}: ${area.id} appears too early in ${chapter.title}`,
        );
    }
  }
});

test("Route 3 stays locked before Brock and opens with the Boulder Badge", () => {
  const player = { badges: [], trainer: { xp: trainerThreshold(100) } };
  assert.equal(areaUnlocked(player, "route-3"), false);
  player.badges.push("boulder");
  assert.equal(areaUnlocked(player, "route-3"), true);
});
