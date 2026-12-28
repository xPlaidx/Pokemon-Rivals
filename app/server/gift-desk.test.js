import assert from "node:assert/strict";
import { test } from "node:test";
import { DatabaseSync } from "node:sqlite";
import { createGiftDesk, parseGiftDraft } from "./gift-desk.js";
import { STACK_MAX } from "../shared/stack.js";
import { migrateAccounts } from "./accounts.js";
import { eggReceivedNotice } from "../src/egg-notice.js";

function fixture() {
  const db = new DatabaseSync(":memory:");
  migrateAccounts(db);
  let ts = 1_000_000;
  const desk = createGiftDesk(db, { now: () => ts });
  function add(name, extra) {
    const p = { name, trainerId: "id-" + name, currentRegion: "kanto", items: {}, party: [], pokedex: { caught: [], seen: [] }, ...extra };
    db.prepare("INSERT INTO users(name,data) VALUES(?,?)").run(name, JSON.stringify(p));
    return p;
  }
  return { db, desk, add, close: () => db.close(), advance: n => { ts += n; } };
}

test("preview freezes eligible accounts; send is idempotent and shiny eggs arrive exactly once", (t) => {
  const { desk, add, close } = fixture(); t.after(close);
  const existing = add("A");
  const offline = add("B");
  const simulated = add("Fake", { simulated: true });
  const draft = desk.preview({ title: "Lucky day", message: "A gift for you", gift: { kind: "shiny-egg" } });
  assert.equal(draft.recipients, 2);
  assert.equal(desk.deliver(existing), false);
  const late = add("New");
  const sent = desk.send(draft.id);
  assert.deepEqual(desk.send(draft.id), sent);
  assert.equal(desk.deliver(existing), true);
  assert.equal(existing.eggs.list.length, 1);
  assert.equal(existing.eggs.list[0].guaranteedShiny, true);
  assert.equal(existing.giftDeskReceipts[draft.id].message, "A gift for you");
  assert.equal(eggReceivedNotice(existing, "account", { getItem: () => null, setItem() {} }, new Map()), null);
  assert.equal(desk.deliver(offline), true);
  assert.equal(desk.deliver(late), false);
  assert.equal(desk.deliver(simulated), false);
  assert.equal(desk.deliver(existing), false);
  assert.equal(desk.seen(existing, draft.id), true);
  assert.equal(desk.seen(late, draft.id), false);
  assert.equal(existing.giftDeskReceipts[draft.id].seen, true);
  assert.equal(existing.eggs.list.length, 1);
});

test("gift validation, expired previews and full bag behavior", (t) => {
  const { desk, add, close, advance } = fixture(); t.after(close);
  const user = add("Limited", { items: { rarecandy: STACK_MAX } });
  for (const gift of [{ kind: "item", id: "doesnotexist", amount: 1 }, { kind: "item", id: "rarecandy", amount: 100 }, {kind:"item", id:"rarecandy", amount:1.5}]) {
    assert.throws(() => parseGiftDraft({gift}), /valid item/);
  }
  assert.throws(() => desk.send("bad"), /Preview/);
  const data = { message: "Rare Candies!", gift: { kind: "item", id: "rarecandy", amount: 2 } };
  const expired = desk.preview(data);
  advance(900_000);
  assert.throws(() => desk.send(expired.id), /expired/);
  const draft = desk.preview(data);
  desk.send(draft.id);
  assert.equal(desk.deliver(user), false);
  assert.equal(user.items.rarecandy, STACK_MAX);
  user.items.rarecandy = 90;
  assert.equal(desk.deliver(user), true);
  assert.equal(user.items.rarecandy, 92);
  assert.equal(desk.deliver(user), false);
});

test("valid Beta membership expires; Main and unknown accounts are never assumed to be Beta", (t) => {
  const {desk, add, close, advance} = fixture(); t.after(close);
  const beta = add("Test"), main = add("Main");
  add("Unknown");
  assert.equal(desk.reportChannel(main,"main"),true);
  assert.equal(desk.reportChannel(beta,"beta"),false);
  assert.equal(desk.reportChannel(beta,"beta",1_000_040),true);
  const draft={gift:{kind:"money",amount:1}};
  assert.equal(desk.preview({...draft,audience:"beta"}).recipients,1);
  assert.equal(desk.preview({...draft,audience:"main"}).recipients,1);
  advance(41);
  assert.equal(desk.preview({...draft,audience:"beta"}).recipients,0);
});

test("an old Heart Scale campaign pays adopted accounts equivalent Pokédollars", t => {
  const { db, desk, add, close } = fixture(); t.after(close);
  const adopted = add("Adopted", { retiredItemsVersion:1, money:500 });
  const legacy = add("Legacy", { money:500 });
  const payload = { title:"Old gift", gift:{kind:"item",id:"heartscale",amount:2,name:"Heart Scale"} };
  db.prepare("INSERT INTO gift_desk_campaigns(id,payload,prepared,sent) VALUES(?,?,?,?)")
    .run("old-gift", JSON.stringify(payload), 1, 2);
  for (const p of [adopted, legacy])
    db.prepare("INSERT INTO gift_desk_recipients(campaign,trainer) VALUES(?,?)").run("old-gift", p.trainerId);
  assert.equal(desk.deliver(adopted), true);
  assert.equal(adopted.money, 900);
  assert.equal(adopted.items.heartscale, undefined);
  assert.deepEqual(adopted.giftDeskReceipts["old-gift"].gift, {kind:"money",amount:400,name:"Pokédollars"});
  assert.equal(desk.deliver(adopted), false);
  assert.equal(desk.deliver(legacy), true);
  assert.equal(legacy.items.heartscale, 2);
});
