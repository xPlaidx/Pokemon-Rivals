import test from "node:test";
import assert from "node:assert/strict";
import { syncTrainer, registerShinyDex, ensureTrainer } from "../shared/trainer-progress.js";

const player = (party) => ({ party, teamIds: party.map((c) => c.id), trainerBattles: null });

test("owning a shiny registers its species in the Shiny Dex, once, and it stays after release", () => {
  const p = player([
    { id: "a", species: "Pikachu", level: 5, shiny: true },
    { id: "b", species: "Rattata", level: 5, shiny: false },
  ]);
  syncTrainer(p);
  assert.deepEqual(p.pokedex.shiny.length, 1);
  assert.ok(p.pokedex.caught.length >= 2, "the normal Pokédex still registers both");
  syncTrainer(p);
  assert.equal(p.pokedex.shiny.length, 1, "no duplicates");
  p.party = p.party.filter((c) => c.id !== "a"); // released or traded away
  syncTrainer(p);
  assert.equal(p.pokedex.shiny.length, 1, "it stays registered");
});

test("a shiny that evolves registers the new species; older saves without a shiny list are filled in", () => {
  const p = player([{ id: "a", species: "Pikachu", level: 5, shiny: true }]);
  ensureTrainer(p);
  delete p.pokedex.shiny; // a save from before the Shiny Dex
  syncTrainer(p);
  assert.equal(p.pokedex.shiny.length, 1);
  p.party[0].species = "Raichu";
  syncTrainer(p);
  assert.equal(p.pokedex.shiny.length, 2);
  assert.equal(registerShinyDex(p, "Not A Pokemon"), false);
});

import { backfillShinyDex } from "../shared/trainer-progress.js";
test("shinies released before the Shiny Dex still count, from the timeline, once; and a locked dex still registers", () => {
  const p = player([{ id: "a", species: "Bulbasaur", level: 5, shiny: false }]);
  p.timeline = [
    { at: 1, kind: "shiny", species: "Pidgey" },
    { at: 2, kind: "hatch", species: "Chikorita", shiny: true },
    { at: 3, kind: "hatch", species: "Rattata", shiny: false },
    { at: 4, kind: "evolve", from: "Charmander", to: "Charmeleon", shiny: true },
    { at: 5, kind: "trade", with: "x", gave: "Mew", got: "Pikachu" },
  ];
  syncTrainer(p);
  assert.equal(p.pokedex.shiny.length, 3, "Pidgey, Chikorita and Charmeleon (a Johto species before Johto opens)");
  syncTrainer(p);
  assert.equal(p.pokedex.shiny.length, 3);
  assert.equal(backfillShinyDex(p), 0, "the backfill only runs once");
  assert.equal(p.items?.shinycharm || 0, 0, "no charm needed for them to count");
});

import { dexProgress } from "../shared/region-progress.js";
test("a Pokémon owned (then let go) before its region opens still counts in that region's Pokédex once it opens", () => {
  const p = player([{ id: "a", species: "Chikorita", level: 5, shiny: false }]);
  syncTrainer(p);
  p.party = []; // let go
  syncTrainer(p);
  assert.equal(dexProgress(p, "johto").caught, 1);
  assert.equal(dexProgress(p, "johto").seen, 1);
});
