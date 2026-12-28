import test from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { GUEST_KEY, createGuestClient } from "../src/guest.js";
import { ITEMS, PROJECTS, donateResearch, ensureItems, projectsFor, projectReady } from "../shared/items.js";
import { MART, MART_ORDER_POLICY, buyItem, buyRestock, martLock, martMovedToOrders, martView, ownedCount, restockStock } from "../shared/mart.js";
import { trainerThreshold } from "../shared/trainer-progress.js";
import { regionBadges } from "../shared/region-progress.js";
import { catalog } from "../shared/game-data.js";
import { itemAvailable } from "../shared/region-content.js";
import { STACK_MAX } from "../shared/stack.js";
import { SPECIAL_ORDER_CATALOG, specialOrdersView, buySpecialOrder } from "../shared/special-orders.js";
import { setup } from "./test-support/hoenn-journey.js";

const PERMIT = "specialorderpermit";
const now = +new Date("2026-12-14T17:00:00Z");
const midnight = +new Date("2026-12-15T06:00:00Z");
const fixture = (patch = {}) => ({
  tickets: 5, money: 1234, research: 10100, mart: { bought: { "potion:2026-12-18": 1 } },
  pokedex: { caught: [] }, items: {}, regionsOpen: ["johto", "hoenn", "sinnoh"],
  trainerBattles: { rival: { done: ["champion"] } }, oak: { projects: {} }, ...patch,
});
const funded = (patch = {}) => fixture({ oak: { projects: { [PERMIT]: 10000 } }, ...patch });
const quote = (view, at = 0) => ({ ...view.offers[at], day: view.day, catalogVersion: view.catalogVersion });

test("the one-time permit requires a League win and 10000 RP; older servers don't advertise it", () => {
  const p = fixture({ trainerBattles: { rival: { done: [] } } });
  assert.equal(projectsFor(p).some(g => g.id === PERMIT), false);
  assert.equal(projectsFor({ ...p, specialOrdersVersion: 1 }).some(g => g.id === PERMIT), true);
  assert.throws(() => donateResearch(p, { id: PERMIT, amount: "max" }), /not open/);
  p.trainerBattles.rival.done.push("champion");
  p.research = 800;
  for (const amount of [50, 100, 250]) assert.equal(donateResearch(p, { id: PERMIT, amount }), amount);
  assert.equal(p.oak.projects[PERMIT], 400);
  assert.equal(donateResearch(p, { id: PERMIT, amount: "max" }), 400);
  assert.equal(p.oak.projects[PERMIT], 800);
  assert.equal(p.research, 0);
  assert.equal(projectReady(p, PERMIT), false);
  assert.equal(specialOrdersView(p, now), null);
  assert.throws(() => donateResearch(p, { id: PERMIT, amount: "max" }), /Not enough research/);
  p.research = 9300;
  assert.equal(donateResearch(p, { id: PERMIT, amount: "max" }), 9200);
  assert.equal(p.research, 100);
  assert.equal(projectReady(p, PERMIT), true);
  assert.throws(() => donateResearch(p, { id: PERMIT, amount: "max" }), /fully funded/);
});

test("daily bundles have valid items with a fallback in regions without Sinnoh stock", () => {
  const p = funded();
  assert.deepEqual(specialOrdersView(p, now).offers.map(o => [o.item, o.quantity, o.tickets]), [
    ["torkoalcoal", 3, 1], ["superrepel", 10, 1], ["duskball", 50, 2],
  ]);
  for (const regionsOpen of [[], ["johto"], ["hoenn"], ["sinnoh"]]) {
    p.regionsOpen = regionsOpen;
    const lineups = new Set();
    for (let delta = 0; delta < 7; delta++) {
      const offers = specialOrdersView(p, now + delta * 86400000).offers;
      assert.equal(offers.length, 3);
      assert.ok(offers.every(o => ITEMS[o.item] && itemAvailable(p, o.item)));
      lineups.add(offers.map(o => o.item).join(","));
    }
    assert.equal(lineups.size, 7);
  }
  p.regionsOpen = [];
  const original = specialOrdersView(p, now);
  assert.equal(original.offers[2].item, "repeatball");
  buySpecialOrder(p, quote(original, 2), now);
  p.regionsOpen = ["sinnoh"];
  assert.equal(specialOrdersView(p, now).offers[2].item, "duskball");
  assert.equal(specialOrdersView(p, now).offers[2].remaining, 0);
});

