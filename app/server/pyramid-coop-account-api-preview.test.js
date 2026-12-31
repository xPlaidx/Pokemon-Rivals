import test from "node:test";
import assert from "node:assert/strict";
import {DatabaseSync} from "node:sqlite";
import {join} from "node:path";
import {Battle} from "@pkmn/sim";
import {gameDay} from "../shared/reset-clock.js";
import {armQuads,chooseQuadsAction,chooseQuadsSendOut} from "../shared/quads.js";
import {battleRoomFixture} from "./test-support/battle-room-fixture.js";
const path="pyramid/coop";
const moves={Mewtwo:["psychic","aurasphere","confusion","swift"],Lapras:["icebeam","waterpulse","bodyslam","watergun"],Aerodactyl:["rockslide","wingattack","crunch","thunderfang"]};
const seed=(p,i)=>{
 p.regionChampions=["kanto","johto","hoenn","sinnoh"];p.tickets=i===1?0:5;
 p.tower={bp:13,run:null,pyramid:{best:30,collection:Object.fromEntries(Object.entries(moves).map(([s,startingLoadout])=>[s,{bestFloor:30,runs:30,damage:3000,supportMoves:150,startingLoadout}]))}};
 if(i===0)p.tower.daily={day:gameDay(),bp:118};
};
const env={RIVALS_PYRAMID_COOP_PREVIEW:"1",RIVALS_PYRAMID_COOP_ACCOUNT_TEST:"1",RIVALS_PYRAMID_COOP_TEST_SEED:"1337"};
test("auth HTTP: atomic fee, independent entitlement, protected active battle, actual restart/resume, checkpoint payout and unilateral quit",async t=>{
 const f=await battleRoomFixture(fn=>t.after(fn),{seedPlayer:seed,processEnv:env});
 assert.equal((await f.ok("me",undefined,0)).pyramidCoopAccountPreview,true);
 const db=new DatabaseSync(join(f.dataDir,"game.sqlite"));t.after(()=>db.close());
 const get=i=>JSON.parse(db.prepare("SELECT data FROM users WHERE name=?").get(f.names[i]).data);
 const put=p=>db.prepare("UPDATE users SET data=? WHERE name=?").run(JSON.stringify(p),p.name);
 const before=[get(0),get(1)];
 const id=(await f.ok(path,{action:"invite",friend:f.names[1]},0)).room.id;
 const act=(i,action,extra={},status=200)=>f.ok(path,{id,action,...extra},i,status).then(r=>r.room);
 const view=i=>f.ok(path,undefined,i).then(r=>r.room);
 const inspect=()=>JSON.parse(db.prepare("SELECT payload FROM pyramid_coop_account_preview WHERE id=?").get(id).payload);
 assert.equal(await view(4),null);assert.equal((await f.call(path,{action:"accept",id},4)).status,409);
 await act(1,"accept");
 for(const i of [0,1]){
   const r=await act(i,"roster",{species:i===0?Object.keys(moves):["Lapras","Aerodactyl","Mewtwo"]});
   if(i===0)await act(i,"boon",{boonId:r.boonOffers[0].id});
 }
 const firstBoon=(await view(1)).boonOffers[0].id;
 const unpaid=await f.call(path,{id,action:"boon",boonId:firstBoon},1);
 assert.equal(unpaid.status,409);assert.match(unpaid.data.error,/1 ticket/);
 assert.equal(get(0).tickets,before[0].tickets);assert.equal(get(1).tickets,before[1].tickets);assert.equal((await view(1)).boon,null);
 // Opponent has already spent their first daily entitlement in solo.
 const retry=get(1);retry.tower.pyramid.dailyEntry={day:gameDay()};put(retry);
 const entered=await act(1,"boon",{boonId:firstBoon});assert.equal(entered.phase,"route");
 assert.equal(get(0).tickets,before[0].tickets-1);assert.equal(get(1).tickets,before[1].tickets);
 assert.equal(entered.rewardEligible,false);assert.equal((await view(0)).rewardEligible,true);
 assert.equal((await f.call(path,{id,action:"boon",boonId:firstBoon},1)).status,409);
 assert.equal((await f.call(path,{action:"invite",friend:f.names[0]},2)).status,409);
 let room=await view(0);
 for(let floor=1;floor<=4;floor++){
   const node=room.route.find(x=>x.kind==="recovery")||room.route.find(x=>x.kind==="wild")||room.route.find(x=>x.kind==="event")||room.route.find(x=>x.kind==="supply")||room.route[0];
   await act(0,"route",{nodeId:node.id});await act(1,"route",{nodeId:node.id});
   if(floor===1){
     const r=await view(0),req=r.battle.request.active[0],idx=req.moves.findIndex(m=>m.pp>0&&!m.disabled),foe=r.battle.foes[0];
     await act(0,"move",{choice:`move ${idx+1} ${foe.loc}`,choiceVersion:r.battle.choiceVersion});
     assert.equal((await view(0)).battle.waiting,true);
     assert.equal((await f.call("pyramid/start",{collectionSpecies:Object.keys(moves),rewardDraft:1,expeditionVersion:1},0)).status,409);
     await act(0,"pause");const beforeRestart=inspect();
     await f.restart();
     const restarted=await view(0);assert.equal(restarted.id,id);assert.equal(restarted.battle.waiting,true);assert.equal(restarted.paused[f.names[0]],true);
     assert.deepEqual(inspect().battleData,beforeRestart.battleData);
     assert.equal((await f.call(path,{id,action:"move",choice:"move 1",choiceVersion:r.battle.choiceVersion},0)).status,409);
     await act(0,"resume");
     assert.equal((await f.call(path,{id,action:"move",choice:"move 1",choiceVersion:r.battle.choiceVersion},0)).status,409);
   }
   for(let turn=0;turn<200&&inspect().phase==="battle";turn++){
     const fight=armQuads(Battle.fromJSON(inspect().battleData));
     try{
       for(const [i,side] of [[0,"p1"],[1,"p3"]]){
         if(inspect().phase!=="battle")break;
         const req=fight[side].activeRequest;if(!req||req.wait||fight[side].choice.actions.length||!fight[side].pokemonLeft)continue;
         const choice=req.forceSwitch?.some(Boolean)?`switch ${chooseQuadsSendOut(fight,side)}`:chooseQuadsAction(fight,side);
         if(choice)await act(i,"move",{choice,choiceVersion:fight.rivalsQuads.commits});
       }
     }finally{fight.destroy();}
   }
   assert.equal(inspect().phase,"reward");
   for(const i of [0,1]){
     let r=await view(i);const personal=async choice=>r=await act(i,"personal",{choice,personalRevision:r.personalRevision});
     if(r.reward.draftPending)await personal({action:"skipCatch"});
     if(r.reward.draftOffers?.length)await personal({action:"skipDraft"});
     if(r.reward.relicOffers?.length)await personal({action:"skipRelic"});
     if(r.reward.daycare&&!r.reward.daycare.skipped)await personal({action:"skipDaycare"});
     for(const offer of r.reward.evolutionMoveOffers||[])await personal({action:"skipEvolutionMove",offerId:offer.id,targetId:offer.targetId});
     for(const mon of r.ownTeam)if(mon.hp>0&&mon.hp<mon.maxhp*.8&&r.supplies.potion)await personal({action:"item",item:"potion",targetId:mon.id});
     await personal({action:"roster",activeIds:r.ownTeam.filter(m=>m.hp>0).map(m=>m.id)});
     await act(i,"ready",{personalRevision:r.personalRevision});
   }
   room=await view(0);
 }
 assert.equal(room.floor,5);assert.equal(room.bpSecured,2);assert.ok(room.bpAtRisk>0);
 assert.equal(get(0).tower.daily.bp,120);assert.equal(get(0).tower.bp,before[0].tower.bp);
 await act(0,"quit",{},409);
 const final=await act(0,"quit",{confirm:true});
 assert.equal(final.phase,"result");assert.equal(final.lastRun.bankedBP,2);assert.equal(final.lastRun.forfeitedBP,room.bpAtRisk);
 assert.equal(get(0).tower.bp,before[0].tower.bp+2);assert.equal(get(1).tower.bp,before[1].tower.bp);
 await f.restart();await act(0,"quit",{confirm:true},409);
 assert.equal((await view(1)).lastRun.reason,"abandoned");
 for(const i of [0,1]){
   const p=get(i);assert.equal(p.tower.pyramid.coopRecords.completed,1);assert.equal(p.tower.pyramid.coopRecords.best,4);
   assert.equal(p.tower.pyramid.best,before[i].tower.pyramid.best);assert.equal(p.tower.pyramid.run,before[i].tower.pyramid.run);
 }
 await act(0,"close");assert.equal(await view(0),null);assert.ok(await view(1));
});

