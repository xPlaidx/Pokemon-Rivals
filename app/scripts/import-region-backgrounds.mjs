// Original regional artwork, authorized November 4, 2026. No generated scenery.
import fs from "node:fs";
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { PNG } from "pngjs";
const root = new URL("../public/regions/", import.meta.url);
fs.mkdirSync(root, { recursive: true });
const records = [];
const pinnedRevisions = {
  pokefirered: "ce6406d8c2eaf46d543c8a2606de0c3cb1951982",
  pokecrystal: "3c813b0b4d82b39bf62185aceffb76fd6026c70b",
};
const hash = (b) => createHash("sha256").update(b).digest("hex");
function source(repo, path) {
  const base = new URL(`../../../work/${repo}/`, import.meta.url);
  const bytes = fs.readFileSync(new URL(path, base));
  const commit = execFileSync("git", ["rev-parse", "HEAD"], {
    cwd: base,
    encoding: "utf8",
  }).trim();
  if (commit !== pinnedRevisions[repo])
    throw Error(`Unexpected ${repo} source revision`);
  records.push({
    repo,
    commit,
    path,
    sha256: hash(bytes),
    url: `https://github.com/pret/${repo}/blob/${commit}/${path}`,
  });
  return bytes;
}
function save(region, png, description) {
  const bytes = PNG.sync.write(png);
  fs.writeFileSync(new URL(`${region}.png`, root), bytes);
  return { region, description, sha256: hash(bytes) };
}
const tiles = PNG.sync.read(
  source("pokefirered", "graphics/map_preview/viridian_forest/tiles.png"),
);
const map = source(
  "pokefirered",
  "graphics/map_preview/viridian_forest/tilemap.bin",
);
const kanto = new PNG({ width: 256, height: 160 });
// Source preview uses a 32x20 GBA tilemap; indexed PNG already contains the original palettes.
for (let i = 0; i < 640; i++) {
  const v = map.readUInt16LE(i * 2),
    t = v & 1023;
  for (let y = 0; y < 8; y++)
    for (let x = 0; x < 8; x++) {
      const sx = (t % (tiles.width / 8)) * 8 + (v & 1024 ? 7 - x : x),
        sy = Math.floor(t / (tiles.width / 8)) * 8 + (v & 2048 ? 7 - y : y);
      tiles.data.copy(
        kanto.data,
        ((Math.floor(i / 32) * 8 + y) * 256 + (i % 32) * 8 + x) * 4,
        (sy * tiles.width + sx) * 4,
        (sy * tiles.width + sx) * 4 + 4,
      );
    }
}
const crop = new PNG({ width: 240, height: 112 });
PNG.bitblt(kanto, crop, 0, 24, 240, 112, 0, 0);
const outputs = [
  save(
    "kanto",
    crop,
    "FireRed Viridian Forest entry panorama, original tilemap and embedded palette",
  ),
];
const jt = PNG.sync.read(source("pokecrystal", "gfx/pokegear/town_map.png"));
const jm = source("pokecrystal", "gfx/pokegear/johto.bin");
const palettes = source("pokecrystal", "gfx/pokegear/pokegear.pal")
  .toString()
  .match(/RGB\s+\d+,\s*\d+,\s*\d+/g)
  .map((s) => s.match(/\d+/g).map((n) => Math.round((+n * 255) / 31)));
const names = ["BORDER", "EARTH", "MOUNTAIN", "CITY", "POI", "POI_MTN"];
const pm = source("pokecrystal", "gfx/pokegear/town_map_palette_map.asm")
  .toString()
  .split("; gfx/pokegear/pokegear.png")[0]
  .split("\n")
  .filter((s) => /^\s+townmappals /.test(s))
  .flatMap((s) =>
    s
      .replace(/.*townmappals /, "")
      .trim()
      .split(/,\s*/),
  )
  .map((n) => names.indexOf(n));
const johto = new PNG({ width: 160, height: 144 });
for (let i = 0; i < 360; i++)
  for (let y = 0; y < 8; y++)
    for (let x = 0; x < 8; x++) {
      const t = jm[i];
      if (t >= 48) throw Error(`Unexpected map tile ${t}`);
      const si =
        ((Math.floor(t / 16) * 8 + y) * jt.width + (t % 16) * 8 + x) * 4;
      const shade = Math.round((255 - jt.data[si]) / 85);
      const c = palettes[pm[t] * 4 + shade],
        di = ((Math.floor(i / 20) * 8 + y) * 160 + (i % 20) * 8 + x) * 4;
      johto.data.set([...c, 255], di);
    }
outputs.push(
  save(
    "johto",
    johto,
    "Crystal Johto Pokégear map, original tiles, tilemap and regional palettes",
  ),
);
const hoenn = fs.readFileSync(
  new URL("../public/emerald/locations/petalburg-city.png", import.meta.url),
);
fs.writeFileSync(new URL("hoenn.png", root), hoenn);
outputs.push({
  region: "hoenn",
  description:
    "Emerald Petalburg City; original provenance in emerald asset manifest",
  sha256: hash(hoenn),
});
fs.writeFileSync(
  new URL("provenance.json", root),
  JSON.stringify(
    {
      notice:
        "Third-party Pokémon artwork; source availability does not grant Pokémon rights.",
      sources: records,
      outputs,
    },
    null,
    2,
  ) + "\n",
);
console.log(outputs);
