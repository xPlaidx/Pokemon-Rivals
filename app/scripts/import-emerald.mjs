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
const { Dex } = createRequire(import.meta.url)("pokemon-showdown");
const species = Dex.mod("gen3")
  .species.all()
  .filter((s) => s.num > 0 && s.num <= 151 && !s.forme);
if (process.argv.includes("--pets-only")) {
  const pets = [];
  for (const s of species) {
    const folder =
      { nidoranf: "nidoran_f", nidoranm: "nidoran_m", mrmime: "mr_mime" }[
        s.id
      ] || s.id;
    const path = `graphics/pokemon/${folder}/anim_front.png`;
    const image = await indexed(path);
    if (image.width !== 64 || image.height % 64 !== 0)
      throw Error("Unexpected animation sheet: " + path);
    for (const shiny of [false, true]) {
      const pal = `graphics/pokemon/${folder}/${shiny ? "shiny" : "normal"}.pal`;
      const colors = await palette(pal);
      const sheet = new PNG({ width: image.width, height: image.height });
      for (let y = 0; y < image.height; y++)
        for (let x = 0; x < image.width; x++) {
          const index = image.indices[y * image.width + x];
          if (index) colorPixel(sheet, x, y, colors[index]);
        }
      pets.push({
        ...(await save(
          `sprites/pet${shiny ? "-shiny" : ""}/${s.id}.png`,
          sheet,
        )),
        source: path,
        palette: pal,
      });
    }
  }
  await writeFile(
    join(output, "sprites/pet-manifest.json"),
    JSON.stringify(
      {
        source: "pret/pokeemerald",
        commit,
        notice:
          "Original Emerald animation sheets and palettes. Third-party Pokémon IP.",
        inputs: records,
        pets,
      },
      null,
      2,
    ) + "\n",
  );
  process.exit(0);
}
const sprites = [];
for (const s of species) {
  const folder =
    { nidoranf: "nidoran_f", nidoranm: "nidoran_m", mrmime: "mr_mime" }[s.id] ||
    s.id;
  for (const back of [false, true])
    for (const shiny of [false, true]) {
      const variant = `gen3${back ? "-back" : ""}${shiny ? "-shiny" : ""}`;
      const path = `graphics/pokemon/${folder}/${back ? "back" : "front"}.png`,
        pal = `graphics/pokemon/${folder}/${shiny ? "shiny" : "normal"}.pal`;
      const png = await renderSprite(path, pal);
      const meta = await save(`sprites/${variant}/${s.id}.png`, png);
      sprites.push({
        ...meta,
        path: meta.path.replace("sprites/", ""),
        id: s.id,
        name: s.name,
        num: s.num,
        variant,
        source: `https://github.com/pret/pokeemerald/blob/${commit}/${path}`,
        palette: `https://github.com/pret/pokeemerald/blob/${commit}/${pal}`,
      });
    }
}
await writeFile(
  join(output, "sprites/manifest.json"),
  JSON.stringify(
    {
      source: "pret/pokeemerald",
      commit,
      notice:
        "Original Emerald sprite pixels rendered with original normal/shiny palettes. Third-party Pokémon IP.",
      sprites,
    },
    null,
    2,
  ) + "\n",
);
await save(
  "emerald/brendan-portrait.png",
  await renderSprite(
    "graphics/trainers/front_pics/brendan.png",
    "graphics/trainers/palettes/brendan.pal",
    { canvas: 64, frame: 64, offset: 0 },
  ),
);
await save(
  "emerald/brendan-overworld.png",
  await renderSprite(
    "graphics/object_events/pics/people/brendan/walking.png",
    "graphics/object_events/palettes/brendan.pal",
    { canvas: 32, frame: 32, offset: 0 },
  ),
);
for (const name of [
  "eon_ticket",
  "poke_ball",
  "great_ball",
  "rare_candy",
  "tm",
  "exp_share",
]) {
  try {
    await save(
      `emerald/items/${name}.png`,
      await renderSprite(
        `graphics/items/icons/${name}.png`,
        `graphics/items/icon_palettes/${name}.pal`,
        { canvas: 24, frame: 24, offset: 0 },
      ),
    );
  } catch (e) {
    if (!["tm", "exp_share"].includes(name)) throw e;
  }
}
// Emerald uses 512 primary tiles/metatiles and six primary palette banks.
async function renderMap(name) {
  const layouts = JSON.parse(
    (await input("data/layouts/layouts.json")).toString(),
  ).layouts;
  const layout = layouts.find(
    (l) => l.blockdata_filepath === `data/layouts/${name}/map.bin`,
  );
  if (!layout) throw Error("Unknown map " + name);
  const dirs = {
    General: "primary/general",
    Petalburg: "secondary/petalburg",
    Rustboro: "secondary/rustboro",
    Slateport: "secondary/slateport",
    Cave: "secondary/cave",
  };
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
for (const [name, map] of [
  ["forest", "PetalburgWoods"],
  ["clearing", "Route102"],
  ["coast", "Route109"],
  ["cave", "GraniteCave_1F"],
])
  await save(`emerald/maps/${name}.png`, await renderMap(map));
await save(
  "emerald/locations/petalburg-city.png",
  await renderMap("PetalburgCity"),
);
// Decode the original 32x64-tile Emerald battle background with its original palette.
const terrain = "graphics/battle_environment/tall_grass",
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
await save("emerald/battle/tall-grass.png", battle);
await writeFile(
  join(output, "emerald/sources.json"),
  JSON.stringify(
    {
      repository: "https://github.com/pret/pokeemerald",
      commit,
      notice:
        "Original Emerald source graphics and palettes; no generated game artwork or ROM included.",
      inputs: records,
      outputs,
    },
    null,
    2,
  ) + "\n",
);
console.log(
  `Imported ${sprites.length} Emerald Pokémon sprites, trainer art, items, four maps, and battle background from ${commit}.`,
);
