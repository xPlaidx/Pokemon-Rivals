import { test } from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { Dex } from "@pkmn/sim";
import { catalog, speciesData } from "../shared/game-data.js";
import { movesFor } from "../shared/battle.js";
const serverDex = createRequire(import.meta.url)("pokemon-showdown").Dex.mod(
  "gen4",
);
test("the catalog resolves in both Gen IV engines and moves remain valid at every level", () => {
  // All 493 species resolve; later-region species are offered only after their region opens.
  assert.equal(Object.keys(catalog.pokemon).length, 493);
  assert.equal(
    new Set(Object.values(catalog.pokemon).map((s) => s.number)).size,
    493,
  );
  for (const m of Object.values(catalog.moves)) {
    for (const dex of [Dex.mod("gen4"), serverDex]) {
      assert.ok(dex.moves.get(m.id).exists, m.id);
      assert.equal(m.pp, dex.moves.get(m.id).pp, m.id);
    }
  }
  for (const s of Object.values(catalog.pokemon)) {
    for (const dex of [Dex.mod("gen4"), serverDex]) {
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
test("reference checks use Platinum learnsets and move numbers", () => {
  // Factual spot checks, not copied prose/layouts. See DATA-SOURCES.md for pages and coverage.
  const b = speciesData("Bulbasaur");
  assert.deepEqual(
    b.levelUp.map((m) => [m.level, m.move]),
    [
      [1, "tackle"],
      [3, "growl"],
      [7, "leechseed"],
      [9, "vinewhip"],
      [13, "poisonpowder"],
      [13, "sleeppowder"],
      [15, "takedown"],
      [19, "razorleaf"],
      [21, "sweetscent"],
      [25, "growth"],
      [27, "doubleedge"],
      [31, "worryseed"],
      [33, "synthesis"],
      [37, "seedbomb"],
    ],
  );
  assert.deepEqual(movesFor("Bulbasaur", 16), [
    "vinewhip",
    "poisonpowder",
    "sleeppowder",
    "takedown",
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
  assert.equal(speciesData("Eevee").evolutions.length, 7); // Leafeon and Glaceon wait for Sinnoh
  assert.equal(speciesData("Nidoran♀").number, 29);
  assert.equal(catalog.items.ultraball.price, 1200);
  assert.deepEqual(movesFor("Bulbasaur", 100), movesFor("Bulbasaur", 50));
});
