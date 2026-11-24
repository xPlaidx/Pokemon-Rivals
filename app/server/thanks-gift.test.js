import test from "node:test";
import assert from "node:assert/strict";
import { THANKS_GIFTS, grantThanksGifts, pendingThanks, markThanksSeen } from "../shared/thanks-gift.js";
import { EV_BERRIES } from "../shared/ev-berries.js";
import { createGuestClient } from "../src/guest.js";

const player = (extra = {}) => ({ name: "T", items: {}, tickets: 4, research: 10, ...extra });

test("the Thanks for playing gift is 2 of each EV berry, 5 tickets and 1,000 research points, once", () => {
  const [gift] = THANKS_GIFTS;
  assert.deepEqual(Object.keys(gift.items).sort(), Object.keys(EV_BERRIES).sort());
  assert.ok(Object.values(gift.items).every((n) => n === 2));
  const p = player({ items: { pomegberry: 1 } });
  assert.equal(grantThanksGifts(p, 1000), true);
  assert.equal(p.items.pomegberry, 3);
  for (const id of Object.keys(EV_BERRIES).filter((id) => id !== "pomegberry")) assert.equal(p.items[id], 2);
  assert.equal(p.tickets, 15); // 4 + 5 (Thanks) + 6 (the Battle Tower runs gift)
  assert.equal(p.research, 1010);
  assert.equal(pendingThanks(p).id, gift.id);
  assert.equal(grantThanksGifts(p, 2000), false); // never twice
  assert.equal(p.tickets, 15);
  markThanksSeen(p, gift.id);
  assert.equal(pendingThanks(p).id, "tower-passes-2026-11");
  markThanksSeen(p, "tower-passes-2026-11");
  assert.equal(pendingThanks(p), null);
  assert.throws(() => markThanksSeen(p, "nope"), /Unknown/);
});
test("the tickets may go above capacity and the daily refill keeps them", async () => {
  const { refresh } = await import("../shared/economy.js");
  const p = player({ tickets: 10, day: new Date(Date.now() - 86400000).toISOString().slice(0, 10) });
  grantThanksGifts(p);
  refresh(p);
  assert.ok(p.tickets >= 21);
});
test("simulated test accounts are skipped", () => {
  const p = player({ simulated: true });
  assert.equal(grantThanksGifts(p), false);
  assert.equal(p.thanksGifts, undefined);
});
test("an existing Guest save gets the gift when the app opens, shows it, and marks it seen exactly once", () => {
  let raw;
  const store = { getItem: () => raw || null, setItem: (k, v) => (raw = v) };
  createGuestClient(store).start("Bulbasaur");
  // An older save from before the gift existed has no record of it.
  const old = JSON.parse(raw);
  delete old.player.thanksGifts;
  raw = JSON.stringify(old);
  const c = createGuestClient(store);
  const view = c.start("Bulbasaur");
  assert.equal(pendingThanks(view)?.id, THANKS_GIFTS[0].id);
  const first = c.api("thanks/seen", { id: THANKS_GIFTS[0].id });
  assert.equal(pendingThanks(first)?.id, THANKS_GIFTS[1].id);
  const seen = c.api("thanks/seen", { id: THANKS_GIFTS[1].id });
  assert.equal(pendingThanks(seen), null);
  const saved = JSON.parse(raw).player;
  assert.equal(saved.items.pomegberry, 2);
  assert.equal(saved.thanksGifts[THANKS_GIFTS[0].id].seen, true);
  const again = createGuestClient(store).start("Bulbasaur");
  assert.equal(again.items.pomegberry, 2);
  assert.equal(pendingThanks(again), null);
});
test("a brand-new trainer is not given the gift", () => {
  let raw;
  const store = { getItem: () => raw || null, setItem: (k, v) => (raw = v) };
  const view = createGuestClient(store).start("Bulbasaur");
  assert.equal(pendingThanks(view), null);
  assert.equal(view.items?.pomegberry, undefined);
});
