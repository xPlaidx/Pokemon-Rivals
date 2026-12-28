import test from "node:test";
import assert from "node:assert/strict";
import { battleRoomFixture } from "./test-support/battle-room-fixture.js";
import { regionBadges } from "../shared/region-progress.js";
import { trainerThreshold } from "../shared/trainer-progress.js";
import { rodQuestFor } from "../shared/area-quests.js";
import { setup } from "./test-support/hoenn-journey.js";
import { GUEST_KEY } from "../src/guest.js";

const faint = c => { c.cond = { hp:0,maxhp:150,at:Date.now(),pp:{} }; };
const route226 = {region:"sinnoh-route-226",method:"super-rod"};
const route1 = {region:"route-1",method:"land"};
function seedSinnoh(p) {
  Object.assign(p,{currentRegion:"sinnoh",regionsOpen:["johto","hoenn","sinnoh"],
    regionChampions:["kanto","johto","hoenn","sinnoh"],badges:["kanto","johto","hoenn","sinnoh"].flatMap(r=>regionBadges(r).map(b=>b.id)),
    trainer:{xp:trainerThreshold(60),sources:{},areas:[],monLevels:{}},
    areaQuests:{version:2,legacyRods:["old-rod","good-rod","super-rod"],baitCatches:[],catches:[],superCatches:[],claimed:Object.fromEntries(["old-rod","good-rod","super-rod"].map(m=>[rodQuestFor(m,"sinnoh").id,true]))},
    hunt:{encounters:25,sinceShiny:25,shinies:0},huntTarget:"Relicanth",huntChain:{species:"Relicanth",count:10}});
}
test("Route 226: fainted party cannot save a ghost encounter; rescue existing saved Relicanth; active battle not overwritten",async t=>{
  const cleanup=[];
  t.after(async()=>{for(const fn of cleanup.reverse())await fn();});
  const fx=await battleRoomFixture(fn=>cleanup.push(fn),{seedPlayer(p,i){
    if(i===0||i===1) {
      seedSinnoh(p);
      p.party.forEach(faint);
      if(i===1) {
        p.encounter={...p.party[0],id:"saved-relicanth",species:"Relicanth",level:34,cond:undefined,area:route226.region,method:route226.method,shiny:false,expeditionBonusPending:true};
        p.expeditionLocation=route226.region;
      }
    }
    if(i===3)p.teamIds=[p.party[0].id];
    if(i===4)faint(p.party[0]);
  }});
  const baseline=process.env.RIVALS_GHOST_BASELINE==="1";
  const before=await fx.ok("me",undefined,0);
  const failed=await fx.call("expedition",route226,0);
  if(baseline){
    assert.equal(failed.status,500,JSON.stringify(failed));
    const ghost=await fx.ok("me",undefined,0);
    assert.ok(ghost.encounter);
    assert.equal((await fx.call("expedition",route226,0)).status,409);
    return;
  }
  assert.equal(failed.status,400,JSON.stringify(failed));
  assert.match(failed.data.error,/party is fainted/i);
  const after=await fx.ok("me",undefined,0);
  assert.equal(after.encounter,null);
  assert.deepEqual(after.hunt,before.hunt);
  assert.deepEqual(after.huntChain,before.huntChain);
  assert.equal(after.tickets,before.tickets);
  assert.equal(after.research,before.research);
  assert.equal(after.expeditionLocation,before.expeditionLocation);
  assert.deepEqual(after.pokedex,before.pokedex);
  assert.equal((await fx.call("expedition",route226,0)).status,400);
  assert.equal(await fx.ok("battle",undefined,0),null);
  await fx.ok("center/heal",{},0);
  const started=await fx.ok("expedition",route226,0);
  assert.equal(started.player.encounter.area,route226.region);
  assert.equal(started.battle.kind,"wild");
  assert.equal(started.player.hunt.encounters,before.hunt.encounters+1);
  assert.equal(started.battle.ended,false);

  const stuck=await fx.ok("me",undefined,1);
  assert.equal(stuck.encounter.id,"saved-relicanth");
  assert.equal(await fx.ok("battle",undefined,1),null);
  assert.equal((await fx.call("expedition",route226,1)).status,409);
  const healed=await fx.ok("center/heal",{},1);
  assert.equal(healed.encounter.id,stuck.encounter.id);
  assert.deepEqual(healed.huntChain,stuck.huntChain);
  assert.deepEqual(healed.hunt,stuck.hunt);
  const resumed=await fx.ok("battle",undefined,1);
  assert.equal(resumed.kind,"wild");
  assert.equal(resumed.opponent.species,"Relicanth");
  assert.equal(resumed.ended,false);
  assert.equal((await fx.call("center/heal",{},1)).status,409);
  assert.equal((await fx.ok("me",undefined,1)).encounter.id,stuck.encounter.id);

  const practice=await fx.ok("battle",{},2);
  const conflict=await fx.call("expedition",route1,2);
  assert.equal(conflict.status,409);
  assert.equal((await fx.ok("battle",undefined,2)).kind,practice.kind);
  assert.equal((await fx.ok("me",undefined,2)).encounter,null);

  const home=await fx.ok("me",undefined,3);
  await fx.ok("idle/start",{region:"route-1",method:"land",team:home.teamIds,balls:0,great:0,ultra:0},3);
  const away=await fx.ok("me",undefined,3);
  const awayFailed=await fx.call("expedition",route1,3);
  assert.equal(awayFailed.status,400);
  assert.match(awayFailed.data.error,/idle expedition/);
  const awayAfter=await fx.ok("me",undefined,3);
  assert.equal(awayAfter.encounter,null);
  assert.equal(awayAfter.tickets,away.tickets);
  assert.deepEqual(awayAfter.hunt,away.hunt);

  const partial=await fx.ok("expedition",route1,4);
  assert.equal(partial.battle.kind,"wild");
  assert.equal(partial.battle.ended,false);
  assert.notEqual(partial.battle.self.species,"Bulbasaur");
});
test("guest: failed starts do not save phantom encounters, and a stranded saved encounter can heal and resume",()=>{
  if(process.env.RIVALS_GHOST_BASELINE==="1")return;
  const {store,client}=setup();
  const save=JSON.parse(store.getItem(GUEST_KEY));
  const p=save.player;
  p.simulated=false; p.party.forEach(faint); p.trainerBattles.rival.done=[];
  store.setItem(GUEST_KEY,JSON.stringify(save));
  const before=client.api("me");
  assert.throws(()=>client.api("expedition",route1),/party is fainted/i);
  const after=client.api("me");
  assert.equal(after.encounter,null);
  assert.deepEqual(after.hunt,before.hunt);
  const stranded=JSON.parse(store.getItem(GUEST_KEY));
  stranded.battle=null;
  stranded.player.encounter={...stranded.player.party[0],id:"old-guest-encounter",species:"Relicanth",level:34,cond:undefined,area:"route-1",method:"land",shiny:false};
  store.setItem(GUEST_KEY,JSON.stringify(stranded));
  assert.equal(client.api("battle"),null);
  const healed=client.api("center/heal",{});
  assert.equal(healed.encounter.id,"old-guest-encounter");
  assert.equal(client.api("battle").opponent.species,"Relicanth");
  assert.throws(()=>client.api("center/heal",{}),/Finish your battle/);
});
