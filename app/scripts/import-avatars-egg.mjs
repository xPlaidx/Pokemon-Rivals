// Imports the Gen 1 (FireRed) player pictures and the Emerald egg sprite from
// the local decomp checkouts in development/work. The background colour
// (palette index 0, read from the top-left pixel) becomes transparent.
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { PNG } from "pngjs";
const work = fileURLToPath(new URL("../../../work/", import.meta.url));
const out = fileURLToPath(new URL("../public/emerald/", import.meta.url));
function load(path) {
  const png = PNG.sync.read(readFileSync(work + path));
  const d = png.data, [r, g, b] = d;
  for (let i = 0; i < d.length; i += 4) if (d[i] === r && d[i + 1] === g && d[i + 2] === b) d[i + 3] = 0;
  return png;
}
function crop(png, x, y, w, h) {
  const c = new PNG({ width: w, height: h });
  PNG.bitblt(png, c, x, y, w, h, 0, 0);
  return c;
}
const save = (name, png) => writeFileSync(out + name, PNG.sync.write(png));
// Trim to the drawn pixels so every egg picture is framed the same way.
function trim(png) {
  let x0 = png.width, y0 = png.height, x1 = 0, y1 = 0;
  for (let y = 0; y < png.height; y++)
    for (let x = 0; x < png.width; x++)
      if (png.data[(y * png.width + x) * 4 + 3]) {
        x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y);
      }
  return crop(png, x0, y0, x1 - x0 + 1, y1 - y0 + 1);
}
mkdirSync(out + "avatars", { recursive: true });
for (const who of ["red", "leaf"]) {
  save(`avatars/${who}-portrait.png`, load(`pokefirered/graphics/trainers/front_pics/${who}_front_pic.png`));
  // FireRed back pictures have 5 frames (standing + 4 throw frames); the
  // arena uses a 4-frame sheet like Emerald's, so keep frames 1 to 4... the
  // first frame is the standing pose and the last three are the throw.
  const back = load(`pokefirered/graphics/trainers/back_pics/${who}_back_pic.png`);
  const sheet = new PNG({ width: 64, height: 256 });
  for (const [i, f] of [0, 1, 2, 4].entries()) PNG.bitblt(back, sheet, 0, f * 64, 64, 64, 0, i * 64);
  save(`avatars/${who}-sendout.png`, sheet);
}
mkdirSync(out + "eggs", { recursive: true });
save("eggs/egg.png", trim(load("pokeemerald/graphics/pokemon/egg/front.png")));
const hatch = load("pokeemerald/graphics/pokemon/egg/hatch.png");
for (let i = 0; i < 4; i++) save(`eggs/egg-crack-${i + 1}.png`, trim(crop(hatch, 0, i * 32, 32, 32)));
console.log("done");
