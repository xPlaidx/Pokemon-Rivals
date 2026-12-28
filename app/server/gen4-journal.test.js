import { test } from "node:test";
import assert from "node:assert/strict";
import { legendaryQuestsFor, chainViews, awardLegendaryClue, cluesNeeded } from "../shared/research-quests.js";
import { areaFor } from "../shared/expeditions.js";
import { speciesData } from "../shared/game-data.js";
import { shinyDexIds, MASTER_REGIONS } from "../shared/shiny-dex.js";

const closed = { name: "QA", party: [], teamIds: [], badges: [], regionsOpen: ["johto", "hoenn"], items: {} };
const open = () => ({ ...structuredClone(closed), regionsOpen: ["johto", "hoenn", "sinnoh"], items: { shinycharm: 1 } });

test("Sinnoh's 14 investigations arrive with the region, at places that can be explored", () => {
  assert.equal(legendaryQuestsFor(closed).filter((l) => l.region === "sinnoh").length, 0);
  const list = legendaryQuestsFor(open()).filter((l) => l.region === "sinnoh");
  assert.equal(list.length, 14);
  for (const l of list) {
    assert.ok(speciesData(l.species), l.id);
    assert.ok(areaFor(l.area)?.tables.length, `${l.id} ${l.area}`);
    assert.ok(cluesNeeded(l) >= 3);
  }
  assert.equal(awardLegendaryClue(open(), "sinnoh", 24).id, "uxie");
});

test("Sinnoh's journal chains and Shiny Dex appear only with Sinnoh; the Shiny Master stays three regions", () => {
  const ids = (p) => chainViews(p).map((c) => c.id);
  for (const id of ["pnotes", "ptrail", "proad", "pcircuit", "pchampion", "psnotes"]) {
    assert.ok(!ids(structuredClone(closed)).includes(id), id);
    assert.ok(ids(open()).includes(id), id);
  }
  assert.equal(shinyDexIds("sinnoh").length, 203);
  assert.deepEqual(MASTER_REGIONS, ["kanto", "johto", "hoenn"]);
});

test("Sinnoh battles use Platinum's backgrounds, which all exist", async () => {
  const { existsSync } = await import("node:fs");
  const { battleEnvironment } = await import("../shared/battle-environment.js");
  const { areasOf } = await import("../shared/expeditions.js");
  for (const a of areasOf("sinnoh")) {
    for (const method of ["land", "surf"]) {
      const env = battleEnvironment({ area: a.id, method }, { tzOffset: 360 });
      assert.equal(env.theme, "sinnoh", a.id);
      for (const phase of ["day", "twilight", "night"])
        assert.ok(existsSync(new URL(`../public/emerald/battle/${env.backdrop.replace(/-(day|twilight|night)$/, `-${phase}`)}.png`, import.meta.url)), `${a.id} ${env.backdrop}`);
    }
  }
  assert.equal(battleEnvironment({ area: "route-1" }, {}).theme, undefined);
});
