import test from "node:test";
import assert from "node:assert/strict";
import { battleEvents } from "../shared/battle.js";
import { battleWon } from "../shared/battle-won.js";

// A form change names the slot it happened in, so a double, Quads or Triples field can flash the right Pokémon.
test("a form change event says which slot changed", () => {
  const events = battleEvents({ log: ["|-formechange|p2b: Castform|Castform-Sunny|[msg]"] }, "p1");
  assert.equal(events.length, 1);
  assert.deepEqual({ kind: events[0].kind, actor: events[0].actor, actorSlot: events[0].actorSlot, target: events[0].target, targetSlot: events[0].targetSlot }, { kind: "form", actor: "p2", actorSlot: "b", target: "p2", targetSlot: "b" });
});

// A shiny Pokémon sent out mid-battle is named shiny in the log, which is what the friend-battle screens read.
test("a switch event carries the log's details, including shiny", () => {
  const events = battleEvents({ log: ["|switch|p2a: Pika|Pikachu, L50, M, shiny|100/100"] }, "p1");
  assert.match(events[0].details, /, shiny$/);
});

test("who won decides the victory music in each friend format", () => {
  assert.equal(battleWon({ ended: true, winner: "Ann", self: { trainer: "Ann" } }), true);
  assert.equal(battleWon({ ended: true, winner: "Bob", self: { trainer: "Ann" } }), false);
  assert.equal(battleWon({ ended: true, winner: "Ann", seats: [{ self: true, trainer: "Ann" }, { trainer: "Bob" }] }), true);
  assert.equal(battleWon({ ended: true, winner: "Bob", seats: [{ self: true, trainer: "Ann" }, { trainer: "Bob" }] }), false);
  assert.equal(battleWon({ ended: true, winner: "Ann & Cy", won: true }), true);
  assert.equal(battleWon({ ended: true, winner: "Bob & Di", won: false }), false);
  assert.equal(battleWon({ ended: false, winner: "Ann", self: { trainer: "Ann" } }), false);
});
