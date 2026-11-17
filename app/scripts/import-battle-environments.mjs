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
  const bytes = await input(path),
    png = PNG.sync.read(bytes);
  let offset = 8,
    colors = [];
  while (offset < bytes.length) {
    const length = bytes.readUInt32BE(offset),
      type = bytes.toString("ascii", offset + 4, offset + 8);
    if (type === "PLTE") {
      for (let i = 0; i < length; i += 3)
        colors.push([...bytes.subarray(offset + 8 + i, offset + 11 + i)]);
    }
    offset += length + 12;
  }
  if (!colors.length) throw Error("No indexed palette: " + path);
  const table = new Map(colors.map((c, i) => [c.join(","), i]));
  const indices = new Uint8Array(png.width * png.height);
  for (let i = 0; i < indices.length; i++) {
    const key = [
      png.data[i * 4],
      png.data[i * 4 + 1],
      png.data[i * 4 + 2],
    ].join(",");
    if (!table.has(key)) throw Error("Invalid palette index");
    indices[i] = table.get(key);
  }
  const result = { width: png.width, height: png.height, indices };
  if (path === "data/tilesets/primary/general/tiles.png") {
    for (const [name, start, count] of [
      ["flower", 508, 4],
      ["water", 432, 30],
      ["sand_water_edge", 464, 10],
      ["waterfall", 496, 6],
      ["land_water_edge", 480, 10],
    ]) {
      const anim = await indexed(
        `data/tilesets/primary/general/anim/${name}/0.png`,
      );
      for (let tile = 0; tile < count; tile++)
        for (let y = 0; y < 8; y++)
          for (let x = 0; x < 8; x++) {
            const sx = (tile % (anim.width / 8)) * 8 + x,
              sy = Math.floor(tile / (anim.width / 8)) * 8 + y,
              dx = ((start + tile) % (png.width / 8)) * 8 + x,
              dy = Math.floor((start + tile) / (png.width / 8)) * 8 + y;
            indices[dy * png.width + dx] = anim.indices[sy * anim.width + sx];
          }
    }
  }
  return result;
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
for (const name of ["water", "cave", "rock", "sand", "building", "underwater"]) {
  // Decode the original 32x64-tile Emerald battle background with its original palette.
  const terrain = `graphics/battle_environment/${name}`,
    atlas = await indexed(terrain + "/tiles.png"),
    pal = await palette(terrain + "/palette.pal"),
    tilemap = await input(terrain + "/map.bin");
  const battle = new PNG({ width: 256, height: 512 });
  const banks = [
    ...new Set(
      Array.from(
        { length: tilemap.length / 2 },
        (_, i) => tilemap.readUInt16LE(i * 2) >>> 12,
      ),
    ),
  ];
  const first = Math.min(...banks);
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
