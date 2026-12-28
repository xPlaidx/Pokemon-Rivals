import test from "node:test";
import assert from "node:assert/strict";
import { CHAINS, chainViews, eligibleChainSteps, claimResearch, legendaryQuestsFor, endgameGoalsOpen } from "../shared/research-quests.js";
import { ENDGAME_STEPS } from "../shared/endgame-goals.js";
import { ITEMS } from "../shared/items.js";
import { catalog } from "../shared/game-data.js";
import { setup } from "./test-support/hoenn-journey.js";
import { GUEST_KEY, createGuestClient } from "../src/guest.js";
import { battleRoomFixture } from "./test-support/battle-room-fixture.js";
const now=Date.parse("2026-12-08T15:00:00Z");
const make=()=> {
 const p=JSON.parse(setup().store.getItem(GUEST_KEY)).player;
 Object.assign(p,{regionsOpen:["johto","hoenn","sinnoh"],regionChampions:["kanto","johto","hoenn","sinnoh"],currentRegion:"sinnoh",money:0,research:0,tickets:0,items:{}});
 p.trainerBattles.rival.done=["champion","champion-johto","champion-hoenn","champion-sinnoh"];
 p.quests={totals:{catches:7500,defeats:12000,areas:[],idleRuns:100},chains:{lcatch:{claimed:3},lbattle:{claimed:3},away:{claimed:5}}};
 return p;
};
const view=(p,id)=>chainViews(p,now).find(c=>c.id===id);
test("append-only milestones have ascending attainable targets, valid rewards, no charm/upgrade changes",()=>{
 assert.equal(Object.keys(ENDGAME_STEPS).length,12);
 for(const c of CHAINS.filter(c=>ENDGAME_STEPS[c.id])){
  const prior=c.steps.filter(s=>!s.endgame),more=ENDGAME_STEPS[c.id];
  assert.deepEqual(c.steps.slice(prior.length),more);
  assert.ok(more[0].target>prior.at(-1).target,c.id);
  for(let i=0;i<more.length;i++){
   const s=more[i];
   assert.ok(s.rewards.research%5===0&&s.rewards.research>0&&s.rewards.money<=999999);
   assert.ok(s.rewards.tickets>0);
   assert.equal(s.rewards.eggLuck,undefined);
   assert.equal(s.rewards.incubator,undefined);
   assert.equal(s.rewards.items?.shinycharm,undefined);
   assert.ok(Object.keys(s.rewards.items||{}).every(id=>ITEMS[id]),c.id);
   if(i) assert.ok(s.target>more[i-1].target&&s.rewards.research>more[i-1].rewards.research);
  }
 }
 assert.equal(ENDGAME_STEPS.lsdex.at(-1).target,Object.keys(catalog.pokemon).length);
 assert.equal(ENDGAME_STEPS.lslegend.at(-1).target,legendaryQuestsFor(make()).length);
});
test("already completed chains reopen only after becoming Sinnoh Champion, no earlier claim is lost",()=>{
 const p=make();p.regionChampions=p.regionChampions.filter(r=>r!=="sinnoh");p.trainerBattles.rival.done=p.trainerBattles.rival.done.filter(id=>id!=="champion-sinnoh");
 assert.equal(endgameGoalsOpen(p),false);assert.equal(view(p,"lcatch").done,true);assert.equal(view(p,"lcatch").claimed,3);
 assert.throws(()=>claimResearch(p,{period:"chain",id:"lcatch"},now),/complete/);
 p.regionChampions.push("sinnoh");assert.equal(endgameGoalsOpen(p),true);
 const v=view(p,"lcatch");assert.equal(v.target,7500);assert.equal(v.claimed,3);assert.equal(v.total,6);assert.equal(v.endgame,true);assert.equal(v.ready,true);
 assert.equal(v.rewards.research,4000);assert.equal(v.rewards.money,500000);assert.equal(v.rewards.tickets,5);
 const got=claimResearch(p,{period:"chain",id:"lcatch"},now);
 assert.equal(got.money,500000);assert.equal(got.research,4000);assert.equal(got.tickets,5);
 assert.equal(p.research,4000);assert.equal(p.money,500000);assert.equal(p.tickets,5);
 assert.equal(p.items.rarecandy,20);assert.equal(view(p,"lcatch").claimed,4);assert.equal(view(p,"lcatch").target,12500);
 assert.throws(()=>claimResearch(p,{period:"chain",id:"lcatch"},now),/current step/);
});
test("endgame claims use fixed cash and normal wallet, ticket and inventory caps",()=>{
 const p=make();p.money=990000;p.tickets=9;p.items.rarecandy=998;
 const got=claimResearch(p,{period:"chain",id:"lcatch"},now);
 assert.equal(p.money,999999);assert.equal(got.money,9999);assert.equal(p.tickets,10);assert.equal(p.items.rarecandy,999);
 assert.equal(p.research,4000);assert.equal(got.tickets,1);assert.equal(got.items.rarecandy,1);
});
test("Sinnoh Dex and legend finale can be reached legitimately and never repeat",()=>{
 const p=make();p.pokedex={caught:Object.keys(catalog.pokemon),seen:[]};p.quests.caughtLegends=legendaryQuestsFor(p).map(l=>l.id);
 p.quests.chains.lsdex={claimed:3};p.quests.chains.lslegend={claimed:3};
 assert.equal(view(p,"lsdex").ready,true);assert.equal(view(p,"lslegend").ready,true);
 const got=claimResearch(p,{period:"chain",id:"lsdex"},now);
 assert.equal(got.items.competitivetrainingkit,1);assert.equal(view(p,"lsdex").done,true);
 assert.throws(()=>claimResearch(p,{period:"chain",id:"lsdex"},now),/complete/);
});
test("guest and authoritative API claim endgame milestones using existing saves and persist progression",async t=>{
 const {store}=setup(),state=JSON.parse(store.getItem(GUEST_KEY));state.player=make();store.setItem(GUEST_KEY,JSON.stringify(state));
 const client=createGuestClient(store);
 client.api("quests/claim",{period:"chain",id:"lcatch"});
 const p=client.api("me");assert.equal(p.research,4000);assert.equal(view(p,"lcatch").target,12500);
 const fixture=await battleRoomFixture(fn=>t.after(fn),{seedPlayer(p,i){
   if(i===0){const seeded=make();delete seeded.name;delete seeded.trainerId;Object.assign(p,seeded);}
 }});
 let account=await fixture.ok("me",undefined,0);assert.equal(view(account,"lcatch").ready,true);
 const claimed=await fixture.ok("quests/claim",{period:"chain",id:"lcatch"},0);account=claimed.player??claimed;
 assert.equal(account.research,4000);assert.equal(view(account,"lcatch").target,12500);
 assert.equal((await fixture.call("quests/claim",{period:"chain",id:"lcatch"},0)).status,400);
 const other=await fixture.ok("me",undefined,1);assert.equal(view(other,"lcatch").claimed,0);
});

test("new client on an old server keeps prior goals only until support is advertised",()=>{
 const p=make();p.expandableBoxes=1;
 assert.equal(endgameGoalsOpen(p),false);assert.equal(view(p,"lcatch").done,true);
 p.endgameGoalsVersion=1;
 assert.equal(endgameGoalsOpen(p),true);assert.equal(view(p,"lcatch").target,7500);
});
