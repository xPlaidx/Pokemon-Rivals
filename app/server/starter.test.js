import test from "node:test";
import assert from "node:assert/strict";
import { chooseStarter } from "../shared/trainers.js";
import { syncTrainer, registerDex } from "../shared/trainer-progress.js";

const fresh = (species) => ({ id: `new-${species}`, species, level: 5, xp: 0 });
const newGame = () => ({
  starter: "bulbasaur",
  starterPending: true,
  party: [{ id: "a", species: "Bulbasaur", level: 5, xp: 0 }],
  teamIds: ["a"],
});

test("choosing a different partner swaps the untouched starter", () => {
  const p = newGame();
  assert.equal(chooseStarter(p, "Squirtle", fresh("Squirtle")), "squirtle");
  assert.equal(p.party[0].species, "Squirtle");
  assert.deepEqual(p.teamIds, ["new-Squirtle"]);
  assert.equal(p.starterPending, undefined);
});

test("keeping the default partner just locks it in", () => {
  const p = newGame();
  chooseStarter(p, "Bulbasaur", fresh("Bulbasaur"));
  assert.equal(p.party[0].id, "a");
  assert.equal(p.starterPending, undefined);
});

test("the partner can only be chosen once, and only before play", () => {
  const p = newGame();
  chooseStarter(p, "Charmander", fresh("Charmander"));
  assert.throws(() => chooseStarter(p, "Squirtle", fresh("Squirtle")), /already/);
  const played = newGame();
  played.party[0].xp = 40;
  assert.throws(() => chooseStarter(played, "Squirtle", fresh("Squirtle")), /can't be changed/);
  assert.throws(() => chooseStarter(newGame(), "Mew", fresh("Mew")), /Choose a starter/);
});

test("the placeholder Bulbasaur is not in the Pokédex until it is really chosen", () => {
  const p = newGame();
  syncTrainer(p);
  assert.deepEqual(p.pokedex.caught, [], "a pending starter is not registered");
  chooseStarter(p, "Squirtle", fresh("Squirtle"));
  syncTrainer(p);
  assert.equal(p.pokedex.caught.length, 1, "only the chosen partner is registered");
  assert.ok(!p.pokedex.caught.includes("bulbasaur") && !p.pokedex.seen.includes("bulbasaur"), "Bulbasaur stays out");

  const keep = newGame();
  syncTrainer(keep);
  chooseStarter(keep, "Bulbasaur", fresh("Bulbasaur"));
  syncTrainer(keep);
  assert.deepEqual(keep.pokedex.caught, ["bulbasaur"], "choosing Bulbasaur registers it");
});

test("a placeholder that was already registered is taken back out when another partner is chosen", () => {
  const p = newGame();
  syncTrainer(p);
  registerDex(p, "Bulbasaur", true); // how older saves got it
  const before = p.trainer.xp;
  assert.ok(before >= 100);
  chooseStarter(p, "Charmander", fresh("Charmander"));
  assert.ok(!p.pokedex.caught.includes("bulbasaur") && !p.pokedex.seen.includes("bulbasaur"));
  assert.equal(p.trainer.xp, before - 100, "its 100 trainer XP is taken back too");
});
