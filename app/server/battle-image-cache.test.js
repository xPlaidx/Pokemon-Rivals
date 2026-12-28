import { setTimeout as delay } from "node:timers/promises";
import assert from "node:assert/strict";
import { test } from "node:test";
import { createBattleImageCache } from "../src/battle-image-cache.js";

function fixture(options) {
  const images = [];
  const warm = createBattleImageCache({ ...options, createImage: () => {
    const image = {};
    images.push(image);
    return image;
  } });
  return { warm, images };
}

test("a long hunt shares pending and ready images instead of adding duplicates", async () => {
  const { warm, images } = fixture();
  const ready = warm("/battle/grass.png");
  for (let i = 0; i < 250; i++) assert.equal(warm("/battle/grass.png"), ready);
  images[0].onload();
  await ready;
  assert.equal(warm("/battle/grass.png"), ready);
  assert.equal(images.length, 1);
  assert.equal(images[0].onload, null);
});

test("diverse encounters evict old images while keeping recently used artwork", async () => {
  const { warm, images } = fixture({ limit: 2 });
  const complete = async (url) => {
    const ready = warm(url);
    images.at(-1).onload();
    await ready;
    return { ready };
  };
  const { ready: grass } = await complete("grass");
  const { ready: cave } = await complete("cave");
  assert.equal(warm("grass"), grass);
  await complete("water");
  assert.equal(warm("grass"), grass);
  const { ready: newCave } = await complete("cave");
  assert.notEqual(newCave, cave);
  assert.equal(images.length, 4);
});

test("an error from discarded art cannot remove a newer image for the same URL", async () => {
  const { warm, images } = fixture({ limit: 1 });
  const old = warm("grass"), other = warm("cave"), current = warm("grass");
  images[0].onerror();
  images[1].onerror();
  images[2].onload();
  await Promise.all([old, other, current]);
  assert.equal(warm("grass"), current);
});

test("failed or stalled images do not prevent future warmups", async () => {
  const { warm, images } = fixture({ timeoutMs: 15 });
  const old = warm("water");
  await old;
  const failed = warm("water");
  assert.notEqual(failed, old);
  images[1].onerror();
  await failed;
  await delay(0);
  const current = warm("water");
  images[2].onload();
  await current;
  assert.equal(images.length, 3);
});
