import { test } from "node:test";
import assert from "node:assert/strict";
import { awardBattleXp } from "../shared/wild-result.js";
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

test("EXP Share is always on: benched active-team members earn half, boxed Pokémon none", () => {
  const { p, a, b, c } = team();
  const amount = awardBattleXp(p, { species: "Rattata", level: 5 }, [a.id]);
  assert.ok(amount > 1);
  assert.equal(a.xp, amount);
  assert.equal(b.xp, Math.floor(amount / 2));
  assert.equal(c.xp, 0);
});

test("participants still split the cartridge amount and also leave the share intact", () => {
  const { p, a, b } = team();
  const amount = awardBattleXp(p, { species: "Rattata", level: 5 }, [a.id, b.id]);
  assert.equal(a.xp, amount);
  assert.equal(b.xp, amount);
});
