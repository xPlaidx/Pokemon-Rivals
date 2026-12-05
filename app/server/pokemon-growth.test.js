import assert from "node:assert/strict";
import { test } from "node:test";
import {
  experienceNeeded,
  gainExperience,
  manageMoves,
  normalizeGrowth,
  totalExperience,
} from "../shared/pokemon-growth.js";
import { useGrowthItem } from "../shared/items.js";

test("Emerald curves preserve legacy progress and level evolution teaches moves with consent", () => {
  const c = { id: "a", species: "Bulbasaur", level: 15, xp: 50 };
  const p = { party: [c], trainerBattles: { rival: { done: ["champion"] } } };
  assert.equal(totalExperience("Bulbasaur", 16), 2535);
  assert.equal(totalExperience("Rattata", 16), 4096);
  const needed = experienceNeeded(c);
  normalizeGrowth(c);
  assert.equal(c.xp, Math.floor(needed / 2));
  gainExperience(p, c, needed - c.xp);
  assert.equal(c.level, 16);
  assert.equal(c.species, "Ivysaur");
  assert.equal(p.evolutionEvents[0].from, "Bulbasaur");
  assert.ok(p.pokedex.caught.includes("ivysaur"));
  gainExperience(
    p,
    c,
    totalExperience("Ivysaur", 22) - totalExperience("Ivysaur", 16),
  );
  const [move] = c.pendingMoves;
  const previous = [...c.moveIds];
  manageMoves(p, { id: c.id, move, dismiss: true });
  assert.deepEqual(c.moveIds, previous);
  manageMoves(p, { id: c.id, move, replace: previous[0] });
  assert.equal(c.moveIds[0], move);
});

test("Evolution items consume one unit only on an eligible Pokémon", () => {
  const c = { id: "a", species: "Kadabra", level: 20, xp: 0 };
  const p = { party: [c], items: { linking_cord: 1, water_stone: 1 } };
  assert.throws(() => useGrowthItem(p, c.id, "water_stone"), /cannot evolve/);
  assert.equal(p.items.water_stone, 1);
  useGrowthItem(p, c.id, "linking_cord");
  assert.equal(c.species, "Alakazam");
  assert.equal(p.items.linking_cord, 0);
  assert.equal(p.evolutionEvents.length, 1);
});

test("Rare Candy batches validate the whole quantity before growing or spending", () => {
  const c = { id: "a", species: "Bulbasaur", level: 15, xp: 0 };
  const p = { party: [c], items: { rarecandy: 4 }, trainerBattles: { rival: { done: ["champion"] } } };
  assert.throws(() => useGrowthItem(p, c.id, "rarecandy", 5), /quantity/);
  assert.equal(c.level, 15);
  assert.equal(p.items.rarecandy, 4);
  useGrowthItem(p, c.id, "rarecandy", 3);
  assert.equal(c.level, 18);
  assert.equal(c.species, "Ivysaur");
  assert.equal(p.items.rarecandy, 1);
  assert.equal(p.evolutionEvents.length, 1);
  c.level = 100;
  assert.throws(() => useGrowthItem(p, c.id), /quantity|cap/);
  assert.equal(p.items.rarecandy, 1);
});

test("Keep All dismisses only the presented offers and preserves current and relearnable moves", () => {
  const moves = ["watergun", "rapidspin", "recover", "camouflage"];
  const c = { id: "a", species: "Staryu", level: 55, moveIds: [...moves],
    learnedMoveIds: [...moves, "powergem", "hydropump", "cosmicpower"], pendingMoves: ["powergem", "hydropump", "cosmicpower"] };
  const other = { id: "b", species: "Staryu", level: 55, pendingMoves: ["hydropump"] };
  const p = { party: [c, other] };
  assert.throws(() => manageMoves(p, { id: c.id, dismissOffers: true }), /pending move offers/);
  assert.deepEqual(c.pendingMoves, ["powergem", "hydropump", "cosmicpower"]);
  // Cosmic Power arrived after the client opened the popup. Don't dismiss it or another Pokémon's offers.
  for (let i = 0; i < 2; i++) manageMoves(p, { id: c.id, dismissOffers: ["powergem", "hydropump"] });
  assert.deepEqual(c.pendingMoves, ["cosmicpower"]);
  assert.deepEqual(other.pendingMoves, ["hydropump"]);
  assert.deepEqual(c.moveIds, moves);
  assert.ok(c.learnedMoveIds.includes("hydropump"));
  manageMoves(p, { id: c.id, move: "hydropump", replace: "watergun" });
  assert.deepEqual(c.moveIds, ["hydropump", ...moves.slice(1)]);
});
