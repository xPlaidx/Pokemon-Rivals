import test from "node:test";
import assert from "node:assert/strict";
import { retireHeartScales } from "../shared/retired-items.js";
import { MONEY_CAP } from "../shared/money.js";
import { itemAvailable, itemUsable } from "../shared/region-content.js";
import { rollWildHeld, wildHeldTable } from "../shared/wild-held.js";
import { parseGiftDraft } from "./gift-desk.js";
import { setup } from "./test-support/hoenn-journey.js";
import { battleRoomFixture } from "./test-support/battle-room-fixture.js";
import { GUEST_KEY, createGuestClient } from "../src/guest.js";

function legacy(p = {}) {
  return Object.assign(p, {
    money: 700, research: 800, items: { ...p.items, heartscale: 2 },
    oak: { ...p.oak, projects: { ...p.oak?.projects, logistics: 6500 }, bonuses:{...p.oak?.bonuses, logistics: true} },
  });
}

test("adoption liquidates owned scales, preserves project rewards, and does not count snapshot copies", () => {
  const p = legacy({
    party: [{ heldItem:"heartscale" }, { heldItem:"oranberry" }],
    builds: [{ item:"heartscale" }],
    idleExpedition: { team:[{ heldItem:"heartscale" }] },
    encounter: { heldItem:"heartscale" },
  });
  assert.equal(retireHeartScales(p), false);
  assert.equal(p.items.heartscale, 2);
  assert.equal(rollWildHeld("Luvdisc", () => 85, "hoenn", false, p), "heartscale");
  assert.equal(retireHeartScales(p, true), true);
  assert.equal(p.money, 1300);
  assert.equal(p.research, 7300);
  assert.equal(p.oak.projects.logistics, undefined);
  assert.equal(p.oak.bonuses.logistics, true);
  assert.equal(p.items.heartscale, undefined);
  assert.equal(p.party[0].heldItem, null);
  assert.equal(p.party[1].heldItem, "oranberry");
  assert.equal(p.builds[0].item, null);
  assert.equal(p.idleExpedition.team[0].heldItem, null);
  assert.equal(p.encounter.heldItem, null);
  assert.equal(itemAvailable(p, "heartscale"), false);
  assert.equal(itemUsable(p, "heartscale"), false);
  assert.deepEqual(wildHeldTable("Luvdisc", "hoenn", p), []);
  assert.equal(rollWildHeld("Luvdisc", () => 85, "hoenn", true, p), null);
  assert.equal(retireHeartScales(p, true), false);
  assert.equal(p.money, 1300);
  assert.equal(p.research, 7300);
});

test("money-cap overflow is paid later instead of silently lost", () => {
  const p = legacy();
  p.money = MONEY_CAP - 110;
  retireHeartScales(p, true);
  assert.equal(p.money, MONEY_CAP);
  assert.equal(p.retiredHeartScaleCredit, 290);
  assert.equal(retireHeartScales(p), false);
  p.money -= 500;
  assert.equal(retireHeartScales(p), true);
  assert.equal(p.money, MONEY_CAP - 210);
  assert.equal(p.retiredHeartScaleCredit, undefined);
});

test("new gift campaigns cannot receive the retired item", () => {
  assert.throws(() => parseGiftDraft({ gift:{kind:"item",id:"heartscale",amount:2} }), /valid item/);
});

test("local play adopts and saves the retirement once", () => {
  const { store } = setup(), entry = JSON.parse(store.getItem(GUEST_KEY));
  legacy(entry.player);
  store.setItem(GUEST_KEY, JSON.stringify(entry));
  const first = createGuestClient(store).api("me");
  assert.equal(first.retiredItemsVersion, 1);
  assert.equal(first.money, 1100);
  assert.equal(first.research, 7300);
  assert.equal(first.items.heartscale, undefined);
  const reloaded = createGuestClient(store).api("me");
  assert.equal(reloaded.money, 1100);
  assert.equal(reloaded.research, 7300);
});

test("account adoption is explicit and persists across older clients; other accounts are unaffected", async t => {
  const fixture = await battleRoomFixture(fn=>t.after(fn), { seedPlayer:legacy });
  assert.equal((await fixture.ok("health")).retiredItemsVersion, 1);
  const main = await fixture.ok("me", undefined, 0);
  assert.equal(main.retiredItemsVersion, undefined);
  assert.equal(main.items.heartscale, 2);
  assert.equal(main.oak.projects.logistics, 6500);
  const adopted = await fixture.ok("me?retiredItems=1", undefined, 0);
  assert.equal(adopted.retiredItemsVersion, 1);
  assert.equal(adopted.items.heartscale, undefined);
  assert.equal(adopted.oak.projects.logistics, undefined);
  assert.equal(adopted.money, main.money + 400);
  assert.equal(adopted.research, main.research + 6500);
  const reloaded = await fixture.ok("me", undefined, 0);
  assert.equal(reloaded.retiredItemsVersion, 1);
  assert.equal(reloaded.money, adopted.money);
  assert.equal(reloaded.research, adopted.research);
  const other = await fixture.ok("me", undefined, 1);
  assert.equal(other.items.heartscale, 2);
  assert.equal(other.retiredItemsVersion, undefined);
});
