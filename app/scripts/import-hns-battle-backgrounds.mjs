/**
 * Renders Pokémon Heart & Soul's battle backgrounds (graphics/battle_terrain) with their own palettes into
 * public/emerald/battle/johto/<biome>-<day|twilight|night>.png, 256x512 like the Emerald ones (the battle shows the top 256x112 above the text box).
 * The HnS "_2" backgrounds are scenery with transparent sky (the game's backdrop shows through), so a sky gradient for the time of day is painted behind.
 * Phases follow HnS: 7-17 day, 5-7 and 17-19 twilight (its "morning" palette), 19-5 night.
 * Usage: node scripts/import-hns-battle-backgrounds.mjs [out-dir for a preview instead of public/]
 */
import { PNG } from "pngjs";
import { readFile, writeFile, mkdir, access } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { join } from "node:path";
const src = fileURLToPath(new URL("../../hns-assets/src/graphics/battle_terrain/", import.meta.url));
const out = process.argv[2] || fileURLToPath(new URL("../public/emerald/battle/johto/", import.meta.url));
const exists = (p) => access(p).then(() => true, () => false);
const palette = async (p) => (await readFile(p, "utf8")).trim().split(/\r?\n/).slice(3).filter(Boolean).map((l) => l.trim().split(/\s+/).map(Number));
function indexed(bytes) {
  const png = PNG.sync.read(bytes);
  let offset = 8; const colors = [];
  while (offset < bytes.length) {
    const length = bytes.readUInt32BE(offset), type = bytes.toString("ascii", offset + 4, offset + 8);
    if (type === "PLTE") for (let i = 0; i < length; i += 3) colors.push([...bytes.subarray(offset + 8 + i, offset + 11 + i)]);
    offset += length + 12;
  }
  const table = new Map(colors.map((c, i) => [c.join(","), i]));
  const indices = new Uint8Array(png.width * png.height);
  for (let i = 0; i < indices.length; i++) indices[i] = table.get([png.data[i * 4], png.data[i * 4 + 1], png.data[i * 4 + 2]].join(",")) ?? 0;
  return { width: png.width, height: png.height, indices };
}
const SKY = {
  day: ["#6fb4ea", "#e4f4ff"],
  twilight: ["#e58a66", "#fde0b4"],
  night: ["#0a1230", "#22386a"],
};
const FILL = { cave: ["#3b2c1e", "#6b5239"], building: ["#cfd6e0", "#eef1f6"] };
const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const mix = (a, b, t) => a.map((v, i) => Math.round(v + (b[i] - v) * t));
async function render(name, palFile, sky) {
  const dir = join(src, name),
    atlas = indexed(await readFile(join(dir, "tiles.png"))),
    pal = await palette(join(dir, palFile)),
    map = await readFile(join(dir, "map.bin")),
    png = new PNG({ width: 256, height: 512 });
  const banks = [...new Set(Array.from({ length: map.length / 2 }, (_, i) => map.readUInt16LE(i * 2) >>> 12))],
    first = Math.min(...banks), [top, bottom] = sky.map(hex);
  for (let i = 0; i < map.length / 2; i++) {
    const word = map.readUInt16LE(i * 2), tile = word & 1023,
      tx = (tile % (atlas.width / 8)) * 8, ty = Math.floor(tile / (atlas.width / 8)) * 8, bank = (word >>> 12) - first;
    for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) {
      const idx = atlas.indices[(ty + (word & 2048 ? 7 - y : y)) * atlas.width + tx + (word & 1024 ? 7 - x : x)] || 0,
        px = (i % 32) * 8 + x, py = Math.floor(i / 32) * 8 + y;
      if (py >= 512) continue;
      // Index 0 is transparent on the GBA: the sky shows through (the same gradient on each 256x240 screen).
      const c = idx ? pal[bank * 16 + idx] || [0, 0, 0] : mix(top, bottom, Math.min(1, (py % 256) / 112));
      const o = (py * 256 + px) * 4;
      png.data[o] = c[0]; png.data[o + 1] = c[1]; png.data[o + 2] = c[2]; png.data[o + 3] = 255;
    }
  }
  return png;
}
await mkdir(out, { recursive: true });
// biome -> [HnS terrain, palette per phase]
const BIOMES = {
  "tall-grass": ["tall_grass_2", { day: "palette.pal", twilight: "palette_morning.pal", night: "palette_night.pal" }],
  water: ["water_2", { day: "palette.pal", twilight: "palette_morning.pal", night: "palette_night.pal" }],
  rock: ["rock_2", { day: "palette.pal", twilight: "palette_morning.pal", night: "palette_night.pal" }],
  sand: ["sand_2", { day: "palette.pal", twilight: "palette_morning.pal", night: "palette_night.pal" }],
  cave: ["cave_2", { day: "palette.pal", twilight: "palette.pal", night: "palette.pal" }],
  building: ["building", { day: "palette.pal", twilight: "palette.pal", night: "palette.pal" }],
};
const written = [];
for (const [biome, [terrain, pals]] of Object.entries(BIOMES))
  for (const phase of ["day", "twilight", "night"]) {
    const file = `${biome}-${phase}.png`,
      sky = FILL[biome] || SKY[phase];
    await writeFile(join(out, file), PNG.sync.write(await render(terrain, pals[phase], sky)));
    written.push(file);
  }
console.log(written.length, "backgrounds:", written.join(" "));
