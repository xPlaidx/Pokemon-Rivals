import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { PNG } from "pngjs";
import { analyzeBackdrop, platformBox, SOURCE, CROP } from "../src/ffa-backdrop.js";

// The three-way field repaints every battle backdrop (Emerald's, Johto's, Sinnoh's) to take out its one baked-in platform and
// cuts that platform's art out to draw under each Pokémon.
const root = fileURLToPath(new URL("../public/emerald/battle/", import.meta.url));
const load = (file) => {
  const png = PNG.sync.read(readFileSync(join(root, file)));
  const rgba = new Uint8ClampedArray(SOURCE.width * SOURCE.height * 4);
  for (let y = 0; y < SOURCE.height; y++) for (let x = 0; x < SOURCE.width; x++) for (let c = 0; c < 4; c++) rgba[(y * SOURCE.width + x) * 4 + c] = png.data[(y * png.width + x) * 4 + c];
  return rgba;
};
const files = [
  ...readdirSync(root).filter((f) => f.endsWith(".png")).map((f) => [f, false]),
  ...["sinnoh", "johto"].flatMap((d) => readdirSync(join(root, d)).map((f) => [`${d}/${f}`, true])),
];

test("every backdrop gets an opaque, centred platform cut-out with transparent corners", () => {
  assert.ok(files.length >= 70);
  for (const [file, gen4] of files) {
    const { platform } = analyzeBackdrop(load(file), gen4);
    const box = platformBox(gen4);
    assert.equal(platform.width, box.width, file);
    assert.equal(platform.height, box.height, file);
    const alpha = (x, y) => platform.data[(y * platform.width + x) * 4 + 3];
    assert.equal(alpha(0, 0), 0, `${file}: corner is see-through`);
    assert.equal(alpha(platform.width - 1, platform.height - 1), 0, file);
    assert.equal(alpha(platform.width >> 1, platform.height >> 1), 255, `${file}: middle is platform`);
    // Most of the box's ellipse is solid art, not backdrop.
    const solid = platform.data.filter((_, i) => i % 4 === 3 && platform.data[i] === 255).length;
    assert.ok(solid > platform.width * platform.height * 0.7, file);
  }
});

test("the baked-in platforms are painted out of the picture", () => {
  for (const [file, gen4] of files) {
    const rgba = load(file);
    const { clean } = analyzeBackdrop(rgba, gen4);
    // Same size, and the foe platform's middle and the picture's bottom-left corner (yours) now match their surroundings.
    assert.equal(clean.length, rgba.length);
    const px = (a, x, y) => [0, 1, 2].map((c) => a[(y * SOURCE.width + x) * 4 + c]).join(",");
    assert.equal(px(clean, 176, 64), px(clean, 104, 64), `${file}: foe platform repainted from the column beside it`);
    // The bottom rows (where yours was baked in) carry the rows above them instead (stripes stay in step on Emerald's).
    assert.equal(px(clean, 10, 108), px(clean, 10, gen4 ? 81 : 68), `${file}: bottom rows repainted`);
    assert.equal(px(clean, 200, 100), px(clean, 200, gen4 ? 81 : 60), `${file}: bottom rows repainted at the right edge`);
  }
});

test("the original picture is left untouched, and the crop trims only the sides", () => {
  const rgba = load("tall-grass.png");
  const copy = new Uint8ClampedArray(rgba);
  analyzeBackdrop(rgba, false);
  assert.deepEqual(rgba, copy);
  assert.equal(CROP.x * 2 + CROP.width, SOURCE.width);
});
