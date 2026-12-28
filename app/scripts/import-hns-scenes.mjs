/**
 * Johto location pictures from Pokémon Heart & Soul's maps (a GBA Emerald-engine hack of Johto; Gen III art like
 * Kanto's). Each of the 100 Johto places is drawn from its HnS map with the map's own tilesets and palettes, then
 * framed to 320x192 like the Kanto scenes. Third-party Pokémon IP. HnS has no licence file: credits are in its README.
 * Usage: node scripts/import-hns-scenes.mjs [/path/to/pokemonHnS]   (default ../../hns-assets/src)
 * Output: public/emerald/scenes/<area id>.png and public/emerald/johto-scenes.json
 */
import { PNG } from "pngjs";
import { readFile, writeFile, mkdir, readdir } from "node:fs/promises";
import { createHash } from "node:crypto";
import { fileURLToPath } from "node:url";
import { join } from "node:path";
import { execFileSync } from "node:child_process";

const source = process.argv[2] || fileURLToPath(new URL("../../hns-assets/src/", import.meta.url));
const output = fileURLToPath(new URL("../public/emerald/", import.meta.url));
const commit = execFileSync("git", ["rev-parse", "HEAD"], { cwd: source, encoding: "utf8" }).trim();
const johto = JSON.parse(await readFile(new URL("../shared/data/johto.json", import.meta.url)));
const sha = (b) => createHash("sha256").update(b).digest("hex");
const NUM_PRIMARY_TILES = 640, NUM_PRIMARY_METATILES = 640, NUM_PRIMARY_PALS = 7; // include/fieldmap.h in HnS
const SCENE = { width: 320, height: 192 };

// Places whose name does not match a map exactly.
const MAP = {
  "johto-sprout-tower": "SproutTower_1F", "violet-gym": "VioletCity_Gym", "johto-ruins-of-alph": "RuinsOfAlph_Outside",
  "johto-union-cave": "UnionCave_1F", "johto-slowpoke-well": "SlowpokeWell_B1F", "azalea-gym": "AzaleaTown_Gym",
  "goldenrod-gym": "GoldenrodCity_Gym", "johto-national-park": "NationalPark_Normal", "johto-burned-tower": "BurnedTower_1F",
  "johto-bell-tower": "TinTower_1F", "ecruteak-gym": "EcruteakCity_Gym", "olivine-gym": "OlivineCity_Gym",
  "johto-whirl-islands": "WhirlIslands_1F", "johto-mt-mortar": "MtMortar_1F_North", "mahogany-gym": "MahoganyTown_Gym",
  "johto-ice-path": "IcePath_1F", "johto-dragons-den": "DragonsDen_Cavern", "blackthorn-gym": "BlackthornCity_Gym",
  "johto-tohjo-falls": "TohjoFalls_Cavern", "johto-victory-road-jk": "VictoryRoadKanto_1F", "johto-pokemon-league": "IndigoPlateau",
  "johto-dark-cave": "DarkCave_NorthSide", "johto-mt-moon": "MtMoon_Cave", "johto-seafoam-islands": "SeafoamIslands_1F",
  "johto-mt-silver-cave": "MtSilver_2F", "johto-cliff-cave": "CliffEdgeCave", "johto-mt-silver": "MtSilver_Outside",
  "johto-safari-zone": "SafariZone1", "johto-rock-tunnel": "RockTunnel_1F", "johto-digletts-cave": "DiglettsCave_Tunnel",
  "johto-cerulean-cave": "CeruleanCave_1F",
};
const mapNames = new Map((await readdir(join(source, "data/maps"))).map((m) => [m.toLowerCase().replace(/[^a-z0-9]/g, ""), m]));
const mapFor = (area) => MAP[area.id] || mapNames.get(area.name.toLowerCase().replace(/[^a-z0-9]/g, ""));

const records = new Map();
async function input(path) {
  const b = await readFile(join(source, path));
  records.set(path, { path, sha256: sha(b), url: `https://github.com/PokemonHnS-Development/pokemonHnS/blob/${commit}/${path}` });
  return b;
}
async function palette(path) {
  return (await input(path)).toString().trim().split(/\r?\n/).slice(3).filter(Boolean).map((l) => l.trim().split(/\s+/).map(Number));
}
const atlasCache = new Map();
async function indexed(path) {
  if (atlasCache.has(path)) return atlasCache.get(path);
  const bytes = await input(path), png = PNG.sync.read(bytes), colors = [];
  for (let offset = 8; offset < bytes.length; ) {
    const length = bytes.readUInt32BE(offset), type = bytes.toString("ascii", offset + 4, offset + 8);
    if (type === "PLTE") for (let i = 0; i < length; i += 3) colors.push([...bytes.subarray(offset + 8 + i, offset + 11 + i)]);
    offset += length + 12;
  }
  const table = new Map(colors.map((c, i) => [c.join(","), i])), indices = new Uint8Array(png.width * png.height);
  for (let i = 0; i < indices.length; i++) indices[i] = table.get([png.data[i * 4], png.data[i * 4 + 1], png.data[i * 4 + 2]].join(",")) ?? 0;
  const result = { width: png.width, height: png.height, indices };
  atlasCache.set(path, result);
  return result;
}
// gTileset_Johto_General -> primary/johto_general, gTileset_NewBarkTown -> secondary/new_bark_town
const snake = (s) => s.replace(/^gTileset_/, "").replace(/([a-z0-9])([A-Z])/g, "$1_$2").toLowerCase();
const layouts = JSON.parse((await input("data/layouts/layouts.json")).toString()).layouts;

