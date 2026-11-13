import { test } from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
const { Battle, Dex } = createRequire(import.meta.url)("pokemon-showdown");
test("Gen 3 engine resolves a turn and uses Gen 3 species data", () => {
  const b = new Battle({ formatid: "gen3customgame" });
  for (const [side, species, ability] of [
    ["p1", "Bulbasaur", "Overgrow"],
    ["p2", "Rattata", "Run Away"],
  ])
    b.setPlayer(side, {
      name: side,
      team: [{ species, ability, level: 5, moves: ["tackle"] }],
    });
  assert.equal(b.gen, 3);
  assert.ok(b.choose("p1", "move 1"));
  assert.ok(b.choose("p2", "move 1"));
  assert.equal(b.turn, 2);
  assert.ok(b.log.some((l) => l.startsWith("|move|")));
  assert.equal(
    Dex.mod("gen3").species.get("Magnemite").types.includes("Steel"),
    true,
  );
  b.destroy();
});
