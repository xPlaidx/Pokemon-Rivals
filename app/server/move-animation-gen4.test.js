import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { catalog } from "../shared/game-data.js";

const load = (p) => JSON.parse(readFileSync(new URL(p, import.meta.url), "utf8"));
const emerald = load("../src/move-animation-data.json");
const gen4 = load("../src/move-animation-gen4.json");
const atlas = load("../public/emerald/battle/anims/atlas.json");

test("every move in the game has its own animation entry", () => {
  const missing = Object.keys(catalog.moves).filter((id) => !emerald.moves[id] && !gen4.moves[id]);
  assert.deepEqual(missing, []);
});

test("composed Gen 4 entries use real sprite sheets and sane timing", () => {
  for (const [id, e] of Object.entries(gen4.moves)) {
    for (const part of [e, e.prepare].filter(Boolean)) {
      assert.ok(part.steps.length > 0, `${id} has steps`);
      assert.ok(part.duration >= 400 && part.duration <= 4500, `${id} duration ${part.duration}`);
      for (const s of part.steps) {
        assert.ok(Number.isFinite(s.t) && s.t >= 0, `${id} step time`);
        if (s.s) assert.ok(atlas.frames[`${s.s}:0`], `${id}: sheet ${s.s} is in the atlas`);
        if (s.a !== undefined) assert.ok(emerald.anims[s.a], `${id}: frame table ${s.a}`);
        if (s.k !== undefined) assert.ok(emerald.affines[s.k], `${id}: affine table ${s.k}`);
        if (s.img) assert.ok(emerald.backgrounds.includes(s.img), `${id}: background ${s.img}`);
      }
    }
    assert.ok(e.impact > 0 && e.impact <= e.duration, `${id} impact inside duration`);
    assert.ok(["contact", "ranged", "status"].includes(e.kind), `${id} kind`);
  }
});

test("two-turn Shadow Force vanishes on its first turn", () => {
  assert.equal(gen4.moves.shadowforce.vanish, true);
  assert.ok(gen4.moves.shadowforce.prepare.steps.length > 0);
});
