import test from "node:test";
import assert from "node:assert/strict";
import { THANKS_GIFTS, grantThanksGifts, pendingThanks, markThanksSeen } from "../shared/thanks-gift.js";
import { EV_BERRIES } from "../shared/ev-berries.js";
import { createGuestClient } from "../src/guest.js";
import { incubateEgg, ensureEggs } from "../shared/eggs.js";

const player = (extra = {}) => ({ name: "T", items: {}, tickets: 4, research: 10, ...extra });

test("the Thanks for playing gift is 2 of each EV berry, 5 tickets and 1,000 research points, once", () => {
  const [gift] = THANKS_GIFTS;
  assert.deepEqual(Object.keys(gift.items).sort(), Object.keys(EV_BERRIES).sort());
  assert.ok(Object.values(gift.items).every((n) => n === 2));
  const p = player({ items: { pomegberry: 1 } });
  assert.equal(grantThanksGifts(p, 1000), true);
  assert.equal(p.items.pomegberry, 3);
  for (const id of Object.keys(EV_BERRIES).filter((id) => id !== "pomegberry")) assert.equal(p.items[id], 2);
  assert.equal(p.tickets, 18); // 4 + 5 (Thanks) + 6 (Battle Tower runs) + 3 (Thanksgiving)
  assert.equal(p.research, 1010);
  assert.equal(pendingThanks(p).id, gift.id);
  assert.equal(grantThanksGifts(p, 2000), false); // never twice
  assert.equal(p.tickets, 18);
  markThanksSeen(p, gift.id);
  assert.equal(pendingThanks(p).id, "tower-passes-2026-11");
  markThanksSeen(p, "tower-passes-2026-11");
  assert.equal(pendingThanks(p).id, "thanksgiving-2026");
  markThanksSeen(p, "thanksgiving-2026");
  assert.equal(pendingThanks(p), null);
  assert.throws(() => markThanksSeen(p, "nope"), /Unknown/);
});
test("the tickets may go above capacity and the daily refill keeps them", async () => {
  const { refresh } = await import("../shared/economy.js");
  const p = player({ tickets: 10, day: new Date(Date.now() - 86400000).toISOString().slice(0, 10) });
  grantThanksGifts(p);
  refresh(p);
  assert.ok(p.tickets >= 24);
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
  c.api("thanks/seen", { id: THANKS_GIFTS[1].id });
  const seen = c.api("thanks/seen", { id: THANKS_GIFTS[2].id });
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
test("the Thanksgiving gift: two one-minute eggs, 20,000 Pokédollars, 3 tickets and a Master Ball", () => {
  const p = player({ money: 100, party: [], teamIds: [], pokedex: { seen: [], caught: [] }, thanksGifts: { "thanks-2026-11": { seen: true }, "tower-passes-2026-11": { seen: true } } });
  grantThanksGifts(p, 1000);
  assert.equal(p.money, 20100);
  assert.equal(p.tickets, 7);
  assert.equal(p.master, 1);
  const [special, legendary] = p.eggs.list;
  assert.equal(p.eggs.list.length, 2);
  assert.equal(special.special, true);
  assert.equal(special.needMs, 60_000);
  assert.ok(!special.guaranteedShiny);
  assert.equal(legendary.tier, "legendary");
  assert.equal(legendary.needMs, 60_000);
  assert.equal(legendary.guaranteedShiny, true);
  assert.equal(p.eggs.specialDiscoveries.length, 0); // the gift popup announces it
  assert.equal(grantThanksGifts(p, 2000), false);
  assert.equal(p.eggs.list.length, 2);
  // A minute in incubators hatches both; the Legendary Egg's Pokémon is shiny.
  incubateEgg(p, special.id, 5000);
  p.eggs.list.find((e) => e.id === legendary.id).since = 5000;
  p.eggs.list.find((e) => e.id === legendary.id).slot = 1;
  ensureEggs(p, 5000 + 59_000);
  assert.equal(p.eggs.list.length, 2);
  ensureEggs(p, 5000 + 60_000);
  assert.equal(p.eggs.list.length, 0);
  assert.equal(p.party.find((c) => c.eggTier === "legendary").shiny, true);
});
