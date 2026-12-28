// Measure the existing pixels rather than hard-coding offsets for individual items.
// Run again after importing Emerald or Platinum item art.
import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import { PNG } from "pngjs";

const bounds = {};
for (const folder of ["emerald/items", "emerald/inventory", "platinum/items"]) {
  const directory = new URL(`../public/${folder}/`, import.meta.url);
  for (const name of readdirSync(directory).sort()) {
    if (!name.endsWith(".png")) continue;
    const { width, height, data } = PNG.sync.read(readFileSync(new URL(name, directory)));
    let left = width, right = 0, top = height, bottom = 0;
    for (let y = 0; y < height; y++)
      for (let x = 0; x < width; x++)
        if (data[(y * width + x) * 4 + 3]) {
          left = Math.min(left, x); right = Math.max(right, x + 1);
          top = Math.min(top, y); bottom = Math.max(bottom, y + 1);
        }
    if (right && bottom) bounds[`${folder}/${name}`] = [width, height, left, top, right, bottom];
  }
}
writeFileSync(new URL("../src/item-sprite-bounds.json", import.meta.url), JSON.stringify(bounds) + "\n");
console.log(`Measured ${Object.keys(bounds).length} item sprites.`);
