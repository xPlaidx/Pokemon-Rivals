import { readFile, writeFile, mkdir } from "node:fs/promises";
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { resolve } from "node:path";
import { PNG } from "pngjs";
const src = resolve(process.argv[2]),
  root = resolve("public/emerald"),
  commit = execFileSync("git", ["rev-parse", "HEAD"], {
    cwd: src,
    encoding: "utf8",
  }).trim();
const inputs = new Map(),
  assets = [];
const hash = (b) => createHash("sha256").update(b).digest("hex");
async function input(path) {
  const b = await readFile(resolve(src, path));
  inputs.set(path, {
    path,
    url: `https://github.com/pret/pokeemerald/blob/${commit}/${path}`,
    sha256: hash(b),
  });
  return b;
}
async function sprite(path, pal, size) {
  const bytes = await input(path),
    image = PNG.sync.read(bytes),
    colors = [];
  for (let i = 8; i < bytes.length;) {
    const n = bytes.readUInt32BE(i);
    if (bytes.toString("ascii", i + 4, i + 8) === "PLTE")
      for (let j = 0; j < n; j += 3)
        colors.push([...bytes.subarray(i + j + 8, i + j + 11)]);
    i += n + 12;
  }
  const palette = (await input(pal))
      .toString()
      .trim()
      .split(/\r?\n/)
      .slice(3)
      .filter(Boolean)
      .map((l) => l.trim().split(/\s+/).map(Number)),
    out = new PNG({ width: size, height: size });
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) {
      const i = (y * image.width + x) * 4,
        index = colors.findIndex((c) =>
          c.every((v, j) => v === image.data[i + j]),
        );
      if (index > 0) {
        const o = (y * size + x) * 4;
        for (let j = 0; j < 3; j++) out.data[o + j] = palette[index][j];
        out.data[o + 3] = 255;
      }
    }
  return out;
}
async function save(path, png, extra = {}) {
  const b = PNG.sync.write(png);
  await mkdir(resolve(root, path, ".."), { recursive: true });
  await writeFile(resolve(root, path), b);
  assets.push({ path: `emerald/${path}`, sha256: hash(b), ...extra });
}

// Icons for the Johto items (hidden in the app until Johto opens): looked up by Emerald constant.
const icons = [];
const table = await readFile(resolve(src, "src/data/item_icon_table.h"), "utf8"),
  gfx = await readFile(resolve(src, "src/data/graphics/items.h"), "utf8");
const pathOf = (symbol) => gfx.match(new RegExp(`${symbol}\\[\\] = INCGFX_U32\\("graphics/items/(icons|icon_palettes)/([a-z0-9_]+)\\.`))?.[2];
for (const [name, constant] of [
  ["sun_stone", "SUN_STONE"], ["kings_rock", "KINGS_ROCK"], ["dragon_scale", "DRAGON_SCALE"], ["up_grade", "UP_GRADE"],
  ["lucky_egg", "LUCKY_EGG"], ["amulet_coin", "AMULET_COIN"], ["soothe_bell", "SOOTHE_BELL"], ["light_ball", "LIGHT_BALL"],
  ["thick_club", "THICK_CLUB"], ["stick", "STICK"], ["lucky_punch", "LUCKY_PUNCH"], ["metal_powder", "METAL_POWDER"],
]) {
  const m = table.match(new RegExp(`\\[ITEM_${constant}\\] = \\{(gItemIcon_\\w+), (gItemIconPalette_\\w+)\\}`));
  if (!m) throw Error(`No icon for ITEM_${constant}`);
  icons.push([name, pathOf(m[1]), pathOf(m[2])]);
}
for (const [name, graphic, pal] of icons)
  await save(`inventory/${name}.png`, await sprite(`graphics/items/icons/${graphic}.png`, `graphics/items/icon_palettes/${pal}.pal`, 24), { item: name });
console.log(`Wrote ${icons.length} Johto inventory icons`);
