import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { nextBattleSerial, FIRST_SERIAL } from "../src/battle-serial.js";

const state = (turn, last) => ({ turn, events: [{ id: 0 }, { id: last }] });

test("a second battle on the same screen gets a new screen, a battle in progress keeps its own", () => {
  let s = nextBattleSerial(FIRST_SERIAL, state(1, 12));
  assert.equal(s.serial, 0);
  s = nextBattleSerial(s, state(2, 40));
  s = nextBattleSerial(s, state(9, 210));
  assert.equal(s.serial, 0, "the same battle going on");
  s = nextBattleSerial(s, null);
  assert.equal(s.serial, 0, "nothing on screen for a moment");
  s = nextBattleSerial(s, state(1, 14));
  assert.equal(s.serial, 1, "the next battle starts its numbers again");
  s = nextBattleSerial(s, state(1, 14));
  assert.equal(s.serial, 1);
});

test("both Tower battle starts give the battle screen a new key", () => {
  const main = readFileSync(new URL("../src/main.jsx", import.meta.url), "utf8");
  assert.match(main, /const nextTower = \(\) => frontierBattle\("tower\/next"/);
  for (const name of ["startTower", "frontierBattle"]) {
    const start = main.indexOf(`async function ${name}(`);
    assert.notEqual(start, -1, name);
    const body = main.slice(start, main.indexOf("\n  }", start));
    assert.match(body, /setWildBattleSequence\(\(sequence\) => sequence \+ 1\)[\s\S]*setBattle\(d\.battle\)/, name);
  }
});
