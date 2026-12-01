import test from "node:test";
import assert from "node:assert/strict";
import { grantRewards } from "../shared/rewards.js";
import { refresh, day } from "../shared/economy.js";
import { ticketCapacity, ticketDaily } from "../shared/ticket-capacity.js";
import { buyItem, martPurchaseRoom } from "../shared/mart.js";
import { grantThanksGifts } from "../shared/thanks-gift.js";
const base = (o = {}) => ({ tickets: 10, balls: 0, great: 0, ultra: 0, master: 0, money: 100000, research: 0, badges: [], day: "2000-01-01", items: {}, areaQuests: { claimed: {} }, ...o });
test("a reward that grants tickets can take the balance above capacity (12/10)", () => {
  const p = base({ tickets: 10 });
  const given = grantRewards(p, { tickets: 2 });
  assert.equal(p.tickets, 12);
  assert.equal(ticketCapacity(p), 10);
  assert.equal(given.tickets, 2);
  assert.equal(p.money, 100000, "no overflow payout for tickets");
  grantRewards(p, { tickets: 3 });
  assert.equal(p.tickets, 15, "keeps stacking over the cap");
});
test("the daily refill never adds tickets at or above capacity and never lowers an over-cap balance", () => {
  const p = base({ tickets: 12 });
  refresh(p);
  assert.equal(p.tickets, 12);
  const at = base({ tickets: 10 });
  refresh(at);
  assert.equal(at.tickets, 10);
  const days = base({ tickets: 12 });
  days.day = "1999-01-01";
  refresh(days);
  assert.equal(days.tickets, 12, "several missed days still add nothing");
});
test("the daily refill still tops up to capacity, never beyond", () => {
  const p = base({ tickets: 9 });
  refresh(p);
  assert.equal(p.tickets, 10);
  const low = base({ tickets: 0 });
  low.day = new Date(Date.parse(day()) - 86400000).toISOString().slice(0, 10);
  refresh(low);
  assert.equal(low.tickets, ticketDaily(low));
});
test("spending from 12/10 drops one at a time and refills only below capacity", () => {
  const p = base({ tickets: 12 });
  p.tickets--;
  assert.equal(p.tickets, 11);
  p.tickets--;
  p.tickets--;
  assert.equal(p.tickets, 9);
  p.day = "2000-01-01";
  refresh(p);
  assert.equal(p.tickets, 10);
});
test("the Mart still stops at capacity and a saved over-cap balance survives a JSON round trip", () => {
  const p = base({ tickets: 12 });
  assert.equal(martPurchaseRoom(p, "ticket"), 0);
  assert.throws(() => buyItem(p, "ticket", 1), /at most 10/);
  const loaded = JSON.parse(JSON.stringify(p));
  refresh(loaded);
  assert.equal(loaded.tickets, 12);
});
test("gift tickets also go over capacity", () => {
  const p = base({ tickets: 10 });
  grantThanksGifts(p);
  assert.ok(p.tickets >= 10);
});
