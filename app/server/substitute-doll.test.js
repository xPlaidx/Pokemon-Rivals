import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { PNG } from "pngjs";

// The Phaser helpers need a browser; the doll's own timing and art can be checked here.
test("the doll art is the 64 x 64 cartridge picture with a transparent background", async () => {
  for (const name of ["front", "back"]) {
    const png = PNG.sync.read(await readFile(new URL(`../public/emerald/battle/substitute/${name}.png`, import.meta.url)));
    assert.equal(png.width, 64);
    assert.equal(png.height, 64);
    assert.equal(png.data[3], 0, "the corner is transparent");
    let rows = [];
    for (let y = 0; y < 64; y++) for (let x = 0; x < 64; x++) if (png.data[(y * 64 + x) * 4 + 3]) rows.push(y);
    assert.equal(Math.max(...rows), name === "front" ? 47 : 46); // the last rows of the doll; its origin sits just below them
  }
});