test("the 46-bundle catalog offers a stable random daily mix with at most one Rare", () => {
  assert.deepEqual(Object.values(SPECIAL_ORDER_CATALOG).map(tier => tier.length), [12, 23, 11]);
  const forbidden = new Set(["master", "masterball", "souldew", "heartscale", "bottlecap", "goldbottlecap", "ticket"]);
  for (const [tier, packs] of Object.entries(SPECIAL_ORDER_CATALOG)) {
    for (const pack of packs) {
      assert.ok(pack.items.every(item => ITEMS[item] && !forbidden.has(item)));
      for (const item of pack.items) if (item.endsWith("ball")) { assert.equal(tier, "uncommon"); assert.equal(pack.quantity, 50); assert.equal(pack.tickets, 2); }
      assert.ok((tier === "common" ? [1] : tier === "uncommon" ? [2] : [4]).includes(pack.tickets));
    }
  }
  const p = funded();
  for (const regionsOpen of [[], ["johto"], ["hoenn"], ["sinnoh"], ["johto", "hoenn", "sinnoh"]]) {
    p.regionsOpen = regionsOpen;
    const unique = new Set();
    const mixes = new Set();
    const rareGaps = new Set();
    let previousRare = null, rareDays = 0;
    for (let i = 0; i < 365; i++) {
      const at = now + i * 86400000;
      const offers = specialOrdersView(p, at).offers;
      const rare = offers.filter(x => x.rarity === "rare").length;
      assert.ok(rare <= 1);
      assert.equal(offers.length, 3);
      assert.deepEqual(offers, specialOrdersView(structuredClone(p), at + 1800000).offers);
      mixes.add(offers.map(x => x.rarity).sort().join(","));
      assert.equal(new Set(offers.map(x => x.item)).size, 3);
      assert.ok(offers.every(x => itemAvailable(p, x.item) && !forbidden.has(x.item)));
      for (const x of offers) unique.add([x.item, x.quantity, x.tickets].join(":"));
      if (rare) {
        rareDays++;
        if (previousRare !== null) rareGaps.add(i - previousRare);
        previousRare = i;
      }
    }
    assert.ok(unique.size >= 25);
    assert.equal(mixes.size, 7);
    assert.ok(rareDays > 40 && rareDays < 100, `Rare days: ${rareDays}`);
    assert.ok(rareGaps.size > 5);
  }
  const normal = specialOrdersView(p, now);
  const rareAt = Date.parse("2026-12-09T15:00:00Z");
  const rareDay = specialOrdersView(p, rareAt);
  assert.equal(rareDay.offers.find(x => x.rarity === "rare").item, "rarecandy");
  assert.throws(() => buySpecialOrder(p, { ...quote(normal, 1), item: "rarecandy" }, now), /offer changed/);
  const early = funded({ regionsOpen: [], tickets: 3 });
  assert.throws(() => buySpecialOrder(early, quote(rareDay, 1), rareAt), /Need 4 tickets/);
});

