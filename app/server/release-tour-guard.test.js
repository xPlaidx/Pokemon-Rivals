import test from "node:test";
import assert from "node:assert/strict";
import { verifyReleaseTour } from "../scripts/verify-release-tour.mjs";
import { getReleaseTour } from "../src/release-tour-data.js";

test("each walk-through version carries valid illustrations and the active version cannot ship without notes or a tour", () => {
  for (const version of ["3.6.0","3.6.1","3.6.2","3.6.3","3.6.4","3.6.5","3.6.6","3.6.7","3.6.8","3.6.9","3.7.0","3.7.1","3.7.2","3.7.3","3.7.4","3.7.5","3.7.6","3.7.7","3.7.8","3.7.9","3.7.10","3.7.11","3.7.12","3.8.0","3.8.1","3.8.2","3.8.3","3.8.4","3.9.0","3.9.1","3.9.2","3.9.3"]) assert.doesNotThrow(() => verifyReleaseTour(version));
  assert.throws(() => verifyReleaseTour("999.0.0"), /missing What's New patch notes/);
  assert.throws(() => verifyReleaseTour("3.5.11"), /missing illustrated What's New walkthrough/);
  assert.equal(getReleaseTour("3.6.2").length, 4);
});
