import test from "node:test";
import assert from "node:assert/strict";
import { catalog, tutorMoveIds } from "../shared/game-data.js";
import { manageMoves } from "../shared/pokemon-growth.js";

function player(species, moveIds = ["growl"], form) {
  return { party: [{ id: "owned", species, form, level: 10, moveIds: [...moveIds] }], money: 25, items: { tm92: 1 } };
}

test("Gen 4 tutors include Trick, later Gen 4 tutors, and the special tutors", () => {
  const gardevoir = tutorMoveIds("Gardevoir");
  for (const move of ["trick", "painsplit", "healbell"]) assert.ok(gardevoir.includes(move), move);
  assert.ok(tutorMoveIds("Dragonite").includes("dracometeor"));
  assert.ok(tutorMoveIds("Charizard").includes("blastburn"));
  assert.ok(tutorMoveIds("Venusaur").includes("frenzyplant"));
  assert.ok(tutorMoveIds("Blastoise").includes("hydrocannon"));
  assert.ok(tutorMoveIds("Rotom", 1).includes("trick"));
  assert.ok(tutorMoveIds("Wormadam", 1).includes("earthpower"));
  assert.ok(!tutorMoveIds("Wormadam", 2).includes("earthpower"));
  const moveIds = new Set(Object.values(catalog.pokemon).flatMap(p => tutorMoveIds(p.name)));
  assert.ok(moveIds.size >= 55);
  assert.ok([...moveIds].every(id => catalog.moves[id]));
});

test("Teach Trick to Gardevoir without a TM, preserve learned moves and relearning", () => {
  const p = player("Gardevoir", ["growl", "confusion", "doubleteam", "teleport"]);
  const mon = p.party[0];
  assert.throws(() => manageMoves(p, { id: "owned", move: "trick" }), /forget/);
  assert.deepEqual(mon.moveIds, ["growl", "confusion", "doubleteam", "teleport"]);
  assert.equal(mon.learnedMoveIds, undefined);
  manageMoves(p, { id: "owned", move: "trick", replace: "growl" });
  assert.deepEqual(mon.moveIds, ["trick", "confusion", "doubleteam", "teleport"]);
  assert.deepEqual(mon.learnedMoveIds, ["growl", "confusion", "doubleteam", "teleport", "trick"]);
  assert.deepEqual(p.items, { tm92: 1 });
  assert.equal(p.money, 25);
  assert.throws(() => manageMoves(p, { id: "owned", move: "trick", replace: "confusion" }), /available/);
  manageMoves(p, { id: "owned", move: "growl", replace: "trick" });
  manageMoves(p, { id: "owned", move: "trick", replace: "growl" });
  assert.equal(mon.learnedMoveIds.filter(id => id === "trick").length, 1);
});

test("Tutor permission does not include future level-up, egg-only, or machine-only moves", () => {
  const p = player("Gardevoir");
  for (const move of ["trickroom", "psychic", "splash"]) {
    assert.throws(() => manageMoves(p, { id: "owned", move }), /available/);
  }
  for (const species of ["Magikarp", "Pikachu", "Volbeat"]) {
    assert.throws(() => manageMoves(player(species), { id: "owned", move: "trick" }), /available/);
  }
  assert.deepEqual(p.items, { tm92: 1 });
});
