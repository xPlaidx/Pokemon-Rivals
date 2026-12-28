import test from "node:test";
import assert from "node:assert/strict";
import { Dex } from "@pkmn/sim";
import { natureEffect, natureMark, NATURE_NAMES } from "../shared/natures.js";

test("the nature table matches the game's data for every nature", () => {
  const dex = Dex.mod("gen4");
  for (const name of NATURE_NAMES) {
    const real = dex.natures.get(name);
    assert.equal(real.exists, true, name);
    assert.deepEqual(natureEffect(name), { plus: real.plus || null, minus: real.minus || null }, name);
  }
  assert.equal(NATURE_NAMES.length, 25);
});

test("marks the raised stat up, the lowered stat down, and everything else plain", () => {
  assert.equal(natureMark("Adamant", "atk"), "up");
  assert.equal(natureMark("Adamant", "spa"), "down");
  assert.equal(natureMark("Adamant", "def"), "");
  assert.equal(natureMark("Adamant", "hp"), "");
  assert.equal(natureMark("Serious", "atk"), "", "neutral natures change nothing");
  assert.equal(natureMark(undefined, "atk"), "");
});
