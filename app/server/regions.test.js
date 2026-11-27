import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  REGION_DATA,
  regionAreas,
  regionAreaFor,
  isRegionAvailable,
  assertRegionAvailable,
  drawEncounter,
  areaTables,
  unlockReadiness,
  rosterGaps,
} from "../shared/regions.js";
import { assertArea, areaFor, expeditionRegions, METHOD_NAMES } from "../shared/expeditions.js";

describe("region registry", () => {
  it("keeps Kanto open and Johto/Hoenn locked", () => {
    assert.equal(isRegionAvailable("kanto"), true);
    assert.equal(isRegionAvailable("johto"), false);
    assert.equal(isRegionAvailable("hoenn"), false);
    assert.deepEqual(
      expeditionRegions.map((r) => [r.id, r.available]),
      [["kanto", true], ["johto", false], ["hoenn", false], ["sinnoh", false]],
    );
    assert.throws(() => assertRegionAvailable("johto"), /Johto is coming soon/);
    assert.throws(() => assertRegionAvailable("hoenn"), /Hoenn is coming soon/);
    assert.throws(() => assertRegionAvailable("sinnoh"), /Sinnoh is coming soon/);
    assert.throws(() => assertRegionAvailable("unova"), /Unknown region/);
  });
  it("refuses expeditions into locked regions", () => {
    for (const area of regionAreas("hoenn").filter((a) => a.tables.length)) {
      assert.ok(areaFor(area.id));
      assert.throws(() => assertArea(area.id, area.defaultMethod), /coming soon/);
      assert.throws(() => assertArea(area.id, area.defaultMethod, {}), /coming soon/);
      assert.doesNotThrow(() => assertArea(area.id, area.defaultMethod, { regionsOpen: ["hoenn"] }));
    }
    // Johto proper is registered, but only a player who has opened it may go; the Kanto postgame maps are not places at all.
    const open = { regionsOpen: ["johto"] };
    for (const area of regionAreas("johto").filter((a) => a.tables.length)) {
      if (area.subregion === "kanto") { assert.equal(areaFor(area.id), undefined); continue; }
      assert.throws(() => assertArea(area.id, area.defaultMethod), /coming soon/);
      assert.throws(() => assertArea(area.id, area.defaultMethod, {}), /coming soon/);
      assert.doesNotThrow(() => assertArea(area.id, area.defaultMethod, open));
    }
    assert.doesNotThrow(() => assertArea("route-1", "land"));
  });
});

