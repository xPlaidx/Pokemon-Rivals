import test from "node:test";
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { battleEnvironment } from "../shared/battle-environment.js";
import { battlePhase } from "../shared/time-of-day.js";
import { areasOf } from "../shared/expeditions.js";

const pub = (p) => new URL(`../public/emerald/battle/${p}`, import.meta.url);
test("battles in Johto places use Emerald's HUD and backdrops, like Kanto and friend battles", () => {
  const route = battleEnvironment({ area: "johto-route-29", method: "land" }, {});
  assert.equal(route.theme, undefined);
  assert.equal(route.backdrop, undefined);
  assert.equal(route.background, "tall-grass");
  assert.equal(battleEnvironment({ area: "johto-route-40", method: "surf" }, {}).background, "water");
  assert.equal(battleEnvironment({ area: "violet-gym", method: "land" }, {}).background, "building");
  assert.equal(battleEnvironment({ area: "johto-goldenrod-city", method: "land" }, {}).background, "tall-grass");
  assert.equal(battleEnvironment({ area: "johto-union-cave", method: "land" }, {}).background, "cave");
  assert.equal(battleEnvironment({ area: "johto-mt-silver", method: "land" }, {}).background, "rock");
  const kanto = battleEnvironment({ area: "route-1", method: "land" }, {});
  assert.equal(kanto.theme, undefined);
  assert.equal(kanto.backdrop, undefined);
  assert.equal(battleEnvironment(null, {}).theme, undefined);
});
test("the backdrop follows the player's clock: 7-17 day, 5-7 and 17-19 twilight, 19-5 night", () => {
  for (const [h, phase] of [[4, "night"], [5, "twilight"], [6, "twilight"], [7, "day"], [16, "day"], [17, "twilight"], [18, "twilight"], [19, "night"], [23, "night"], [0, "night"]])
    assert.equal(battlePhase(h), phase, `${h}:00`);
});
test("every Johto place resolves to an existing Emerald backdrop", () => {
  for (const a of areasOf("johto"))
    for (const method of [a.defaultMethod || "land", "surf"]) {
      const env = battleEnvironment({ area: a.id, method }, {});
      assert.equal(env.theme, undefined, a.id);
      assert.ok(existsSync(pub(`${env.background}.png`)), a.id);
    }
});