test("all eight finite goods leave ordinary Buy and bulk Restock; tickets leave the shop entirely", () => {
  const migrated = ["centervoucher", "luckyegg", "amuletcoin", "leftovers", "choiceband", "maxelixir", "sacredash", "destinyknot"];
  assert.deepEqual(Object.keys(MART).filter(martMovedToOrders), migrated);
  assert.deepEqual(Object.values(SPECIAL_ORDER_CATALOG).flat().filter(x => x.items.some(martMovedToOrders)).map(x => x.items[0]).sort(), migrated.slice().sort());
  const p = funded({
    trainer: { xp: trainerThreshold(100) },
    badges: ["kanto", "johto", "hoenn", "sinnoh"].flatMap(region => regionBadges(region).map(b => b.id)),
    pokedex: { caught: Object.keys(catalog.pokemon) },
    party: [{ id: "postgame", species: "Pikachu", level: 100 }],
    oak: { projects: Object.fromEntries(PROJECTS.map(g => [g.id, g.cost])) },
    money: 100000, martOrderPolicy: MART_ORDER_POLICY,
  });
  ensureItems(p);
  p.tickets = 5;
  const legacyView = martView(p, now, 0).flatMap(x => x.items).map(x => x.id);
  const view = martView(p, now).flatMap(x => x.items).map(x => x.id);
  const before = structuredClone(p);
  const legacyPotion = restockStock(p, "potion", now, 0);
  for (const id of [...migrated, "ticket"]) {
    assert.ok(legacyView.includes(id));
    assert.ok(!view.includes(id));
    assert.match(martLock(p, id), /Special Orders|earned, not sold/);
    assert.throws(() => buyItem(p, id, 1, now, MART_ORDER_POLICY), /Special Orders|earned, not sold/);
    assert.equal(restockStock(p, id, now), null);
    assert.throws(() => buyRestock(p, [{ ...legacyPotion, quantity: 1 }, { id, quantity: 1 }], legacyPotion.price, now, MART_ORDER_POLICY), /Special Orders|earned, not sold/);
    assert.deepEqual(p, before);
  }
  assert.ok(view.includes("potion"));
  assert.ok(view.includes("tm01")); // reusable first-time unlocks were not limited-period stock
  buyItem(p, "ticket", 1, now, 0);
  assert.equal(p.tickets, before.tickets + 1);
  buyItem(p, "leftovers", 1, now, 0);
  assert.equal(p.items.leftovers, 1);
  buyRestock(p, [{ ...legacyPotion, quantity: 1 }], legacyPotion.price, now, MART_ORDER_POLICY);
  assert.equal(p.items.potion, 1);
  const adopted = { ...structuredClone(p), retiredItemsVersion: 1 };
  assert.throws(() => buyItem(adopted, "ticket", 1, now), /earned, not sold/);
  assert.throws(() => buyRestock(adopted, [{ id: "maxelixir", quantity: 1 }], 9000, now), /Special Orders/);

  // Across several calendar years every permitted migration is reachable; none
  // appear when funded only for the permit, and no can be forged on those dates.
  const available = new Set();
  const locked = funded({ martOrderPolicy: MART_ORDER_POLICY });
  for (let i = 0; i < 1200; i++) {
    const at = now + i * 86400000;
    const view = specialOrdersView(p, at);
    for (const offer of view.offers.filter(x => martMovedToOrders(x.item))) {
      available.add(offer.item);
      assert.equal(offer.rarity, offer.item === "centervoucher" ? "common" : offer.item === "amuletcoin" ? "uncommon" : "rare");
      assert.ok(offer.quantity >= MART[offer.item].limit);
      assert.ok(!specialOrdersView(locked, at).offers.some(x => martMovedToOrders(x.item)));
      assert.throws(() => buySpecialOrder(locked, { ...offer, day: view.day, catalogVersion: view.catalogVersion }, at), /offer changed/);
    }
  }
  assert.deepEqual([...available].sort(), [...migrated].sort());
});

test("validation is atomic, does not alter regular stock or money, and does not accept a stale day", () => {
  const p = funded({ items: { torkoalcoal: STACK_MAX } });
  let v = specialOrdersView(p, now);
  assert.equal(v.resetsAt, midnight);
  let before = structuredClone(p);
  assert.throws(() => buySpecialOrder(p, { ...quote(v), item: "master" }, now), /offer changed/);
  assert.throws(() => buySpecialOrder(p, quote(v), midnight), /rotated/);
  assert.throws(() => buySpecialOrder(fixture(), quote(v), now), /Special Order Permit/);
  assert.deepEqual(p, before);
  p.items.torkoalcoal = 0;
  p.tickets = 1;
  before = structuredClone(p);
  assert.throws(() => buySpecialOrder(p, quote(v, 2), now), /Need 2 tickets/);
  assert.deepEqual(p, before);
  assert.throws(() => buySpecialOrder(p, { ...quote(v), tickets: 0, quantity: 999 }, now), /offer changed/);
  assert.deepEqual(p, before);
  assert.throws(() => buySpecialOrder(p, {...quote(v), catalogVersion: 1}, now), /offer changed/);
  assert.deepEqual(p, before);
  assert.deepEqual(buySpecialOrder(p, quote(v), now), { id: "torkoalcoal", quantity: 3 });
  assert.equal(p.tickets, 0);
  assert.equal(p.items.torkoalcoal, 3);
  assert.equal(p.money, 1234);
  assert.deepEqual(p.mart, before.mart);
  assert.throws(() => buySpecialOrder(p, quote(v), now), /Ordered today/);
  assert.equal(specialOrdersView(p, midnight - 1).offers[0].remaining, 0);
  assert.equal(specialOrdersView(p, midnight).offers[0].remaining, 1);
  assert.equal(specialOrdersView(p, midnight).offers[0].item, "quickball");
  p.tickets = 2;
  v = specialOrdersView(p, midnight);
  buySpecialOrder(p, quote(v), midnight);
  assert.deepEqual(p.specialOrders, { day: "2026-12-15", claimed: ["supply"] });
});

