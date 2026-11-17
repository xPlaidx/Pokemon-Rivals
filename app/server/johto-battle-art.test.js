import test from "node:test";
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { battleEnvironment } from "../shared/battle-environment.js";
import { battlePhase } from "../shared/time-of-day.js";
import { areasOf } from "../shared/expeditions.js";

const pub = (p) => new URL(`../public/emerald/battle/${p}`, import.meta.url);
test("battles in Johto places use Heart & Soul's backdrops, Kanto and friend battles keep Emerald's", () => {
  const route = battleEnvironment({ area: "johto-route-29", method: "land" }, {});
  assert.equal(route.theme, "johto");
  assert.match(route.backdrop, /^johto\/tall-grass-(day|twilight|night)$/);
  assert.equal(battleEnvironment({ area: "johto-route-40", method: "surf" }, {}).background, "water");
  assert.equal(battleEnvironment({ area: "violet-gym", method: "land" }, {}).background, "building");
  assert.equal(battleEnvironment({ area: "johto-goldenrod-city", method: "land" }, {}).background, "tall-grass");
  assert.equal(battleEnvironment({ area: "johto-union-cave", method: "land" }, {}).background, "cave");
  assert.equal(battleEnvironment({ area: "johto-mt-silver", method: "land" }, {}).background, "rock");
  const kanto = battleEnvironment({ area: "route-1", method: "land" }, {});
  assert.equal(kanto.theme, undefined);
  assert.equal(kanto.backdrop, undefined);
  // Friend battles have no place: Emerald's default.
  assert.equal(battleEnvironment(null, {}).theme, undefined);
});
test("the backdrop follows the player's clock: 7-17 day, 5-7 and 17-19 twilight, 19-5 night", () => {
  for (const [h, phase] of [[4, "night"], [5, "twilight"], [6, "twilight"], [7, "day"], [16, "day"], [17, "twilight"], [18, "twilight"], [19, "night"], [23, "night"], [0, "night"]])
    assert.equal(battlePhase(h), phase, `${h}:00`);
});
test("every Johto place has its backdrops and the HUD set exists", () => {
  for (const a of areasOf("johto"))
    for (const method of [a.defaultMethod || "land", "surf"]) {
      const env = battleEnvironment({ area: a.id, method }, {});
      for (const phase of ["day", "twilight", "night"]) assert.ok(existsSync(pub(`${env.backdrop.replace(/-(day|twilight|night)$/, "")}-${phase}.png`)), `${a.id} ${phase}`);
    }
  for (const f of ["player", "opponent", "hp", "hp-colors", "exp", "status", "dialogue", "small", "normal"]) assert.ok(existsSync(pub(`hud/johto/${f}.png`)), f);
});
