import test from "node:test";
import assert from "node:assert/strict";
import { buyItem, sellItem, martRemaining, MART, machineMoves, teachTM } from "../shared/mart.js";
import { buildMovePool, saveBuild } from "../shared/builds.js";
import { manageMoves } from "../shared/pokemon-growth.js";
import { parseBuildReply } from "../shared/ai-build.js";
import { ensureItems } from "../shared/items.js";
import { grantRewards } from "../shared/rewards.js";
import { bankHuntResources, creditHuntBank, openHuntBank } from "../shared/hunt-reward-bank.js";

const specimen = (id, species) => ({ id, species, level: 20, moveIds: ["tackle"] });
const trainer = () => ({
  simulated: true, finiteSupplies: true, money: 100000, items: {}, party: [
    specimen("party", "Pikachu"), specimen("box", "Pikachu"), specimen("wrong", "Magikarp"),
  ], teamIds: ["party"],
});

test("a TM can only be bought once, then taught to a party or boxed Pokémon indefinitely", () => {
  const p = trainer();
  assert.throws(() => buyItem(p, "tm24", 2), /one-time/);
  assert.equal(p.money, 100000);
  assert.equal(martRemaining(p, "tm24"), 1);
  assert.equal(buyItem(p, "tm24").cost, MART.tm24.price);
  assert.equal(martRemaining(p, "tm24", Date.now() + 86400000), 0);
  assert.throws(() => buyItem(p, "tm24"), /already unlocked/);
  assert.equal(p.money, 100000 - MART.tm24.price);
  assert.throws(() => sellItem(p, "tm24"), /can't be sold/);
  for (const mon of p.party.slice(0, 2)) {
    assert.ok(machineMoves(p, mon, new Set()).some(m => m.id === "thunderbolt"));
    assert.equal(teachTM(p, mon.id, "tm24"), "thunderbolt");
    assert.equal(p.items.tm24, 1);
  }
  assert.deepEqual(machineMoves(p, p.party[2], new Set()), []);
  assert.throws(() => teachTM(p, "wrong", "tm24"), /can't learn/);
});

test("old stacks and previously used TMs become permanent unlocks without payment", () => {
  const p = trainer();
  p.items = { tm24: 12, tm06: 0, potion: 9 };
  p.itemUsage = { tm06: 2, potion: 3 };
  ensureItems(p);
  assert.deepEqual(p.items, { tm24: 1, tm06: 1, potion: 9 });
  assert.equal(martRemaining(p, "tm06"), 0);
  assert.equal(p.money, 100000);
});

test("gift and banked hunt rewards never award extra copies", () => {
  const p = trainer();
  assert.deepEqual(grantRewards(p, { items: { tm24: 4 } }).items, { tm24: 1 });
  assert.equal(grantRewards(p, { items: { tm24: 2 } }).items, undefined);
  openHuntBank(p, "hunt");
  bankHuntResources(p, "hunt", () => grantRewards(p, { items: { tm06: 4 } }));
  assert.equal(p.items.tm06, undefined);
  assert.equal(p.huntRewardBank.items.tm06, 1);
  buyItem(p, "tm06");
  creditHuntBank(p, "hunt", { moneyCap: 999999, stackMax: 99, addTrainerXP() {} });
  assert.equal(p.items.tm06, 1);
});

test("a TM purchase immediately enables compatible moves in builds and the normal move picker", () => {
  const p = trainer();
  const [pikachu, boxed, magikarp] = p.party;
  const setup = { name: "Zap", moves: ["thunderbolt"], item: null };
  assert.throws(() => manageMoves(p, { id: pikachu.id, move:"thunderbolt" }), /available move/);
  assert.throws(() => saveBuild(p, { ...setup, pokemonId: pikachu.id }), /currently available/);
  buyItem(p, "tm24");
  // Buying, recommending and saving a build never changes any active moves.
  const before = structuredClone(p.party);
  for (const pokemon of [pikachu, boxed]) {
    assert.ok(buildMovePool(pokemon, p).includes("thunderbolt"));
    const draft = parseBuildReply(JSON.stringify(setup), p, pokemon);
    assert.deepEqual(saveBuild(p, draft).moves, ["thunderbolt"]);
  }
  assert.deepEqual(p.party, before);
  assert.ok(!buildMovePool(magikarp, p).includes("thunderbolt"));
  assert.throws(() => manageMoves(p, { id: magikarp.id, move:"thunderbolt" }), /available move/);
  for (const pokemon of [pikachu, boxed]) {
    manageMoves(p, { id: pokemon.id, move:"thunderbolt" });
    assert.ok(pokemon.moveIds.includes("thunderbolt"));
    assert.equal(p.items.tm24, 1);
  }
});
