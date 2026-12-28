// Classic and sprite alternates retain Emerald pixels; Rivals uses the intro crest.
import { PNG } from "pngjs";
import { readFile, writeFile, mkdir } from "node:fs/promises";
import { createHash } from "node:crypto";
import { classicIconPresets } from "../src/classic-icon.js";
import { renderCaptureSealIcons, sealSourcePath } from "./render-capture-seal.mjs";
const icons = [
  [
    "great-ball",
    "AppIconGreatBall",
    "public/emerald/items/great_ball.png",
    [23, 42, 67],
  ],
  [
    "ultra-ball",
    "AppIconUltraBall",
    "public/emerald/inventory/ultra_ball.png",
    [70, 39, 28],
  ],
  [
    "premier-ball",
    "AppIconPremierBall",
    "public/emerald/inventory/premier_ball.png",
    [64, 27, 49],
  ],
  [
    "master-ball",
    "AppIconMasterBall",
    "public/emerald/inventory/master_ball.png",
    [25, 55, 54],
  ],
  [
    "safari-ball",
    "AppIconSafariBall",
    "public/emerald/inventory/safari_ball.png",
    [42, 52, 31],
  ],
  [
    "thunder-stone",
    "AppIconThunderStone",
    "public/emerald/inventory/thunder_stone.png",
    [31, 31, 62],
  ],
  // Retain the old native assets so iOS can migrate a previously selected icon.
  [
    "bulbasaur",
    "AppIconBulbasaur",
    "public/sprites/gen3/bulbasaur.png",
    [28, 63, 45],
  ],
  [
    "charmander",
    "AppIconCharmander",
    "public/sprites/gen3/charmander.png",
    [89, 40, 24],
  ],
  [
    "squirtle",
    "AppIconSquirtle",
    "public/sprites/gen3/squirtle.png",
    [24, 57, 89],
  ],
  [
    "pikachu",
    "AppIconPikachu",
    "public/sprites/gen3/pikachu.png",
    [89, 70, 24],
  ],
];
function iconPixels(source, color) {
  const sprite = PNG.sync.read(source),
    canvas = new PNG({ width: 1024, height: 1024 });
  if (color) {
    const pixel = [...color, 255];
    for (let i = 0; i < 1024 * 1024; i++) canvas.data.set(pixel, i * 4);
  }
  let left = sprite.width,
    top = sprite.height,
    right = 0,
    bottom = 0;
  for (let y = 0; y < sprite.height; y++)
    for (let x = 0; x < sprite.width; x++)
      if (sprite.data[(y * sprite.width + x) * 4 + 3]) {
        left = Math.min(left, x);
        top = Math.min(top, y);
        right = Math.max(right, x);
        bottom = Math.max(bottom, y);
      }
  const w = right - left + 1,
    h = bottom - top + 1,
    scale = Math.floor(640 / Math.max(w, h)),
    dx = Math.floor((1024 - w * scale) / 2),
    dy = Math.floor((1024 - h * scale) / 2);
  for (let y = 0; y < h * scale; y++)
    for (let x = 0; x < w * scale; x++) {
      const si =
          ((top + Math.floor(y / scale)) * sprite.width +
            left +
            Math.floor(x / scale)) *
          4,
        di = ((dy + y) * 1024 + dx + x) * 4;
      if (sprite.data[si + 3])
        canvas.data.set(sprite.data.subarray(si, si + 4), di);
    }
  return PNG.sync.write(canvas);
}

async function writeNativeIcon(asset, png) {
  const dir = `ios/App/App/Assets.xcassets/${asset}.appiconset`;
  await mkdir(dir, { recursive: true });
  const filename = asset === "AppIcon" ? "AppIcon-512@2x.png" : "icon.png";
  await writeFile(`${dir}/${filename}`, png);
  await writeFile(
    `${dir}/Contents.json`,
    JSON.stringify(
      {
        images: [
          { filename, idiom: "universal", platform: "ios", size: "1024x1024" },
        ],
        info: { author: "xcode", version: 1 },
      },
      null,
      2,
    ) + "\n",
  );
}
const hash = (bytes) => createHash("sha256").update(bytes).digest("hex");
await mkdir("public/app-icons", { recursive: true });
const themeOnly = process.argv.includes("--classic-themes");
const classicSourcePath = "public/emerald/items/poke_ball.png";
const classicSource = await readFile(classicSourcePath);
const primary = iconPixels(classicSource, [19, 45, 34]);
const mark = iconPixels(classicSource, null);
const provenance = [{
  id: "classic",
  source: classicSourcePath,
  sourceSha256: hash(classicSource),
  sha256: hash(primary),
}];
if (!themeOnly) {
  await writeFile("public/app-icons/classic.png", primary);
  await writeNativeIcon("AppIcon", primary);
  const { primary: rivals } = await renderCaptureSealIcons({});
  await writeFile("public/app-icons/rivals.png", rivals);
  await writeNativeIcon("AppIconRivals", rivals);
  provenance.push({ id: "rivals", source: sealSourcePath, sourceSha256: hash(await readFile(sealSourcePath)), sha256: hash(rivals) });
}
for (const [id, asset, file, color] of themeOnly ? [] : icons) {
  const source = await readFile(file);
  const png = iconPixels(source, color);
  await writeFile(`public/app-icons/${id}.png`, png);
  await writeNativeIcon(asset, png);
  provenance.push({
    id,
    source: file,
    sourceSha256: createHash("sha256").update(source).digest("hex"),
    sha256: createHash("sha256").update(png).digest("hex"),
  });
}
if (!themeOnly) {
  await writeFile(
    "public/app-icons/sources.json",
    JSON.stringify(
      {
        notice:
          "Rivals uses the opening emblem; Classic restores the original Emerald Poké Ball icon. Third-party Pokémon artwork; preserve SPRITE-NOTICES.md.",
        icons: provenance,
      },
      null,
      2,
    ) + "\n",
  );
  await import("./build-custom-icons.mjs");
}

await writeFile("public/app-icons/classic-mark.png", mark);
const variants = {};
for (const [preset, color] of Object.entries(classicIconPresets)) {
  const suffix = preset
    .split("-")
    .map((s) => s[0].toUpperCase() + s.slice(1))
    .join("");
  const asset = "AppIconClassic" + suffix;
  const rgb = color.slice(1).match(/../g).map(hex => parseInt(hex, 16));
  const png = iconPixels(classicSource, rgb);
  await writeNativeIcon(asset, png);
  await writeFile(`public/app-icons/classic-${preset}.png`, png);
  variants[preset] = { asset, color, sha256: hash(png) };
}
await writeFile(
  "public/app-icons/classic-sources.json",
  JSON.stringify(
    {
      source: classicSourcePath,
      sourceSha256: hash(classicSource),
      markSha256: hash(mark),
      variants,
    },
    null,
    2,
  ) + "\n",
);

const project = "ios/App/App.xcodeproj/project.pbxproj";
const projectText = await readFile(project, "utf8");
const updated = projectText.replace(
  /(ASSETCATALOG_COMPILER_ALTERNATE_APPICON_NAMES = ")([^"]+)"/g,
  (_, start, names) =>
    start +
    [
      ...names
        .split(/\s+/)
        .filter((name) => !name.startsWith("AppIconClassic")),
      ...Object.values(variants).map((entry) => entry.asset),
    ].join(" ") +
    '"',
);
if (updated !== projectText) await writeFile(project, updated);
