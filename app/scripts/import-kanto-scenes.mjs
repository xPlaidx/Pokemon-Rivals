/**
 * Render Kanto expedition scenes from the real FireRed maps (pret/pokefirered).
 * Replaces the earlier stand-in Emerald vignettes. Gym scenes are framed on the leader from the map's own
 * object events and draw the leader's overworld sprite into the picture.
 *
 * Usage: node scripts/import-kanto-scenes.mjs [/path/to/pokefirered]
 * Output: public/emerald/scenes/<id>.png (path kept for the app) and public/emerald/expedition-scenes.json
 */
import { PNG } from "pngjs";
import { readFile, writeFile, mkdir } from "node:fs/promises";
import { createHash } from "node:crypto";
import { fileURLToPath } from "node:url";
import { join } from "node:path";
import { execFileSync } from "node:child_process";

const source =
  process.argv[2] ||
  fileURLToPath(new URL("../work/decomps/pokefirered/", import.meta.url));
const output = fileURLToPath(new URL("../public/", import.meta.url));
const commit = execFileSync("git", ["rev-parse", "HEAD"], { cwd: source, encoding: "utf8" }).trim();
const EXPECTED = "ce6406d8c2eaf46d543c8a2606de0c3cb1951982";
if (commit !== EXPECTED) throw Error("Unexpected FireRed source revision " + commit);

