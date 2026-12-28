import { createHash } from "node:crypto";
import { execFileSync } from "node:child_process";
import { mkdirSync, writeFileSync } from "node:fs";
import { PNG } from "pngjs";

const source = process.argv[2];
if (!source)
  throw Error("Usage: node scripts/import-battle-hud.mjs /path/to/pokeemerald");
const revision = "731ad5bfd6e6f265508d0efcca0ba42f9dcf5881";
const inputs = {};
const outputs = {};
const digest = (bytes) => createHash("sha256").update(bytes).digest("hex");
function read(path) {
  const bytes = execFileSync("git", ["show", `${revision}:${path}`], {
    cwd: source,
  });
  inputs[path] = digest(bytes);
  return bytes;
}
const root = new URL("../public/emerald/battle/hud/", import.meta.url);
mkdirSync(root, { recursive: true });
function write(name, image) {
  const bytes = PNG.sync.write(image);
  writeFileSync(new URL(name, root), bytes);
  outputs[name] = digest(bytes);
}
function artwork(name) {
  return PNG.sync.read(read(`graphics/battle_interface/${name}.png`));
}
function transparentBlack(image) {
  for (let i = 0; i < image.data.length; i += 4)
    if (!image.data[i] && !image.data[i + 1] && !image.data[i + 2])
      image.data[i + 3] = 0;
  return image;
}
for (const [file, name] of [
  ["healthbox_singles_player", "player"],
  ["healthbox_singles_opponent", "opponent"],
  ["hpbar", "hp"],
  ["hpbar_anim", "hp-colors"],
  ["expbar", "exp"],
  ["status", "status"],
])
  write(name + ".png", transparentBlack(artwork(file)));

const tiles = artwork("textbox");
const map = read("graphics/battle_interface/textbox_map.bin");
const dialogue = new PNG({ width: 240, height: 48 });
for (let y = 0; y < 6; y++) {
  for (let x = 0; x < 30; x++) {
    const tile = map.readUInt16LE(((y + 14) * 32 + x) * 2);
    if (tile >= 256) throw Error("Unexpected dialogue tile flags");
    PNG.bitblt(
      tiles,
      dialogue,
      (tile % 16) * 8,
      Math.floor(tile / 16) * 8,
      8,
      8,
      x * 8,
      y * 8,
    );
  }
}
write("dialogue.png", transparentBlack(dialogue));

const charmap = Object.fromEntries(
  [
    ...read("charmap.txt")
      .toString()
      .matchAll(/^'(.)'\s*=\s*([0-9A-F]{2})\s*$/gm),
  ].map(([, char, hex]) => [char, Number.parseInt(hex, 16)]),
);
Object.assign(charmap, {
  "'": charmap["’"],
  '"': charmap["”"],
  "…": 0xb0,
  "㏒": 0x34,
});
const fonts = read("src/fonts.c").toString();
const widths = {};
for (const [name, symbol, foreground, shadow] of [
  ["normal", "Normal", [255, 255, 255], [106, 90, 115]],
  ["small", "Small", [65, 65, 65], [222, 213, 180]],
]) {
  const image = PNG.sync.read(read(`graphics/fonts/latin_${name}.png`));
  for (let i = 0; i < image.data.length; i += 4) {
    const pixel = image.data.subarray(i, i + 4);
    if (pixel[0] === 56) pixel.set([...foreground, 255]);
    else if (pixel[0] === 216) pixel.set([...shadow, 255]);
    else pixel[3] = 0;
  }
  write(name + ".png", image);
  const table = fonts.match(
    new RegExp(`gFont${symbol}LatinGlyphWidths\\[\\] = \\{([^}]+)\\}`),
  )[1];
  widths[name] = [...table.matchAll(/\d+/g)].map(([n]) => Number(n));
}
writeFileSync(
  new URL("../src/emerald-battle-font.json", import.meta.url),
  JSON.stringify({ charmap, widths }) + "\n",
);
const frontAnims = read(
  "src/data/pokemon_graphics/front_pic_anims.h",
).toString();
const animations = {};
for (const [, name, body] of frontAnims.matchAll(
  /sAnim_(\w+)_1\[\] =\s*\{([^}]+)\}/g,
)) {
  if (/ANIMCMD_(?:JUMP|LOOP)/.test(body)) continue;
  const frames = [...body.matchAll(/ANIMCMD_FRAME\((\d+), (\d+)\)/g)].map(
    ([, frame, ticks]) => [Number(frame), Number(ticks)],
  );
  if (frames.length)
    animations[name.toLowerCase().replaceAll("_", "")] = frames;
}
writeFileSync(
  new URL("../src/emerald-entry-frames.json", import.meta.url),
  JSON.stringify(animations) + "\n",
);
const coords = {};
for (const side of ["front", "back"]) {
  const source = read(
    `src/data/pokemon_graphics/${side}_pic_coordinates.h`,
  ).toString();
  coords[side] = Object.fromEntries(
    [...source.matchAll(/\[SPECIES_(\w+)\].*?\.y_offset =\s*(\d+)/g)].map(
      ([, token, offset]) => [
        token.toLowerCase().replaceAll("_", ""),
        Number(offset),
      ],
    ),
  );
}
const elevations = read(
  "src/data/pokemon_graphics/enemy_mon_elevation.h",
).toString();
coords.elevation = Object.fromEntries(
  [...elevations.matchAll(/\[SPECIES_(\w+)\] = (\d+)/g)].map(
    ([, token, offset]) => [
      token.toLowerCase().replaceAll("_", ""),
      Number(offset),
    ],
  ),
);
writeFileSync(
  new URL("../src/emerald-battle-coordinates.json", import.meta.url),
  JSON.stringify(coords) + "\n",
);
const manifest = { revision, inputs, outputs };
writeFileSync(
  new URL("sources.json", root),
  JSON.stringify(manifest, null, 2) + "\n",
);
