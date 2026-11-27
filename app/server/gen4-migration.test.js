import { test } from "node:test";
import assert from "node:assert/strict";
import { keepGen3Moves } from "../shared/gen4-migration.js";
import { ownedMoves } from "../shared/pokemon-growth.js";
import { movesFor } from "../shared/battle.js";
import { speciesData, catalog } from "../shared/game-data.js";
import { canLearnTM } from "../shared/mart.js";

test("a Pokémon owned before Gen 4 keeps the moves it had; new ones learn Platinum's", () => {
  const p = { party: [{ id: "a", species: "Bulbasaur", level: 16 }, { id: "b", species: "Bulbasaur", level: 16, moveIds: ["tackle"] }] };
  assert.equal(keepGen3Moves(p), true);
  assert.deepEqual(ownedMoves(p.party[0]), ["leechseed", "vinewhip", "poisonpowder", "sleeppowder"]);
  assert.deepEqual(ownedMoves(p.party[1]), ["tackle"]);
  assert.ok(p.party[0].learnedMoveIds.includes("leechseed"));
  assert.equal(keepGen3Moves(p), false);
  assert.ok(movesFor("Bulbasaur", 16).includes("takedown"));
});

test("Platinum learnsets and abilities apply, new evolutions wait, and the game's machines still work", () => {
  assert.ok(speciesData("Magnemite").types.includes("Steel"));
  assert.equal(speciesData("Magneton").evolutions.find((e) => e.target === "Magnezone").region, "sinnoh");
  for (const record of Object.values(catalog.pokemon)) {
    for (const m of record.levelUp) assert.ok(catalog.moves[m.move], `${record.id} ${m.move}`);
    for (const name of record.abilities) assert.ok(Object.values(catalog.abilities).some((a) => a.name === name), `${record.id} ${name}`);
  }
  assert.ok(canLearnTM("Pikachu", "hm05"), "Flash");
});

test("older species take Platinum's EV yields and base experience", () => {
  assert.equal(speciesData("Blissey").evYield.hp, 3);
  assert.equal(speciesData("Machop").baseExperience, 75);
});
