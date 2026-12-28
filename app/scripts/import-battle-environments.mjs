import { readIndexedPNG } from "./lib/indexed-png.mjs";
/** Import original Emerald graphics; render indexed GBA tiles with their original palettes. */
import { PNG } from "pngjs";
import { readFile, writeFile, mkdir } from "node:fs/promises";
import { createHash } from "node:crypto";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
import { join } from "node:path";
import { execFileSync } from "node:child_process";
const source =
  process.argv[2] ||
  fileURLToPath(new URL("../../../work/pokeemerald/", import.meta.url));
const output = fileURLToPath(new URL("../public/", import.meta.url));
const commit = execFileSync("git", ["rev-parse", "HEAD"], {
  cwd: source,
  encoding: "utf8",
}).trim();
const records = [];
const outputs = [];
const sha = (b) => createHash("sha256").update(b).digest("hex");
async function input(path) {
  const b = await readFile(join(source, path));
  if (!records.some((r) => r.path === path))
    records.push({
      path,
      sha256: sha(b),
      url: `https://github.com/pret/pokeemerald/blob/${commit}/${path}`,
    });
  return b;
}
async function palette(path) {
  const text = (await input(path)).toString();
  return text
    .trim()
    .split(/\r?\n/)
    .slice(3)
    .filter(Boolean)
    .map((l) => l.trim().split(/\s+/).map(Number));
}
async function indexed(path) {
  return readIndexedPNG(await input(path));
}

function colorPixel(png, x, y, c, alpha = 255) {
  const i = (y * png.width + x) * 4;
  png.data[i] = c[0];
  png.data[i + 1] = c[1];
  png.data[i + 2] = c[2];
  png.data[i + 3] = alpha;
}
async function save(path, png) {
  const bytes = PNG.sync.write(png);
  await mkdir(join(output, path, ".."), { recursive: true });
  await writeFile(join(output, path), bytes);
  const record = {
    path,
    sha256: sha(bytes),
    width: png.width,
    height: png.height,
  };
  outputs.push(record);
  return record;
}
async function renderSprite(
  path,
  pal,
  { canvas = 96, frame = 64, offset = 16 } = {},
) {
  const image = await indexed(path),
    colors = await palette(pal),
    png = new PNG({ width: canvas, height: canvas });
  for (let y = 0; y < Math.min(frame, image.height); y++)
    for (let x = 0; x < Math.min(frame, image.width); x++) {
      const index = image.indices[y * image.width + x];
      if (index) colorPixel(png, x + offset, y + offset, colors[index]);
    }
  return png;
}
if (commit !== "731ad5bfd6e6f265508d0efcca0ba42f9dcf5881")
  throw Error("Unexpected source revision");
for (const name of ["tall_grass", "water", "cave", "rock", "sand", "building", "underwater"]) {
  // Decode the original 32x64-tile Emerald battle background with its original palette.
  const terrain = `graphics/battle_environment/${name}`,
    atlas = await indexed(terrain + "/tiles.png"),
    pal = await palette(terrain + "/palette.pal"),
    tilemap = await input(terrain + "/map.bin");
  const battle = new PNG({ width: 256, height: 512 });
  // Terrain palettes are loaded at BG_PLTT_ID(2); ignore unused bank-zero padding.
const first = 2;
  for (let i = 0; i < tilemap.length / 2; i++) {
    const word = tilemap.readUInt16LE(i * 2),
      tile = word & 1023,
      tx = (tile % (atlas.width / 8)) * 8,
      ty = Math.floor(tile / (atlas.width / 8)) * 8,
      bank = (word >>> 12) - first;
    for (let y = 0; y < 8; y++)
      for (let x = 0; x < 8; x++) {
        const idx =
          atlas.indices[
            (ty + (word & 2048 ? 7 - y : y)) * atlas.width +
              tx +
              (word & 1024 ? 7 - x : x)
          ] || 0;
        colorPixel(
          battle,
          (i % 32) * 8 + x,
          Math.floor(i / 32) * 8 + y,
          pal[bank * 16 + idx] || pal[idx],
        );
      }
  }
  await save(`emerald/battle/${name.replaceAll("_", "-")}.png`, battle);
}
await writeFile(
  join(output, "emerald/battle/environments.json"),
  JSON.stringify(
    {
      source: "pret/pokeemerald",
      commit,
      notice:
        "Original Emerald battle environment tiles/maps/palettes. Third-party Pokémon IP.",
      inputs: records,
      outputs,
    },
    null,
    2,
  ) + "\n",
);
console.log("Imported original Emerald battle environments.");