test("the daily shop crosses spring and fall DST at Central midnight, not UTC midnight", () => {
  const p = funded();
  for (const [startIso, nextIso, startDay, nextDay, hours] of [
    ["2026-03-08T06:00:00Z", "2026-03-09T05:00:00Z", "2026-03-08", "2026-03-09", 23],
    ["2026-11-01T05:00:00Z", "2026-11-02T06:00:00Z", "2026-11-01", "2026-11-02", 25],
  ]) {
    const start = Date.parse(startIso), next = Date.parse(nextIso);
    const first = specialOrdersView(p, start), tomorrow = specialOrdersView(p, next);
    assert.equal(first.day, startDay);
    assert.equal(first.resetsAt, next);
    assert.equal(first.resetsAt - start, hours * 3600000);
    assert.deepEqual(specialOrdersView(p, next - 1), first);
    assert.equal(tomorrow.day, nextDay);
    assert.notDeepEqual(tomorrow.offers.map(x => x.item), first.offers.map(x => x.item));
    assert.throws(() => buySpecialOrder(p, quote(first), next), /rotated/);
  }
});

test("Guest orders and remaining stock survive reopening the save", () => {
  const { store } = setup();
  const data = JSON.parse(store.getItem(GUEST_KEY));
  Object.assign(data.player, { research: 10100, tickets: 5 });
  store.setItem(GUEST_KEY, JSON.stringify(data));
  let client = createGuestClient(store);
  const p = client.api("me");
  assert.equal(p.specialOrdersVersion, 2);
  assert.equal(p.martOrderPolicy, MART_ORDER_POLICY);
  assert.throws(() => client.api("mart/buy", { item: "ticket", quantity: 1, martPolicy: MART_ORDER_POLICY }), /earned, not sold/);
  assert.throws(() => client.api("mart/restock", { lines: [{ id: "centervoucher", quantity: 1 }], total: 3000, martPolicy: MART_ORDER_POLICY }), /Special Orders/);
  assert.throws(() => client.api("mart/buy", { item: "ticket", quantity: 1 }), /earned, not sold/);
  client.api("lab/donate", { id: PERMIT, amount: 250 });
  client = createGuestClient(store);
  const partial = client.api("me");
  assert.equal(partial.oak.projects[PERMIT], 250);
  assert.equal(partial.research, 9850);
  assert.equal(specialOrdersView(partial), null);
  client.api("lab/donate", { id: PERMIT, amount: "max" });
  const beforeOrder = client.api("me");
  const v = specialOrdersView(beforeOrder);
  const bought = client.api("mart/special-order", quote(v));
  assert.equal(bought.tickets, beforeOrder.tickets - v.offers[0].tickets);
  assert.equal(ownedCount(bought, v.offers[0].item), v.offers[0].quantity + ownedCount(p, v.offers[0].item));
  client = createGuestClient(store);
  assert.equal(specialOrdersView(client.api("me")).offers[0].remaining, 0);
  assert.throws(() => client.api("mart/special-order", quote(v)), /Ordered today/);
});