test("co-op account capability and routes are absent without explicit opt-in",async t=>{
 const f=await battleRoomFixture(fn=>t.after(fn),{seedPlayer:seed,processEnv:{RIVALS_PYRAMID_COOP_PREVIEW:"0",RIVALS_PYRAMID_COOP_ACCOUNT_TEST:"0",RIVALS_PYRAMID_COOP_ENABLED:"0"}});
 assert.equal((await f.ok("me",undefined,0)).pyramidCoopVersion,undefined);
 const r=await fetch(f.base+path,{headers:{Authorization:`Bearer ${f.tokens[0]}`}});assert.equal(r.status,404);
});

test("actual production-mode process: opt-in enables real schema and capability; explicit off hides API",async t=>{
 const f=await battleRoomFixture(fn=>t.after(fn),{seedPlayer:seed,processEnv:{RIVALS_PYRAMID_COOP_PREVIEW:"0",RIVALS_PYRAMID_COOP_ACCOUNT_TEST:"0",RIVALS_PYRAMID_COOP_ENABLED:"0"}});
 const db=new DatabaseSync(join(f.dataDir,"game.sqlite"));t.after(()=>db.close());
 await f.restart({nodeEnv:"production",env:{RIVALS_PYRAMID_COOP_ENABLED:"0"}});
 assert.equal((await f.ok("me",undefined,0)).pyramidCoopVersion,undefined);
 assert.equal((await fetch(f.base+path,{headers:{Authorization:`Bearer ${f.tokens[0]}`}})).status,404);
 assert.equal(db.prepare("SELECT name FROM sqlite_master WHERE name='pyramid_coop_runs'").get(),undefined);
 await f.restart({nodeEnv:"production",env:{RIVALS_PYRAMID_COOP_ENABLED:"1"}});
 const p=await f.ok("me",undefined,0);assert.equal(p.pyramidCoopVersion,1);assert.equal(p.pyramidCoopPreviewVersion,undefined);assert.equal((await f.ok("health",undefined,0)).pyramidCoopVersion,1);
 assert.equal((await f.ok(path,undefined,0)).room,null);
 assert.equal(db.prepare("SELECT name FROM sqlite_master WHERE name='pyramid_coop_runs'").get().name,"pyramid_coop_runs");
 assert.equal(db.prepare("SELECT name FROM sqlite_master WHERE name='pyramid_coop_runs_members'").get().name,"pyramid_coop_runs_members");
});
