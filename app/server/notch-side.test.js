import test from "node:test";
import assert from "node:assert/strict";
import { notchSide } from "../src/notch-side.js";

test("the cut-out side follows the screen angle", () => {
  assert.equal(notchSide(90), "left");
  assert.equal(notchSide(270), "right");
  assert.equal(notchSide(-90), "right");
  assert.equal(notchSide(0), "");
  assert.equal(notchSide(180), "");
  assert.equal(notchSide(undefined), "");
});
