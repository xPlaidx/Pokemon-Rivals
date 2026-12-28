import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { standOffset } from "../src/sprite-stand.js";
import coords from "../src/emerald-battle-coordinates.json" with { type: "json" };

test("Gen 3 pictures stand where Emerald puts them; Gen 4 ones use their own empty rows", () => {
  assert.equal(standOffset("gen3-back/bulbasaur", "bulbasaur", true), coords.back.bulbasaur);
  const foe = standOffset("gen4/turtwig", "turtwig", false);
  assert.ok(foe > 0 && foe < 30, `turtwig ${foe}`);
  assert.ok(standOffset("gen4-back/turtwig", "turtwig", true) >= 0);
});

test("the Sinnoh health boxes are all there", () => {
  for (const name of ["player", "opponent", "player-doubles", "small", "hp", "hp-colors", "exp", "status", "dialogue", "normal"])
    assert.ok(existsSync(new URL(`../public/emerald/battle/hud/sinnoh/${name}.png`, import.meta.url)), name);
});
