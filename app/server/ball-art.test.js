import test from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { BALL_ART, ballArt, ballTextureKey, ballThrowText } from "../shared/ball-art.js";
import { SPECIAL_BALLS, isBallId } from "../shared/balls.js";
import { ITEMS } from "../shared/items.js";

const CORE = ["basic", "great", "ultra", "master"];

test("every ball the game can throw has its own entry, name and picture on disk", () => {
  const ids = [...CORE, ...Object.keys(SPECIAL_BALLS), "safariball"];
  for (const id of ids) {
    assert.ok(BALL_ART[id], `${id} has no ball art entry`);
    const { file, dir } = BALL_ART[id];
    assert.ok(existsSync(new URL(`../public/emerald/${dir}/${file}.png`, import.meta.url)), `${id}: public/emerald/${dir}/${file}.png is missing`);
  }
  // Each ball is its own picture: no two share one.
  assert.equal(new Set(ids.map((id) => BALL_ART[id].file)).size, ids.length);
});

test("a ball's thrown name is the name in the Bag, and every Bag ball is covered", () => {
  for (const [id, item] of Object.entries(ITEMS).filter(([, i]) => i.kind === "ball")) {
    assert.ok(isBallId(id) || BALL_ART[id], `${id} is a Bag ball with no thrown art`);
    assert.equal(ballArt(id).name, item.name, id);
  }
  assert.equal(ballArt("basic").name, "Poké Ball");
  assert.equal(ballArt("master").name, "Master Ball");
});

test("the throw text names the ball that was thrown, never the Poké Ball", () => {
  assert.equal(ballThrowText("Ash", "timerball"), "Ash threw a Timer Ball!");
  assert.equal(ballThrowText("Ash", "heavyball"), "Ash threw a Heavy Ball!");
  assert.equal(ballThrowText("Ash", "ultra"), "Ash threw an Ultra Ball!");
  assert.equal(ballThrowText("Ash", "basic"), "Ash threw a Poké Ball!");
  assert.equal(ballThrowText("", "safariball"), "Trainer threw a Safari Ball!");
  for (const id of Object.keys(SPECIAL_BALLS)) {
    assert.ok(ballThrowText("Ash", id).includes(SPECIAL_BALLS[id].name), id);
    assert.notEqual(ballTextureKey(id), ballTextureKey("basic"), `${id} would be drawn as the Poké Ball`);
  }
});

test("the catch scene draws the thrown ball from the ball's own id", () => {
  const arena = readFileSync(new URL("../src/Arena.jsx", import.meta.url), "utf8");
  assert.match(arena, /loadThrownBall\(this, kind\)/);
  assert.match(arena, /ballThrowText\(trainer, kind\)/);
  assert.doesNotMatch(arena, /basic: \["poke-ball"/);
});
