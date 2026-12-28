import test from "node:test";
import assert from "node:assert/strict";
import { visualEnvironment, visualItemUrl } from "../src/visual-assets.js";
import { visualStyle, spriteStyleFor } from "../src/sprites.js";
import { TMS } from "../shared/mart-data.js";
import { ITEMS } from "../shared/items.js";
import platinum from "../shared/data/gen4-moves.json" with { type: "json" };

test("visual choices use matching assets with safe fallbacks", () => {
  assert.equal(visualStyle("region", "sinnoh"), "gen4");
  assert.equal(visualStyle("region", "kanto"), "gen3");
  assert.equal(visualStyle("gen3", "sinnoh"), "gen3");
  assert.equal(visualStyle("gen4", "kanto"), "gen4");
  assert.equal(spriteStyleFor("Turtwig", "gen3"), "gen4");
  assert.match(visualItemUrl("poke_ball", "items", "gen4"), /platinum\/items\/poke_ball\.png$/);
  assert.match(visualItemUrl("linking_cord", "inventory", "gen4"), /emerald\/inventory\/linking_cord\.png$/);
  assert.equal(visualEnvironment({ background: "cave" }, "gen4", 12).backdrop, "sinnoh/cave-day");
  assert.equal(visualEnvironment({ background: "cave", theme: "sinnoh", backdrop: "sinnoh/cave-day" }, "gen3").backdrop, "cave");
});

test("all Platinum TM and HM moves are available through machines", () => {
  const tms = new Map(TMS.map(([n, move]) => [`TM${String(n).padStart(2, "0")}`, move]));
  const hms = new Set(Object.values(ITEMS).filter(item => item.kind === "hm").map(item => item.move));
  for (const [id, move] of Object.entries(platinum.machines)) {
    if (id.startsWith("TM")) assert.equal(tms.get(id), move, id);
    else assert.ok(hms.has(move), `${id}: ${move}`);
  }
});
