import test from "node:test";
import assert from "node:assert/strict";
import { dailyBallGift, refresh } from "../shared/economy.js";
import { wildPrize, catchPrize } from "../shared/money.js";
import { MART } from "../shared/mart-data.js";
const p = (n) => ({
  badges: Array.from({ length: n }, (_, i) => `badge-${i}`),
  tickets: 0,
  balls: 0,
  great: 0,
  ultra: 0,
  day: "2000-01-01",
});
test("wild income and smaller catch prizes scale through mid/late milestones while early play is unchanged", () => {
  for (const [badges, win, catchMoney] of [
    [0, 80, 0],
    [2, 80, 0],
    [3, 160, 80],
    [6, 240, 120],
    [8, 320, 160],
    [24, 320, 160],
  ]) {
    assert.equal(wildPrize(40, p(badges)), win);
    assert.equal(catchPrize(40, p(badges)), catchMoney);
  }
  assert.equal(MART.basic.price, 200);
  assert.equal(MART.great.price, 450);
  assert.equal(MART.ultra.price, 900);
});
test("daily gifts grow once per UTC day, respect unlocks, missed-day rules and reserved stock", () => {
  for (const [n, balls, great] of [
    [0, 10, 0],
    [3, 15, 3],
    [6, 20, 5],
    [8, 25, 5],
    [24, 25, 5],
  ]) {
    const x = p(n);
    assert.deepEqual(dailyBallGift(x), { balls, great, ultra: 0 });
    refresh(x);
    assert.equal(x.balls, balls);
    assert.equal(x.great, great);
    refresh(x);
    assert.equal(x.balls, balls);
  }
  const x = p(8);
  x.balls = 970;
  x.great = 970;
  x.idleExpedition = { balls: 20, great: 20 };
  refresh(x);
  assert.equal(x.balls, 979);
  assert.equal(x.great, 975);
  const legacy = p(8);
  legacy.balls = 990;
  legacy.idleExpedition = { balls: 20 };
  refresh(legacy);
  assert.equal(legacy.balls, 990, "daily gifts never remove existing stock");
});

test("unlocked Ultra research adds a small daily Ultra gift and available room bounds every bonus", async () => {
  const { trainerThreshold } = await import("../shared/trainer-progress.js");
  const x = p(6);
  x.trainer = { xp: trainerThreshold(20) };
  x.pokedex = { caught: Array(20).fill("caught") };
  x.oak = { projects: { ultra: 1000 } };
  assert.equal(dailyBallGift(x).ultra, 3);
  refresh(x);
  assert.equal(x.ultra, 3);
  assert.equal(x.great, 5);
});
