import { test } from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { PNG } from "pngjs";
import { classicIconPresets } from "../src/classic-icon.js";

const read = path => readFileSync(new URL(`../${path}`, import.meta.url));
const hash = data => createHash("sha256").update(data).digest("hex");
const variants = {
  "classic": "AppIcon",
  "safari-ball": "AppIconSafariBall",
  "thunder-stone": "AppIconThunderStone",
  "great-ball": "AppIconGreatBall",
  "ultra-ball": "AppIconUltraBall",
  "premier-ball": "AppIconPremierBall",
  "master-ball": "AppIconMasterBall",
};

test("new icon previews match native assets and use only original Emerald colors and solid surrounds", () => {
  const catalog = JSON.parse(read("public/app-icons/sources.json"));
  const project = read("ios/App/App.xcodeproj/project.pbxproj").toString();
  const scene = read("ios/App/App/SceneDelegate.swift").toString();
  const backgrounds = new Set();
  for (const [id, asset] of Object.entries(variants)) {
    const entry = catalog.icons.find(icon => icon.id === id);
    assert.ok(entry);
    const nativeIconLists = project.split("\n").filter(line => line.includes("ASSETCATALOG_COMPILER_ALTERNATE_APPICON_NAMES"));
    assert.ok(nativeIconLists.length >= 2);
    if (id !== "classic") {
      assert.ok(nativeIconLists.every(line => line.includes(asset)));
      assert.ok(scene.includes(`"${id}": "${asset}"`));
    }
    const preview = read(`public/app-icons/${id}.png`);
    const assetDir = `ios/App/App/Assets.xcassets/${asset}.appiconset`;
    const contents = JSON.parse(read(`${assetDir}/Contents.json`));
    const native = read(`${assetDir}/${contents.images[0].filename}`);
    const source = read(entry.source);
    assert.ok(native.equals(preview));
    assert.equal(hash(preview), entry.sha256);
    assert.equal(hash(source), entry.sourceSha256);
    const canvas = PNG.sync.read(preview);
    const sprite = PNG.sync.read(source);
    const pixel = (buf, i) => buf.readUInt32BE(i);
    const background = pixel(canvas.data, 0);
    if (id === "classic") assert.equal(background, 0x0d0f13ff);
    backgrounds.add(background);
    const palette = new Set([background]);
    for (let i = 0; i < sprite.data.length; i += 4)
      if (sprite.data[i + 3]) palette.add(pixel(sprite.data, i));
    assert.deepEqual([canvas.width, canvas.height], [1024, 1024]);
    const seen = new Set();
    for (let i = 0; i < canvas.data.length; i += 4) seen.add(pixel(canvas.data, i));
    assert.deepEqual(seen, palette);
    assert.ok([...seen].every(p => (p & 0xff) === 255));
  }
  assert.equal(backgrounds.size, Object.keys(variants).length);
});

test("bundled Classic tints preserve every original Poké Ball pixel", () => {
  const catalog = JSON.parse(read("public/app-icons/classic-sources.json"));
  const project = read("ios/App/App.xcodeproj/project.pbxproj").toString();
  const options = Array.from(project.matchAll(/ASSETCATALOG_COMPILER_ALTERNATE_APPICON_NAMES = "([^"]+)"/g), ([, names]) => names.split(" "));
  assert.equal(options.length, 2);
  const markImage = read("public/app-icons/classic-mark.png");
  const mark = PNG.sync.read(markImage);
  assert.equal(mark.data[3], 0);
  assert.equal(hash(markImage), catalog.markSha256);
  assert.equal(hash(read(catalog.source)), catalog.sourceSha256);
  assert.deepEqual(Object.keys(catalog.variants), Object.keys(classicIconPresets));
  for (const [id, color] of Object.entries(classicIconPresets)) {
    const { asset, sha256 } = catalog.variants[id];
    assert.equal(asset, "AppIconClassic" + id.split("-").map(s => s[0].toUpperCase() + s.slice(1)).join(""));
    assert.ok(options.every(names => names.includes(asset)));
    const dir = `ios/App/App/Assets.xcassets/${asset}.appiconset`;
    const manifest = JSON.parse(read(dir + "/Contents.json"));
    const image = read(dir + "/" + manifest.images[0].filename);
    assert.ok(image.equals(read(`public/app-icons/classic-${id}.png`)));
    assert.equal(hash(image), sha256);
    const { data, width, height } = PNG.sync.read(image);
    assert.deepEqual([width, height], [1024, 1024]);
    const background = parseInt(color.slice(1) + "ff", 16);
    let mismatched = 0;
    for (let offset = 0; offset < data.length; offset += 4) {
      const expected = mark.data[offset + 3] ? mark.data.readUInt32BE(offset) : background;
      if (data.readUInt32BE(offset) !== expected) mismatched++;
    }
    assert.equal(mismatched, 0, id);
  }
});
