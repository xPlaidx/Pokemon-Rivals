import assert from "node:assert/strict";
import { test } from "node:test";
import { battleMoveStats } from "../src/battle-move-stats.js";
import { catalog } from "../shared/game-data.js";

const stats = (id) => battleMoveStats({ ...catalog.moves[id], id });

test("the move card and detail sheet show base stats from the Rivals catalog", () => {
  assert.deepEqual(stats("ember"), { power: "40", powerDetail: "40", accuracy: "100%", accuracyDetail: "100%" });
  assert.equal(stats("thunder").accuracy, "70%");
  assert.equal(stats("hypnosis").power, "—");
  assert.equal(stats("hypnosis").accuracy, "60%");
});
test("no accuracy roll is not displayed as zero percent", () => {
  assert.deepEqual(stats("focusenergy"), { power: "—", powerDetail: "No base power", accuracy: "—", accuracyDetail: "No accuracy roll" });
  assert.equal(stats("swift").power, "60");
  assert.equal(stats("swift").accuracy, "—");
  assert.equal(stats("swift").accuracyDetail, "No accuracy roll");
});
test("variable, fixed and knockout moves don't display the raw cartridge power marker", () => {
  assert.equal(stats("grassknot").power, "Varies");
  assert.equal(stats("return").power, "Varies");
  assert.equal(stats("seismictoss").power, "Fixed");
  assert.match(stats("seismictoss").powerDetail, /user's level/);
  assert.equal(stats("sonicboom").powerDetail, "20 HP of damage");
  assert.equal(stats("fissure").power, "KO");
  assert.equal(stats("fissure").accuracy, "30%");
});