const records = [];
const sha = (b) => createHash("sha256").update(b).digest("hex");
async function input(path) {
  const b = await readFile(join(source, path));
  if (!records.some((r) => r.path === path))
    records.push({
      path,
      sha256: sha(b),
      url: `https://github.com/pret/pokefirered/blob/${commit}/${path}`,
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
const imageCache = new Map();
/** Indexed PNG: pixel palette indices plus the PNG's own palette. */
async function indexed(path) {
  if (imageCache.has(path)) return imageCache.get(path);
  const bytes = await input(path),
    png = PNG.sync.read(bytes);
  let offset = 8;
  const colors = [];
  while (offset < bytes.length) {
    const length = bytes.readUInt32BE(offset),
      type = bytes.toString("ascii", offset + 4, offset + 8);
    if (type === "PLTE")
      for (let i = 0; i < length; i += 3)
        colors.push([...bytes.subarray(offset + 8 + i, offset + 11 + i)]);
    offset += length + 12;
  }
  if (!colors.length) throw Error("No indexed palette: " + path);
  const table = new Map();
  colors.forEach((c, i) => {
    const key = c.join(",");
    if (!table.has(key)) table.set(key, i);
  });
  const indices = new Uint8Array(png.width * png.height);
  for (let i = 0; i < indices.length; i++) {
    const key = [png.data[i * 4], png.data[i * 4 + 1], png.data[i * 4 + 2]].join(",");
    if (!table.has(key)) throw Error("Invalid palette index in " + path);
    indices[i] = table.get(key);
  }
  const result = { width: png.width, height: png.height, indices, colors, alpha: png.data };
  imageCache.set(path, result);
  return result;
}
function colorPixel(png, x, y, c, alpha = 255) {
  if (x < 0 || y < 0 || x >= png.width || y >= png.height) return;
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
  return sha(bytes);
}

// ---- tileset plumbing -------------------------------------------------------------
const NUM_TILES_IN_PRIMARY = 640,
  NUM_METATILES_IN_PRIMARY = 640,
  NUM_PALS_IN_PRIMARY = 7;
const layouts = JSON.parse((await input("data/layouts/layouts.json")).toString()).layouts;
const metaText = (await input("src/data/tilesets/metatiles.h")).toString();
const dirs = Object.fromEntries(
  [...metaText.matchAll(/const u16 gMetatiles_(\w+)\[\]\s*=\s*INCBIN_U16\("data\/tilesets\/([^"\n]+)\/metatiles.bin"\)/g)].map(
    (m) => [m[1], m[2]],
  ),
);
const headers = (await input("src/data/tilesets/headers.h")).toString();
for (const m of headers.matchAll(/const struct Tileset gTileset_(\w+)\s*=\s*\{([\s\S]*?)\};/g)) {
  const target = m[2].match(/\.metatiles = gMetatiles_(\w+)/)?.[1];
  if (target) dirs[m[1]] = dirs[target];
}
// Frame 0 of the primary tileset's animated tiles (water, shorelines, flowers).
const PRIMARY_ANIMS = [
  ["flower", 508, 4],
  ["water_current_landwatersedge", 416, 48],
  ["sandwatersedge", 464, 18],
];
const tilesetCache = new Map();
async function tileset(dir, primary) {
  if (tilesetCache.has(dir)) return tilesetCache.get(dir);
  // Silph Co. reuses the Condominiums tiles and palettes (see src/data/tilesets/graphics.h).
  const art = dir === "secondary/silph_co" ? "secondary/condominiums" : dir;
  const img = await indexed(`data/tilesets/${art}/tiles.png`);
  const png = { width: img.width, height: img.height, indices: Uint8Array.from(img.indices) };
  if (dir === "primary/general")
    for (const [name, start, count] of PRIMARY_ANIMS) {
      const anim = await indexed(`data/tilesets/${dir}/anim/${name}/0.png`);
      for (let tile = 0; tile < count; tile++)
        for (let y = 0; y < 8; y++)
          for (let x = 0; x < 8; x++) {
            const sx = (tile % (anim.width / 8)) * 8 + x,
              sy = Math.floor(tile / (anim.width / 8)) * 8 + y,
              dx = ((start + tile) % (png.width / 8)) * 8 + x,
              dy = Math.floor((start + tile) / (png.width / 8)) * 8 + y;
            png.indices[dy * png.width + dx] = anim.indices[sy * anim.width + sx];
          }
    }
  const pals = [];
  for (let i = 0; i < 16; i++)
    pals.push(await palette(`data/tilesets/${art}/palettes/${String(i).padStart(2, "0")}.pal`));
  const value = { png, pals, metatiles: await input(`data/tilesets/${dir}/metatiles.bin`) };
  tilesetCache.set(dir, value);
  return value;
}

async function mapInfo(name) {
  return JSON.parse((await input(`data/maps/${name}/map.json`)).toString());
}
async function renderMap(name) {
  const info = await mapInfo(name);
  const layout = layouts.find((l) => l.id === info.layout);
  if (!layout) throw Error("Unknown layout for " + name);
  const primary = await tileset(`${dirs[layout.primary_tileset.replace("gTileset_", "")]}`, true);
  const secondary = await tileset(`${dirs[layout.secondary_tileset.replace("gTileset_", "")]}`, false);
  const map = await input(layout.blockdata_filepath);
  const png = new PNG({ width: layout.width * 16, height: layout.height * 16 });
  for (let my = 0; my < layout.height; my++)
    for (let mx = 0; mx < layout.width; mx++) {
      const id = map.readUInt16LE((my * layout.width + mx) * 2) & 1023;
      const meta = id < NUM_METATILES_IN_PRIMARY ? primary : secondary;
      const start = (id < NUM_METATILES_IN_PRIMARY ? id : id - NUM_METATILES_IN_PRIMARY) * 16;
      for (let layer = 0; layer < 2; layer++)
        for (let cell = 0; cell < 4; cell++) {
          const word = meta.metatiles.readUInt16LE(start + (layer * 4 + cell) * 2),
            tile = word & 1023,
            ts = tile < NUM_TILES_IN_PRIMARY ? primary : secondary,
            t = tile < NUM_TILES_IN_PRIMARY ? tile : tile - NUM_TILES_IN_PRIMARY,
            atlas = ts.png,
            tx = (t % (atlas.width / 8)) * 8,
            ty = Math.floor(t / (atlas.width / 8)) * 8,
            palIndex = word >>> 12,
            p = (palIndex < NUM_PALS_IN_PRIMARY ? primary : secondary).pals[palIndex];
          for (let y = 0; y < 8; y++)
            for (let x = 0; x < 8; x++) {
              const sx = tx + (word & 1024 ? 7 - x : x),
                sy = ty + (word & 2048 ? 7 - y : y),
                index = atlas.indices[sy * atlas.width + sx] || 0;
              if (layer === 1 && !index) continue;
              colorPixel(png, mx * 16 + (cell % 2) * 8 + x, my * 16 + Math.floor(cell / 2) * 8 + y, p[index]);
            }
        }
    }
  return { png, info };
}

// ---- overworld sprites (gym leaders) ---------------------------------------------
const gfxInfoText = (await input("src/data/object_events/object_event_graphics_info.h")).toString();
const gfxText = (await input("src/data/object_events/object_event_graphics.h")).toString();
const moveText = (await input("src/event_object_movement.c")).toString();
const gfxId = (await input("include/constants/event_objects.h")).toString();
const palFiles = new Map(
  [...gfxText.matchAll(/gObjectEventPal_(\w+)\[\]\s*=\s*INCBIN_U16\("([^"]+)\.gbapal"\)/g)].map((m) => [m[1], m[2] + ".pal"]),
);
const palTagToSymbol = new Map(
  [...moveText.matchAll(/\{\s*gObjectEventPal_(\w+),\s*(OBJ_EVENT_PAL_TAG_\w+)\s*\}/g)].map((m) => [m[2], m[1]]),
);
const picPath = new Map(
  [...gfxText.matchAll(/gObjectEventPic_(\w+)\[\]\s*=\s*INCBIN_U\d+\("([^"]+)\.4bpp"\)/g)].map((m) => [m[1], m[2] + ".png"]),
);
const pointersText = (await input("src/data/object_events/object_event_graphics_info_pointers.h")).toString();
const gfxToInfoName = new Map(
  [...pointersText.matchAll(/\[(OBJ_EVENT_GFX_\w+)\]\s*=\s*&gObjectEventGraphicsInfo_(\w+)/g)].map((m) => [m[1], m[2]]),
);
void gfxId;
async function leaderSprite(graphicsId) {
  const name = gfxToInfoName.get(graphicsId);
  if (!name) return null;
  const body = gfxInfoText.match(new RegExp(`gObjectEventGraphicsInfo_${name} = \\{([\\s\\S]*?)\\};`))?.[1];
  const tag = body?.match(/\.paletteTag = (\w+)/)?.[1];
  const pic = body?.match(/\.images = sPicTable_(\w+)/)?.[1];
  const tableText = (await input("src/data/object_events/object_event_pic_tables.h")).toString();
  const frame0 = tableText.match(new RegExp(`sPicTable_${pic}\\[\\] = \\{\\s*overworld_frame\\(gObjectEventPic_(\\w+),`))?.[1];
  const png = picPath.get(frame0);
  const pal = palFiles.get(palTagToSymbol.get(tag));
  if (!png || !pal) return null;
  return { image: await indexed(png), colors: await palette(pal), source: [png, pal] };
}
function drawSprite(map, sprite, tileX, tileY) {
  // 16x32 frame 0 (facing south), standing on its tile: the feet sit on the tile's bottom edge.
  const { image, colors } = sprite;
  const left = tileX * 16,
    top = tileY * 16 + 16 - 32;
  for (let y = 0; y < Math.min(32, image.height); y++)
    for (let x = 0; x < Math.min(16, image.width); x++) {
      const index = image.indices[y * image.width + x];
      if (index) colorPixel(map, left + x, top + y, colors[index]);
    }
}

// ---- which real map each location is drawn from -----------------------------------
const kanto = JSON.parse(await readFile("shared/data/kanto.json"));
const explicit = {
  "pallet-town": "PalletTown",
  "viridian-city": "ViridianCity",
  forest: "ViridianForest",
  "pewter-city": "PewterCity",
  "pewter-gym": "PewterCity_Gym",
  cave: "MtMoon_1F",
  "cerulean-city": "CeruleanCity",
  "cerulean-gym": "CeruleanCity_Gym",
  "vermilion-city": "VermilionCity",
  "ss-anne": "SSAnne_Deck",
  "vermilion-dock": "SSAnne_Exterior",
  "vermilion-gym": "VermilionCity_Gym",
  "digletts-cave": "DiglettsCave_B1F",
  "rock-tunnel": "RockTunnel_1F",
  "lavender-town": "LavenderTown",
  "pokemon-tower": "PokemonTower_3F",
  "celadon-city": "CeladonCity",
  "celadon-gym": "CeladonCity_Gym",
  "fuchsia-city": "FuchsiaCity",
  "safari-zone": "SafariZone_Center",
  "fuchsia-gym": "FuchsiaCity_Gym",
  "saffron-city": "SaffronCity",
  "saffron-gym": "SaffronCity_Gym",
  "power-plant": "PowerPlant",
  "seafoam-islands": "SeafoamIslands_1F",
  "cinnabar-island": "CinnabarIsland",
  "pokemon-mansion": "PokemonMansion_1F",
  "cinnabar-gym": "CinnabarIsland_Gym",
  "viridian-gym": "ViridianCity_Gym",
  "victory-road": "VictoryRoad_1F",
  "indigo-plateau": "IndigoPlateau_Exterior",
  "pokemon-league": "PokemonLeague_ChampionsRoom",
  "cerulean-cave": "CeruleanCave_1F",
  // Post-game: Seven Island stands for the Sevii Islands.
  "sevii-islands": "SevenIsland",
  // Places the app has pictures for but that are not expedition destinations yet.
  "oaks-lab": "PalletTown_ProfessorOaksLab",
  "pewter-museum": "PewterCity_Museum_1F",
  "sea-cottage": "Route25_SeaCottage",
  "day-care": "Route5_PokemonDayCare",
  "underground-north-south": "UndergroundPath_NorthSouthTunnel",
  "underground-east-west": "UndergroundPath_EastWestTunnel",
  "pokemon-fan-club": "VermilionCity_PokemonFanClub",
  "name-raters-house": "LavenderTown_VolunteerPokemonHouse",
  "celadon-department-store": "CeladonCity_DepartmentStore_1F",
  "celadon-mansion": "CeladonCity_Condominiums_1F",
  "game-corner": "CeladonCity_GameCorner",
  "rocket-hideout": "RocketHideout_B1F",
  "wardens-house": "FuchsiaCity_WardensHouse",
  "safari-secret-house": "SafariZone_SecretHouse",
  "silph-co": "SilphCo_1F",
  "fighting-dojo": "SaffronCity_Dojo",
  "copycats-house": "SaffronCity_CopycatsHouse_2F",
  "mr-psychics-house": "SaffronCity_MrPsychicsHouse",
  "pokemon-lab": "CinnabarIsland_PokemonLab_Lounge",
};
const routeMap = (n) => (n === 21 ? "Route21_North" : `Route${n}`);
// Each Gym's leader, found in the map's own object events.
const leaderEvent = {
  "pewter-gym": "Brock",
  "cerulean-gym": "Misty",
  "vermilion-gym": "LtSurge",
  "celadon-gym": "Erika",
  "fuchsia-gym": "Koga",
  "saffron-gym": "Sabrina",
  "cinnabar-gym": "Blaine",
  "viridian-gym": "Giovanni",
};
const ids = [
  ...new Set([...kanto.areas.map((a) => a.id), ...Object.keys(explicit)]),
];
const kindOf = new Map(kanto.areas.map((a) => [a.id, a.kind]));

const sceneRecords = [],
  rendered = new Map();
for (const id of ids) {
  const map = explicit[id] || (kindOf.get(id) === "Route" ? routeMap(Number(id.match(/\d+/)[0])) : null);
  if (!map) throw Error(`Missing art mapping ${id}`);
  let entry = rendered.get(map);
  if (!entry) {
    entry = await renderMap(map);
    rendered.set(map, entry);
  }
  // Each location gets its own copy so a leader drawn into one Gym never leaks into another.
  const png = new PNG({ width: entry.png.width, height: entry.png.height });
  entry.png.data.copy(png.data);
  const info = entry.info;
  let leader = null,
    cx = 0,
    cy = 0,
    spriteSource = null;
  if (leaderEvent[id]) {
    const ev = info.object_events.find((e) => (e.script || "").includes(`_EventScript_${leaderEvent[id]}`));
    if (!ev) throw Error("Leader not found in " + map);
    leader = ev;
    cx = ev.x * 16 + 8;
    cy = ev.y * 16 + 8;
    const sprite = await leaderSprite(ev.graphics_id);
    if (!sprite) throw Error("No overworld sprite for " + ev.graphics_id);
    drawSprite(png, sprite, ev.x, ev.y);
    spriteSource = sprite.source;
  }
  // 5:3 hero crop of the true map.
  let width = Math.min(320, png.width),
    height = Math.round((width * 3) / 5 / 8) * 8;
  if (height > png.height) {
    height = png.height;
    width = Math.round((height * 5) / 3 / 8) * 8;
  }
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
  let best = null;
  if (leader) {
    for (const full of [width, width * 0.8, width * 0.65]) {
      const w = Math.round(full / 8) * 8,
        h = Math.round((w * 3) / 5 / 8) * 8;
      if (w > png.width || h > png.height) continue;
      for (let y = 0; y <= png.height - h; y += 8)
        for (let x = 0; x <= png.width - w; x += 8) {
          const fx = (cx - x) / w,
            fy = (cy - y) / h;
          if (fx < 0.2 || fx > 0.8 || fy < 0.15 || fy > 0.75) continue;
          const score = -14 * voidShare(x, y, w, h) + w / 320 - Math.abs(fx - 0.5) * 0.3;
          if (!best || score > best.score) best = { x, y, score, w, h };
        }
    }
    if (best) {
      width = best.w;
      height = best.h;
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
            const key = (png.data[i] << 16) | (png.data[i + 1] << 8) | png.data[i + 2];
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
          0.12 * (Math.abs((x + width / 2) / png.width - 0.5) + Math.abs((y + height / 2) / png.height - 0.5)) -
          14 * (empty / seen);
        if (!best || score > best.score) best = { x, y, score };
      }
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
  const file = `emerald/scenes/${id}.png`;
  const hash = await save(file, out);
  sceneRecords.push({
    id,
    sourceMap: map,
    path: file,
    crop: { x: best.x, y: best.y, width, height },
    ...(leader
      ? {
          leader: {
            graphics: leader.graphics_id,
            script: leader.script,
            tile: { x: leader.x, y: leader.y },
            sprite: spriteSource,
          },
        }
      : {}),
    sha256: hash,
  });
}

// Region icons keep their original (Emerald) provenance; only the scene section is replaced.
let regionIcons = [];
let regionIconsSource;
try {
  const old = JSON.parse(await readFile(join(output, "emerald/expedition-scenes.json")));
  regionIcons = old.regionIcons ?? [];
  regionIconsSource = old.regionIconsSource ?? { game: "emerald", commit: old.commit };
} catch {}
await writeFile(
  join(output, "emerald/expedition-scenes.json"),
  JSON.stringify(
    {
      commit,
      game: "firered",
      notice:
        "Kanto locations are rendered from the real pokefirered maps (layout, tilesets, palettes) and cropped to the hero shape; Gym scenes are framed on the leader from the map's object events and draw the leader's overworld sprite. Third-party Pokémon material.",
      inputs: records,
      regionIconsSource,
      regionIcons,
      scenes: sceneRecords,
    },
    null,
    2,
  ) + "\n",
);
console.log(`Rendered ${sceneRecords.length} FireRed scenes from ${rendered.size} maps.`);
