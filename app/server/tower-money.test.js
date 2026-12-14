import test from "node:test";
import assert from "node:assert/strict";
import { settleTowerResult, bpLeftToday, BP_DAILY_CAP, CAPPED_MONEY_PER_WIN, CAPPED_MONEY_PER_ROUND } from "../shared/battle-tower.js";
import { gameDay } from "../shared/reset-clock.js";

const now = Date.parse("2026-11-25T18:00:00Z");
const win = (p) => {
  const e = { kind: "tower", battle: { ended: true, p2: { pokemon: [{ fainted: true }] } } };
  settleTowerResult(p, e, now);
  p.tower.run.phase = "battle";
  return e.result.tower;
};
const player = (bpToday, wins = 0) => ({ money: 1000, tower: { bp: 0, best: 0, symbols: {}, daily: { day: gameDay(now), bp: bpToday }, run: { wins, team: [], phase: "battle" } } });

test("Pokédollars start as soon as Battle Points stop: 375 a win, and 750 more every 7th", () => {
  assert.deepEqual([CAPPED_MONEY_PER_WIN, CAPPED_MONEY_PER_ROUND], [375, 750]);
  // 3 points of room: three wins pay points, then money from the very next win of the same streak.
  const p = player(BP_DAILY_CAP - 3);
  for (let i = 0; i < 3; i++) assert.deepEqual([win(p).bp, p.money], [1, 1000]);
  assert.deepEqual([win(p).money, p.money], [375, 1375]);
  win(p);
  win(p);
  const seventh = win(p);
  assert.deepEqual([seventh.bp, seventh.money], [0, 1125]);
  // A win the limit only partly covers pays its points and the money.
  const q = player(BP_DAILY_CAP - 2, 6);
  const r = win(q);
  assert.deepEqual([r.bp, r.money, q.money], [2, 1125, 2125]);
});


test("the shared daily Battle Point cap is 120, and includes points already earned today", () => {
  const p = player(60);
  assert.equal(bpLeftToday(p, now), 60);
  assert.equal(bpLeftToday(player(120), now), 0);
  assert.equal(bpLeftToday(p, now + 86_400_000), 120);
});
