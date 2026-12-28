import test from "node:test";
import assert from "node:assert/strict";
import { Battle } from "@pkmn/sim";
import { syncSketchedMoves } from "../shared/sketch.js";

function battle() {
  const b = new Battle({ formatid: "gen4customgame" });
  b.setPlayer("p1", { name: "A", team: [{ species: "Smeargle", moves: ["sketch"], level: 50 }] });
  b.setPlayer("p2", { name: "B", team: [{ species: "Electrode", moves: ["tackle"], level: 50 }] });
  b.p1.pokemon[0].set.rivalsId = "smeargle";
  return b;
}

test("successful Sketch permanently replaces the move after the turn", () => {
  const b = battle();
  const p = { party: [{ id: "smeargle", species: "Smeargle", level: 50, moveIds: ["sketch"], learnedMoveIds: ["sketch"] }] };
  b.choose("p1", "move 1");
  b.choose("p2", "move 1");
  assert.equal(b.p1.pokemon[0].baseMoveSlots[0].id, "tackle");
  assert.equal(syncSketchedMoves(p, b.p1), true);
  assert.deepEqual(p.party[0].moveIds, ["tackle"]);
  assert.ok(p.party[0].learnedMoveIds.includes("tackle"));
  assert.equal(syncSketchedMoves(p, b.p1), false);
  b.destroy();
});

test("temporary move changes and failed Sketch do not rewrite a saved move", () => {
  const b = battle();
  const p = { party: [{ id: "smeargle", species: "Smeargle", level: 50, moveIds: ["sketch"] }] };
  b.p1.pokemon[0].moveSlots = [{ id: "tackle" }];
  assert.equal(syncSketchedMoves(p, b.p1), false);
  assert.deepEqual(p.party[0].moveIds, ["sketch"]);
  b.destroy();
});
