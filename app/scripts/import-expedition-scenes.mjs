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
const areas = JSON.parse(await readFile("shared/data/kanto.json")).areas;
const explicit = {
  "pallet-town": "LittlerootTown",
  "oaks-lab": "LittlerootTown_ProfessorBirchsLab",
  "viridian-city": "OldaleTown",
  forest: "PetalburgWoods",
  "pewter-city": "RustboroCity",
  "pewter-museum": "SlateportCity_OceanicMuseum_1F",
  "pewter-gym": "RustboroCity_Gym",
  cave: "MeteorFalls_1F_1R",
  "cerulean-city": "SootopolisCity",
  "cerulean-gym": "SootopolisCity_Gym_1F",
  "sea-cottage": "Route104_MrBrineysHouse",
  "day-care": "Route117_PokemonDayCare",
  "underground-north-south": "RusturfTunnel",
  "underground-east-west": "SeafloorCavern_Room3",
  "vermilion-city": "SlateportCity",
  "ss-anne": "AbandonedShip_CaptainsOffice",
  "vermilion-dock": "AbandonedShip_Deck",
  "pokemon-fan-club": "SlateportCity_PokemonFanClub",
  "vermilion-gym": "MauvilleCity_Gym",
  "digletts-cave": "GraniteCave_B1F",
  "rock-tunnel": "GraniteCave_B2F",
  "lavender-town": "FallarborTown",
  "pokemon-tower": "MtPyre_1F",
  "name-raters-house": "RustboroCity_House",
  "celadon-city": "LilycoveCity",
  "celadon-department-store": "LilycoveCity_DepartmentStore_2F",
  "celadon-mansion": "RustboroCity_Flat2_2F",
  "game-corner": "MauvilleCity_GameCorner",
  "rocket-hideout": "MagmaHideout_1F",
  "celadon-gym": "FortreeCity_Gym",
  "fuchsia-city": "FortreeCity",
  "safari-zone": "SafariZone_South",
  "safari-secret-house": "SafariZone_RestHouse",
  "wardens-house": "Route114_FossilManiacsHouse",
  "fuchsia-gym": "DewfordTown_Gym",
  "saffron-city": "MauvilleCity",
  "silph-co": "RustboroCity_DevonCorp_2F",
  "fighting-dojo": "DewfordTown_Hall",
  "saffron-gym": "MossdeepCity_Gym",
  "copycats-house": "LittlerootTown_MaysHouse_2F",
  "mr-psychics-house": "MossdeepCity_StevensHouse",
  "power-plant": "NewMauville_Inside",
  "seafoam-islands": "ShoalCave_LowTideIceRoom",
  "cinnabar-island": "MossdeepCity",
  "pokemon-lab": "LittlerootTown_ProfessorBirchsLabWithTable",
  "pokemon-mansion": "AbandonedShip_Rooms_B1F",
  "cinnabar-gym": "LavaridgeTown_Gym_1F",
  "viridian-gym": "PetalburgCity_Gym",
  "victory-road": "VictoryRoad_1F",
  "indigo-plateau": "EverGrandeCity",
  "pokemon-league": "EverGrandeCity_ChampionsRoom",
  "cerulean-cave": "CaveOfOrigin_B1F",
};
// Where each Gym's leader stands in the stand-in map: the scene is framed around them.
const leaderEvent = {
  "pewter-gym": "Roxanne",
  "cerulean-gym": "Juan",
  "vermilion-gym": "Wattson",
  "celadon-gym": "Winona",
  "fuchsia-gym": "Brawly",
  "saffron-gym": "Tate",
  "cinnabar-gym": "Flannery",
  "viridian-gym": "Norman",
};
// Gyms whose stand-in map is mostly empty void get a fixed, tighter frame around the leader.
const leaderWidth = { "saffron-gym": 160, "vermilion-gym": 144 };
const routeMaps = [
  "Route101",
  "Route102",
  "Route116",
  "Route114",
  "Route103",
  "Route104",
  "Route117",
  "Route121",
  "Route111",
  "NewMauville_Entrance",
  "Route118",
  "Route119",
  "SafariZone_Northwest",
  "Route123",
  "Route115",
  "Route113",
  "Route110",
  "SafariZone_North",
  "Route105",
  "Route106",
  "Route107",
  "Route112",
  "Route111_NoMirageTower",
  "Route120",
  "Route108",
];
const sceneRecords = [],
  cache = new Map();
