import test from "node:test";
import assert from "node:assert/strict";
import { battleRoomFixture } from "./test-support/battle-room-fixture.js";
import { ownerOf, saveScreen, takeScreen, marker } from "../src/resume-screen.js";

test("restore is scoped, single use, expires and refuses crash loops", () => {
  const map = new Map();
  globalThis.sessionStorage = {getItem:k=>map.get(k),setItem:(k,v)=>map.set(k,v),removeItem:k=>map.delete(k)};
  try {
    const a = ownerOf({trainerId:"a"},false,"one");
    for (const b of [ownerOf({trainerId:"b"},false,"one"),ownerOf({trainerId:"a"},true,"one"),ownerOf({trainerId:"a"},false,"two")]) {
      saveScreen(a,"items");
      assert.equal(takeScreen(b),null);
    }
    saveScreen(a,"collection","all");
    assert.equal(takeScreen(a).all,true);
    assert.equal(takeScreen(a),null);
    saveScreen(a,"battle",null,"room",Date.now()+10000);
    assert.equal(takeScreen(a),null);
    saveScreen(a,"items");
    map.set("rivals.resume.v1",JSON.stringify({owner:a,page:"items",at:Date.now()-610000}));
    assert.equal(takeScreen(a),null);
    saveScreen(a,"trade");
    assert.equal(takeScreen(a),null);
    for(let i=0;i<50;i++)marker("navigation","trainer-private");
    const rows=JSON.parse(map.get("rivals.transitions.v1"));
    assert.equal(rows.length,24);
    assert.ok(!JSON.stringify(rows).includes("trainer-private"));
  } finally { delete globalThis.sessionStorage; }
});

test("legacy and compact snapshots agree after real mutations",async t=>{
  const f=await battleRoomFixture(fn=>t.after(fn),{seedPlayer(p){p.items.protein=4;p.items.escaperope=2;p.balls=50;p.tickets=7}});
  const full=await f.ok("me",undefined,0);
  assert.equal(full.compactActionsVersion,1);
  assert.ok(full.party[0].referenceData);
  const id=full.party[0].id;
  const state=p=>p.party.map(({referenceData,condition,...c})=>c);
  async function action(path,body) {
    const result=await f.ok(path+"?dex=local-v1",body,0);
    assert.equal(result.party[0].referenceData,undefined);
    const current=await f.ok("me",undefined,0);
    assert.ok(current.party[0].referenceData);
    assert.deepEqual(state(result),state(current));
    assert.deepEqual(result.items,current.items);
    return result;
  }
  const old=await f.ok("pokemon/favorite",{id,favorite:true},0);
  assert.ok(old.party[0].referenceData);
  await action("pokemon/favorite",{id,favorite:false});
  await action("frontier/seasons/seen",{key:full.seasonView?.announcement?.key});
  await action("items/candy",{id,item:"protein",quantity:1});
  const away=await action("idle/start",{region:"forest",method:"land",team:[id],parallel:true,balls:10,great:0,ultra:0});
  await action("idle/recall",{id:away.idleExpedition.id});
});
