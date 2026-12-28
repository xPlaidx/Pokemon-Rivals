import test from "node:test";
import assert from "node:assert/strict";
import { manageMoves } from "../shared/pokemon-growth.js";
import { machineMoves } from "../shared/mart.js";

const mon = () => ({ id: "a", species: "Squirtle", level: 20, moveIds: ["tackle", "tailwhip", "bubble", "withdraw"] });

test("reordering keeps the same moves in a new order", () => {
  const c = mon();
  const p = { party: [c] };
  manageMoves(p, { id: "a", order: ["withdraw", "tackle", "bubble", "tailwhip"] });
  assert.deepEqual(c.moveIds, ["withdraw", "tackle", "bubble", "tailwhip"]);
});

test("reordering rejects added, missing or repeated moves", () => {
  const c = mon();
  const p = { party: [c] };
  for (const order of [["tackle", "tailwhip", "bubble", "surf"], ["tackle", "tailwhip", "bubble"], ["tackle", "tackle", "bubble", "withdraw"], "tackle"])
    assert.throws(() => manageMoves(p, { id: "a", order }), /already knows/);
  assert.deepEqual(c.moveIds, ["tackle", "tailwhip", "bubble", "withdraw"]);
});

test("the move picker offers owned TMs and HMs the Pokémon can learn and does not know", () => {
  const c = mon();
  const p = { regionsOpen: [], badges: [], items: { tm03: 1, hm03: 1, tm01: 0 } };
  const known = new Set(c.moveIds);
  const got = machineMoves(p, c, known);
  assert.ok(got.every((o) => o.count > 0 && !known.has(o.id)));
  assert.ok(got.some((o) => o.item === "tm03" && !o.hm), "Water Pulse TM");
  assert.ok(got.some((o) => o.item === "hm03" && o.hm), "Surf HM");
  assert.ok(!got.some((o) => o.item === "tm01"), "none owned");
  assert.equal(machineMoves(p, c, new Set([...known, "surf"])).some((o) => o.item === "hm03"), false);
});
