// Original Rivals Horizon mark: an ivory monogram over a dawn-lit horizon.
import { PNG } from "pngjs";
import { mkdir, writeFile, readFile, rm } from "node:fs/promises";
import { createHash } from "node:crypto";
const size = 1024,
  png = new PNG({ width: size, height: size });
const put = (x, y, color) => png.data.set([...color, 255], (y * size + x) * 4);
const mix = (a, b, t) => a.map((v, i) => Math.round(v + (b[i] - v) * t));
for (let y = 0; y < size; y++)
  for (let x = 0; x < size; x++) {
    const glow = Math.max(0, 1 - Math.hypot((x - 620) / 720, (y - 410) / 650));
    put(x, y, mix([11, 24, 46], [40, 71, 99], glow * 0.9));
  }
function circle(cx, cy, r, color, stroke = 0) {
  for (let y = Math.max(0, cy - r); y < Math.min(size, cy + r); y++)
    for (let x = Math.max(0, cx - r); x < Math.min(size, cx + r); x++) {
      const d = Math.hypot(x - cx, y - cy);
      if (d < r && (!stroke || d > r - stroke)) put(x, y, color);
    }
}
function polygon(points, color) {
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) {
      let inside = false;
      for (let i = 0, j = points.length - 1; i < points.length; j = i++) {
        const a = points[i],
          b = points[j];
        if (
          a[1] > y !== b[1] > y &&
          x < ((b[0] - a[0]) * (y - a[1])) / (b[1] - a[1]) + a[0]
        )
          inside = !inside;
      }
      if (inside) put(x, y, typeof color === "function" ? color(y) : color);
    }
}
// Wide orbital rim and a subtle illuminated inner edge.
circle(512, 503, 347, [91, 141, 172], 14);
circle(512, 503, 327, [35, 68, 93], 3);
circle(512, 503, 286, [20, 45, 68]);
// Sunset disc and low horizon remain legible at small app-icon sizes.
circle(638, 382, 117, [234, 178, 109]);
circle(638, 382, 89, [244, 199, 137]);
polygon(
  [
    [234, 690],
    [791, 690],
    [761, 741],
    [650, 782],
    [512, 808],
    [374, 782],
    [263, 741],
  ],
  [29, 65, 84],
);
polygon(
  [
    [235, 690],
    [789, 690],
    [777, 705],
    [247, 705],
  ],
  [241, 199, 133],
);
polygon(
  [
    [291, 757],
    [512, 804],
    [733, 757],
    [723, 775],
    [512, 827],
    [301, 775],
  ],
  [126, 178, 187],
);
const mark = [
  [329, 704],
  [329, 297],
  [529, 297],
  [655, 394],
  [655, 511],
  [571, 574],
  [703, 704],
  [589, 704],
  [461, 575],
  [421, 575],
  [421, 704],
];
polygon(
  mark.map(([x, y]) => [x + 9, y + 11]),
  [7, 27, 43],
);
polygon(mark, (y) =>
  mix(
    [245, 247, 218],
    [205, 231, 208],
    Math.max(0, Math.min(1, (y - 297) / 407)),
  ),
);
polygon(
  [
    [421, 384],
    [509, 384],
    [565, 425],
    [565, 474],
    [512, 493],
    [421, 493],
  ],
  [20, 45, 68],
);
// A restrained light glint ties the rim to the dawn accent.
circle(750, 251, 17, [248, 217, 165]);
circle(750, 251, 6, [255, 244, 214]);
const bytes = PNG.sync.write(png),
  id = "rivals-horizon",
  asset = "AppIconRivalsHorizon";
await mkdir("public/app-icons", { recursive: true });
await writeFile(`public/app-icons/${id}.png`, bytes);
const dir = `ios/App/App/Assets.xcassets/${asset}.appiconset`;
await mkdir(dir, { recursive: true });
await writeFile(`${dir}/icon.png`, bytes);
await writeFile(
  `${dir}/Contents.json`,
  JSON.stringify(
    {
      images: [
        {
          filename: "icon.png",
          idiom: "universal",
          platform: "ios",
          size: "1024x1024",
        },
      ],
      info: { author: "xcode", version: 1 },
    },
    null,
    2,
  ) + "\n",
);
await rm("public/app-icons/rivals-crest.png", { force: true });
await rm("ios/App/App/Assets.xcassets/AppIconRivalsCrest.appiconset", {
  recursive: true,
  force: true,
});
const path = "public/app-icons/sources.json",
  sources = JSON.parse(await readFile(path));
sources.icons = sources.icons.filter(
  (x) => !["rivals-crest", "rivals-horizon"].includes(x.id),
);
sources.icons.push({
  id,
  source: "Original Rivals geometry: scripts/build-custom-icons.mjs",
  revision: 2,
  sha256: createHash("sha256").update(bytes).digest("hex"),
});
sources.customNotice =
  "Rivals Horizon is an original geometric app mark, not Pokémon game artwork.";
await writeFile(path, JSON.stringify(sources, null, 2) + "\n");
console.log("Refined Rivals Horizon; removed Rivals Crest assets.");
