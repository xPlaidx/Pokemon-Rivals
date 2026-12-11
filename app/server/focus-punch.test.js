import test from "node:test";
import assert from "node:assert/strict";
import { Battle as LocalBattle } from "@pkmn/sim";
import online from "pokemon-showdown";
import { battleEvents } from "../shared/battle.js";

for (const [label, Battle] of [["local", LocalBattle], ["server", online.Battle]]) {
  for (const [move, interrupted] of [["tackle", true], ["growl", false]]) {
    test(`${label}: Focus Punch ${interrupted ? "fails after a damaging hit" : "works after a status move"}`, () => {
      const b = new Battle({ formatid: "gen4customgame", seed: [1, 2, 3, 4] });
      b.setPlayer("p1", { name: "A", team: [{ species: "Snorlax", moves: ["focuspunch"], level: 50 }] });
      b.setPlayer("p2", { name: "B", team: [{ species: "Pikachu", moves: [move], level: 50 }] });
      const before = b.p2.pokemon[0].hp;
      assert.equal(b.choose("p1", "move 1"), true);
      assert.equal(b.choose("p2", "move 1"), true);
      const events = battleEvents(b, "p1");
      assert.ok(events.some(e => e.kind === "message" && /tightening its focus/.test(e.text)));
      assert.equal(b.p2.pokemon[0].hp < before, !interrupted);
      assert.equal(events.some(e => e.kind === "move" && e.move === "Focus Punch"), !interrupted);
      assert.equal(events.some(e => e.kind === "message" && /lost its focus/.test(e.text)), interrupted);
      b.destroy();
    });
  }
}
