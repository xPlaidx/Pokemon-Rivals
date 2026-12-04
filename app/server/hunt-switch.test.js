import test from "node:test";
import { readFileSync } from "node:fs";
import assert from "node:assert/strict";
import { shouldClearHuntSwitch } from "../src/hunt-switch.js";

test("Hunt swap: the hidden controls come back on a live battle instead of leaving an empty box", () => {
  // Flag still set, nothing in flight, a fresh live battle on screen: clear at once.
  assert.equal(shouldClearHuntSwitch({ switching: true, pending: false, liveBattle: true }), true);
  // The start call is still in flight but the new battle is already playable: clear after a short grace.
  assert.equal(shouldClearHuntSwitch({ switching: true, pending: true, pendingAge: 500, liveBattle: true }), false);
  assert.equal(shouldClearHuntSwitch({ switching: true, pending: true, pendingAge: 3000, liveBattle: true }), true);
  // Swapping from an ended battle keeps them hidden while the next start is in flight...
  assert.equal(shouldClearHuntSwitch({ switching: true, pending: true, pendingAge: 5000, liveBattle: false }), false);
  // ...but never forever.
  assert.equal(shouldClearHuntSwitch({ switching: true, pending: true, pendingAge: 31000, liveBattle: false }), true);
  assert.equal(shouldClearHuntSwitch({ switching: true, pending: false, liveBattle: false, idleMs: 1000 }), false);
  assert.equal(shouldClearHuntSwitch({ switching: true, pending: false, liveBattle: false, idleMs: 2000 }), true);
  assert.equal(shouldClearHuntSwitch({ switching: false, pending: false, liveBattle: true }), false);
});

test("a Hunt paused for an egg hatch is resumed by the watchdog, not only by the hatch flag changing", () => {
  const src = readFileSync(new URL("../src/main.jsx", import.meta.url), "utf8");
  assert.match(src, /huntHatchHold\.current && !eggHatchingRef\.current && !pending/);
  assert.match(src, /huntNextRef\.current\?\.\(\)/);
});
