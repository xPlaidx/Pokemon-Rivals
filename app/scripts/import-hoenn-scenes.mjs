/** Render Hoenn location scenes from their actual pinned Emerald map layouts, metatiles and palettes. */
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
if (commit !== "731ad5bfd6e6f265508d0efcca0ba42f9dcf5881")
  throw Error("Unexpected Emerald source revision");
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
async function renderMap(name) {
  const layouts = JSON.parse(
    (await input("data/layouts/layouts.json")).toString(),
  ).layouts;
  const layout = layouts.find(
    (l) => l.blockdata_filepath === `data/layouts/${name}/map.bin`,
  );
  if (!layout) throw Error("Unknown map " + name);
  const metaText = (await input("src/data/tilesets/metatiles.h")).toString();
  const dirs = Object.fromEntries(
    [
      ...metaText.matchAll(
        /const u16 gMetatiles_(\w+)\[\] = INCBIN_U16\("data\/tilesets\/([^"\n]+)\/metatiles.bin"\)/g,
      ),
    ].map((m) => [m[1], m[2]]),
  );
  const headers = (await input("src/data/tilesets/headers.h")).toString();
  for (const m of headers.matchAll(
    /const struct Tileset gTileset_(\w+)\s*=\s*\{([\s\S]*?)\};/g,
  )) {
    const target = m[2].match(/\.metatiles = gMetatiles_(\w+)/)?.[1];
    if (target) dirs[m[1]] = dirs[target];
  }
  const a = `data/tilesets/${dirs[layout.primary_tileset.replace("gTileset_", "")]}`,
    b = `data/tilesets/${dirs[layout.secondary_tileset.replace("gTileset_", "")]}`;
  const tiles = [
      await indexed(a + "/tiles.png"),
      await indexed(b + "/tiles.png"),
    ],
    metas = [
      await input(a + "/metatiles.bin"),
      await input(b + "/metatiles.bin"),
    ],
    pal = [];
  for (let i = 0; i < 16; i++)
    pal.push(
      await palette(
        (i < 6 ? a : b) + `/palettes/${String(i).padStart(2, "0")}.pal`,
      ),
    );
  const map = await input(layout.blockdata_filepath),
    png = new PNG({ width: layout.width * 16, height: layout.height * 16 });
  for (let my = 0; my < layout.height; my++)
    for (let mx = 0; mx < layout.width; mx++) {
      const id = map.readUInt16LE((my * layout.width + mx) * 2) & 1023,
        meta = metas[id < 512 ? 0 : 1],
        start = (id % 512) * 16;
      for (let layer = 0; layer < 2; layer++)
        for (let cell = 0; cell < 4; cell++) {
          const word = meta.readUInt16LE(start + (layer * 4 + cell) * 2),
            tile = word & 1023,
            atlas = tiles[tile < 512 ? 0 : 1],
            t = tile % 512,
            tx = (t % (atlas.width / 8)) * 8,
            ty = Math.floor(t / (atlas.width / 8)) * 8,
            p = pal[word >>> 12];
          for (let y = 0; y < 8; y++)
            for (let x = 0; x < 8; x++) {
              const sx = tx + (word & 1024 ? 7 - x : x),
                sy = ty + (word & 2048 ? 7 - y : y),
                index = atlas.indices[sy * atlas.width + sx] || 0;
              if (layer === 1 && !index) continue;
              colorPixel(
                png,
                mx * 16 + (cell % 2) * 8 + x,
                my * 16 + Math.floor(cell / 2) * 8 + y,
                p[index],
              );
            }
        }
    }
  return png;
}

const areas = JSON.parse(await readFile(new URL("../shared/data/hoenn-areas.json", import.meta.url))).areas;
const names = (await import("node:fs/promises")).readdir;
const maps = new Map();
for (const name of await names(join(source, "data/maps"))) {
  try {
    const m = JSON.parse(await readFile(join(source, `data/maps/${name}/map.json`)));
    maps.set(m.id, { name, ...m });
  } catch {}
}
const overrides = {
  "rustboro-gym": "RustboroCity_Gym", "dewford-gym": "DewfordTown_Gym",
  "mauville-gym": "MauvilleCity_Gym", "lavaridge-gym": "LavaridgeTown_Gym_1F",
  "petalburg-gym": "PetalburgCity_Gym", "fortree-gym": "FortreeCity_Gym",
  "mossdeep-gym": "MossdeepCity_Gym", "sootopolis-gym": "SootopolisCity_Gym_1F",
  "hoenn-abandoned-ship": "AbandonedShip_Deck", "hoenn-pokemon-league": "EverGrandeCity",
};
const norm = (v) => v.toLowerCase().replace(/[^a-z0-9]/g, "");
const layouts = JSON.parse((await input("data/layouts/layouts.json")).toString()).layouts;
const scenes = [];
for (const area of areas) {
  const name = overrides[area.id] || [...maps.values()].find((m) => norm(m.name) === norm(area.name))?.name
    || maps.get(area.tables.find((t) => t.method !== "dive")?.map)?.name;
  if (!name) throw Error(`No source map for ${area.id}`);
  const map = JSON.parse((await input(`data/maps/${name}/map.json`)).toString());
  const layout = layouts.find((l) => l.id === map.layout);
  if (!layout) throw Error(`No layout for ${name}`);
  const layoutName = layout.blockdata_filepath.split("/").slice(-2)[0];
  const png = await renderMap(layoutName);
  let width = Math.min(320, png.width), height = Math.round(width * 3 / 5);
  if (height > png.height) { height = png.height; width = Math.floor(height * 5 / 3); }
  // Prefer varied original map pixels over empty margins. Crops never invent or paint scenery.
  let best = { x: 0, y: 0, score: -Infinity };
  for (let y = 0; y <= png.height - height; y += 16) {
    for (let x = 0; x <= png.width - width; x += 16) {
      const colors = new Set(); let empty = 0;
      for (let yy = y; yy < y + height; yy += 8) for (let xx = x; xx < x + width; xx += 8) {
        const i = (yy * png.width + xx) * 4;
        const rgb = (png.data[i] << 16) | (png.data[i + 1] << 8) | png.data[i + 2];
        colors.add(rgb); if (!rgb || !png.data[i + 3]) empty++;
      }
      const score = colors.size - empty * 0.3;
      if (score > best.score) best = { x, y, score };
    }
  }
  const crop = new PNG({ width, height });
  PNG.bitblt(png, crop, best.x, best.y, width, height, 0, 0);
  const path = `emerald/scenes/${area.id}.png`;
  const asset = await save(path, crop);
  scenes.push({ id: area.id, sourceMap: name, path, crop: { x: best.x, y: best.y, width, height }, sha256: asset.sha256 });
}
await writeFile(join(output, "emerald/hoenn-scenes.json"), JSON.stringify({
  game: "emerald", repository: "https://github.com/pret/pokeemerald", commit,
  notice: "Original Emerald location map pixels rendered with their own metatiles and palettes. Third-party Pokémon IP.",
  inputs: records, scenes,
}, null, 2) + "\n");
console.log(`Rendered ${scenes.length} Hoenn scenes from their actual Emerald maps`);
