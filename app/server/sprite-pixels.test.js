import test from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { PNG } from "pngjs";

// scripts/fix-sprite-indices.py re-renders sprites with the real palette indices. Before it, species whose palette repeats the
// transparent colour (Surskit, Baltoy, Seedot, Claydol...) came out with a solid box behind them, and Charizard had grey patches.
const root = new URL("../public/sprites/", import.meta.url);
for (const dir of ["gen3", "gen3-shiny", "gen3-back", "gen3-back-shiny", "pet", "pet-shiny"])
  test(`sprites in ${dir} have a transparent background`, () => {
    for (const file of readdirSync(new URL(dir + "/", root)).filter((f) => f.endsWith(".png"))) {
      const png = PNG.sync.read(readFileSync(new URL(`${dir}/${file}`, root)));
      for (const [x, y] of [[0, 0], [png.width - 1, 0], [0, png.height - 1], [png.width - 1, png.height - 1]])
        assert.equal(png.data[(y * png.width + x) * 4 + 3], 0, `${dir}/${file} corner ${x},${y}`);
    }
  });
test("Charizard has no stray grey patches (transparent pockets stay transparent)", () => {
  const png = PNG.sync.read(readFileSync(new URL("gen3/charizard.png", root)));
  const at = (x, y) => png.data.subarray((y * png.width + x) * 4, (y * png.width + x) * 4 + 4);
  // These were opaque grey (213,213,213) beside the head and mouth.
  for (const [x, y] of [[23 + 16, 20 + 16], [32 + 16, 28 + 16], [38 + 16, 15 + 16]]) assert.equal(at(x, y)[3], 0, `${x},${y}`);
});