test("signed-in Special Orders reject a pre-League permit and parallel duplicate purchase", async t => {
  const dir = await mkdtemp(join(tmpdir(), "rivals-special-order-test-"));
  const child = spawn(process.execPath, ["server/index.js"], {
    env: { ...process.env, NODE_ENV: "test", PORT: "0", RIVALS_HOST: "127.0.0.1", RIVALS_DATA_DIR: dir, RIVALS_TEST_REGISTRATION: "1", RIVALS_TRUSTED_PROXY_IPS: "" },
    stdio: ["ignore", "pipe", "pipe"],
  });
  t.after(async () => {
    if (child.exitCode === null && child.signalCode === null) { child.kill(); await once(child, "exit"); }
    await rm(dir, { recursive: true, force: true });
  });
  const port = await new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(Error("Startup timed out")), 15000);
    child.once("error", reject);
    child.once("exit", code => { clearTimeout(timer); reject(Error(`Exited ${code}`)); });
    child.stdout.on("data", data => {
      const match = String(data).match(/127\.0\.0\.1:(\d+)/);
      if (match) { clearTimeout(timer); resolve(match[1]); }
    });
  });
  let token;
  const call = async (route, body) => {
    const res = await fetch(`http://127.0.0.1:${port}/api/${route}`, {
      method: body ? "POST" : "GET",
      headers: { "Content-Type": "application/json", ...(token ? { Authorization: `Bearer ${token}` } : {}) },
      body: body ? JSON.stringify(body) : undefined,
    });
    return [res.status, await res.json()];
  };
  const [, health] = await call("health");
  assert.equal(health.specialOrders, 2);
  assert.equal(health.martOrderPolicy, MART_ORDER_POLICY);
  const [status, auth] = await call("auth", { name: "OrdersQA", email: "orders@example.test", password: "testing-password-123", register: true });
  assert.equal(status, 200);
  token = auth.token;
  assert.equal((await call("lab/donate", { id: PERMIT, amount: "max" }))[0], 400);
  const db = new DatabaseSync(join(dir, "game.sqlite"));
  try {
    const save = JSON.parse(db.prepare("SELECT data FROM users WHERE name=?").get("OrdersQA").data);
    save.trainerBattles = { rival: { done: ["champion"] } };
    save.research = 10100;
    save.tickets = 5;
    save.money = 10000;
    db.prepare("UPDATE users SET data=? WHERE name=?").run(JSON.stringify(save), "OrdersQA");
  } finally { db.close(); }
  for (const item of ["ticket", "leftovers", "centervoucher"]) {
    const [response, result] = await call("mart/buy", { item, quantity: 1, martPolicy: MART_ORDER_POLICY });
    assert.equal(response, 400);
    assert.match(result.error, /Special Orders|earned, not sold/);
  }
  const [restockStatus, restockError] = await call("mart/restock", { lines: [{ id: "centervoucher", quantity: 1 }], total: 3000, martPolicy: MART_ORDER_POLICY });
  assert.equal(restockStatus, 400);
  assert.match(restockError.error, /Special Orders/);
  const [legacyStatus, legacyPurchase] = await call("mart/buy", { item: "ticket", quantity: 1 });
  assert.equal(legacyStatus, 200, JSON.stringify(legacyPurchase));
  assert.equal(legacyPurchase.tickets, 6);
  const [partialStatus, partial] = await call("lab/donate", { id: PERMIT, amount: 250 });
  assert.equal(partialStatus, 200, JSON.stringify(partial));
  assert.equal(partial.oak.projects[PERMIT], 250);
  assert.equal(partial.research, 9850);
  const [, persisted] = await call("me");
  assert.equal(persisted.oak.projects[PERMIT], 250);
  assert.equal(specialOrdersView(persisted), null);
  assert.equal((await call("mart/special-order", quote(specialOrdersView(funded()))))[0], 400);
  const [permitStatus, p] = await call("lab/donate", { id: PERMIT, amount: "max" });
  assert.equal(permitStatus, 200, JSON.stringify(p));
  assert.equal(p.oak.projects[PERMIT], 10000);
  assert.equal(p.research, 100);
  const offer = quote(specialOrdersView(p));
  const results = await Promise.all([call("mart/special-order", offer), call("mart/special-order", offer)]);
  assert.deepEqual(results.map(([status]) => status).sort((a,b) => a-b), [200, 400]);
  const [, after] = await call("me");
  assert.equal(after.tickets, p.tickets - offer.tickets);
  assert.equal(ownedCount(after, offer.item), offer.quantity + ownedCount(p, offer.item));
  assert.equal(after.money, p.money);
  assert.equal(after.specialOrdersVersion, 2);
  assert.equal(specialOrdersView(after).offers[0].remaining, 0);
});


