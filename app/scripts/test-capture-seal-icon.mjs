import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import { PNG } from "pngjs";
import { classicIconPresets } from "../src/classic-icon.js";

const hash = bytes => createHash("sha256").update(bytes).digest("hex");
const bytes = name => readFile(`public/app-icons/${name}.png`);
const native = (asset, filename = "icon.png") =>
  readFile(`ios/App/App/Assets.xcassets/${asset}.appiconset/${filename}`);
const manifest = JSON.parse(await readFile("public/app-icons/classic-sources.json"));
const catalog = JSON.parse(await readFile("public/app-icons/sources.json"));
const mark = await bytes("classic-mark");
const classic = await bytes("classic");
const actualSource = await readFile(manifest.source);
const checkDimensions = image => assert.deepEqual([image.width, image.height], [1024, 1024]);
const rgba = (image, x, y) => [...image.data.subarray((y * 1024 + x) * 4, (y * 1024 + x) * 4 + 4)];

assert.equal(manifest.source, "public/emerald/items/poke_ball.png");
const rivals = await bytes("rivals");
const rivalsEntry = catalog.icons.find(icon => icon.id === "rivals");
assert.equal(rivalsEntry.source, "src/capture-seal.svg");
assert.equal(rivalsEntry.sourceSha256, hash(await readFile(rivalsEntry.source)));
assert.equal(rivalsEntry.sha256, hash(rivals));
assert.deepEqual(rivals, await native("AppIconRivals"));
assert.notDeepEqual(rivals, classic);
const project = await readFile("ios/App/App.xcodeproj/project.pbxproj", "utf8");
const lists = [...project.matchAll(/ASSETCATALOG_COMPILER_ALTERNATE_APPICON_NAMES = "([^"]+)"/g)];
assert.equal(lists.length, 2);
assert.ok(lists.every(([, list]) => list.split(" ").includes("AppIconRivals")));
const bridge = await readFile("ios/App/App/SceneDelegate.swift", "utf8");
assert.ok(bridge.includes('"rivals": "AppIconRivals"'));
const rivalsPng = PNG.sync.read(rivals);
checkDimensions(rivalsPng);
assert.equal(rivalsPng.alpha, false);
assert.equal(manifest.sourceSha256, hash(actualSource));
assert.equal(manifest.markSha256, hash(mark));
assert.equal(catalog.icons.find(icon => icon.id === "classic").sha256, hash(classic));
assert.deepEqual(classic, await native("AppIcon", "AppIcon-512@2x.png"));
assert.deepEqual(Object.keys(manifest.variants).sort(), Object.keys(classicIconPresets).sort());

const transparent = PNG.sync.read(mark);
checkDimensions(transparent);
assert.equal(rgba(transparent, 0, 0)[3], 0);
assert.equal(rgba(transparent, 512, 512)[3], 255);

for (const [name, variant] of Object.entries({ "": { asset: "AppIcon" }, ...manifest.variants })) {
  const asset = name ? await bytes("classic-" + name) : classic;
  const png = PNG.sync.read(asset);
  checkDimensions(png);
  assert.ok(png.data.every((value, index) => index % 4 !== 3 || value === 255));
  // Chromium can round the same opaque SVG gradient differently when
  // rasterizing to a transparent surface versus an opaque background.
  for (const [x, y] of [[512, 512], [512, 375], [512, 649], [445, 512]]) {
    const reference = rgba(transparent, x, y);
    const pixel = rgba(png, x, y);
    assert.equal(reference[3], 255);
    assert.equal(pixel[3], 255);
    assert.ok(pixel.slice(0, 3).every((value, i) => Math.abs(value - reference[i]) <= 2),
      `Classic ${name || "default"} does not match the crest at ${x},${y}`);
  }
  if (!name) continue;
  assert.equal(variant.sha256, hash(asset));
  assert.deepEqual(asset, await native(variant.asset));
  const color = classicIconPresets[name].slice(1).match(/../g).map(hex => parseInt(hex, 16));
  assert.deepEqual(rgba(png, 0, 0), [...color, 255]);
}
console.log("Verified the Rivals intro icon, the separate Classic icon, and all " + Object.keys(manifest.variants).length + " themed icons.");
