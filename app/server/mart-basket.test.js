import { test } from "node:test";
import assert from "node:assert/strict";
import { setup } from "./test-support/hoenn-journey.js";
import { GUEST_KEY } from "../src/guest.js";
import { checkoutMart } from "../shared/mart-basket.js";
import { MART } from "../shared/mart.js";

const lines = [
  { item: "basic", quantity: 10 },
  { item: "potion", quantity: 2 },
];
const total = lines.reduce((sum, line) => sum + MART[line.item].price * line.quantity, 0);

test("basket checkout uses authoritative prices and per-item bonuses; errors are all-or-nothing", () => {
  const { store } = setup();
  const player = JSON.parse(store.getItem(GUEST_KEY)).player;
  player.money = total - 1;
  // The first line is buyable in isolation, including its Premier Ball bonus. The second fails.
  const before = structuredClone(player);
  assert.throws(() => checkoutMart(player, lines), /enough money/);
  assert.deepEqual(player, before);
  for (const invalid of [
    [],
    [lines[0], lines[0]],
    [{ item: "__proto__", quantity: 1 }],
    [{ item: "basic" }],
    [{ item: "basic", quantity: "2" }],
  ]) {
    assert.throws(() => checkoutMart(player, invalid));
    assert.deepEqual(player, before);
  }
  player.money = total;
  checkoutMart(player, lines.map(line => ({ ...line, price: 0 })));
  assert.equal(player.money, 0);
  assert.equal(player.balls, before.balls + 10);
  assert.equal(player.items.potion, (before.items?.potion || 0) + 2);
  assert.equal(player.items.premierball, (before.items?.premierball || 0) + 1);
});

test("guest basket API commits the whole purchase once and persists neither line on failure", () => {
  const { client } = setup();
  const before = client.api("me");
  assert.ok(before.money >= total);
  assert.throws(() => client.api("mart/checkout", {
    items: [lines[0], { item: "potion", quantity: 1000 }],
  }), /quantity|carry/);
  const unchanged = client.api("me");
  assert.equal(unchanged.money, before.money);
  assert.equal(unchanged.balls, before.balls);
  assert.equal(unchanged.items.potion, before.items.potion);
  assert.equal(unchanged.items.premierball, before.items.premierball);
  const next = client.api("mart/checkout", { items: lines });
  assert.equal(next.money, before.money - total);
  assert.equal(next.balls, before.balls + 10);
  assert.equal(next.items.potion, (before.items.potion || 0) + 2);
  assert.equal(next.items.premierball, (before.items.premierball || 0) + 1);
});
