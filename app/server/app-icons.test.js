import { test } from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { PNG } from "pngjs";

const read = path => readFileSync(new URL(`../${path}`, import.meta.url));
const hash = data => createHash("sha256").update(data).digest("hex");
const variants = {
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
    assert.ok(project.split("\n").filter(line => line.includes("ASSETCATALOG_COMPILER_ALTERNATE_APPICON_NAMES")).every(line => line.includes(asset)));
    assert.ok(scene.includes(`"${id}": "${asset}"`));
    const preview = read(`public/app-icons/${id}.png`);
    const native = read(`ios/App/App/Assets.xcassets/${asset}.appiconset/icon.png`);
    const source = read(entry.source);
    assert.ok(native.equals(preview));
    assert.equal(hash(preview), entry.sha256);
    assert.equal(hash(source), entry.sourceSha256);
    const canvas = PNG.sync.read(preview);
    const sprite = PNG.sync.read(source);
    const pixel = (buf, i) => buf.readUInt32BE(i);
    const background = pixel(canvas.data, 0);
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
  assert.equal(hash(read("public/app-icons/classic.png")), "f3b208152f5818c5f24b635fec1c9e2215876154331012b52202897a677edaed");
});
