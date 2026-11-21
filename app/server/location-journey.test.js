import test from "node:test";
import assert from "node:assert/strict";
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