for (const area of areas) {
  const map =
    explicit[area.id] ||
    (area.kind === "Route"
      ? routeMaps[Number(area.id.match(/\d+/)[0]) - 1]
      : null);
  if (!map) throw Error(`Missing art mapping ${area.id}`);
  let png = cache.get(map);
  if (!png) {
    png = await renderMap(map);
    cache.set(map, png);
  }
  // Render a true source-map crop at the hero's 5:3 shape. Gyms are framed on their leader; everything else
  // prefers a varied view without empty black borders.
  let width = Math.min(320, png.width),
    height = Math.round((width * 3) / 5 / 8) * 8;
  if (height > png.height) {
    height = png.height;
    width = Math.round((height * 5) / 3 / 8) * 8;
  }
  let best = null;
  const voidShare = (x, y, w, h) => {
    let empty = 0,
      seen = 0;
    for (let yy = y; yy < y + h; yy += 2)
      for (let xx = x; xx < x + w; xx += 2) {
        const i = (yy * png.width + xx) * 4;
        seen++;
        if (png.data[i + 3] === 0 || (png.data[i] | png.data[i + 1] | png.data[i + 2]) === 0) empty++;
      }
    return empty / seen;
  };
  if (leaderEvent[area.id]) {
    const info = JSON.parse((await input(`data/maps/${map}/map.json`)).toString());
    const ev = info.object_events.find((e) => (e.script || "").includes(leaderEvent[area.id]));
    if (ev) {
      const cx = ev.x * 16 + 8,
        cy = ev.y * 16 + 8;
      // Windows that keep the leader near the middle, as large and as free of empty void as possible.
      for (const full of leaderWidth[area.id] ? [leaderWidth[area.id]] : [width, width * 0.8, width * 0.65]) {
        const w = Math.round(full / 8) * 8,
          h = Math.round((w * 3) / 5 / 8) * 8;
        if (w > png.width || h > png.height) continue;
        for (let y = 0; y <= png.height - h; y += 8)
          for (let x = 0; x <= png.width - w; x += 8) {
            const fx = (cx - x) / w,
              fy = (cy - y) / h;
            if (fx < 0.25 || fx > 0.75 || fy < 0.12 || fy > 0.7) continue;
            const score = -14 * voidShare(x, y, w, h) + w / 320 - Math.abs(fx - 0.5) * 0.3;
            if (!best || score > best.score) best = { x, y, score, w, h };
          }
      }
      if (best) {
        width = best.w;
        height = best.h;
      }
    }
  }
  if (!best)
    for (let y = 0; y <= png.height - height; y += 16)
      for (let x = 0; x <= png.width - width; x += 16) {
        const colors = new Map();
        let empty = 0,
          seen = 0;
        for (let yy = y; yy < y + height; yy += 4)
          for (let xx = x; xx < x + width; xx += 4) {
            const i = (yy * png.width + xx) * 4;
            const key =
              (png.data[i] << 16) | (png.data[i + 1] << 8) | png.data[i + 2];
            colors.set(key, (colors.get(key) || 0) + 1);
            seen++;
            if (png.data[i + 3] === 0 || key === 0) empty++;
          }
        const n = [...colors.values()].reduce((a, b) => a + b, 0);
        let entropy = 0;
        for (const v of colors.values()) {
          const f = v / n;
          entropy -= f * Math.log2(f);
        }
        const score =
          entropy -
          0.12 *
            (Math.abs((x + width / 2) / png.width - 0.5) +
              Math.abs((y + height / 2) / png.height - 0.5)) -
          14 * (empty / seen);
        if (!best || score > best.score) best = { x, y, score };
      }
  if (area.id === "route-23")
    best = {
      x: Math.min(160, png.width - width),
      y: Math.min(320, png.height - height),
    };
  const out = new PNG({ width, height });
  PNG.bitblt(png, out, best.x, best.y, width, height, 0, 0);
  // Empty black void touching the edge of the view becomes transparent, so the scene sits on the page instead of a black box.
  {
    const isVoid = (i) => out.data[i + 3] && !(out.data[i] | out.data[i + 1] | out.data[i + 2]);
    const stack = [];
    for (let x = 0; x < width; x++) stack.push([x, 0], [x, height - 1]);
    for (let y = 0; y < height; y++) stack.push([0, y], [width - 1, y]);
    while (stack.length) {
      const [x, y] = stack.pop();
      if (x < 0 || y < 0 || x >= width || y >= height) continue;
      const i = (y * width + x) * 4;
      if (!isVoid(i)) continue;
      out.data[i + 3] = 0;
      stack.push([x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]);
    }
  }
  const file = `emerald/scenes/${area.id}.png`;
  await save(file, out);
  sceneRecords.push({
    id: area.id,
    sourceMap: map,
    path: file,
    crop: { x: best.x, y: best.y, width, height },
    sha256: sha(PNG.sync.write(out)),
  });
}
const regionIcons = [];
for (const [region, starters] of [
  ["kanto", ["bulbasaur", "charmander", "squirtle"]],
  ["johto", ["chikorita", "cyndaquil", "totodile"]],
  ["hoenn", ["treecko", "torchic", "mudkip"]],
]) {
  const icon = new PNG({ width: 96, height: 96 });
  for (let n = 0; n < 3; n++) {
    const name = starters[n],
      sprite = await renderSprite(
        `graphics/pokemon/${name}/front.png`,
        `graphics/pokemon/${name}/normal.pal`,
        { canvas: 64, frame: 64, offset: 0 },
      );
    let x0 = 64,
      y0 = 64,
      x1 = 0,
      y1 = 0;
    for (let y = 0; y < 64; y++)
      for (let x = 0; x < 64; x++)
        if (sprite.data[(y * 64 + x) * 4 + 3]) {
          x0 = Math.min(x0, x);
          y0 = Math.min(y0, y);
          x1 = Math.max(x1, x);
          y1 = Math.max(y1, y);
        }
    // Trim transparent cartridge canvas, retaining every original sprite pixel.
    const side = Math.max(x1 - x0 + 1, y1 - y0 + 1) + 4;
    const trimmed = new PNG({ width: side, height: side });
    PNG.bitblt(
      sprite,
      trimmed,
      x0,
      y0,
      x1 - x0 + 1,
      y1 - y0 + 1,
      Math.floor((side - (x1 - x0 + 1)) / 2),
      Math.floor((side - (y1 - y0 + 1)) / 2),
    );
    await save(`emerald/regions/starter-${name}.png`, trimmed);
    const w = x1 - x0 + 1,
      h = y1 - y0 + 1,
      scale = 38 / Math.max(w, h),
      dw = Math.round(w * scale),
      dh = Math.round(h * scale),
      centers = [
        [48, 27],
        [26, 65],
        [70, 65],
      ],
      ox = Math.round(centers[n][0] - dw / 2),
      oy = Math.round(centers[n][1] - dh / 2);
    for (let y = 0; y < dh; y++)
      for (let x = 0; x < dw; x++) {
        const si =
            ((y0 + Math.floor(y / scale)) * 64 + x0 + Math.floor(x / scale)) *
            4,
          di = ((oy + y) * 96 + ox + x) * 4;
        if (sprite.data[si + 3])
          icon.data.set(sprite.data.subarray(si, si + 4), di);
      }
  }
  const path = `emerald/regions/${region}-circle.png`;
  await save(path, icon);
  regionIcons.push({
    region,
    path,
    sha256: sha(PNG.sync.write(icon)),
    starters,
  });
}
await writeFile(
  join(output, "emerald/expedition-scenes.json"),
  JSON.stringify(
    {
      commit,
      notice:
        "Original Emerald map/palette pixels used as terrain- and purpose-matched Rivals vignettes, not literal Kanto map layouts. Third-party Pokémon material.",
      inputs: records,
      regionIcons,
      scenes: sceneRecords,
    },
    null,
    2,
  ) + "\n",
);
console.log(
  `Rendered ${sceneRecords.length} source-matched expedition vignettes from ${cache.size} Emerald maps.`,
);
