import { test } from "node:test";
import assert from "node:assert/strict";
import { Battle } from "@pkmn/sim";
import { battleEvents, snapshot } from "../shared/battle.js";

function battle() {
  const b = new Battle({ formatid: "gen4customgame", seed: [1, 2, 3, 4] });
  const team = (first, moves) => [first, "Squirtle", "Charmander"].map((species) => ({ name: species, species, ability: "Run Away", level: 50, moves }));
  b.setPlayer("p1", { name: "Trainer", team: team("Pikachu", ["splash"]) });
  b.setPlayer("p2", { name: "Opponent", team: team("Eevee", ["roar"]) });
  return b;
}

test("a Pokémon pulled in by Roar reaches the screen as a switch, and the log names it", () => {
  const b = battle();
  try {
    b.makeChoices("move 1", "move 1");
    assert.ok(b.log.some((l) => l.startsWith("|drag|p1a")), "the simulator logs Roar's replacement as a drag");
    const entered = battleEvents(b, "p1").filter((e) => e.kind === "switch" && e.actor === "p1");
    assert.equal(entered.length, 2, "the lead, then the Pokémon dragged in (each shown once)");
    assert.match(entered[1].details, /^(Squirtle|Charmander),/);
    assert.equal(entered[1].nick, b.p1.active[0].name);
    assert.ok(snapshot(b, "p1").log.some((l) => l.startsWith("|switch|p1a") && l.includes(b.p1.active[0].name)));
  } finally {
    b.destroy();
  }
});
