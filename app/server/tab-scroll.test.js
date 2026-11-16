import { test } from "node:test";
import assert from "node:assert/strict";
import { tabScrollStep } from "../src/tab-scroll.js";

const run = (ys, end = 2000) => {
  let s = { last: 0, travel: 0, compact: false };
  const out = [];
  for (const y of ys) {
    s = tabScrollStep(s, y, end);
    out.push(s.compact);
  }
  return out;
};

test("the tab bar shrinks after scrolling down and grows back on scroll up", () => {
  assert.deepEqual(run([20, 30, 32, 34]), [false, false, false, true], "needs more than 12px of travel past the top");
  assert.deepEqual(run([40, 60, 80, 75, 70, 60]), [true, true, true, true, true, false], "12px back up restores it");
});

test("near the top it is always full size, and the bottom bounce is ignored", () => {
  assert.deepEqual(run([100, 200, 10]), [true, true, false]);
  assert.deepEqual(run([100, 200, 2000, 2060, 2000], 2000), [true, true, true, true, true], "settling back from an overscroll is not a scroll up");
  assert.deepEqual(run([100, 200, 2000, 1980], 2000), [true, true, true, false], "a real scroll up from the end still restores it");
});
