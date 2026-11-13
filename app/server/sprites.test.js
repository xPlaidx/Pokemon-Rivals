import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { createHash } from "node:crypto";
const root = new URL("../public/sprites/", import.meta.url);
test("all 151 species have intact normal/shiny front/back Gen III sprites", async () => {
  const m = JSON.parse(await readFile(new URL("manifest.json", root), "utf8"));
  assert.equal(m.sprites.length, 604);
  assert.equal(new Set(m.sprites.map((s) => s.num)).size, 151);
  const pairs = new Set();
  await Promise.all(
    m.sprites.map(async (s) => {
      const bytes = await readFile(new URL(s.path, root));
      assert.equal(bytes.subarray(0, 8).toString("hex"), "89504e470d0a1a0a");
      assert.equal(createHash("sha256").update(bytes).digest("hex"), s.sha256);
      assert.equal(bytes.readUInt32BE(16), 96);
      assert.equal(bytes.readUInt32BE(20), 96);
      pairs.add(`${s.num}/${s.variant}`);
    }),
  );
  for (let num = 1; num <= 151; num++)
    for (const variant of [
      "gen3",
      "gen3-back",
      "gen3-shiny",
      "gen3-back-shiny",
    ])
      assert.ok(pairs.has(`${num}/${variant}`));
});
test("all non-navigation game imagery has pinned Emerald source provenance", async () => {
  const m = JSON.parse(
    await readFile(
      new URL("../public/emerald/sources.json", import.meta.url),
      "utf8",
    ),
  );
  assert.equal(m.repository, "https://github.com/pret/pokeemerald");
  assert.match(m.commit, /^[a-f0-9]{40}$/);
  assert.ok(m.inputs.length > 450);
  assert.ok(
    m.inputs.every((i) =>
      i.url.startsWith(`https://github.com/pret/pokeemerald/blob/${m.commit}/`),
    ),
  );
  const required = [
    "emerald/brendan-portrait.png",
    "emerald/brendan-overworld.png",
    "emerald/maps/forest.png",
    "emerald/maps/coast.png",
    "emerald/maps/cave.png",
    "emerald/battle/tall-grass.png",
    "emerald/items/eon_ticket.png",
    "emerald/items/poke_ball.png",
  ];
  for (const path of required) {
    const asset = m.outputs.find((a) => a.path === path);
    assert.ok(asset, path);
    const bytes = await readFile(new URL("../public/" + path, import.meta.url));
    assert.equal(
      createHash("sha256").update(bytes).digest("hex"),
      asset.sha256,
    );
  }
  const sprites = JSON.parse(
    await readFile(new URL("manifest.json", root), "utf8"),
  );
  assert.equal(sprites.source, "pret/pokeemerald");
  assert.equal(sprites.commit, m.commit);
  assert.ok(
    sprites.sprites.every(
      (s) =>
        s.source.includes(`/blob/${m.commit}/graphics/pokemon/`) &&
        s.palette.endsWith(".pal"),
    ),
  );
});

test("all 151 Emerald cries and original battle effect sheets have verified provenance", async () => {
  const media = JSON.parse(
    await readFile(
      new URL("../public/emerald/battle-media.json", import.meta.url),
      "utf8",
    ),
  );
  assert.equal(media.commit, "731ad5bfd6e6f265508d0efcca0ba42f9dcf5881");
  assert.equal(media.assets.filter((a) => a.path.endsWith(".wav")).length, 151);
  for (const a of media.assets) {
    const bytes = await readFile(
      new URL("../public/" + a.path, import.meta.url),
    );
    assert.equal(createHash("sha256").update(bytes).digest("hex"), a.sha256);
    assert.ok(a.source.includes("/blob/" + media.commit + "/"));
    if (a.path.endsWith(".wav")) {
      assert.equal(bytes.toString("ascii", 0, 4), "RIFF");
      assert.equal(bytes.toString("ascii", 8, 12), "WAVE");
      assert.equal(a.sha256, a.inputSha256);
    }
  }
});