test("a bulk specialty order grants exactly fifty balls for two tickets; stale quotes never charge", () => {
  const p = funded({tickets: 2,items: {duskball: 200}});
  const view = specialOrdersView(p, now);
  const q = quote(view, 2);
  assert.deepEqual([q.item,q.quantity,q.tickets,q.rarity], ["duskball",50,2,"uncommon"]);
  const legacy = quote(specialOrdersView(p, now, 1), 2);
  assert.equal(legacy.quantity, 3);
  const before = structuredClone(p);
  for (const wrong of [{...q,catalogVersion:1}, {...q,catalogVersion:undefined}, {...q,quantity:49}, {...q,tickets:1}]) {
    assert.throws(()=>buySpecialOrder(p,wrong,now), /Update Rivals|offer changed/);
    assert.deepEqual(p,before);
  }
  buySpecialOrder(p,q,now);
  assert.equal(p.tickets,0);
  assert.equal(p.items.duskball,250);
  assert.throws(()=>buySpecialOrder(p,q,now),/Ordered today/);
});


test("Beta catalog v2 and released Main/desktop legacy catalog v1 share claims without silently changing prices", () => {
  const oldPlayer = funded({ tickets: 10, items: {duskball: 200} });
  const old = specialOrdersView(oldPlayer, now, 1);
  const legacy = quote(old, 2);
  const fresh = quote(specialOrdersView(oldPlayer, now), 2);
  assert.deepEqual([legacy.item, legacy.quantity, legacy.tickets], ["duskball", 3, 2]);
  assert.deepEqual([fresh.item, fresh.quantity, fresh.tickets], ["duskball", 50, 2]);
  buySpecialOrder(oldPlayer, {id:legacy.id,day:legacy.day,item:legacy.item}, now);
  assert.equal(oldPlayer.items.duskball,203);
  assert.equal(oldPlayer.tickets,8);
  assert.throws(()=>buySpecialOrder(oldPlayer,fresh,now),/Ordered today/);
  const betaPlayer=funded({tickets:10,items:{duskball:200}});
  buySpecialOrder(betaPlayer,fresh,now);
  assert.equal(betaPlayer.items.duskball,250);
  assert.throws(()=>buySpecialOrder(betaPlayer,{id:legacy.id,day:legacy.day,item:legacy.item},now),/Ordered today/);
});

test("special order fills a near-cap stack at fixed quoted price; fully capped orders also charge",()=>{
 const p=funded({items:{torkoalcoal:STACK_MAX-1}});
 const v=specialOrdersView(p,now);assert.equal(v.offers[0].deliveryQuantity,1);assert.equal(v.offers[0].reason,null);
 const tickets=p.tickets;
 assert.deepEqual(buySpecialOrder(p,quote(v),now),{id:"torkoalcoal",quantity:1});assert.equal(p.items.torkoalcoal,STACK_MAX);assert.equal(p.tickets,tickets-v.offers[0].tickets);
 const full=funded({items:{torkoalcoal:STACK_MAX}}),fv=specialOrdersView(full,now),before=structuredClone(full);
 assert.equal(fv.offers[0].deliveryQuantity,0);assert.deepEqual(buySpecialOrder(full,quote(fv),now),{id:"torkoalcoal",quantity:0});assert.equal(full.tickets,before.tickets-fv.offers[0].tickets);assert.equal(full.items.torkoalcoal,STACK_MAX);
 // Special balls reserved by both sessions must count against stack capacity.
 const q=funded({items:{quickball:950},idleExpedition:{specialBalls:{quickball:20}},idleSecond:{specialBalls:{quickball:25}}});
 const next=specialOrdersView(q,midnight),i=next.offers.findIndex(o=>o.item==="quickball");
 assert.ok(i>=0);assert.equal(next.offers[i].deliveryQuantity,4);buySpecialOrder(q,quote(next,i),midnight);assert.equal(q.items.quickball,954);
});
