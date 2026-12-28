// From the pinned pret/pokeplatinum checkout. Keep cartridge art in the private project.
import { readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { PNG } from "pngjs";

const source = process.env.POKEPLATINUM || resolve("../../development/work/pokeplatinum");
const out = "public/emerald/battle/hud/sinnoh";
const read = (path) => PNG.sync.read(readFileSync(resolve(source, path)));
const save = (image, name) => writeFileSync(`${out}/${name}.png`, PNG.sync.write(image));
const hud = "res/graphics/battle/healthbox";
const parts = read(`${hud}/healthbox_parts.png`);
const system = read("res/fonts/font_system.png");
const digits = read("res/fonts/font_special_chars.png");
const transparent = (r, g, b) => r === 156 && g === 180 && b === 238;
const recolour = (image, map) => {
  for (let at = 0; at < image.data.length; at += 4) {
    const [r,g,b] = image.data.subarray(at, at + 3);
    const colour = map(r,g,b);
    if (colour) image.data.set(colour, at);
  }
  return image;
};
for (const [name, file, height] of [
  ["opponent", "enemy", 40], ["player-doubles", "player_doubles", 40], ["player", "player_singles", 48],
]) {
  const box = read(`${hud}/${file}.png`);
  const crop = new PNG({ width: 128, height });
  PNG.bitblt(box, crop, 0, 12, 128, height, 0, 0);
  save(recolour(crop, (r,g,b) => transparent(r,g,b) ? [0,0,0,0] : null), name);
}
save(recolour(parts, (r,g,b) => transparent(r,g,b) ? [0,0,0,0] : null), "parts");
const palette = (r) => r === 56 ? [255,255,255,255] : r === 216 ? [41,49,41,255] : [0,0,0,0];
save(recolour(system, palette), "name-font");
save(recolour(digits, (r,g,b) =>
  [r,g,b].join() === "90,90,82" ? [255,255,255,255] :
  [r,g,b].join() === "172,189,189" ? [41,49,41,255] : [0,0,0,0]), "digits");
const widths = JSON.parse(readFileSync(resolve(source, "res/fonts/font_system.json"), "utf8")).glyphWidths;
widths.push(...Array(512 - widths.length).fill(0));
const table = JSON.parse(readFileSync("src/platinum-battle-font.json", "utf8"));
table.widths.system = widths;
writeFileSync("src/platinum-battle-font.json", JSON.stringify(table) + "\n");
