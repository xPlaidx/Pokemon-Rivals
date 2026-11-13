// Original Emerald PCM cry samples and effect pixels; no synthesized substitutes.
import { readFile, writeFile, mkdir } from "node:fs/promises";
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { fileURLToPath } from "node:url";
import { join } from "node:path";
import { PNG } from "pngjs";
import catalog from "../shared/data/gen3.json" with { type: "json" };
const source =
  process.argv[2] ||
  fileURLToPath(new URL("../../../work/pokeemerald/", import.meta.url));
const commit = execFileSync("git", ["rev-parse", "HEAD"], {
  cwd: source,
  encoding: "utf8",
}).trim();
if (commit !== "731ad5bfd6e6f265508d0efcca0ba42f9dcf5881")
  throw Error("Unexpected source revision");
const root = fileURLToPath(new URL("../public/emerald/", import.meta.url));
const records = [];
const hash = (b) => createHash("sha256").update(b).digest("hex");
async function save(path, sourcePath, bytes, meta = {}) {
  await mkdir(join(root, path, ".."), { recursive: true });
  await writeFile(join(root, path), bytes);
  const original = await readFile(join(source, sourcePath));
  records.push({
    path: `emerald/${path}`,
    source: `https://github.com/pret/pokeemerald/blob/${commit}/${sourcePath}`,
    inputSha256: hash(original),
    sha256: hash(bytes),
    ...meta,
  });
}
for (const s of Object.values(catalog.pokemon)) {
  const folder =
    { nidoranf: "nidoran_f", nidoranm: "nidoran_m", mrmime: "mr_mime" }[s.id] ||
    s.id;
  const path = `sound/direct_sound_samples/cries/${folder}.wav`;
  await save(
    `audio/cries/${s.id}.wav`,
    path,
    await readFile(join(source, path)),
    { species: s.name, kind: "original PCM cry sample" },
  );
}
for (const name of [
  "impact",
  "scratch",
  "bubble",
  "lightning",
  "leaf",
  "fire",
  "ring",
  "poison_powder",
  "music_notes",
  "small_ember",
  "water_impact",
  "water_droplet",
  "seed",
  "orbs",
  "spore",
  "noise_line",
  "electricity",
  "spark_2",
  "slam_hit",
  "gold_stars",
]) {
  const path = `graphics/battle_anims/sprites/${name}.png`,
    bytes = await readFile(join(source, path));
  const png = PNG.sync.read(bytes);
  let background;
  for (let p = 8; p < bytes.length;) {
    const length = bytes.readUInt32BE(p),
      type = bytes.toString("ascii", p + 4, p + 8);
    if (type === "PLTE") background = [...bytes.subarray(p + 8, p + 11)];
    p += length + 12;
  }
  if (!background) throw Error("Expected indexed original sprite");
  for (let i = 0; i < png.data.length; i += 4)
    if (background.every((v, j) => png.data[i + j] === v)) png.data[i + 3] = 0;
  await save(`battle/effects/${name}.png`, path, PNG.sync.write(png), {
    width: png.width,
    height: png.height,
    frameWidth: png.width,
    frameHeight: png.width,
    frames: name === "gold_stars" ? 2 : png.height / png.width,
    ...(name === "gold_stars"
      ? {
          frameRects: [
            [0, 0, 16, 16],
            [0, 16, 8, 8],
          ],
        }
      : {}),
    kind: "original embedded palette; palette index zero transparent",
  });
}
// Vine Whip shares Slam Hit pixels but uses its own original palette.
{
  const path = "graphics/battle_anims/sprites/slam_hit.png";
  const raw = await readFile(join(source, path));
  const png = PNG.sync.read(raw);
  let colors = [];
  for (let p = 8; p < raw.length;) {
    const n = raw.readUInt32BE(p);
    if (raw.toString("ascii", p + 4, p + 8) === "PLTE")
      for (let i = 0; i < n; i += 3)
        colors.push([...raw.subarray(p + 8 + i, p + 11 + i)]);
    p += n + 12;
  }
  const palettePath = "graphics/battle_anims/sprites/whip_hit.pal";
  const palette = (await readFile(join(source, palettePath)))
    .toString()
    .trim()
    .split(/\r?\n/)
    .slice(3)
    .map((s) => s.trim().split(/\s+/).map(Number));
  for (let i = 0; i < png.data.length; i += 4) {
    const index = colors.findIndex((c) =>
      c.every((v, j) => v === png.data[i + j]),
    );
    png.data.set([...palette[index], index ? 255 : 0], i);
  }
  await save("battle/effects/whip_hit.png", path, PNG.sync.write(png), {
    width: 32,
    height: 256,
    frameWidth: 32,
    frameHeight: 32,
    frames: 8,
    paletteSource: palettePath,
    paletteSha256: hash(await readFile(join(source, palettePath))),
    kind: "original Vine Whip palette and shared Slam Hit sprite",
  });
}
// Move animation sheets: every sprite sheet the per-move table
// (scripts/build-move-animations.mjs) refers to, cut into frames exactly as the
// cartridge numbers its 8x8 tiles, packed into one atlas.
{
  const { inflateSync } = await import("node:zlib");
  const list = JSON.parse(
    await readFile(new URL("./move-animation-sheets.json", import.meta.url)),
  );
  // Indexed PNG -> palette + one palette index per pixel.
  const indexed = (bytes) => {
    let width, height, depth, palette = [];
    const idat = [];
    for (let p = 8; p < bytes.length;) {
      const n = bytes.readUInt32BE(p),
        type = bytes.toString("ascii", p + 4, p + 8),
        body = bytes.subarray(p + 8, p + 8 + n);
      if (type === "IHDR") {
        width = body.readUInt32BE(0);
        height = body.readUInt32BE(4);
        depth = body[8];
        if (body[9] !== 3 || body[12]) throw Error("Expected indexed, non-interlaced sprite");
      } else if (type === "PLTE")
        for (let i = 0; i < n; i += 3) palette.push([...body.subarray(i, i + 3)]);
      else if (type === "IDAT") idat.push(body);
      p += n + 12;
    }
    const raw = inflateSync(Buffer.concat(idat)),
      stride = Math.ceil((width * depth) / 8),
      rows = Buffer.alloc(stride * height);
    for (let y = 0; y < height; y++) {
      const filter = raw[y * (stride + 1)];
      for (let x = 0; x < stride; x++) {
        const v = raw[y * (stride + 1) + 1 + x],
          left = x ? rows[y * stride + x - 1] : 0,
          up = y ? rows[(y - 1) * stride + x] : 0,
          corner = x && y ? rows[(y - 1) * stride + x - 1] : 0;
        let add = 0;
        if (filter === 1) add = left;
        else if (filter === 2) add = up;
        else if (filter === 3) add = (left + up) >> 1;
        else if (filter === 4) {
          const e = left + up - corner,
            a = Math.abs(e - left),
            b = Math.abs(e - up),
            c = Math.abs(e - corner);
          add = a <= b && a <= c ? left : b <= c ? up : corner;
        }
        rows[y * stride + x] = (v + add) & 255;
      }
    }
    const pixels = new Uint8Array(width * height);
    for (let y = 0; y < height; y++)
      for (let x = 0; x < width; x++)
        pixels[y * width + x] =
          depth === 8
            ? rows[y * stride + x]
            : (rows[y * stride + ((x * depth) >> 3)] >>
                (8 - depth - ((x * depth) & 7))) &
              ((1 << depth) - 1);
    return { width, height, palette, pixels };
  };
  const jasc = (text) =>
    text.trim().split(/\r?\n/).slice(3).map((l) => l.trim().split(/\s+/).map(Number));
  const placed = [],
    sources = [];
  for (const sheet of list) {
    // A few sheets are several images joined tile by tile (flower_0 + flower_1).
    const parts = [];
    if (sheet.png.endsWith(".png")) parts.push(sheet.png);
    else
      for (let n = 0; ; n++) {
        const part = sheet.png.replace(/\.4bpp$/, `_${n}.png`);
        try {
          await readFile(join(source, part));
        } catch {
          break;
        }
        parts.push(part);
      }
    if (!parts.length) throw Error(`No source art for ${sheet.key}`);
    const tiles = [];
    let palette;
    for (const part of parts) {
      const bytes = await readFile(join(source, part));
      const art = indexed(bytes);
      palette ||= art.palette;
      sources.push({ source: part, inputSha256: hash(bytes) });
      // gbagfx numbers tiles left to right, top to bottom.
      for (let ty = 0; ty < art.height >> 3; ty++)
        for (let tx = 0; tx < art.width >> 3; tx++) {
          const tile = new Uint8Array(64);
          for (let y = 0; y < 8; y++)
            for (let x = 0; x < 8; x++)
              tile[y * 8 + x] = art.pixels[(ty * 8 + y) * art.width + tx * 8 + x];
          tiles.push(tile);
        }
    }
    let paletteSource = parts[0];
    if (sheet.pal && sheet.pal !== sheet.png) {
      const other = await readFile(join(source, sheet.pal));
      palette = sheet.pal.endsWith(".pal") ? jasc(other.toString()) : indexed(other).palette;
      paletteSource = sheet.pal;
      sources.push({ source: sheet.pal, inputSha256: hash(other) });
    }
    // A frame is the next (w/8 x h/8) tiles, laid out the same way.
    const tw = sheet.w >> 3,
      th = sheet.h >> 3,
      count = Math.floor(tiles.length / (tw * th));
    for (let f = 0; f < count; f++) {
      const rgba = Buffer.alloc(sheet.w * sheet.h * 4);
      for (let t = 0; t < tw * th; t++) {
        const tile = tiles[f * tw * th + t],
          dx = (t % tw) * 8,
          dy = Math.floor(t / tw) * 8;
        for (let i = 0; i < 64; i++) {
          const color = palette[tile[i]] || [0, 0, 0];
          rgba.set([...color, tile[i] ? 255 : 0], ((dy + (i >> 3)) * sheet.w + dx + (i & 7)) * 4);
        }
      }
      placed.push({ name: `${sheet.key}:${f}`, w: sheet.w, h: sheet.h, rgba, paletteSource });
    }
  }
  // Shelf packing, tallest frames first, one transparent pixel between frames.
  const WIDTH = 1024;
  placed.sort((a, b) => b.h - a.h || b.w - a.w);
  let x = 1, y = 1, shelf = 0;
  for (const f of placed) {
    if (x + f.w + 1 > WIDTH) {
      x = 1;
      y += shelf + 1;
      shelf = 0;
    }
    f.x = x;
    f.y = y;
    x += f.w + 1;
    shelf = Math.max(shelf, f.h);
  }
  const atlas = new PNG({ width: WIDTH, height: y + shelf + 1 });
  for (const f of placed)
    for (let row = 0; row < f.h; row++)
      f.rgba.copy(atlas.data, ((f.y + row) * WIDTH + f.x) * 4, row * f.w * 4, (row + 1) * f.w * 4);
  const png = PNG.sync.write(atlas);
  const frames = Object.fromEntries(
    placed
      .sort((a, b) => a.name.localeCompare(b.name, "en", { numeric: true }))
      .map((f) => [f.name, { frame: { x: f.x, y: f.y, w: f.w, h: f.h } }]),
  );
  const json = Buffer.from(
    JSON.stringify({ frames, meta: { image: "atlas.png", size: { w: WIDTH, h: atlas.height }, scale: "1" } }) + "\n",
  );
  await mkdir(join(root, "battle/anims"), { recursive: true });
  await writeFile(join(root, "battle/anims/atlas.png"), png);
  await writeFile(join(root, "battle/anims/atlas.json"), json);
  // Move backgrounds: tilemap + tileset drawn out as one image each.
  const bgs = JSON.parse(
    await readFile(new URL("./move-animation-backgrounds.json", import.meta.url)),
  );
  for (const bg of bgs) {
    const tilesBytes = await readFile(join(source, bg.png));
    const art = indexed(tilesBytes);
    let palette = art.palette;
    if (bg.pal && bg.pal !== bg.png)
      palette = jasc((await readFile(join(source, bg.pal))).toString());
    const map = await readFile(join(source, bg.map));
    const across = art.width >> 3,
      cols = map.length === 4096 ? 64 : 32,
      rows = map.length / 2 / cols;
    const out = new PNG({ width: cols * 8, height: rows * 8 });
    for (let i = 0; i < cols * rows; i++) {
      const entry = map.readUInt16LE(i * 2),
        tile = entry & 0x3ff,
        hflip = entry & 0x400,
        vflip = entry & 0x800;
      const sx = (tile % across) * 8,
        sy = Math.floor(tile / across) * 8;
      for (let y = 0; y < 8; y++)
        for (let x = 0; x < 8; x++) {
          const row = sy + (vflip ? 7 - y : y);
          const px = row < art.height ? art.pixels[row * art.width + sx + (hflip ? 7 - x : x)] : 0;
          // Colour 0 of a background is see-through to the black backdrop.
          const color = px ? palette[px] || [0, 0, 0] : [0, 0, 0];
          out.data.set(
            [...color, bg.clear && !px ? 0 : 255],
            (((i / cols) | 0) * 8 + y) * out.width * 4 + ((i % cols) * 8 + x) * 4,
          );
        }
    }
    await save(`battle/anims/bg/${bg.key}.png`, bg.map, PNG.sync.write(out), {
      width: out.width,
      height: out.height,
      tileset: bg.png,
      tilesetSha256: hash(tilesBytes),
      ...(bg.pal && bg.pal !== bg.png ? { paletteSource: bg.pal } : {}),
      kind: "move background drawn from the original tilemap, tileset and palette",
    });
  }
  const seen = new Set();
  records.push({
    path: "emerald/battle/anims/atlas.png",
    source: `https://github.com/pret/pokeemerald/blob/${commit}/graphics/battle_anims/sprites`,
    index: "emerald/battle/anims/atlas.json",
    sha256: hash(png),
    indexSha256: hash(json),
    width: WIDTH,
    height: atlas.height,
    frames: placed.length,
    kind: "move animation sprite sheets packed into one atlas; original pixels and palettes, palette index zero transparent",
    sources: sources
      .filter((s) => !seen.has(s.source) && seen.add(s.source))
      .map((s) => ({
        source: `https://github.com/pret/pokeemerald/blob/${commit}/${s.source}`,
        inputSha256: s.inputSha256,
      })),
  });
}
await writeFile(
  join(root, "battle-media.json"),
  JSON.stringify(
    {
      repository: "https://github.com/pret/pokeemerald",
      commit,
      notice:
        "Third-party Pokémon audio/art from the pinned Emerald source. These files do not grant Pokémon rights. Cry samples are the original PCM source; complete cartridge audio sequencing/mixing is not emulated.",
      assets: records,
    },
    null,
    2,
  ) + "\n",
);
console.log(`Imported ${records.length} Emerald cry/effect assets.`);
