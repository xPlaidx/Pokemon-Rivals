import { test } from "node:test";
import assert from "node:assert/strict";
import { awardBattleXp } from "../shared/wild-result.js";
import { speciesData } from "../shared/game-data.js";
import { createGuestClient, GUEST_KEY } from "../src/guest.js";

function team() {
  let raw;
  const store = { getItem: () => raw || null, setItem: (_k, v) => (raw = v) };
  createGuestClient(store).start("Bulbasaur");
  const p = JSON.parse(raw).player;
  p.trainerBattles = { rival: { done: ["champion"] } }; // no level cap
  const a = p.party[0];
  a.level = 50;
  a.xp = 0;
  const b = { ...structuredClone(a), id: "bench", nickname: undefined };
  const c = { ...structuredClone(a), id: "box" };
  p.party.push(b, c);
  p.teamIds = [a.id, b.id]; // c stays in the box
  return { p, a, b, c };
}

const halfFor = (species, level) => {
  const E = Math.floor(((speciesData(species)?.baseExperience ?? 65) * level) / 7);
  return Math.floor(E / 2);
};

test("EXP Share is always on (cartridge split): half among fighters, half among the active team; boxed Pokémon none", () => {
  const { p, a, b, c } = team();
  const amount = awardBattleXp(p, { species: "Rattata", level: 5 }, [a.id]);
  const half = halfFor("Rattata", 5);
  assert.ok(amount > 1);
  assert.equal(a.xp, half + Math.floor(half / 2));
  assert.equal(b.xp, Math.floor(half / 2));
  assert.equal(c.xp, 0);
  assert.equal(amount, a.xp);
});

test("two fighters split the fighters' half and each also takes an equal Exp. Share part", () => {
  const { p, a, b } = team();
  awardBattleXp(p, { species: "Rattata", level: 5 }, [a.id, b.id]);
  const half = halfFor("Rattata", 5);
  assert.equal(a.xp, Math.floor(half / 2) + Math.floor(half / 2));
  assert.equal(b.xp, a.xp);
});
