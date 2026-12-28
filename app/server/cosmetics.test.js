import test from "node:test";
import assert from "node:assert/strict";
import { buyCosmetic, equipCosmetic, ensureCosmetics, equippedCosmetics, COSMETICS, MAX_SEALS } from "../shared/cosmetics.js";

const player = (money = 100000) => ({ name: "T", money });

test("everyone starts with the Classic style and a plain background", () => {
  const p = player();
  const c = ensureCosmetics(p);
  assert.deepEqual(c.owned.styles, ["classic"]);
  assert.equal(c.equipped.style, "classic");
  assert.equal(c.equipped.background, "none");
  assert.deepEqual(c.equipped.seals, []);
  assert.deepEqual(equippedCosmetics({}).seals, [], "a player with no record still reads cleanly");
});
test("buying spends money once, rejects repeats and a lack of money, and puts styles and backgrounds on", () => {
  const p = player(7000);
  buyCosmetic(p, "styles", "crimson");
  assert.equal(p.money, 1000);
  assert.equal(p.cosmetics.equipped.style, "crimson");
  assert.throws(() => buyCosmetic(p, "styles", "crimson"), /already own/);
  assert.throws(() => buyCosmetic(p, "backgrounds", "cave"), /enough money/);
  assert.equal(p.money, 1000, "a failed purchase costs nothing");
  assert.throws(() => buyCosmetic(p, "styles", "nope"), /not for sale/);
  assert.throws(() => buyCosmetic(p, "bogus", "x"), /not for sale/);
});
test("seals: up to three on the card, and only ones you own", () => {
  const p = player(100000);
  for (const id of ["basic", "great", "ultra", "master"]) buyCosmetic(p, "seals", id);
  assert.equal(p.cosmetics.equipped.seals.length, MAX_SEALS, "the fourth bought seal is owned but not stuck on");
  assert.deepEqual(p.cosmetics.owned.seals.sort(), ["basic", "great", "master", "ultra"]);
  equipCosmetic(p, "seals", ["master", "basic"]);
  assert.deepEqual(p.cosmetics.equipped.seals, ["master", "basic"]);
  assert.throws(() => equipCosmetic(p, "seals", ["basic", "great", "ultra", "master"]), /up to 3/);
  assert.throws(() => equipCosmetic(p, "seals", ["netball"]), /do not own/);
  assert.throws(() => equipCosmetic(p, "seals", ["basic", "basic"]), /different/);
  equipCosmetic(p, "seals", []);
  assert.deepEqual(p.cosmetics.equipped.seals, []);
});
test("equipping needs ownership, and switching back to Classic is free", () => {
  const p = player(10000);
  assert.throws(() => equipCosmetic(p, "styles", "gold"), /do not own/);
  buyCosmetic(p, "styles", "ocean");
  equipCosmetic(p, "styles", "classic");
  assert.equal(p.cosmetics.equipped.style, "classic");
  equipCosmetic(p, "styles", "ocean");
  assert.equal(p.cosmetics.equipped.style, "ocean");
});
test("Simulated (test) accounts shop for free like the Poké Mart", () => {
  const p = { name: "S", money: 0, simulated: true };
  buyCosmetic(p, "styles", "gold");
  assert.equal(p.money, 0);
});
test("every cosmetic has a unique id, a name and a price", () => {
  for (const [kind, list] of Object.entries(COSMETICS)) {
    assert.equal(new Set(list.map((c) => c.id)).size, list.length, kind);
    for (const c of list) assert.ok(c.name && Number.isInteger(c.price) && c.price >= 0, `${kind}:${c.id}`);
  }
});