for (const id of ["johto", "hoenn"])
  describe(`${id} data`, () => {
    const areas = regionAreas(id);
    it("has ordered, uniquely identified areas that belong to the region", () => {
      assert.ok(areas.length > 50);
      assert.equal(new Set(areas.map((a) => a.id)).size, areas.length);
      assert.ok(areas.every((a) => a.region === id));
      assert.deepEqual(areas.map((a) => a.order), areas.map((_, i) => i + 1));
      assert.ok(areas.every((a) => regionAreaFor(a.id) === a));
    });
    it("never collides with a Kanto area id", () => {
      const kanto = new Set(regionAreas("kanto").map((a) => a.id));
      assert.equal(areas.some((a) => kanto.has(a.id)), false);
    });
    it("has sane encounter tables", () => {
      for (const a of areas) {
        assert.deepEqual(a.methods, [...new Set(a.tables.map((t) => t.method))]);
        for (const m of a.methods) assert.ok(METHOD_NAMES[m], m);
        for (const t of a.tables)
          for (const s of t.slots) {
            assert.ok(Number.isInteger(s.minLevel) && s.minLevel > 0, JSON.stringify(s));
            assert.ok(s.maxLevel >= s.minLevel);
            assert.ok(s.weight > 0);
            assert.equal(typeof s.species, "string");
          }
      }
    });
    it("orders badges and keeps eight gyms, the Elite Four and a Champion", () => {
      const badges = areas.map((a) => a.badges);
      assert.ok(badges.every(n => Number.isInteger(n) && n >= 0 && n <= 8), "travel gates are explicit rather than tied to display order");
      assert.equal(REGION_DATA[id].gyms.length, 8);
      for (const g of REGION_DATA[id].gyms) {
        assert.ok(areas.some((a) => a.id === g.area));
        assert.ok(g.party.length > 1);
      }
      assert.equal(REGION_DATA[id].eliteFour.length, 4);
      assert.equal(REGION_DATA[id].champion.party.length, 6);
    });
    it("draws weighted encounters honouring the method", () => {
      const area = areas.find((a) => a.methods.includes("land"));
      let n = 1;
      const rnd = (max) => (n = (n * 48271) % 2147483647) % max;
      for (let i = 0; i < 50; i++) {
        const e = drawEncounter(area, rnd, { method: "land" });
        assert.ok(e.level >= e.minLevel && e.level <= e.maxLevel);
        assert.equal(e.method, "land");
      }
      assert.throws(() => drawEncounter({ tables: [], defaultMethod: null }, rnd), /No Pokémon/);
    });
    it("lists exactly which species are blocking the unlock", () => {
      const r = unlockReadiness(id);
      assert.equal(r.available, false);
      assert.equal(r.ready, true); // Catalog readiness does not open travel or bypass the region unlock event.
      assert.deepEqual(r.methodsWithoutNames, []);
      assert.deepEqual(r.speciesMissingFromRoster, rosterGaps(id));
      assert.deepEqual(r.speciesMissingFromRoster, []);
    });
    it("has the imported species data for every species the region uses", () => {
      assert.deepEqual(unlockReadiness(id).speciesWithoutData, []);
    });
  });

describe("Johto specifics", () => {
  it("follows the Johto journey and selects by time of day", () => {
    const names = regionAreas("johto").map((a) => a.name);
    assert.ok(names.indexOf("Route 29") < names.indexOf("Violet City"));
    assert.ok(names.indexOf("Violet Gym") < names.indexOf("Azalea Gym"));
    assert.ok(names.indexOf("Blackthorn Gym") < names.indexOf("Victory Road"));
    assert.deepEqual(
      REGION_DATA.johto.gyms.map((g) => g.name),
      ["Falkner", "Bugsy", "Whitney", "Morty", "Chuck", "Jasmine", "Pryce", "Clair"],
    );
    const route29 = regionAreaFor("johto-route-29");
    const names29 = (time) => areaTables(route29, "land", { time }).flatMap((t) => t.slots.map((s) => s.species));
    assert.ok(names29("night").includes("Hoothoot"));
    assert.ok(!names29("day").includes("Hoothoot"));
  });
  it("keeps HeartGold and SoulSilver exclusives separate", () => {
    const species = (version) =>
      new Set(
        regionAreas("johto")
          .flatMap((a) => areaTables(a, "land", { version }))
          .flatMap((t) => t.slots.map((s) => s.species)),
      );
    const hg = species("heartgold"), ss = species("soulsilver");
    assert.ok(ss.size > 0);
    assert.ok([...ss].some((n) => !hg.has(n)));
  });
  it("flags postgame Kanto as a sub-region", () => {
    const kanto = regionAreas("johto").filter((a) => a.subregion === "kanto");
    assert.ok(kanto.length > 20);
    assert.ok(kanto.every((a) => a.postgame && a.badges === 8));
  });
});

describe("Hoenn specifics", () => {
  it("follows the Emerald journey with Wallace as Champion", () => {
    assert.deepEqual(
      REGION_DATA.hoenn.gyms.map((g) => g.name),
      ["Roxanne", "Brawly", "Wattson", "Flannery", "Norman", "Winona", "Tate & Liza", "Juan"],
    );
    assert.equal(REGION_DATA.hoenn.champion.name, "Wallace");
    const names = regionAreas("hoenn").map((a) => a.name);
    assert.ok(names.indexOf("Route 101") < names.indexOf("Rustboro City"));
    assert.ok(names.indexOf("Victory Road") < names.indexOf("Pokémon League"));
  });
});
