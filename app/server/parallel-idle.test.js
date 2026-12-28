import { test } from "node:test";
import assert from "node:assert/strict";
import { Battle, Dex } from "@pkmn/sim";
import { setup } from "./test-support/hoenn-journey.js";
import { GUEST_KEY } from "../src/guest.js";
import { PROJECTS, donateResearch, projectReady, idleReserved } from "../shared/items.js";
import { startIdle, settleIdle, acknowledgeIdle, idleView, IDLE_DURATION, checkpointIdleChain } from "../shared/idle.js";
import { idleSessions, idleBallReservation } from "../shared/idle-sessions.js";
import { awayIds, holding, battleTeam } from "../shared/condition.js";
import { planNotifications } from "../shared/app-notifications.js";
import { martPurchaseRoom } from "../shared/mart.js";
import { grantRewards } from "../shared/rewards.js";
import { releasePokemon } from "../shared/storage.js";
const engine = {Battle,dex:Dex.mod("gen4")};
const T = Date.parse("2026-12-25T18:00:00Z");
const make = () => {
  const {store} = setup(), p=JSON.parse(store.getItem(GUEST_KEY)).player;
  Object.assign(p,{currentRegion:"kanto",research:10000,balls:100,great:100,ultra:100,tickets:7,regionChampions:["kanto"],oak:{projects:{ultra:1000}},items:{escaperope:2}});
  return p;
};
const req = (id, region="forest") => ({region,method:"land",team:[id],parallel:true,balls:10,great:3,ultra:0});
const launch = (p,id,mon,time=T,seed=31) => startIdle(p,req(mon),time,id,seed,engine.dex);
const unlock = p => {const g=PROJECTS.find(x=>x.id==="parallelidle"); donateResearch(p,{id:g.id,amount:"max"}); assert.ok(projectReady(p,g.id));};
test("Champion research unlock required; two tickets, individual reservations, no duplicate teams or third expedition",()=>{
 const p=make(); launch(p,"first","qa-0");
 assert.throws(()=>launch(p,"second","qa-1"),/already running/);
 assert.equal(p.tickets,6); unlock(p); assert.equal(p.research,0);
 assert.throws(()=>launch(p,"dup","qa-0"),/already on/);
 launch(p,"second","qa-1",T+60000);
 assert.equal(p.tickets,5); assert.equal(p.balls,80); assert.equal(p.great,94);
 assert.equal(idleBallReservation(p,"balls"),20);
 assert.deepEqual([...awayIds(p)],["qa-0","qa-1"]);
 assert.ok(idleReserved(p,"qa-1")); assert.ok(holding(p,p.party[1])); assert.ok(!holding(p,p.party[2]));
 assert.throws(()=>launch(p,"third","qa-2"),/Both/);
 assert.throws(()=>releasePokemon(p,["qa-1"]),/expedition/);
 assert.equal(planNotifications(p,{appQuests:false,quietHours:false},T).filter(n=>n.type==="idle").length,2);
});
test("no overlapping active team, even if the same species is owned twice",()=>{
 const p=make(); unlock(p); p.party[1].species=p.party[0].species;
 launch(p,"first","qa-0"); launch(p,"second","qa-1");
 assert.equal(idleSessions(p).length,2);
});
test("both reports survive simultaneous settlement and review, with no receipt or inventory duplication",()=>{
 let p=make(); unlock(p); launch(p,"first","qa-0"); launch(p,"second","qa-1");
 p=JSON.parse(JSON.stringify(p)); // saved/reloaded in progress
 const second=idleView(p,engine,T+10*60000,p.idleSecond);
 assert.equal(second.id,"second"); assert.equal(second.seed,undefined);
 assert.equal(p.idleSummary,undefined); assert.equal(p.tickets,5);
 assert.equal(settleIdle(p,engine,T+IDLE_DURATION),true);
 assert.equal(p.idleExpedition,null); assert.equal(p.idleSecond,undefined);
 assert.equal(p.idleSummary.id,"first"); assert.equal(p.idleSummaryQueue[0].id,"second");
 assert.equal(p.idleHistory.length,2); assert.equal(awayIds(p).size,0);
 const snap=structuredClone(p); assert.equal(settleIdle(p,engine,T+IDLE_DURATION),false); assert.deepEqual(p,snap);
 acknowledgeIdle(p,"first"); assert.equal(p.idleSummary.id,"second");
 acknowledgeIdle(p,"second"); assert.ok(p.idleSummary.acknowledged);
});
test("recall targets explicit id, never releases or heals other team; a different team can finish first",()=>{
 const p=make(); unlock(p); launch(p,"first","qa-0"); launch(p,"second","qa-1",T+60000);
 assert.throws(()=>settleIdle(p,engine,T+10*60000,"Recalled"),/Choose which/);
 settleIdle(p,engine,T+10*60000,"Recalled","second");
 assert.equal(p.items.escaperope,1); assert.equal(p.idleExpedition.id,"first"); assert.equal(p.idleSecond,undefined);
 assert.equal(p.idleSummary.id,"second"); assert.ok(idleReserved(p,"qa-0")); assert.ok(!idleReserved(p,"qa-1"));
 assert.throws(()=>settleIdle(p,engine,T+10*60000,"Recalled","second"),/already returned/);
 acknowledgeIdle(p,"second"); launch(p,"replacement","qa-1",T+20*60000);
 settleIdle(p,engine,T+IDLE_DURATION);
 assert.equal(p.idleExpedition.id,"replacement"); assert.equal(p.idleSummary.id,"first");
 assert.ok(idleReserved(p,"qa-1"));
});
test("purchase and reward caps account for balls allocated to both expeditions",()=>{
 const p=make(); unlock(p); p.balls=999;p.great=999; launch(p,"first","qa-0"); launch(p,"second","qa-1");
 assert.equal(martPurchaseRoom(p,"basic"),0); assert.equal(martPurchaseRoom(p,"great"),0);
 const before=p.balls; grantRewards(p,{balls:20}); assert.equal(p.balls,before);
});
test("existing legacy session cannot acquire a second and checkpoint handles both sessions",()=>{
 const p=make();unlock(p);startIdle(p,{region:"forest",balls:0,great:0},T,"legacy",31);
 assert.throws(()=>launch(p,"second","qa-1"),/return first/);
 const q=make();unlock(q);launch(q,"first","qa-0");launch(q,"second","qa-1");
 assert.ok(checkpointIdleChain(q,T+10*60000));
 assert.ok(q.idleExpedition.chainHistory[0].through>0);assert.ok(q.idleSecond.chainHistory[0].through>0);
});

test("Parallel expeditions costs 10,000 RP and requires a first League win",()=>{const p=make(); const project=PROJECTS.find(g=>g.id==="parallelidle");assert.equal(project.cost,10000);p.trainerBattles.rival.done=[];p.regionChampions=[];assert.throws(()=>donateResearch(p,{id:project.id,amount:"max"}),/not open yet/);assert.equal(p.research,10000);p.trainerBattles.rival.done=["champion"];donateResearch(p,{id:project.id,amount:"max"});assert.ok(projectReady(p,project.id));assert.equal(p.research,0);});