async function renderMap(name) {
  const meta = JSON.parse((await input(`data/maps/${name}/map.json`)).toString());
  const layout = layouts.find((l) => l.id === meta.layout);
  if (!layout) throw Error(`No layout for ${name}`);
  const dirOf = async (kind, id) => {
    const base = snake(id), options = [base, base.replace(/([a-z])(\d)/g, "$1_$2")];
    for (const o of options) if ((await readdir(join(source, `data/tilesets/${kind}`))).includes(o)) return `data/tilesets/${kind}/${o}`;
    throw Error(`No ${kind} tileset for ${id}`);
  };
  const a = await dirOf("primary", layout.primary_tileset), b = await dirOf("secondary", layout.secondary_tileset);
  const tiles = [await indexed(a + "/tiles.png"), await indexed(b + "/tiles.png")];
  const metas = [await input(a + "/metatiles.bin"), await input(b + "/metatiles.bin")];
  const pal = [];
  for (let i = 0; i < 13; i++) pal.push(await palette((i < NUM_PRIMARY_PALS ? a : b) + `/palettes/${String(i).padStart(2, "0")}.pal`));
  const map = await input(layout.blockdata_filepath);
  const png = new PNG({ width: layout.width * 16, height: layout.height * 16 });
  const put = (x, y, c) => { const i = (y * png.width + x) * 4; png.data[i] = c[0]; png.data[i + 1] = c[1]; png.data[i + 2] = c[2]; png.data[i + 3] = 255; };
  for (let my = 0; my < layout.height; my++)
    for (let mx = 0; mx < layout.width; mx++) {
      const id = map.readUInt16LE((my * layout.width + mx) * 2) & 1023,
        m = metas[id < NUM_PRIMARY_METATILES ? 0 : 1], start = (id < NUM_PRIMARY_METATILES ? id : id - NUM_PRIMARY_METATILES) * 16;
      if (start + 16 > m.length) continue; // a block the tileset does not define stays empty
      for (let layer = 0; layer < 2; layer++)
        for (let cell = 0; cell < 4; cell++) {
          const word = m.readUInt16LE(start + (layer * 4 + cell) * 2), tile = word & 1023,
            atlas = tiles[tile < NUM_PRIMARY_TILES ? 0 : 1], t = tile < NUM_PRIMARY_TILES ? tile : tile - NUM_PRIMARY_TILES,
            tx = (t % (atlas.width / 8)) * 8, ty = Math.floor(t / (atlas.width / 8)) * 8, p = pal[word >>> 12];
          for (let y = 0; y < 8; y++)
            for (let x = 0; x < 8; x++) {
              const sx = tx + (word & 1024 ? 7 - x : x), sy = ty + (word & 2048 ? 7 - y : y), index = atlas.indices[sy * atlas.width + sx] || 0;
              if (layer === 1 && !index) continue;
              put(mx * 16 + (cell % 2) * 8 + x, my * 16 + Math.floor(cell / 2) * 8 + y, p[index] || [0, 0, 0]);
            }
        }
    }
  return { png, blocks: map, layout, meta };
}
// Frame the map into a 320x192 picture (20x12 blocks) around what the place is about. Points of interest carry weights:
// a Gym leader in a Gym, the Pokémon Center, Gym and landmark doors in towns, trainers, signs and items on routes; the
// window also likes variety (not a field of one tile) and dislikes empty black (cave voids). A small map is centred.
const BLOCKS_W = SCENE.width / 16, BLOCKS_H = SCENE.height / 16;
const LEADERS = ["FALKNER", "BUGSY", "WHITNEY", "MORTY", "CHUCK", "JASMINE", "PRYCE", "CLAIR", "BROCK", "MISTY", "SURGE", "ERIKA", "KOGA", "SABRINA", "BLAINE", "GIOVANNI", "BLUE", "WILL", "KAREN", "BRUNO", "LANCE"];
function pointsOfInterest(meta, name) {
  const points = [];
  const gym = /Gym/i.test(name);
  for (const o of meta.object_events || []) {
    const gfx = (o.graphics_id || "").replace("OBJ_EVENT_GFX_", "");
    if (LEADERS.some((l) => gfx.includes(l))) points.push({ x: o.x, y: o.y, w: gym ? 120 : 30 });
    else if (o.trainer_type && o.trainer_type !== "TRAINER_TYPE_NONE") points.push({ x: o.x, y: o.y, w: 6 });
    else if (gfx === "POKE_BALL") points.push({ x: o.x, y: o.y, w: 5 });
    else points.push({ x: o.x, y: o.y, w: 2 });
  }
  for (const w of meta.warp_events || []) {
    const dest = w.dest_map || "";
    const weight = /POKEMON_CENTER/.test(dest) ? 40 : /GYM/.test(dest) ? 55 : /MART|HOUSE|SCHOOL|SHOP|CAFE|THEATER|BIKE|APARTMENT|FARM|BARN|DAY_CARE/.test(dest) ? 10 : /GATE|ROUTE\d+_[A-Z]*GATE/.test(dest) ? 4 : 45;
    points.push({ x: w.x, y: w.y, w: weight });
  }
  for (const b of meta.bg_events || []) points.push({ x: b.x, y: b.y, w: 8 });
  return points;
}
function frame({ png, blocks, layout, meta }, name) {
  const out = new PNG(SCENE);
  for (let i = 0; i < out.data.length; i += 4) { out.data[i] = 16; out.data[i + 1] = 20; out.data[i + 2] = 28; out.data[i + 3] = 255; }
  const bw = layout.width, bh = layout.height;
  let wx = 0, wy = 0;
  if (bw > BLOCKS_W || bh > BLOCKS_H) {
    const points = pointsOfInterest(meta, name);
    const dark = (bx, by) => {
      let n = 0;
      for (let y = 0; y < 16; y += 4) for (let x = 0; x < 16; x += 4) {
        const i = ((by * 16 + y) * png.width + bx * 16 + x) * 4;
        if (png.data[i] < 34 && png.data[i + 1] < 36 && png.data[i + 2] < 44) n++;
      }
      return n / 16;
    };
    let best = -Infinity;
    for (let ty = 0; ty <= Math.max(0, bh - BLOCKS_H); ty++)
      for (let tx = 0; tx <= Math.max(0, bw - BLOCKS_W); tx++) {
        const ids = new Set();
        let black = 0;
        for (let y = 0; y < Math.min(BLOCKS_H, bh); y++)
          for (let x = 0; x < Math.min(BLOCKS_W, bw); x++) {
            ids.add(blocks.readUInt16LE(((ty + y) * bw + tx + x) * 2) & 1023);
            black += dark(tx + x, ty + y);
          }
        let score = Math.min(ids.size, 40) - (black / (BLOCKS_W * BLOCKS_H)) * 120;
        for (const p of points) {
          const dx = p.x - (tx + BLOCKS_W / 2), dy = p.y - (ty + BLOCKS_H / 2);
          if (Math.abs(dx) < BLOCKS_W / 2 - 1 && Math.abs(dy) < BLOCKS_H / 2 - 1) score += p.w * (1 - (Math.abs(dx) / BLOCKS_W + Math.abs(dy) / BLOCKS_H) / 1.6);
        }
        if (score > best) { best = score; wx = tx; wy = ty; }
      }
  }
  const sx = wx * 16, sy = wy * 16,
    dx = Math.max(0, Math.floor((SCENE.width - png.width) / 2)), dy = Math.max(0, Math.floor((SCENE.height - png.height) / 2));
  PNG.bitblt(png, out, sx, sy, Math.min(SCENE.width, png.width), Math.min(SCENE.height, png.height), dx, dy);
  return out;
}
await mkdir(join(output, "scenes"), { recursive: true });
const done = [], missing = [];
for (const area of johto.areas.filter((a) => a.region === "johto")) {
  const name = mapFor(area);
  if (!name) { missing.push(`${area.id}: no map`); continue; }
  try {
    const picture = PNG.sync.write(frame(await renderMap(name), name));
    await writeFile(join(output, "scenes", `${area.id}.png`), picture);
    done.push({ area: area.id, name: area.name, map: name, sha256: sha(picture) });
  } catch (e) {
    missing.push(`${area.id} (${name}): ${e.message}`);
  }
}
await writeFile(join(output, "johto-scenes.json"), JSON.stringify({ source: "https://github.com/PokemonHnS-Development/pokemonHnS", commit, notice: "Pokémon Heart & Soul map graphics, rendered with their own tilesets and palettes. Third-party Pokémon IP; the repository has no licence file, see its README credits.", scenes: done, missing, inputs: [...records.values()] }, null, 2) + "\n");
console.log(`Rendered ${done.length} Johto scenes; ${missing.length} not done`);
missing.forEach((m) => console.log("missing:", m));
