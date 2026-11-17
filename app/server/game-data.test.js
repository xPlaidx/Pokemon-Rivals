import { test } from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { Dex } from "@pkmn/sim";
import { catalog, speciesData } from "../shared/game-data.js";
import { movesFor } from "../shared/battle.js";
const serverDex = createRequire(import.meta.url)("pokemon-showdown").Dex.mod(
  "gen3",
);
test("Emerald catalog resolves in both Gen III engines and moves remain valid at every level", () => {
  // 151 Kanto species, the 19 Gen II evolutions and babies of Kanto species that are live for everyone, and Johto's own 81 (offered only once Johto is open).
  assert.equal(Object.keys(catalog.pokemon).length, 251);
  assert.equal(
    new Set(Object.values(catalog.pokemon).map((s) => s.number)).size,
    251,
  );
  for (const m of Object.values(catalog.moves)) {
    for (const dex of [Dex.mod("gen3"), serverDex]) {
      assert.ok(dex.moves.get(m.id).exists, m.id);
      assert.equal(m.pp, dex.moves.get(m.id).pp, m.id);
    }
  }
  for (const s of Object.values(catalog.pokemon)) {
    for (const dex of [Dex.mod("gen3"), serverDex]) {
      assert.deepEqual(s.baseStats, dex.species.get(s.name).baseStats, s.name);
      assert.deepEqual(
        s.abilities,
        Object.values(dex.species.get(s.name).abilities),
      );
      assert.deepEqual(s.types, dex.species.get(s.name).types);
      for (const m of s.levelUp) assert.ok(dex.moves.get(m.move).exists);
    }
    assert.ok(Number.isInteger(s.catchRate) && s.catchRate > 0);
    assert.ok(Number.isInteger(s.baseFriendship));
    for (let level = 1; level <= 100; level++) {
      const moves = movesFor(s.name, level);
      assert.ok(moves.length > 0 && moves.length <= 4, `${s.name} ${level}`);
      assert.equal(new Set(moves).size, moves.length);
      for (const id of moves)
        assert.ok(s.levelUp.some((m) => m.move === id && m.level <= level));
    }
  }
});
test("Pokémon Database reference checks use Gen3 facts, not modern defaults", () => {
  // Factual spot checks, not copied prose/layouts. See DATA-SOURCES.md for pages and coverage.
  const b = speciesData("Bulbasaur");
  assert.deepEqual(
    b.levelUp.map((m) => [m.level, m.move]),
    [
      [1, "tackle"],
      [4, "growl"],
      [7, "leechseed"],
      [10, "vinewhip"],
      [15, "poisonpowder"],
      [15, "sleeppowder"],
      [20, "razorleaf"],
      [25, "sweetscent"],
      [32, "growth"],
      [39, "synthesis"],
      [46, "solarbeam"],
    ],
  );
  assert.deepEqual(movesFor("Bulbasaur", 16), [
    "leechseed",
    "vinewhip",
    "poisonpowder",
    "sleeppowder",
  ]);
  assert.deepEqual(
    b.evolutions.map((e) => [e.target, e.parameter]),
    [["Ivysaur", "16"]],
  );
  assert.equal(catalog.moves.guillotine.cartridgePower, 1);
  assert.equal(catalog.moves.endure.priority, 3);
  assert.equal(catalog.moves.tackle.power, 35);
  assert.equal(catalog.moves.tackle.accuracy, 95);
  assert.equal(catalog.moves.vinewhip.power, 35);
  assert.deepEqual(speciesData("Clefairy").types, ["Normal"]);
  assert.ok(!b.abilities.includes("Chlorophyll"));
  assert.equal(speciesData("Eevee").evolutions.length, 5);
  assert.equal(speciesData("Nidoran♀").number, 29);
  assert.equal(catalog.items.ultraball.price, 1200);
  assert.deepEqual(movesFor("Bulbasaur", 100), movesFor("Bulbasaur", 50));
});
