import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { catalog, speciesData, tutorMoveIds } from "../shared/game-data.js";
import { competitiveRunIds } from "../shared/idle-sessions.js";
import { grantBattlePoints,bpLeftToday } from "../shared/battle-tower.js";
import { gameDay, gameWeek } from "../shared/reset-clock.js";
import { coopCounter } from "../shared/cooperative-research.js";
import { battleRoomFixture } from "./test-support/battle-room-fixture.js";
import { useBasePP, movesFor } from "../shared/battle.js";
import { earliestPyramidSpecies, pyramidEntryPreview, PYRAMID_START_SUPPLIES, pyramidDailyEntry, pyramidBattleSeed, PYRAMID_RANDOM_VERSION, pyramidCollectionView, PYRAMID_COLLECTION_STARTERS, startPyramid, pyramidBattleSetup, pyramidAction, applyPyramidConditions, settlePyramidBattle, syncPyramidConditions, PYRAMID_BP, PYRAMID_LEVEL_CAP, pyramidUnlocked, pyramidFleeChance, pyramidBattleMoney, PYRAMID_FLOORS, PYRAMID_CHECKPOINTS, PYRAMID_BOONS, PYRAMID_RELICS, pyramidRarityWeights, pyramidFloorLevelCap, PYRAMID_PROGRESSION_VERSION, PYRAMID_SLOW_LEVEL_CAP, PYRAMID_EVENT_COUNT, PYRAMID_STARTER_KITS, PYRAMID_STARTER_KIT_VERSION, PYRAMID_COLLECTION_START_SUPPLIES, pyramidStarterKitView, pyramidAccess, pyramidBallOptions, pyramidBallCount } from "../shared/battle-pyramid.js";
import { guestSaveFromAccount } from "../shared/save-export.js";
const {Battle}=createRequire(import.meta.url)("pokemon-showdown");
const now=Date.UTC(2026,11,31,18);
const collectionBody={collectionSpecies:[...PYRAMID_COLLECTION_STARTERS],rewardDraft:1};
function fixture(){
  const p={name:"TestTrainer",regionChampions:["kanto","johto","hoenn","sinnoh"],tower:{bp:0,best:0,symbols:{silver:true}},tickets:4,money:12,research:5,items:{oranberry:4},builds:[],party:[
    {id:"a",species:"Charizard",level:100,moveIds:["flamethrower"],heldItem:"leftovers",ivs:{hp:31,atk:31,def:31,spa:31,spd:31,spe:31},nature:"Timid",gender:"M",abilitySlot:0},
    {id:"b",species:"Raichu",level:50,moveIds:["thunderbolt"],gender:"M",nature:"Modest",abilitySlot:0},
    {id:"c",species:"Gengar",level:50,moveIds:["shadowball"],gender:"F",nature:"Modest",abilitySlot:0}
  ],teamIds:["a","b","c"]};
  return p;
}
const preferredBoon=r=>["rescue","herbal","forager","scholar","medic","reserves","merchant","prospector","calming"].find(id=>r.boonOffers.some(x=>x.id===id))||r.boonOffers[0]?.id;
function chooseBoon(p,r,id=preferredBoon(r)){
  return pyramidAction(p,{id:r.id,revision:r.revision,action:"boon",boonId:id,...(r.expeditionVersion?{expeditionVersion:r.expeditionVersion}:{})},now);
}
function begin(p,seed=13){const r=startPyramid(p,{ids:p.teamIds},seed,now);chooseBoon(p,r);return r;}
function action(p,r,action,extra={}){
  const result=pyramidAction(p,{id:r.id,revision:r.revision,action,...(r.expeditionVersion?{expeditionVersion:r.expeditionVersion}:{}),...extra},now);
  if(action==="descend"&&result?.phase==="boon")chooseBoon(p,r);
  return result;
}
function choose(p,r,kind){
  if(r.phase==="boon")chooseBoon(p,r);
  if(kind==="guardian"&&r.floor%10===0)kind="champion";
  const node=typeof kind==="object"?r.nodes.find(x=>x.id===kind.id):r.nodes.find(x=>x.kind===kind);assert.ok(node);
  const setup=pyramidBattleSetup(p,r,node.id,undefined,now);
  if(!setup)return null;
  const b=new Battle({formatid:"gen4customgame",seed:[2,3,4,5]});
  b.setPlayer("p1",{name:p.name,team:setup.playerTeam});
  b.setPlayer("p2",{name:"Pyramid CPU",team:setup.opponentTeam});
  useBasePP(b);applyPyramidConditions(b,r);
  return {battle:b,settled:false,setup};
}
function win(p,r,e){
  // Force a result in the isolated unit test to drive the state machine
  // independently of tactical AI variance. API tests actually choose moves.
  for(const m of e.battle.p2.pokemon){m.hp=0;m.fainted=true;}
  e.battle.win("p1");
  const contributionBefore=coopCounter(p,gameWeek(now),"frontier");
  assert.ok(settlePyramidBattle(p,e,now));
  assert.equal(settlePyramidBattle(p,e,now),false);
  assert.equal(coopCounter(p,gameWeek(now),"frontier"),contributionBefore+(r.rewardEligible===false?0:1));
  e.battle.destroy();
}
function clearFloor(p,r,first="trainer"){
  win(p,r,choose(p,r,first));action(p,r,"descend");
  const safe=r.nodes.find(n=>["supply","event","recovery"].includes(n.kind));pyramidBattleSetup(p,r,safe.id,undefined,now);
  action(p,r,"descend");assert.equal(r.nodes.length,1);assert.equal(r.nodes[0].kind,r.floor%10===0?"champion":"guardian");
  win(p,r,choose(p,r,"guardian"));
}
test("earliest forms, legal low-level moves, no held items, true cloned source and entry cost",()=>{
  const p=fixture(),before=structuredClone(p.party),r=begin(p);
  assert.deepEqual(r.team.map(m=>m.species),["Charmander","Pichu","Gastly"]);
  for(const m of r.team){assert.equal(m.level,5);assert.equal(m.item,null);assert.deepEqual(m.moves.map(x=>x.id),movesFor(m.species,5));}
  assert.equal(earliestPyramidSpecies("Blissey"),"Happiny");assert.equal(earliestPyramidSpecies("Shedinja"),"Nincada");assert.equal(earliestPyramidSpecies("Mewtwo"),"Mewtwo");
  assert.deepEqual(p.party,before);assert.equal(p.tickets,4);assert.deepEqual([...competitiveRunIds(p)].sort(),["a","b","c"]);
  assert.throws(()=>begin(p),/current run/);
  action(p,r,"abandon");assert.equal(competitiveRunIds(p).size,0);const next=begin(p);assert.equal(p.tickets,3);assert.notEqual(next.id,r.id);
});
test("locked, invalid and away entry cannot charge",()=>{
  const p=fixture();p.regionChampions=["kanto","johto","hoenn"];assert.equal(pyramidUnlocked(p),false);assert.throws(()=>begin(p),/Sinnoh Champion/);assert.equal(p.tickets,4);
  p.regionChampions.push("sinnoh");p.tower.symbols={};p.idleExpedition={ids:["a"]};assert.throws(()=>begin(p),/away/);assert.equal(p.tickets,4);
});
test("thirty floors, three rooms each, three Champions, mandatory bosses and 120 BP checkpoint schedule",()=>{
  const p=fixture(),r=begin(p),before=structuredClone(p.party),items=structuredClone(p.items);
  const earned=[];
  const bossNames=new Set();
  for(let f=1;f<=PYRAMID_FLOORS;f++){
    assert.equal(r.floor,f);assert.equal(r.room,1);assert.equal(r.act,Math.ceil(f/10));assert.equal(r.actFloor,(f-1)%10+1);assert.equal(r.nodes.length,3);
    const first=f%2?"elite":"trainer";
    win(p,r,choose(p,r,first));earned.push(r.reward.moneyEarned);action(p,r,"descend");
    const safe=r.nodes.find(n=>["supply","event","recovery"].includes(n.kind));pyramidBattleSetup(p,r,safe.id,undefined,now);
    action(p,r,"descend");assert.equal(r.nodes.length,1);
    const boss=choose(p,r,"guardian");
    if(f%10===0){
      assert.equal(r.selected.kind,"champion");assert.equal(boss.battle.p2.pokemon.length,3);
      assert.equal(boss.setup.trainer.pyramidChampion,true);assert.equal(boss.setup.trainer.pyramidAct,r.act);
      assert.ok(boss.battle.p2.pokemon.every(m=>m.item));bossNames.add(boss.setup.trainer.name);
    }else assert.equal(r.selected.kind,"guardian");
    win(p,r,boss);earned.push(r.reward.moneyEarned);
    assert.equal(r.cleared,f);
    const cp=Math.max(0,...PYRAMID_CHECKPOINTS.filter(x=>x<=f));
    assert.equal(p.tower.bp,0);assert.equal(r.pendingSecuredBP,PYRAMID_BP.slice(0,cp).reduce((a,b)=>a+b,0));
    if(f===10||f===20){
      assert.ok(r.reward.relicOffers.length>0);
      const offer=r.reward.relicOffers[0];action(p,r,"relic",{relicId:offer.id});
      assert.ok(r.relics.some(x=>x.id===offer.id));
    }
    if(f===6)assert.equal(p.tower.pyramid.symbols.silver,undefined);
    if(f===10)assert.equal(p.tower.pyramid.symbols.silver,true);
    if(f===20)assert.equal(p.tower.pyramid.symbols.gold,undefined);
    if(f<PYRAMID_FLOORS)action(p,r,"descend");
  }
  assert.equal(bossNames.size,3);assert.equal(p.tower.bp,0);assert.equal(r.pendingSecuredBP,120);assert.deepEqual(p.tower.pyramid.symbols,{silver:true,gold:true});
  assert.deepEqual(p.tower.pyramid.champions,[1,2,3]);assert.equal(p.tower.pyramid.bestAct,3);
  assert.equal(r.boons.length,3);assert.equal(new Set(r.boons.map(x=>x.id)).size,3);assert.equal(r.relics.length,2);
  const last=action(p,r,"descend");assert.equal(last.reason,"victory");assert.equal(p.tower.pyramid.run,null);assert.equal(last.bankedBP,120);assert.equal(p.tower.bp,120);assert.deepEqual(last.bpTransfer,{amount:120,before:0,after:120});assert.equal(last.clearedAct,3);assert.deepEqual(last.champions,[1,2,3]);assert.equal(competitiveRunIds(p).size,0);
  assert.deepEqual(p.party,before);assert.deepEqual(p.items,items);assert.equal(p.money,12);assert.equal(p.research,5);
  const total=earned.reduce((a,b)=>a+b,0);
  assert.equal(last.moneyEarned,total);assert.equal(last.moneySpent,0);assert.equal(last.moneyDiscarded,total);
});
test("unbanked BP forfeited by defeat, extraction secures exactly once, cap honored",()=>{
  const p=fixture();p.tower.daily={day:gameDay(now),bp:118};const r=begin(p);clearFloor(p,r);assert.equal(r.unbankedBP,2);
  const old=r.revision;const last=action(p,r,"extract");assert.equal(last.bankedBP,2);assert.equal(p.tower.bp,2);assert.throws(()=>pyramidAction(p,{id:r.id,revision:old,action:"extract"}),/no longer active/);
  const r2=begin(p);clearFloor(p,r2);const last2=action(p,r2,"extract");assert.equal(last2.cappedBP,2);assert.equal(p.tower.bp,2);
  const r3=begin(p);clearFloor(p,r3);action(p,r3,"descend");const e=choose(p,r3,"trainer");
  for(const mon of e.battle.p1.pokemon){mon.hp=0;mon.fainted=true;}e.battle.win("p2");
  assert.ok(settlePyramidBattle(p,e,now));assert.equal(p.tower.pyramid.lastRun.forfeitedBP,2);assert.equal(p.tower.bp,2);e.battle.destroy();
});
test("Pyramid BP checkpoint reservations are run-only, count against concurrent daily rewards, and transfer once even across midnight",()=>{
 const p=fixture();p.tower.bp=45;p.tower.daily={day:gameDay(now),bp:110};
 const r=begin(p);
 for(let f=1;f<=3;f++){clearFloor(p,r);if(f<3)action(p,r,"descend");}
 assert.equal(r.bankedBP,6);assert.equal(r.pendingSecuredBP,6);assert.equal(p.tower.bp,45);
 const exported=guestSaveFromAccount(p);assert.equal(exported.player.tower.bp,51);assert.equal(exported.player.tower.pyramid.run,null);
 assert.equal(p.tower.bp,45);assert.equal(r.pendingSecuredBP,6);
 assert.equal(bpLeftToday(p,now),4);assert.equal(grantBattlePoints(p,10,now),4);
 assert.equal(p.tower.bp,49);assert.equal(bpLeftToday(p,now),0);
 const saved=JSON.parse(JSON.stringify(p)),run=saved.tower.pyramid.run,tomorrow=now+86400000;
 assert.equal(grantBattlePoints(saved,120,tomorrow),120);
 const wallet=saved.tower.bp,revision=run.revision;
 const last=pyramidAction(saved,{id:run.id,revision,action:"extract"},tomorrow);
 assert.equal(saved.tower.bp,wallet+6);assert.equal(bpLeftToday(saved,tomorrow),0);
 assert.deepEqual(last.bpTransfer,{amount:6,before:wallet,after:wallet+6});
 const again=JSON.parse(JSON.stringify(saved));
 assert.throws(()=>pyramidAction(again,{id:run.id,revision,action:"extract"},tomorrow),/no longer active/);
 assert.equal(again.tower.bp,wallet+6);
});
test("pre-update credited checkpoints are grandfathered; only subsequent reservations transfer on defeat or abandonment",()=>{
 for(const reason of ["defeat","abandoned"]){
  const p=fixture();p.tower.bp=30;const r=begin(p);
  for(let f=1;f<=3;f++){clearFloor(p,r);if(f<3)action(p,r,"descend");}
  // Reproduce the b617 save: checkpoint was paid to wallet, with no pending field.
  p.tower.bp+=r.pendingSecuredBP;delete r.pendingSecuredBP;
  assert.equal(p.tower.bp,36);assert.equal(r.bankedBP,6);
  const saved=JSON.parse(JSON.stringify(p)),run=saved.tower.pyramid.run;
  for(let f=4;f<=6;f++){action(saved,run,"descend");clearFloor(saved,run);}
  assert.equal(saved.tower.bp,36);assert.equal(run.bankedBP,15);assert.equal(run.pendingSecuredBP,9);
  action(saved,run,"descend");const e=choose(saved,run,"trainer");
  if(reason==="defeat"){
   for(const mon of e.battle.p1.pokemon){mon.hp=0;mon.fainted=true;}e.battle.win("p2");
   assert.ok(settlePyramidBattle(saved,e,now));assert.equal(settlePyramidBattle(saved,e,now),false);
  }else action(saved,run,"abandon");
  e.battle.destroy();
  const last=saved.tower.pyramid.lastRun;assert.equal(last.reason,reason);assert.equal(last.bankedBP,15);
  assert.deepEqual(last.bpTransfer,{amount:9,before:36,after:45});assert.equal(saved.tower.bp,45);
 }
});
test("run-only HP/PP, move offers, loot, evolution, catch success and recruit",()=>{
  const p=fixture(),r=begin(p,1),before=structuredClone(p.party);
  r.supplies.ball=1;
  const e=choose(p,r,"wild"),m=e.battle.p1.pokemon[0],originalHp=m.hp;
  m.hp-=5;m.baseMoveSlots[0].pp-=2;
  const rawpp=m.baseMoveSlots[0].pp;
  win(p,r,e);
  assert.ok(r.team[0].hp<r.team[0].maxhp);assert.equal(r.team[0].moves[0].pp,rawpp);
  assert.ok(r.reward.catch);const first=r.revision,ballCount=r.supplies.ball;
  action(p,r,"catch");assert.equal(r.reward.catch,null);assert.equal(r.supplies.ball,ballCount-1);
  assert.throws(()=>pyramidAction(p,{id:r.id,revision:first,action:"catch"}),/already changed/);
  assert.ok(r.reward.recruit);assert.equal(r.reward.recruit.hp,Math.ceil(r.reward.recruit.maxhp/2));assert.equal(r.reward.recruit.item,null);const candidate=r.reward.recruit.species;action(p,r,"recruit",{targetId:r.team[2].id});assert.equal(r.team[2].species,candidate);assert.equal(r.team.length,3);assert.deepEqual([...competitiveRunIds(p)].sort(),["a","b"]);
  action(p,r,"item",{item:"potion",targetId:r.team[0].id});assert.equal(r.team[0].hp,r.team[0].maxhp);
  if(r.reward.moves.length){const offer=r.reward.moves[0],target=r.team.find(x=>x.id===offer.id);action(p,r,"learn",{targetId:offer.id,move:offer.move,replace:target.moves[0].id});assert.ok(target.moves.some(x=>x.id===offer.move));}
  assert.deepEqual(p.party,before);
  const exportSave=guestSaveFromAccount(p);assert.equal(exportSave.player.pyramidPrivate,undefined);assert.equal(exportSave.player.tower.pyramid.run,null);
});
test("actual isolated authenticated API choices, revision guards and hidden seed", {timeout:60000}, async t=>{
  const f=await battleRoomFixture(fn=>t.after(fn),{seedPlayer(p,i){p.regionChampions=i===1?["kanto","johto","hoenn"]:["kanto","johto","hoenn","sinnoh"];p.tower={bp:0,best:0,symbols:i===1?{silver:true,gold:true}:{},run:null};}});
  const locked=await f.ok("me",undefined,1);assert.equal(locked.tower.pyramid.unlocked,false);
  const denied=await f.call("pyramid/start",collectionBody,1);assert.equal(denied.status,400);assert.match(denied.data.error,/Sinnoh Champion/);
  const lockedAfter=await f.ok("me",undefined,1);assert.equal(lockedAfter.tickets,locked.tickets);assert.deepEqual(lockedAfter.tower.symbols,locked.tower.symbols);
  const p=await f.ok("me",undefined,0);assert.deepEqual(p.tower.symbols,{});assert.ok(p.tower.pyramid.unlocked);assert.equal(p.pyramidVersion,1);
  const start=await f.ok("pyramid/start",collectionBody,0);
  let run=start.player.tower.pyramid.run;assert.equal(run.progressionVersion,PYRAMID_PROGRESSION_VERSION);assert.equal(run.act1BalanceVersion,1);assert.equal(start.player.pyramidPrivate,undefined);
  assert.equal(run.team[2].species,"Bulbasaur");
  assert.ok(!start.player.competitiveReservedIds.includes("LobbyHost-0"));
  assert.ok(run.team.every(m=>!m.sourceId&&Object.values(m.ivs).every(v=>v===11)&&m.nature==="Hardy"&&m.abilitySlot===0));
  assert.equal(run.phase,"boon");assert.equal(run.boonOffers.length,3);
  const boonChoice=await f.ok("pyramid/action",{id:run.id,revision:run.revision,action:"boon",boonId:preferredBoon(run)},0);
  run=boonChoice.player.tower.pyramid.run;
  const c=await f.ok("pyramid/action",{id:run.id,revision:run.revision,action:"choose",nodeId:run.nodes[0].id},0);
  assert.equal(c.battle.tower.facility,"pyramid");assert.equal(c.battle.self.level,5);assert.equal(c.player.pyramidPrivate,undefined);
  const before=c.battle.tower.revision;
  const req=c.battle.request;
  const index=req.active[0].moves.findIndex(m=>!m.disabled)+1;
  const turn=await f.ok("move",{choice:`move ${index}`,pyramidRevision:before},0);
  assert.ok(turn.battle.tower.revision>before);
  const duplicate=await f.call("move",{choice:`move ${index}`,pyramidRevision:before},0);assert.ok([400,409].includes(duplicate.status));
  const resumed=await f.ok("battle",undefined,0);assert.equal(resumed.tower.revision,turn.battle.tower.revision);assert.equal(resumed.turn,turn.battle.turn);
  const profile=await f.ok("me",undefined,0);
  assert.equal(profile.pyramidPrivate,undefined);
  const stop=await f.ok("pyramid/action",{id:run.id,revision:profile.tower.pyramid.run.revision,action:"abandon"},0);
  assert.equal(stop.player.tower.pyramid.run,null);assert.ok(!stop.player.competitiveReservedIds.includes("LobbyHost-0"));
});

import { spawn } from "node:child_process";
import { once } from "node:events";
import { mkdtemp, rm } from "node:fs/promises";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { DatabaseSync } from "node:sqlite";
test("server restart restores exact committed Pyramid room and identical event/HP/PP/turn, no reroll", {timeout:60000},async t=>{
  const dir=await mkdtemp(join(tmpdir(),"rivals-pyramid-restart-"));
  let child=null,base="";
  const stop=async()=>{if(child&&child.exitCode===null){child.kill();await once(child,"exit");}};
  t.after(async()=>{await stop();await rm(dir,{recursive:true,force:true});});
  const boot=async()=>{
    child=spawn(process.execPath,["server/index.js"],{env:{...process.env,NODE_ENV:"test",PORT:"0",RIVALS_HOST:"127.0.0.1",RIVALS_DATA_DIR:dir,RIVALS_TRUSTED_PROXY_IPS:"",RIVALS_TEST_REGISTRATION:"1",RIVALS_NO_EVENTS:"1"},stdio:["ignore","pipe","pipe"]});
    let stderr="";child.stderr.on("data",d=>stderr+=String(d));
    base=await new Promise((resolve,reject)=>{const timeout=setTimeout(()=>reject(Error("Local test server did not start")),15000);
      child.stdout.on("data",data=>{const m=String(data).match(/127\.0\.0\.1:(\d+)/);if(m){clearTimeout(timeout);resolve(`http://127.0.0.1:${m[1]}/api/`);}});
      child.once("exit",code=>{clearTimeout(timeout);reject(Error("Local test server exited "+code+" "+stderr));});
    });
  };
  let token;
  const req=async(path,body,code=200)=>{
    const response=await fetch(base+path,{method:body===undefined?"GET":"POST",body:body===undefined?undefined:JSON.stringify(body),headers:{"Content-Type":"application/json",...(token?{Authorization:`Bearer ${token}`}:{})},signal:AbortSignal.timeout(10000)});
    const data=await response.json();assert.equal(response.status,code,`${path}: ${JSON.stringify(data)}`);return data;
  };
  await boot();
  const credentials={name:"RestartTest",email:"restarttest@example.test",password:"testing-password-123"};
  token=(await req("auth",{...credentials,register:true})).token;
  const db=new DatabaseSync(join(dir,"game.sqlite"));
  const saved=JSON.parse(db.prepare("SELECT data FROM users WHERE name=?").get(credentials.name).data);
  saved.regionChampions=["kanto","johto","hoenn","sinnoh"];
  saved.starterPending=false;saved.rivalPending=false;
  saved.tower={bp:0,best:0,symbols:{silver:true},run:null};
  saved.party=["Charizard","Blastoise","Venusaur"].map((species,i)=>({...saved.party[0],species,id:`restart-${i}`,moveIds:["tackle"],level:50,growthVersion:1}));
  saved.teamIds=saved.party.map(m=>m.id);
  db.prepare("UPDATE users SET data=? WHERE name=?").run(JSON.stringify(saved),credentials.name);
  db.close();
  const start=await req("pyramid/start",collectionBody);
  let r=start.player.tower.pyramid.run;
  const initialOffers=structuredClone(r.boonOffers);
  await stop();await boot();token=(await req("auth",credentials)).token;
  const boonState=await req("pyramid");assert.deepEqual(boonState.player.tower.pyramid.run.boonOffers,initialOffers);r=boonState.player.tower.pyramid.run;
  r=(await req("pyramid/action",{id:r.id,revision:r.revision,action:"boon",boonId:preferredBoon(r)})).player.tower.pyramid.run;
  const first=await req("pyramid/action",{id:r.id,revision:r.revision,action:"choose",nodeId:r.nodes[0].id});
  const turn=await req("move",{choice:"move 1",pyramidRevision:first.battle.tower.revision});
  assert.equal(turn.battle.ended,false);
  const choiceHash=b=>JSON.stringify({turn:b.turn,events:b.events,self:b.self,opponent:b.opponent,party:b.party,revision:b.tower.revision,request:b.request});
  const before=choiceHash(turn.battle);
  await stop();await boot();
  // Token/session may be persisted; reauthenticate the synthetic tester anyway.
  token=(await req("auth",credentials)).token;
  const resumed=await req("battle");
  assert.equal(choiceHash(resumed),before);
  const overview=await req("pyramid");assert.equal(choiceHash(overview.battle),before);
  assert.ok(!overview.player.pyramidPrivate);
  const exported=await req("account/export");assert.equal(exported.save.player.pyramidPrivate,undefined);assert.equal(exported.save.player.tower.pyramid.run,null);
  const stale=await req("move",{choice:"move 1",pyramidRevision:first.battle.tower.revision},409);assert.match(stale.error,/already played/);
  const next=await req("move",{choice:"move 1",pyramidRevision:resumed.tower.revision});assert.ok(next.battle.tower.revision>resumed.tower.revision);
  const run=next.player.tower.pyramid.run;assert.ok(run);
  const stopRun=await req("pyramid/action",{id:run.id,revision:run.revision,action:"abandon"});assert.equal(stopRun.player.tower.pyramid.run,null);
});
test("evolution, held loot, full move replacement and recruit are persistent run-only choices",()=>{
  const p=fixture(),r=begin(p);
  // Drive through legal floor progression (not arbitrary client edits) until
  // the first level-up and shard opportunities are available.
  clearFloor(p,r,"elite");action(p,r,"descend");
  win(p,r,choose(p,r,"elite"));
  const pichu=r.team.find(m=>m.species==="Pikachu");
  assert.ok(pichu.level>=10);
  assert.equal(pichu.species,"Pikachu");assert.equal(r.reward.evolutions.some(x=>x.id===pichu.id),false);
  assert.throws(()=>action(p,r,"evolve",{targetId:pichu.id,species:"Raichu"}),/not available/);
  const loot=r.reward.items[0];action(p,r,"loot",{item:loot,targetId:pichu.id});assert.equal(pichu.item,loot);
  assert.throws(()=>action(p,r,"loot",{item:loot,targetId:pichu.id}),/not available/);
  for(const offer of r.reward.moves.filter(x=>x.id===pichu.id).slice(0,2)){action(p,r,"learn",{targetId:pichu.id,move:offer.move,replace:pichu.moves[0].id});assert.ok(pichu.moves.some(x=>x.id===offer.move));}
  const resumed=JSON.parse(JSON.stringify(p));assert.equal(resumed.tower.pyramid.run.team.find(m=>m.id===pichu.id).item,loot);
  assert.equal(p.party.find(m=>m.id==="b").species,"Raichu");assert.equal(p.party.find(m=>m.id==="b").heldItem,undefined);
});
test("real API victory advances reward phase without granting ordinary catches, XP, items or journal progress", {timeout:60000},async t=>{
  const f=await battleRoomFixture(fn=>t.after(fn),{seedPlayer(p){
    p.regionChampions=["kanto","johto","hoenn","sinnoh"];p.tower={bp:0,best:0,symbols:{silver:true},run:null};
    p.party[0].species="Mewtwo";p.party[0].moveIds=["confusion"];p.party[0].nature="Modest";p.party[0].ability="Pressure";p.party[0].abilitySlot=0;
    p.party[0].ivs={hp:31,atk:31,def:31,spa:31,spd:31,spe:31};p.party[1].species="Arceus";p.party[1].moveIds=["seismictoss"];p.party[1].gender="N";p.party[1].ability="Multitype";
    p.party[2].species="Rayquaza";p.party[2].moveIds=["twister"];p.party[2].gender="N";p.party[2].ability="Air Lock";
    startPyramid(p,{ids:p.party.slice(0,3).map(m=>m.id)},13,now);
  }});
  const before=await f.ok("me",undefined,0);
  const start=await f.ok("pyramid",undefined,0);
  let run=start.player.tower.pyramid.run;
  run=(await f.ok("pyramid/action",{id:run.id,revision:run.revision,action:"boon",boonId:preferredBoon(run)},0)).player.tower.pyramid.run;
  const open=await f.ok("pyramid/action",{id:run.id,revision:run.revision,action:"choose",nodeId:run.nodes[0].id},0);
  let b=open.battle,last=open,attempts=0;
  while(!b.ended&&attempts++<35){
    // If a Dark-type wild Pokémon is immune to Confusion, use Seismic Toss.
    const foeTypes=b.opponent?.types||[],isDark=foeTypes.includes("Dark");
    let choice;
    if(b.request.forceSwitch?.[0]||isDark&&b.self.species==="Mewtwo"){
      const i=b.party.findIndex(m=>!m.fainted&&!m.active);
      assert.ok(i>=0);choice=`switch ${i+1}`;
    }else{
      const moves=b.request.active[0].moves;
      const i=moves.findIndex(m=>!m.disabled&&["confusion","seismictoss","twister"].includes(m.id));
      choice=`move ${i<0?1:i+1}`;
    }
    last=await f.ok("move",{choice,pyramidRevision:b.tower.revision},0);b=last.battle;
  }
  assert.ok(b.ended);assert.equal(b.tower.result.won,true);
  const r=last.player.tower.pyramid.run;assert.equal(r.phase,"reward");assert.equal(r.room,1);assert.equal(r.cleared,0);
  assert.equal(!!r.reward.catch,r.supplies.ball>0);assert.ok(r.team.some(m=>m.level>5));
  const summary=r.reward.summary;
  assert.deepEqual(b.tower.result.summary,summary);
  assert.equal(summary.kind,"wild");assert.equal(summary.moneyEarned,r.money);assert.equal(summary.bpEarned,0);
  assert.equal(summary.team.length,3);assert.ok(summary.team.some(m=>m.xpGained>0&&m.levelBefore===5&&m.levelAfter>5));
  assert.deepEqual((await f.ok("pyramid",undefined,0)).player.tower.pyramid.run.reward.summary,summary);
  assert.equal(last.player.tower.bp,before.tower.bp);
  assert.equal(run.money,0);assert.equal(r.money,Math.floor(pyramidBattleMoney(1,"wild")*(run.boons.some(x=>x.id==="prospector")?1.2:1)));assert.equal(r.moneyEarned,r.money);assert.equal(r.reward.moneyEarned,r.money);assert.equal(b.tower.result.runMoneyEarned,r.money);assert.equal(b.tower.result.runMoney,r.money);
  // Unchanging permanent fields on the API profiles, not just the unit object.
  for(const key of ["money","research","balls","great","ultra","tickets"])assert.equal(last.player[key],start.player[key]);
  for(const mon of start.player.party){const live=last.player.party.find(m=>m.id===mon.id);for(const k of ["level","species","moveIds","heldItem","xp","evs"])assert.deepEqual(live[k],mon[k]);}
  const next=await f.ok("pyramid/action",{id:r.id,revision:r.revision,action:"descend"},0);
  assert.equal(next.player.tower.pyramid.run.room,2);assert.equal(next.player.tower.pyramid.run.phase,"route");
});

test("deep floor growth reaches Lv55 final evolutions during Act II and enemies scale above Lv50",()=>{
  const p=fixture();
  p.party[0].species="Dragonite";p.party[1].species="Tyranitar";
  const original=structuredClone(p.party),r=begin(p);
  assert.deepEqual(r.team.map(m=>m.species),["Dratini","Larvitar","Gastly"]);
  const evolveAll=()=>{
    for(const m of r.team.slice(0,2)){
      const offer=r.reward.evolutions.find(x=>x.id===m.id);
      if(offer?.targets.length)action(p,r,"evolve",{targetId:m.id,species:offer.targets[0]});
    }
  };
  const levels=[];
  for(let floor=1;floor<=30;floor++){
    const wild=choose(p,r,"wild");
    if(floor===20)assert.ok(wild.battle.p2.pokemon[0].level>50,"Act II late wild foes should exceed Lv50");
    win(p,r,wild);evolveAll();
    if(floor===20){
      assert.ok(r.team[0].level>=55&&r.team[1].level>=55);
      assert.deepEqual(r.team.slice(0,2).map(m=>m.species),["Dragonite","Tyranitar"],"final natural evolutions occur by Act II Champion");
    }
    action(p,r,"descend");
    const safe=r.nodes.find(n=>["supply","event","recovery"].includes(n.kind));pyramidBattleSetup(p,r,safe.id,undefined,now);
    evolveAll();action(p,r,"descend");
    const guardian=choose(p,r,"guardian");
    if(floor===30)assert.ok(guardian.battle.p2.pokemon.every(m=>m.level>=90&&m.level<=PYRAMID_LEVEL_CAP));
    win(p,r,guardian);evolveAll();
    levels.push(r.team[0].level);
    if(floor<=3)assert.equal(r.team[0].species,"Dratini");
    assert.ok(r.team.every(m=>m.level<=pyramidFloorLevelCap(floor)));
    if(floor<30)action(p,r,"descend");
  }
  assert.ok(levels[9]>=36&&levels[9]<=40);assert.ok(levels[19]>=67&&levels[19]<=70);assert.ok(levels[29]>=98&&levels[29]<=100);
  assert.deepEqual(p.party,original);
});
test("combat-heavy routes cannot over-level; Act caps 40/70/100 apply to every run-only member",()=>{
  const p=fixture(),r=begin(p);
  for(let f=1;f<=30;f++){
    for(let room=1;room<=3;room++){
      const e=choose(p,r,room===3?"guardian":"elite");
      assert.ok(e.battle.p2.pokemon.every(m=>m.level<=PYRAMID_LEVEL_CAP));
      win(p,r,e);
      assert.ok(r.team.every(m=>m.level<=pyramidFloorLevelCap(f)));
      if(room===3&&f%10===0)assert.ok(r.team.every(m=>m.level===pyramidFloorLevelCap(f)),"act caps");
      if(room<3||f<30)action(p,r,"descend");
    }
  }
  assert.ok(r.team.every(m=>m.level===PYRAMID_LEVEL_CAP));
});
test("Pyramid egg incubation gets one credit per completed battle, never per duplicate, noncombat or abandon",()=>{
  for(const won of [true,false]){
    const p=fixture(),active={id:"active",tier:"common",since:now,winsDone:0},spare={id:"spare",tier:"common",since:null,winsDone:0};
    p.eggs={list:[active,spare]};
    const r=begin(p),e=choose(p,r,"wild");
    assert.equal(settlePyramidBattle(p,e,now),false);assert.equal(active.winsDone,0);
    const defeated=won?e.battle.p2.pokemon:e.battle.p1.pokemon;
    for(const m of defeated){m.hp=0;m.fainted=true;}
    e.battle.win(won?"p1":"p2");
    assert.equal(settlePyramidBattle(p,e,now),true);assert.equal(active.winsDone,1);assert.equal(spare.winsDone,0);
    assert.equal(settlePyramidBattle(p,e,now),false);assert.equal(active.winsDone,1);
    if(won){
      action(p,r,"descend");
      const safe=r.nodes.find(n=>["supply","event","recovery"].includes(n.kind));pyramidBattleSetup(p,r,safe.id,undefined,now);
      assert.equal(active.winsDone,1);action(p,r,"abandon");assert.equal(active.winsDone,1);
    }
    e.battle.destroy();
  }
  const p=fixture(),egg={tier:"common",since:now,winsDone:0};p.eggs={list:[egg]};
  const r=begin(p),e=choose(p,r,"wild");action(p,r,"abandon");
  e.battle.win("p1");assert.equal(settlePyramidBattle(p,e,now),false);assert.equal(egg.winsDone,0);e.battle.destroy();
});

test("repeat wild throws consume one ball per attempt, improve flee danger, survive serialized reload, and stop once caught",()=>{
  const p=fixture(),r=begin(p,12),original=structuredClone(p.party);
  r.supplies.ball=4;win(p,r,choose(p,r,"wild"));
  // Deterministic seed 12: Mudkip breaks free twice, then gets caught.
  assert.equal(r.reward.catch.species,"Mudkip");assert.equal(r.reward.catch.attempts,0);assert.equal(r.reward.catch.fleeChance,.15);
  const old=r.revision,firstCount=r.supplies.ball,chance=r.reward.catch.chance;
  action(p,r,"catch");
  assert.equal(r.reward.catchOutcome,"failed");assert.equal(r.reward.catch.attempts,1);assert.equal(r.reward.catch.fleeChance,.30);
  assert.equal(r.reward.catch.chance,chance);assert.equal(r.supplies.ball,firstCount-1);
  assert.throws(()=>pyramidAction(p,{id:r.id,revision:old,action:"catch"}),/already changed/);
  assert.equal(r.supplies.ball,firstCount-1);
  const saved=JSON.stringify(p),restored=JSON.parse(saved),resumed=restored.tower.pyramid.run;
  for(const [player,run] of [[p,r],[restored,resumed]]){
    action(player,run,"catch");assert.equal(run.reward.catchOutcome,"failed");assert.equal(run.reward.catch.attempts,2);assert.equal(run.reward.catch.fleeChance,.45);
    action(player,run,"catch");assert.equal(run.reward.catchOutcome,"caught");assert.equal(run.reward.catch,null);assert.equal(run.supplies.ball,firstCount-3);
    assert.equal(run.reward.recruit.species,"Mudkip");assert.equal(run.reward.recruit.hp,Math.ceil(run.reward.recruit.maxhp*.5));
    assert.throws(()=>action(player,run,"catch"),/No defeated wild/);
    assert.deepEqual(player.party,original);
  }
  assert.deepEqual(r,resumed); // the seed, attempt index and outcome survive reload exactly
  assert.deepEqual([0,1,2,3,4,5,8,10].map(x=>pyramidFleeChance(x)),[.15,.3,.45,.6,.75,.75,.75,.75]);
});
test("failed wild throws stop at flee, exhausted balls, or explicit departure, never charge afterwards",()=>{
  for(const {seed,count,outcomes} of [
    {seed:3,count:5,outcomes:["failed","failed","failed","fled"]},
    {seed:9,count:5,outcomes:["fled"]},
    {seed:3,count:1,outcomes:["exhausted"]},
  ]){
    const p=fixture(),r=begin(p,seed);r.supplies.ball=count;win(p,r,choose(p,r,"wild"));
    const initial=r.supplies.ball;
    if(outcomes[0]==="exhausted")r.supplies.ball=1; // ignore guaranteed/random room supply, assert exact final-ball behavior
    const before=r.supplies.ball;
    for(const expected of outcomes){action(p,r,"catch");assert.equal(r.reward.catchOutcome,expected);}
    assert.equal(r.reward.catch,null);assert.equal(r.reward.recruit,null);
    assert.equal(r.supplies.ball,before-outcomes.length);
    assert.throws(()=>action(p,r,"catch"),/No defeated wild/);
    assert.equal(r.supplies.ball,before-outcomes.length);
  }
  const p=fixture(),r=begin(p,10);r.supplies.ball=4;win(p,r,choose(p,r,"wild"));
  action(p,r,"catch");assert.equal(r.reward.catchOutcome,"failed");
  const count=r.supplies.ball;action(p,r,"skipCatch");assert.equal(r.reward.catchOutcome,"left");assert.equal(r.reward.catch,null);assert.equal(r.supplies.ball,count);
  assert.throws(()=>action(p,r,"catch"),/No defeated wild/);
  const q=fixture(),v=begin(q,10);v.supplies.ball=1;win(q,v,choose(q,v,"wild"));v.supplies.ball=0;
  assert.ok(v.reward.catch);assert.throws(()=>action(q,v,"catch"),/Find a Poké Ball/);assert.equal(v.reward.catch.attempts,0);
});
test("purchased rare run Nature Mint and Ability Pill change only legal traits, update exact engine stats, and consume once",()=>{
  const p=fixture();
  p.party[2].species="Machamp";p.party[2].ability="Guts";p.party[2].abilitySlot=0;
  p.party[2].nature="Modest";p.party[2].ivs={hp:31,atk:31,def:31,spa:31,spd:31,spe:31};
  p.builds=[{id:"saved-build",pokemonId:"a",name:"Original build",moves:["flamethrower"],item:null}];
  const original=structuredClone({party:p.party,builds:p.builds,items:p.items});
  const r=startPyramid(p,{ids:p.teamIds,builds:{a:"saved-build"}},13,now);
  assert.equal(r.supplies.natureMint,0);assert.equal(r.supplies.abilityPill,0);
  // Seed 13 offers a Mint in floor 3's shop, and a Pill in floor 4.
  for(let i=1;i<=4;i++){
    win(p,r,choose(p,r,"trainer"));action(p,r,"descend");
    const safe=r.nodes.find(n=>["supply","event","recovery"].includes(n.kind));pyramidBattleSetup(p,r,safe.id,undefined,now);
    if(i===3||i===4){
      const id=i===3?"natureMint":"abilityPill",row=r.reward.shop.items.find(item=>item.id===id);
      assert.ok(row);assert.equal(row.stock,1);assert.equal(r.supplies[id],0);
      const balance=r.money;
      action(p,r,"buy",{item:id,quantity:1});assert.equal(r.money,balance-row.price);assert.equal(r.supplies[id],1);
      assert.throws(()=>action(p,r,"buy",{item:id,quantity:1}),/available in this shop/);
    }
    action(p,r,"descend");
    const traitBalance=[r.supplies.natureMint,r.supplies.abilityPill];
    win(p,r,choose(p,r,"guardian"));assert.deepEqual([r.supplies.natureMint,r.supplies.abilityPill],traitBalance);
    if(i<=2)assert.deepEqual(traitBalance,[0,0]);
    if(i<4)action(p,r,"descend");
  }
  assert.equal(r.supplies.natureMint,1);assert.equal(r.supplies.abilityPill,1);
  const mon=r.team[2];assert.equal(mon.species,"Machop");
  const otherAbility=mon.abilityOptions.find(a=>a!==mon.ability);assert.ok(otherAbility);
  assert.equal(mon.stats.hp,mon.maxhp);assert.equal(Object.keys(mon.stats).length,6);
  const before=structuredClone(mon.stats),hp=mon.hp,rev=r.revision;
  assert.throws(()=>action(p,r,"item",{item:"natureMint",targetId:mon.id,nature:"Bad nature"}),/valid nature/);
  assert.throws(()=>action(p,r,"item",{item:"natureMint",targetId:mon.id,nature:mon.nature}),/valid nature/);
  assert.throws(()=>action(p,r,"item",{item:"abilityPill",targetId:mon.id,ability:"Wonder Guard"}),/different ability/);
  assert.throws(()=>action(p,r,"item",{item:"abilityPill",targetId:mon.id,ability:mon.ability}),/different ability/);
  assert.equal(r.revision,rev);assert.equal(r.supplies.natureMint,1);assert.equal(r.supplies.abilityPill,1);
  action(p,r,"item",{item:"natureMint",targetId:mon.id,nature:"Adamant"});
  assert.equal(mon.nature,"Adamant");assert.equal(r.supplies.natureMint,0);assert.equal(mon.hp,hp);assert.equal(mon.stats.hp,before.hp);
  assert.ok(mon.stats.atk>before.atk);assert.ok(mon.stats.spa<before.spa);
  assert.throws(()=>pyramidAction(p,{id:r.id,revision:rev,action:"item",item:"natureMint",targetId:mon.id,nature:"Timid"}),/already changed/);
  assert.throws(()=>action(p,r,"item",{item:"natureMint",targetId:mon.id,nature:"Timid"}),/don't have/);
  action(p,r,"item",{item:"abilityPill",targetId:mon.id,ability:otherAbility});
  assert.equal(mon.ability,otherAbility);assert.equal(r.supplies.abilityPill,0);
  const saved=JSON.parse(JSON.stringify(p)),copy=saved.tower.pyramid.run.team[2];
  assert.equal(copy.ability,otherAbility);assert.equal(copy.nature,"Adamant");assert.deepEqual(copy.stats,mon.stats);
  action(p,r,"descend");
  const e=choose(p,r,"wild"),battleMon=e.battle.p1.pokemon.find(m=>m.set.rivalsId===mon.id);
  assert.equal(battleMon.set.nature,"Adamant");assert.equal(battleMon.set.ability,otherAbility);
  for(const k of ["atk","def","spa","spd","spe"])assert.equal(battleMon.storedStats[k],mon.stats[k],`exact ${k}`);
  assert.equal(battleMon.maxhp,mon.stats.hp);e.battle.destroy();
  assert.deepEqual({party:p.party,builds:p.builds,items:p.items},original);
});
test("authenticated API validates run-only traits and repeated catches, with the same saved catch state after reload", {timeout:60000},async t=>{
  const f=await battleRoomFixture(fn=>t.after(fn),{seedPlayer(p,i){
    if(i!==0)return;
    p.regionChampions=["kanto","johto","hoenn","sinnoh"];p.tower={bp:0,best:0,symbols:{silver:true},run:null};
    p.party[2].species="Machamp";p.party[2].ability="Guts";p.party[2].abilitySlot=0;p.party[2].nature="Modest";
    const r=startPyramid(p,{ids:p.party.slice(0,3).map(m=>m.id)},10,now);r.supplies.ball=4;r.supplies.natureMint=1;r.supplies.abilityPill=1;
    win(p,r,choose(p,r,"wild"));
  }});
  const me=await f.ok("me",undefined,0),r=me.tower.pyramid.run;
  assert.equal(me.pyramidPrivate,undefined);assert.equal(r.reward.catch.species,"Exeggcute");
  const original=me.party;
  const call=async(run,body,status=200)=>f.ok("pyramid/action",{id:run.id,revision:run.revision,...body},0,status);
  const m=r.team[2],alternate=m.abilityOptions.find(name=>name!==m.ability);assert.ok(alternate);
  assert.ok(m.stats.atk>0);
  await call(r,{action:"item",item:"natureMint",targetId:m.id,nature:"No nature"},400);
  await call(r,{action:"item",item:"abilityPill",targetId:m.id,ability:"Wonder Guard"},400);
  const afterError=(await f.ok("me",undefined,0)).tower.pyramid.run;
  assert.equal(afterError.revision,r.revision);assert.equal(afterError.supplies.natureMint,1);assert.equal(afterError.supplies.abilityPill,1);
  let next=(await call(r,{action:"item",item:"natureMint",targetId:m.id,nature:"Adamant"})).player.tower.pyramid.run;
  assert.equal(next.supplies.natureMint,0);assert.equal(next.team[2].nature,"Adamant");
  next=(await call(next,{action:"item",item:"abilityPill",targetId:m.id,ability:alternate})).player.tower.pyramid.run;
  assert.equal(next.supplies.abilityPill,0);assert.equal(next.team[2].ability,alternate);
  const before=next,afterFirst=(await call(before,{action:"catch"})).player.tower.pyramid.run;
  assert.equal(afterFirst.reward.catchOutcome,"failed");assert.equal(afterFirst.reward.catch.attempts,1);assert.equal(afterFirst.supplies.ball,before.supplies.ball-1);
  await call(before,{action:"catch"},400);
  const resumed=(await f.ok("pyramid",undefined,0)).player.tower.pyramid.run;
  assert.deepEqual(resumed,afterFirst);
  const afterSecond=await call(resumed,{action:"catch"}),caught=afterSecond.player.tower.pyramid.run;
  assert.equal(caught.reward.catchOutcome,"caught");assert.equal(caught.reward.catch,null);assert.equal(caught.reward.recruit.species,"Exeggcute");assert.equal(caught.supplies.ball,before.supplies.ball-2);
  for(const mon of original){
    const live=afterSecond.player.party.find(m=>m.id===mon.id);
    for(const key of ["species","level","nature","ability","abilitySlot","ivs","evs","moveIds","heldItem"])assert.deepEqual(live[key],mon[key]);
  }
  assert.equal(afterSecond.player.pyramidPrivate,undefined);
});

test("Supply Shop opens no free loot, persists deterministic stock and prices, validates capacity, quantity, money and stale revisions",()=>{
  const p=fixture(),r=begin(p,13),wallet=p.money,bag=structuredClone(p.items);
  assert.equal(r.money,0);assert.equal(r.moneyEarned,0);assert.equal(r.moneySpent,0);
  win(p,r,choose(p,r,"trainer"));assert.equal(r.money,130);assert.equal(r.reward.moneyEarned,130);assert.equal(p.money,wallet);
  action(p,r,"descend");const beforeSupplies=structuredClone(r.supplies),routeRevision=r.revision;
  const node=r.nodes.find(n=>n.kind==="supply");assert.equal(node.label,"Supply Shop");
  const startBalance=r.money;
  pyramidBattleSetup(p,r,node.id,undefined,now);
  assert.deepEqual(r.supplies,beforeSupplies);assert.equal(r.money,startBalance);assert.deepEqual(r.reward.items,[]);
  assert.equal(r.reward.moneyEarned,0);assert.ok(r.reward.shop.items.length>=5);assert.equal(r.reward.shop.items.some(x=>["natureMint","abilityPill"].includes(x.id)),false);
  const offer=r.reward.shop.items.find(x=>x.id==="ball");assert.equal(offer.price,60);assert.equal(offer.stock,4);
  assert.throws(()=>pyramidAction(p,{id:r.id,revision:routeRevision,action:"choose",nodeId:node.id}),/already changed/);
  assert.throws(()=>pyramidBattleSetup(p,r,node.id,undefined,now),/finishing this one/);
  const old=r.revision;
  for(const invalid of [
    {item:"natureMint",quantity:1},{item:"ball",quantity:-1},{item:"ball",quantity:1.5},{item:"ball",quantity:"1"},{item:"ball",quantity:5},{item:"revive",quantity:1},
  ])assert.throws(()=>action(p,r,"buy",invalid));
  assert.equal(r.revision,old);assert.equal(r.money,startBalance);assert.equal(offer.stock,4);
  action(p,r,"buy",{item:"ball",quantity:2});
  assert.equal(r.money,10);assert.equal(r.moneySpent,120);assert.equal(r.supplies.ball,beforeSupplies.ball+2);assert.equal(offer.stock,2);
  assert.throws(()=>pyramidAction(p,{id:r.id,revision:old,action:"buy",item:"ball",quantity:2}),/already changed/);
  assert.throws(()=>action(p,r,"buy",{item:"potion",quantity:1}),/Not enough run Pokédollars/);
  assert.deepEqual(JSON.parse(JSON.stringify(p)).tower.pyramid.run,r);
  assert.equal(r.money,10);assert.equal(r.moneySpent,120);assert.deepEqual(p.items,bag);assert.equal(p.money,wallet);
  // Simulate a full run stack to exercise the cap independently of funding.
  r.supplies.ball=9;r.money=100;
  const capRevision=r.revision;
  assert.throws(()=>action(p,r,"buy",{item:"ball",quantity:1}),/at most 9/);
  assert.equal(r.revision,capRevision);assert.equal(r.money,100);assert.equal(offer.stock,2);
  r.supplies.ball=8;action(p,r,"buy",{item:"ball",quantity:1});assert.equal(r.supplies.ball,9);assert.equal(offer.stock,1);
  action(p,r,"descend");
  assert.throws(()=>action(p,r,"buy",{item:"ball",quantity:1}),/Finish a room/);
  assert.equal(r.reward,null);assert.equal(p.money,wallet);
});
test("rare traits are never guaranteed by Guardians or given away by shops; an Elite rare find is real and gated by floor",()=>{
  const p=fixture(),r=begin(p,17);
  assert.equal(r.supplies.natureMint,0);assert.equal(r.supplies.abilityPill,0);
  win(p,r,choose(p,r,"elite"));assert.equal(r.supplies.natureMint,0);assert.equal(r.supplies.abilityPill,0);
  action(p,r,"descend");const safe=r.nodes.find(n=>["supply","event","recovery"].includes(n.kind));pyramidBattleSetup(p,r,safe.id,undefined,now);
  action(p,r,"descend");win(p,r,choose(p,r,"guardian"));assert.equal(r.supplies.natureMint,0);assert.equal(r.supplies.abilityPill,0);
  action(p,r,"descend");
  win(p,r,choose(p,r,"elite"));assert.equal(r.floor,2);assert.equal(r.supplies.natureMint,1);assert.equal(r.supplies.abilityPill,0);
  assert.ok(r.history.some(x=>x.text.includes("Rare find:")));
  action(p,r,"descend");const n=r.nodes.find(x=>["supply","event","recovery"].includes(x.kind));pyramidBattleSetup(p,r,n.id,undefined,now);action(p,r,"descend");
  const before=[r.supplies.natureMint,r.supplies.abilityPill];win(p,r,choose(p,r,"guardian"));
  assert.deepEqual([r.supplies.natureMint,r.supplies.abilityPill],before);
});
test("authenticated API Supply Shop honors run wallet and stock across requests, extraction discards money", {timeout:60000},async t=>{
  const f=await battleRoomFixture(fn=>t.after(fn),{seedPlayer(p,i){
    if(i>1)return;
    p.regionChampions=["kanto","johto","hoenn","sinnoh"];p.tower={bp:0,best:0,symbols:{silver:true},run:null};p.tickets=3;
    const r=startPyramid(p,{ids:p.party.slice(0,3).map(m=>m.id)},13,now);
    for(let floor=1;floor<=2;floor++){clearFloor(p,r,"trainer");action(p,r,"descend");}
    if(i===1)clearFloor(p,r,"trainer");
    else {win(p,r,choose(p,r,"trainer"));action(p,r,"descend");}
  }});
  const profile=await f.ok("me",undefined,0),r=profile.tower.pyramid.run;
  assert.equal(r.floor,3);assert.equal(r.room,2);assert.ok(r.money>500);
  const wallet=profile.money,items=structuredClone(profile.items);
  const api=async(run,body,status=200)=>f.ok("pyramid/action",{id:run.id,revision:run.revision,...body},0,status);
  const opened=await api(r,{action:"choose",nodeId:r.nodes.find(n=>n.kind==="supply").id});
  const shop=opened.player.tower.pyramid.run,priceRow=shop.reward.shop.items.find(x=>x.id==="natureMint");
  assert.ok(priceRow);assert.equal(priceRow.price,465);assert.equal(priceRow.stock,1);assert.equal(shop.supplies.natureMint,0);
  assert.equal(opened.player.money,wallet);assert.deepEqual(opened.player.items,items);assert.deepEqual(shop.supplies,r.supplies);
  const bought=await api(shop,{action:"buy",item:"natureMint",quantity:1}),after=bought.player.tower.pyramid.run;
  assert.equal(after.money,shop.money-priceRow.price);assert.equal(after.moneySpent,priceRow.price);assert.equal(after.supplies.natureMint,1);
  assert.equal(after.reward.shop.items.find(x=>x.id==="natureMint").stock,0);
  assert.equal(bought.player.money,wallet);assert.deepEqual(bought.player.items,items);
  await api(shop,{action:"buy",item:"natureMint",quantity:1},400);
  await api(after,{action:"buy",item:"natureMint",quantity:1},400);
  const resumed=(await f.ok("pyramid",undefined,0)).player.tower.pyramid.run;assert.deepEqual(resumed,after);
  const guardian=(await api(resumed,{action:"descend"})).player.tower.pyramid.run;
  // Exit from an unfinished floor forfeits only unbanked BP and all remaining run money.
  const ended=await api(guardian,{action:"abandon"});
  assert.equal(ended.player.tower.pyramid.run,null);
  assert.equal(ended.player.tower.pyramid.lastRun.moneyDiscarded,after.money);
  assert.equal(ended.player.tower.pyramid.lastRun.moneySpent,priceRow.price);
  assert.equal(ended.player.money,wallet);assert.deepEqual(ended.player.items,items);
  const checkpoint=await f.ok("me",undefined,1),cr=checkpoint.tower.pyramid.run;
  assert.equal(cr.cleared,3);assert.equal(cr.bankedBP,6);assert.ok(cr.money>0);
  const extracted=await f.ok("pyramid/action",{id:cr.id,revision:cr.revision,action:"extract"},1);
  assert.equal(extracted.player.tower.pyramid.lastRun.reason,"extracted");
  assert.equal(extracted.player.tower.pyramid.lastRun.moneyDiscarded,cr.money);
  assert.equal(extracted.player.tower.bp,checkpoint.tower.bp+(cr.pendingSecuredBP||0));
  assert.equal(extracted.player.money,checkpoint.money);assert.deepEqual(extracted.player.items,checkpoint.items);
  const restarted=await f.ok("pyramid/start",collectionBody,1);
  assert.equal(restarted.player.tower.pyramid.run.money,0);assert.equal(restarted.player.tower.pyramid.run.moneyEarned,0);assert.equal(restarted.player.tower.pyramid.run.moneySpent,0);
  assert.equal(restarted.player.money,checkpoint.money);
});

test("three optional Supply Shop paths every Act, even on an otherwise shop-less deterministic route",()=>{
  const p=fixture(),r=begin(p,6),shops=[];
  for(let floor=1;floor<=30;floor++){
    win(p,r,choose(p,r,"wild"));action(p,r,"descend");
    assert.equal(r.nodes.length,3);assert.ok(r.nodes.some(n=>n.kind==="elite"));
    const shop=r.nodes.find(n=>n.kind==="supply");if(shop)shops.push(floor);
    const safe=r.nodes.find(n=>["supply","event","recovery"].includes(n.kind));pyramidBattleSetup(p,r,safe.id,undefined,now);
    action(p,r,"descend");win(p,r,choose(p,r,"guardian"));if(floor<30)action(p,r,"descend");
  }
  for(const floor of [2,5,8,12,15,18,22,25,28])assert.ok(shops.includes(floor));
});

test("Act boon offers stay immutable across reload, never repeat even unchosen, and extraction works between Acts",()=>{
  const p=fixture(),r=startPyramid(p,{ids:p.teamIds},13,now),seen=[];
  for(let act=1;act<=3;act++){
    assert.equal(r.phase,"boon");assert.equal(r.act,act);assert.equal(r.nodes.length,0);assert.equal(r.boonOffers.length,3);
    assert.deepEqual(JSON.parse(JSON.stringify(p)).tower.pyramid.run.boonOffers,r.boonOffers);
    const rev=r.revision;
    assert.throws(()=>chooseBoon(p,r,"not-a-boon"));assert.equal(r.revision,rev);
    assert.ok(r.boonOffers.every(x=>!seen.includes(x.id)));seen.push(...r.boonOffers.map(x=>x.id));
    const id=r.boonOffers[0].id;chooseBoon(p,r,id);
    assert.throws(()=>pyramidAction(p,{id:r.id,revision:rev,action:"boon",boonId:id}),/already changed/);
    for(let f=1;f<=10;f++){
      clearFloor(p,r);
      if(f<10)action(p,r,"descend");
    }
    if(act<3)pyramidAction(p,{id:r.id,revision:r.revision,action:"descend"},now);
    if(act===2){
      const copy=JSON.parse(JSON.stringify(p)),rr=copy.tower.pyramid.run;
      const end=pyramidAction(copy,{id:rr.id,revision:rr.revision,action:"extract"},now);
      assert.equal(end.cleared,20);assert.equal(end.bankedBP,72);assert.equal(end.clearedAct,2);
    }
  }
  assert.equal(new Set(seen).size,9);assert.equal(r.boons.length,3);
});

test("every boon and relic passive applies in real settlements, with bounded additive modifiers",()=>{
  const p=fixture(),r=startPyramid(p,{ids:p.teamIds},12,now);
  chooseBoon(p,r,"medic");
  // Build a synthetic collection of already earned passives to isolate effect
  // arithmetic; acquisition itself is exercised through genuine reward/shop paths.
  r.boons=PYRAMID_BOONS.map(x=>({...x}));r.relics=PYRAMID_RELICS.slice(0,8).map(x=>({...x}));
  const e=choose(p,r,"elite"),m=e.battle.p1.pokemon[0];
  m.hp=1;m.baseMoveSlots[0].pp-=5;m.status="par";
  const oldMax=m.maxhp,oldPP=m.baseMoveSlots[0].pp;
  const supplies=()=>Object.values(r.supplies).reduce((a,b)=>a+b,0);
  const before=supplies();
  win(p,r,e);
  const member=r.team[0];
  assert.equal(member.level,9); // base Elite +3, Journal +1, cap10
  assert.equal(member.hp,Math.min(member.maxhp,1+member.maxhp-oldMax+Math.ceil(member.maxhp*.13)));
  assert.equal(member.moves[0].pp,oldPP+1);assert.equal(member.status,"");
  assert.equal(r.reward.moneyEarned,Math.floor(pyramidBattleMoney(1,"elite")*1.3));
  assert.equal(supplies(),before+3); // base two + Forager
  action(p,r,"descend");
  const safe=r.nodes.find(n=>["supply","event","recovery"].includes(n.kind));
  pyramidBattleSetup(p,r,safe.id,undefined,now);
  if(r.reward.shop){const ball=r.reward.shop.items.find(x=>x.id==="ball");assert.equal(ball.price,45);}
  action(p,r,"descend");
  const boss=choose(p,r,"guardian"),lead=boss.battle.p1.pokemon[0],fallen=boss.battle.p1.pokemon[1];
  lead.baseMoveSlots[0].pp-=4;const pp=lead.baseMoveSlots[0].pp;
  lead.status="brn";fallen.hp=0;fallen.fainted=true;
  const oldSupply=supplies();win(p,r,boss);
  assert.equal(r.team[0].level,10);assert.equal(r.team[0].moves[0].pp,pp+3);assert.equal(r.team[0].status,"");
  assert.equal(r.team[1].hp,Math.ceil(r.team[1].maxhp*.25));assert.equal(r.boonUses[1],true);assert.equal(supplies(),oldSupply+3);
  action(p,r,"descend");
  r.supplies.ball=1;win(p,r,choose(p,r,"wild"));
  assert.equal(r.reward.catch.fleeChance,.05);assert.ok(r.reward.catch.chance<=.95);
  action(p,r,"descend");const room=r.nodes.find(n=>["supply","event","recovery"].includes(n.kind));pyramidBattleSetup(p,r,room.id,undefined,now);
  action(p,r,"descend");
  const next=choose(p,r,"guardian");next.battle.p1.pokemon[1].hp=0;next.battle.p1.pokemon[1].fainted=true;win(p,r,next);
  assert.equal(r.team[1].hp,0);assert.equal(r.boonUses[1],true);
  assert.equal(p.money,12);assert.deepEqual(p.items,{oranberry:4});
});

test("earned Elite relic choices remain deterministic and cannot grant twice or take the other option",()=>{
  const p=fixture(),r=begin(p,3);clearFloor(p,r);action(p,r,"descend");
  win(p,r,choose(p,r,"elite"));
  assert.equal(r.reward.relicSource,"elite");assert.equal(r.reward.relicOffers.length,2);
  assert.deepEqual(JSON.parse(JSON.stringify(p)).tower.pyramid.run.reward.relicOffers,r.reward.relicOffers);
  const [one,two]=r.reward.relicOffers,rev=r.revision;
  action(p,r,"relic",{relicId:one.id});assert.equal(r.relics[0].id,one.id);
  assert.equal(r.relics[0].source,"elite");assert.equal(r.reward.relicOffers.length,0);
  assert.throws(()=>pyramidAction(p,{id:r.id,revision:rev,action:"relic",relicId:one.id}),/already changed/);
  assert.throws(()=>action(p,r,"relic",{relicId:two.id}),/offered/);
  assert.equal(r.relics.length,1);assert.equal(p.items[one.id],undefined);
});

test("actual authenticated relic shop purchases one permanent run passive once and leaves account wallet unchanged",{timeout:60000},async t=>{
  const f=await battleRoomFixture(fn=>t.after(fn),{seedPlayer(p,i){
    if(i)return;
    p.regionChampions=["kanto","johto","hoenn","sinnoh"];p.tower={bp:0,best:0,symbols:{silver:true},run:null};
    const r=startPyramid(p,{ids:p.party.slice(0,3).map(m=>m.id)},5,now);
    for(let floor=1;floor<=2;floor++){clearFloor(p,r,"elite");action(p,r,"descend");}
    win(p,r,choose(p,r,"elite"));action(p,r,"descend");
  }});
  const profile=await f.ok("me",undefined,0),r=profile.tower.pyramid.run, wallet=profile.money;
  const api=async(run,body,status=200)=>f.ok("pyramid/action",{id:run.id,revision:run.revision,...body},0,status);
  const shop=(await api(r,{action:"choose",nodeId:r.nodes.find(n=>n.kind==="supply").id})).player.tower.pyramid.run;
  const row=shop.reward.shop.items.find(x=>x.kind==="relic");assert.ok(row);assert.ok(shop.money>=row.price);
  const purchased=await api(shop,{action:"buy",item:row.id,quantity:1}),after=purchased.player.tower.pyramid.run;
  assert.equal(after.money,shop.money-row.price);assert.equal(after.relics[0].id,row.id);
  assert.equal(after.relics[0].source,"shop");assert.equal(after.reward.shop.items.find(x=>x.id===row.id).stock,0);
  assert.equal(after.supplies[row.id],undefined);assert.equal(purchased.player.money,wallet);
  await api(shop,{action:"buy",item:row.id,quantity:1},400);await api(after,{action:"buy",item:row.id,quantity:1},400);
  assert.deepEqual((await f.ok("pyramid",undefined,0)).player.tower.pyramid.run,after);
});

test("entry preview matches authoritative starter copies including non-evolvers, forms, shiny and build identity; kit is free",()=>{
 const p=fixture();p.party[0]={...p.party[0],species:"Rotom",form:2,gender:"N",shiny:true,nickname:"Wash"};
 p.party[1]={...p.party[1],species:"Garchomp",shiny:true};p.party[2]={...p.party[2],species:"Mewtwo",gender:"N"};
 p.builds=[{id:"saved",pokemonId:"b",name:"Chomper",moves:["earthquake"],item:null}];
 const before=structuredClone({party:p.party,items:p.items,builds:p.builds,money:p.money,tickets:p.tickets});
 const r=startPyramid(p,{ids:p.teamIds,builds:{b:"saved"}},12,now);
 for(const [i,source] of p.party.entries()){
   const preview=pyramidEntryPreview(source),copy=r.team[i];
   for(const key of ["species","form","shiny","level","sourceId","name"])assert.equal(copy[key],preview[key]);
 }
 assert.equal(r.team[0].species,"Rotom");assert.equal(r.team[0].form,2);assert.equal(r.team[1].species,"Gible");assert.equal(r.team[2].species,"Mewtwo");
 assert.equal(r.team[1].sourceBuildId,"saved");assert.equal(r.team[1].sourceBuildName,"Chomper");
 assert.deepEqual(r.supplies,PYRAMID_START_SUPPLIES);assert.equal(r.money,0);
 assert.deepEqual({party:p.party,items:p.items,builds:p.builds,money:p.money,tickets:p.tickets},before);
});

test("zero-ball wild victory has no catch prompt; battle-earned ball can still recruit, immutable summary reconciles all gains",()=>{
 let empty,withBall;
 for(let seed=1;seed<=30&&! (empty&&withBall);seed++){
   const p=fixture(),r=begin(p,seed),before={team:structuredClone(r.team),supplies:{...r.supplies},money:r.money};
   win(p,r,choose(p,r,"wild"));const s=r.reward.summary;
   assert.equal(s.kind,"wild");assert.deepEqual(s.team.map(m=>m.levelAfter),r.team.map(m=>m.level));
   for(const x of s.team){const prior=before.team.find(m=>m.id===x.id),after=r.team.find(m=>m.id===x.id);assert.equal(x.levelBefore,prior.level);assert.equal(x.xpGained,after.earnedXP-prior.earnedXP);}
   assert.equal(s.moneyEarned,r.money-before.money);
   assert.deepEqual(s.supplies,Object.entries(r.supplies).map(([id,n])=>({id,quantity:n-before.supplies[id]})).filter(x=>x.quantity>0));
   assert.deepEqual(s.heldItems,r.reward.items);assert.deepEqual(s.moves,r.reward.moves);assert.deepEqual(s.evolutions,r.reward.evolutions);
   if(r.supplies.ball){assert.ok(r.reward.catch);withBall={p,r};}
   else {assert.equal(r.reward.catch,null);assert.equal(r.reward.catchOutcome,null);assert.throws(()=>action(p,r,"catch"),/No defeated wild/);empty={p,r};}
 }
 assert.ok(empty);assert.ok(withBall);
 const {p,r}=withBall,before=structuredClone(r.reward.summary);
 action(p,r,"catch");assert.deepEqual(r.reward.summary,before);
 assert.deepEqual(JSON.parse(JSON.stringify(p)).tower.pyramid.run.reward.summary,before);
});

test("checkpoint summary distinguishes floor BP earned, secured prior balance and capped BP; claims never rewrite summary",()=>{
 const p=fixture();p.tower.daily={day:gameDay(now),bp:117};const r=begin(p);
 for(let f=1;f<=3;f++){clearFloor(p,r);if(f<3)action(p,r,"descend");}
 const s=r.reward.summary;
 assert.equal(s.floor,3);assert.equal(s.kind,"guardian");assert.equal(s.checkpoint,true);
 assert.equal(s.bpEarned,2);assert.equal(s.bpSecured,3);assert.equal(s.bpCapped,3);assert.equal(s.bankedBP,3);assert.equal(s.unbankedBP,0);
 const before=structuredClone(s);const loot=r.reward.items[0];action(p,r,"loot",{item:loot,targetId:r.team[0].id});
 assert.deepEqual(r.reward.summary,before);assert.ok(!r.reward.items.includes(loot));assert.ok(r.reward.summary.heldItems.includes(loot));
});

test("whole-floor totals aggregate combat gains only, persist over reload, reset every floor and omit legacy incomplete floors",()=>{
 const p=fixture(),r=begin(p,13);
 win(p,r,choose(p,r,"trainer"));const first=structuredClone(r.reward.summary);
 assert.equal(first.floorTotals,undefined);
 action(p,r,"descend");const shop=r.nodes.find(n=>n.kind==="supply");assert.ok(shop);
 pyramidBattleSetup(p,r,shop.id,undefined,now);action(p,r,"buy",{item:"ball",quantity:1});action(p,r,"descend");
 const copy=JSON.parse(JSON.stringify(p)),rc=copy.tower.pyramid.run;
 win(copy,rc,choose(copy,rc,"guardian"));const final=rc.reward.summary,total=final.floorTotals;
 assert.equal(total.battles,2);assert.equal(total.combatOnly,true);
 assert.equal(total.moneyEarned,first.moneyEarned+final.moneyEarned);
 assert.equal(total.bpEarned,2);assert.equal(total.bpSecured,0);
 for(const m of total.team){const a=first.team.find(x=>x.id===m.id),b=final.team.find(x=>x.id===m.id);
   assert.equal(m.levelBefore,a.levelBefore);assert.equal(m.levelAfter,b.levelAfter);assert.equal(m.xpGained,a.xpGained+b.xpGained);}
 const gained=id=>[...first.supplies,...final.supplies].filter(x=>x.id===id).reduce((n,x)=>n+x.quantity,0);
 for(const x of total.supplies)assert.equal(x.quantity,gained(x.id));assert.equal(total.supplies.find(x=>x.id==="ball")?.quantity||0,gained("ball"));
 assert.deepEqual(JSON.parse(JSON.stringify(copy)).tower.pyramid.run.reward.summary.floorTotals,total);
 // A legacy save midway through this floor must not imply that missing earlier
 // combat gains were recorded, but its following floor gains are complete.
 delete p.pyramidPrivate.floorLedger;win(p,r,choose(p,r,"guardian"));assert.equal(r.reward.summary.floorTotals,undefined);
 action(p,r,"descend");clearFloor(p,r);assert.equal(r.reward.summary.floorTotals.battles,2);
 assert.equal(p.pyramidPrivate.floorLedger.floor,2);assert.equal(p.pyramidPrivate.floorLedger.rooms.length,2);
});

function draftRun(p,seed=13){const r=startPyramid(p,{ids:p.teamIds,rewardDraft:1},seed,now);chooseBoon(p,r);return r;}
function draftPick(p,r,offer=r.reward.draftOffers[0]){
 const targetId=offer.targetId||(typeof offer.targets?.[0]==="string"?offer.targets[0]:offer.targets?.[0]?.id);
 const m=r.team.find(x=>x.id===targetId);
 return action(p,r,"draft",{offerId:offer.id,targetId,...(offer.kind==="move"&&m.moves.length===4?{replace:m.moves[0].id}:{})});
}
test("opt-in draft yields three persistent distinct options, no automatic loot or supplies, rejects stale/legacy claims, one choice only",()=>{
 const p=fixture(),r=draftRun(p,2),original=structuredClone({party:p.party,items:p.items,money:p.money}),kit=structuredClone(r.supplies);
 win(p,r,choose(p,r,"wild"));const offers=r.reward.draftOffers,rev=r.revision;
 assert.equal(offers.length,3);assert.equal(new Set(offers.map(x=>x.id)).size,3);
 assert.deepEqual(r.supplies,kit);assert.deepEqual(r.reward.items,[]);assert.deepEqual(r.reward.moves,[]);
 assert.equal(r.reward.catch,null);assert.equal(r.reward.draftPending,false);
 assert.equal(r.reward.relicOffers.length,0);
 for(const extra of [{action:"descend"},{action:"extract"},{action:"loot",item:"leftovers",targetId:r.team[0].id},{action:"draft",offerId:"fake"}])assert.throws(()=>pyramidAction(p,{id:r.id,revision:rev,...extra}));
 assert.equal(r.revision,rev);assert.deepEqual(JSON.parse(JSON.stringify(p)).tower.pyramid.run.reward.draftOffers,offers);
 const selected=offers[0];draftPick(p,r,selected);assert.equal(r.reward.draftClaimed.id,selected.id);
 assert.equal(r.reward.draftOffers.length,0);assert.equal(r.reward.draftPending,false);
 assert.throws(()=>pyramidAction(p,{id:r.id,revision:rev,action:"draft",offerId:selected.id}),/already changed/);
 assert.throws(()=>action(p,r,"draft",{offerId:offers[1].id}),/no pending reward/);
 assert.deepEqual({party:p.party,items:p.items,money:p.money},original);
 action(p,r,"descend");assert.equal(r.floor,2);assert.equal(r.room,1);
});

test("all seven draft reward kinds can be chosen and apply exactly once with valid targets",()=>{
 const seen=new Set();
 for(let seed=1;seed<=100&&seen.size<7;seed++){
   const p=fixture(),r=draftRun(p,seed);
   const e=choose(p,r,r.nodes.find(n=>n.kind==="trainer")||r.nodes[0]);
   for(const mon of e.battle.p1.pokemon){mon.hp=1;mon.baseMoveSlots[0].pp=Math.max(0,mon.baseMoveSlots[0].pp-4);}
   win(p,r,e);
   const offer=r.reward.draftOffers.find(x=>!seen.has(x.kind));
   if(!offer)continue;
   const before=structuredClone(r);
   const targetId=offer.targetId||(typeof offer.targets?.[0]==="string"?offer.targets[0]:offer.targets?.[0]?.id);
   if(targetId)assert.throws(()=>action(p,r,"draft",{offerId:offer.id,targetId:"not-owned"}),/Choose a Pokémon/);
   draftPick(p,r,offer);const receipt=r.reward.draftClaimed;
   if(offer.kind==="supply")assert.equal(r.supplies[offer.item],before.supplies[offer.item]+offer.quantity);
   if(offer.kind==="money")assert.equal(r.money,before.money+offer.quantity);
   const old=before.team.find(m=>m.id===targetId),after=r.team.find(m=>m.id===targetId);
   if(offer.kind==="held")assert.equal(after.item,offer.item);
   if(offer.kind==="growth"){assert.equal(after.level,receipt.levelAfter);assert.equal(after.earnedXP-old.earnedXP,receipt.xpGained);}
   if(offer.kind==="move")assert.ok(after.moves.some(m=>m.id===offer.move));
   if(offer.kind==="heal")assert.equal(after.hp-old.hp,receipt.hpRestored);
   if(offer.kind==="pp")assert.equal(after.moves.reduce((sum,m)=>sum+m.pp,0)-old.moves.reduce((sum,m)=>sum+m.pp,0),receipt.ppRestored);
   seen.add(offer.kind);
 }
 assert.deepEqual([...seen].sort(),["growth","heal","held","money","move","pp","supply"]);
});

test("zero-ball wild victory has no catch and ball draft is for future encounters only",()=>{
 let withBall,withoutBall;
 for(let seed=1;seed<=100&&!(withBall&&withoutBall);seed++){
   const p=fixture(),r=draftRun(p,seed);if(!r.nodes.some(n=>n.kind==="wild"))continue;
   win(p,r,choose(p,r,"wild"));
   const ball=r.reward.draftOffers.find(x=>x.kind==="supply"&&x.item==="ball");
   assert.equal(r.reward.catch,null);assert.equal(r.reward.draftPending,false);assert.equal(p.pyramidPrivate.meta,undefined);
   if(ball&&!withBall){
     const saved=JSON.parse(JSON.stringify(p)),rr=saved.tower.pyramid.run;
     draftPick(saved,rr,ball);assert.equal(rr.supplies.ball,ball.quantity);assert.equal(rr.reward.catch,null);
     const count=rr.supplies.ball;assert.throws(()=>action(saved,rr,"catch"),/No defeated wild/);assert.equal(rr.supplies.ball,count);
     withBall=true;
   }else if(!ball&&!withoutBall){
     action(p,r,"skipDraft");assert.equal(r.reward.draftSkipped,true);assert.equal(r.reward.catch,null);
     assert.throws(()=>action(p,r,"catch"),/No defeated wild/);withoutBall=true;
   }
 }
 assert.ok(withBall&&withoutBall);
});

test("initial balls prompt catch before draft; retry reload/swap generates three valid new-team choices only once",()=>{
 let found=false;
 for(let seed=1;seed<=300&&!found;seed++){
   const p=fixture(),r=draftRun(p,seed);if(!r.nodes.some(n=>n.kind==="wild"))continue;
   r.supplies.ball=5;win(p,r,choose(p,r,"wild"));
   const rev=r.revision;assert.ok(r.reward.catch);assert.equal(r.reward.draftPending,true);assert.deepEqual(r.reward.draftOffers,[]);
   for(const actionName of ["draft","skipDraft","descend","extract"])assert.throws(()=>action(p,r,actionName),/Resolve the defeated wild/);
   assert.equal(r.revision,rev);const count=r.supplies.ball;
   action(p,r,"catch");assert.equal(r.supplies.ball,count-1);
   if(r.reward.catchOutcome!=="failed")continue;
   assert.equal(r.reward.draftPending,true);assert.deepEqual(r.reward.draftOffers,[]);
   const copy=JSON.parse(JSON.stringify(p)),rr=copy.tower.pyramid.run;
   while(r.reward.catch&&rr.reward.catch){action(p,r,"catch");action(copy,rr,"catch");assert.deepEqual(r.reward,rr.reward);}
   if(!r.reward.recruit)continue;
   assert.equal(r.reward.catch,null);assert.equal(p.pyramidPrivate.meta,undefined);assert.equal(r.reward.draftPending,true);
   assert.throws(()=>action(p,r,"skipDraft"),/Resolve the defeated wild/);
   const target=r.team.find(m=>!r.team.some((x)=>x!==m&&x.species===r.reward.recruit.species));
   if(!target)continue;
   const oldId=target.id;action(p,r,"recruit",{targetId:oldId});action(copy,rr,"recruit",{targetId:oldId});
   assert.deepEqual(r.reward,rr.reward);assert.equal(r.reward.draftPending,false);assert.equal(r.reward.draftOffers.length,3);
   assert.ok(r.reward.draftOffers.every(o=>o.targetId!==oldId&&!o.targets?.some(x=>(typeof x==="string"?x:x.id)===oldId)));
   assert.equal(r.reward.recruit,null);assert.equal(r.bankedBP,0);assert.equal(r.unbankedBP,2);
   draftPick(p,r);assert.throws(()=>action(p,r,"catch"),/No defeated wild/);assert.throws(()=>action(p,r,"skipDraft"),/no pending reward/);found=true;
 }
 assert.ok(found);
});

test("explicit relic skip persists without granting rewards and cannot replay",()=>{
 const p=fixture(),r=draftRun(p,5),elite=r.map.nodes.find(n=>n.floor===2&&n.kind==="elite");
 const first=r.nodes.find(n=>n.nextIds.includes(elite.id));
 win(p,r,choose(p,r,first));action(p,r,"skipDraft");action(p,r,"descend");
 win(p,r,choose(p,r,elite));assert.ok(r.reward.relicOffers.length);
 assert.throws(()=>action(p,r,"skipRelic"),/Choose or skip one reward before continuing/);
 action(p,r,"skipDraft");const before=structuredClone(r.relics),bp=r.bankedBP+r.unbankedBP,offer=r.reward.relicOffers[0],revision=r.revision;
 action(p,r,"skipRelic");assert.equal(r.reward.relicSkipped,true);assert.deepEqual(r.reward.relicOffers,[]);assert.deepEqual(r.relics,before);assert.equal(r.bankedBP+r.unbankedBP,bp);assert.ok(r.revision>revision);
 assert.throws(()=>action(p,r,"skipRelic"),/No pending relic reward/);
 assert.throws(()=>action(p,r,"relic",{relicId:offer.id}),/Choose one of the offered Pyramid Relics/);
 const saved=JSON.parse(JSON.stringify(p));assert.equal(saved.tower.pyramid.run.reward.relicSkipped,true);
});

test("draft mode reserves relics for elites/champions/event, no shop relic",()=>{
 const p=fixture(),r=draftRun(p,5);
 const elite=r.map.nodes.find(n=>n.floor===2&&n.kind==="elite");
 const first=r.nodes.find(n=>n.nextIds.includes(elite.id));
 win(p,r,choose(p,r,first));assert.equal(r.reward.relicOffers.length,0);
 action(p,r,"skipDraft");action(p,r,"descend");assert.ok(r.nodes.some(n=>n.id===elite.id));
 win(p,r,choose(p,r,elite));assert.ok(r.reward.relicOffers.length);assert.equal(r.reward.relicSource,"elite");
 action(p,r,"skipDraft");const offer=r.reward.relicOffers[0];action(p,r,"relic",{relicId:offer.id});assert.equal(r.relics[0].source,"elite");
 action(p,r,"descend");
 let found=false;
 for(let floor=r.floor;floor<=9&&!found;floor++){
   const shop=r.nodes.find(n=>n.kind==="supply");
   if(shop){pyramidBattleSetup(p,r,shop.id,undefined,now);assert.ok(r.reward.shop.items.every(x=>x.kind!=="relic"));assert.throws(()=>action(p,r,"buy",{item:offer.id,quantity:1}),/not in this Supply Shop/);found=true;break;}
   const node=r.nodes[0],e=choose(p,r,node);
   if(e){win(p,r,e);if(r.reward.catch)action(p,r,"skipCatch");action(p,r,"skipDraft");}
   action(p,r,"descend");
 }
 assert.ok(found);
});

test("actual API opt-in capability, deterministic draft persistence, legacy descend rejection and one authenticated choice",{timeout:60000},async t=>{
 const f=await battleRoomFixture(fn=>t.after(fn),{seedPlayer(p,i){
   p.regionChampions=["kanto","johto","hoenn","sinnoh"];p.tower={bp:0,best:0,symbols:{},run:null};
   if(i!==0)return;
   const r=startPyramid(p,{ids:p.party.slice(0,3).map(m=>m.id),rewardDraft:1},2,now);
   chooseBoon(p,r);win(p,r,choose(p,r,"wild"));
 }});
 const profile=await f.ok("me",undefined,0),r=profile.tower.pyramid.run;
 assert.equal(profile.pyramidRewardDraftVersion,1);assert.equal(profile.tower.pyramid.rewardDraftVersion,1);
 assert.equal(r.rewardDraft,1);assert.equal(r.reward.draftOffers.length,3);assert.equal(profile.pyramidPrivate,undefined);
 const api=(run,body,status=200)=>f.ok("pyramid/action",{id:run.id,revision:run.revision,...body},0,status);
 await api(r,{action:"descend"},400);
 const offer=r.reward.draftOffers.find(x=>["supply","money"].includes(x.kind));
 const result=await api(r,offer?{action:"draft",offerId:offer.id}:{action:"skipDraft"});
 const after=result.player.tower.pyramid.run;assert.equal(after.reward.draftOffers.length,0);assert.equal(after.reward.draftPending,false);
 await api(r,{action:"skipDraft"},400);await api(after,{action:"skipDraft"},400);
 assert.deepEqual((await f.ok("pyramid",undefined,0)).player.tower.pyramid.run,after);
 assert.equal(result.player.money,profile.money);assert.deepEqual(result.player.items,profile.items);assert.deepEqual(result.player.party.map(({condition,...m})=>m),profile.party.map(({condition,...m})=>m));
 const next=await api(after,{action:"descend"});assert.equal(next.player.tower.pyramid.run.floor,2);assert.equal(next.player.tower.pyramid.run.room,1);
});

test("seeded connected Act maps have diverse layouts, no dead-end/orphan nodes, and guaranteed accessible shops/recovery",()=>{
 const signatures=new Set();
 for(let seed=1;seed<=30;seed++){
   const p=fixture(),r=draftRun(p,seed),map=r.map;
   assert.deepEqual(JSON.parse(JSON.stringify(p)).tower.pyramid.run.map,map);
   signatures.add(map.nodes.map(x=>x.kind).join(","));
   assert.equal(map.nodes.filter(n=>n.floor===10).length,1);
   assert.equal(map.nodes.find(n=>n.floor===10).kind,"champion");
   assert.ok(map.nodes.some(n=>n.kind==="supply"));assert.ok(map.nodes.some(n=>n.kind==="recovery"));
   for(const node of map.nodes){
     if(node.floor<10)assert.ok(node.nextIds.length);
     for(const id of node.nextIds){const dest=map.nodes.find(n=>n.id===id);assert.equal(dest.floor,node.floor+1);}
     if(node.floor>1)assert.ok(map.nodes.some(n=>n.nextIds.includes(node.id)));
   }
   const selected=r.nodes[0],future=map.nodes.find(n=>n.floor===2);
   assert.throws(()=>pyramidBattleSetup(p,r,future.id,undefined,now),/displayed paths/);
   win(p,r,choose(p,r,selected));assert.deepEqual(r.map.visited,[selected.id]);assert.deepEqual(r.map.current,[]);
   action(p,r,"skipDraft");action(p,r,"descend");
   assert.equal(r.floor,2);assert.deepEqual(new Set(r.map.current),new Set(selected.nextIds));assert.deepEqual(new Set(r.nodes.map(n=>n.id)),new Set(selected.nextIds));
 }
 assert.ok(signatures.size>=25);
});

test("full connected thirty-floor route: every safe and battle floor pays once, Champion checkpoints and growth caps remain exact",()=>{
 const p=fixture(),r=draftRun(p,7),original=structuredClone(p.party);
 p.party[0].species="Charizard";let combats=0,safeCount=0;
 for(let floor=1;floor<=30;floor++){
   assert.equal(r.floor,floor);assert.equal(r.room,1);
   const combat=r.nodes.find(n=>["trainer","wild","elite","champion"].includes(n.kind));
   const safe=r.nodes.find(n=>["supply","recovery","event"].includes(n.kind));
   const selected=floor%4===0&&safe?safe:combat||safe;
   assert.ok(selected);
   const e=choose(p,r,selected);
   if(e){
     combats++;win(p,r,e);if(r.reward.catch)action(p,r,"skipCatch");assert.equal(r.reward.draftOffers.length,3);
     const growth=r.reward.draftOffers.find(x=>x.kind==="growth");
     if(growth)draftPick(p,r,growth);else action(p,r,"skipDraft");
     if(r.reward.relicOffers.length)action(p,r,"relic",{relicId:r.reward.relicOffers[0].id});
   }else safeCount++;
   assert.equal(r.cleared,floor);assert.equal(r.reward.floorAward.bpEarned,PYRAMID_BP[floor-1]);
   const checkpoint=Math.max(0,...PYRAMID_CHECKPOINTS.filter(n=>n<=floor));
   assert.equal(p.tower.bp,0);assert.equal(r.pendingSecuredBP,PYRAMID_BP.slice(0,checkpoint).reduce((a,b)=>a+b,0));
   assert.ok(r.team.every(m=>m.level<=pyramidFloorLevelCap(floor)));
   if(floor%10===0){
     assert.equal(selected.kind,"champion");assert.equal(r.clearedAct,floor/10);
     console.log("draft map cap",floor,r.team.map(m=>m.level).join(","));
   }
   if(floor<30)action(p,r,"descend");
 }
 assert.ok(combats>=12);assert.ok(safeCount>0);assert.equal(p.tower.bp,0);assert.equal(r.pendingSecuredBP,120);
 assert.deepEqual(r.champions,[1,2,3]);assert.deepEqual(p.tower.pyramid.symbols,{silver:true,gold:true});
 assert.deepEqual(p.party,original);assert.equal(action(p,r,"descend").reason,"victory");assert.equal(p.tower.bp,120);
});

import {createPyramidDailySeedStore} from "./pyramid-daily-seed.js";
test("server daily seed secret survives database restart and follows Central midnight",async t=>{
 const dir=await mkdtemp(join(tmpdir(),"rivals-pyramid-seed-"));t.after(()=>rm(dir,{recursive:true,force:true}));
 const file=join(dir,"game.sqlite"),d1=new DatabaseSync(file),s1=createPyramidDailySeedStore(d1);
 const late=Date.UTC(2026,11,31,5,59,59),next=Date.UTC(2026,11,31,6);
 const old=s1(late),fresh=s1(next);assert.notEqual(old,fresh);assert.equal(s1(next+60_000),fresh);d1.close();
 const d2=new DatabaseSync(file),s2=createPyramidDailySeedStore(d2);assert.equal(s2(late),old);assert.equal(s2(next),fresh);d2.close();
});
test("daily ticket charged once at first validated entry, unlimited free practice, no external BP/egg/coop farming, next day resets",()=>{
 const p=fixture();p.tickets=0;p.eggs={list:[{tier:"common",since:now,winsDone:0}]};
 const opts={ids:p.teamIds,rewardDraft:1};
 assert.equal(pyramidDailyEntry(p,now).eligible,true);
 assert.throws(()=>startPyramid(p,{...opts,ids:["a"]},12,now));assert.equal(pyramidDailyEntry(p,now).eligible,true);
 assert.throws(()=>startPyramid(p,opts,12,now),/1 expedition ticket/);assert.equal(pyramidDailyEntry(p,now).eligible,true);assert.equal(p.tickets,0);assert.equal(p.tower.pyramid,undefined);
 assert.equal(pyramidAccess(p,now).entryTickets,1);assert.equal(pyramidAccess(p,now).canAffordEntry,false);p.tickets=1;
 const first=startPyramid(p,opts,12,now);assert.equal(first.rewardEligible,true);assert.equal(first.entryDay,gameDay(now));assert.equal(p.tickets,0);
 chooseBoon(p,first);const before=JSON.parse(JSON.stringify(first.map));
 action(p,first,"abandon");assert.equal(pyramidDailyEntry(p,now).eligible,false);
 assert.throws(()=>startPyramid(p,{ids:p.teamIds},12,now),/Update the app/);
 const practice=startPyramid(p,opts,12,now);assert.equal(practice.rewardEligible,false);chooseBoon(p,practice);
 assert.deepEqual(practice.map,before);assert.equal(p.tickets,0);
 const oldEarned=coopCounter(p,gameWeek(now),"frontier"),oldEgg=p.eggs.list[0].winsDone;
 for(let floor=1;floor<=10;floor++){
   const node=practice.nodes.find(n=>["trainer","wild","elite","champion"].includes(n.kind))||practice.nodes[0];
   const e=choose(p,practice,node);if(e){win(p,practice,e);assert.equal(practice.reward.summary.bpEarned,0);if(practice.reward.catch)action(p,practice,"skipCatch");action(p,practice,"skipDraft");}
   assert.equal(practice.reward.floorAward.bpEarned,0);assert.equal(practice.reward.floorAward.potentialBP,PYRAMID_BP[floor-1]);assert.equal(practice.unbankedBP,0);assert.equal(p.tower.bp,0);
   if(floor<10)action(p,practice,"descend");
 }
 assert.equal(p.tower.pyramid.symbols.silver,true);assert.deepEqual(p.tower.pyramid.champions,[1]);
 assert.equal(coopCounter(p,gameWeek(now),"frontier"),oldEarned);assert.equal(p.eggs.list[0].winsDone,oldEgg);
 const last=action(p,practice,"extract");assert.equal(last.bankedBP,0);assert.equal(last.forfeitedBP,0);assert.equal(last.rewardEligible,false);
 for(let i=0;i<3;i++){const again=startPyramid(p,opts,12,now);assert.equal(again.rewardEligible,false);assert.equal(p.tickets,0);action(p,again,"abandon");}
 const next=now+24*60*60*1000;assert.throws(()=>startPyramid(p,opts,13,next),/1 expedition ticket/);p.tickets=1;const eligible=startPyramid(p,opts,13,next);
 assert.equal(eligible.rewardEligible,true);assert.equal(eligible.entryDay,gameDay(next));assert.equal(p.tickets,0);
 // A run completed after midnight retains the first entry's qualification.
 chooseBoon(p,eligible);const e=choose(p,eligible,eligible.nodes[0]);win(p,eligible,e);
 assert.equal(eligible.reward.summary.bpEarned,2);
 const saved=JSON.parse(JSON.stringify(p));assert.equal(saved.tower.pyramid.run.rewardEligible,true);
 assert.equal(saved.tower.pyramid.run.entryDay,eligible.entryDay);
 const nextAgain=next+24*60*60*1000;assert.equal(pyramidDailyEntry(saved,nextAgain).eligible,true);
 pyramidAction(saved,{id:eligible.id,revision:eligible.revision,action:"skipDraft"},nextAgain);
 const extracted=pyramidAction(saved,{id:eligible.id,revision:saved.tower.pyramid.run.revision,action:"extract"},nextAgain);
 assert.equal(extracted.bankedBP,2);assert.equal(extracted.rewardEligible,true);assert.equal(saved.tower.bp,2);
 assert.equal(saved.tickets,0);saved.tickets=1;assert.equal(startPyramid(saved,opts,14,nextAgain).rewardEligible,true);assert.equal(saved.tickets,0);
});

test("two authenticated players receive identical daily maps and boons; practice fresh maps, one daily ticket, no exposed seed",{timeout:60000},async t=>{
 const f=await battleRoomFixture(fn=>t.after(fn),{seedPlayer(p){p.regionChampions=["kanto","johto","hoenn","sinnoh"];p.tower={bp:0,best:0,symbols:{},run:null};p.tickets=1;}});
 const body=i=>collectionBody;
 const [a,b,c]=await Promise.all([f.ok("pyramid/start",body(0),0),f.ok("pyramid/start",body(1),1),f.ok("pyramid/start",body(2),2)]);
 const ra=a.player.tower.pyramid.run,rb=b.player.tower.pyramid.run;
 assert.equal(ra.rewardEligible,true);assert.equal(rb.rewardEligible,true);assert.equal(ra.entryDay,rb.entryDay);
 assert.deepEqual(ra.map,rb.map);assert.deepEqual(ra.boonOffers,rb.boonOffers);assert.deepEqual(ra.map,c.player.tower.pyramid.run.map);assert.deepEqual(ra.boonOffers,c.player.tower.pyramid.run.boonOffers);
 assert.equal(a.player.tickets,0);assert.equal(b.player.tickets,0);
 assert.equal(a.player.pyramidDailySeedVersion,1);assert.equal(a.player.tower.pyramid.dailySeedVersion,1);assert.equal(a.player.pyramidPrivate,undefined);
 const api=(r,x,i,status=200)=>f.ok("pyramid/action",{id:r.id,revision:r.revision,...x},i,status);
 const ra2=(await api(ra,{action:"boon",boonId:ra.boonOffers[0].id},0)).player.tower.pyramid.run;
 const rb2=(await api(rb,{action:"boon",boonId:rb.boonOffers[1].id},1)).player.tower.pyramid.run;
 assert.deepEqual(ra2.map,rb2.map);
 assert.ok(ra2.nodes.length>=2);
 const first=await api(ra2,{action:"choose",nodeId:ra2.nodes[0].id},0);
 const rc=c.player.tower.pyramid.run,rc2=(await api(rc,{action:"boon",boonId:ra.boonOffers[0].id},2)).player.tower.pyramid.run;
 const same=await api(rc2,{action:"choose",nodeId:rc2.nodes[0].id},2);
 assert.equal(first.battle.opponent.species,same.battle.opponent.species);assert.equal(first.battle.opponent.level,same.battle.opponent.level);
 assert.equal(first.battle.opponent.gender,same.battle.opponent.gender);assert.deepEqual(first.battle.opponentBalls,same.battle.opponentBalls);
 const other=await api(rb2,{action:"choose",nodeId:rb2.nodes[1].id},1);
 assert.notDeepEqual(first.player.tower.pyramid.run.map.visited,other.player.tower.pyramid.run.map.visited);
 const saved=(await f.ok("pyramid",undefined,0)).player.tower.pyramid.run;assert.deepEqual(saved.map,first.player.tower.pyramid.run.map);
 await api(saved,{action:"abandon"},0);
 const retry=(await f.ok("pyramid/start",body(0),0)).player;
 assert.equal(retry.tickets,0);assert.equal(retry.tower.pyramid.run.rewardEligible,false);
 assert.notDeepEqual(retry.tower.pyramid.run.map,ra.map);
 const maps=new Set([JSON.stringify(ra.map),JSON.stringify(retry.tower.pyramid.run.map)]),foes=new Set();
 let practice=retry.tower.pyramid.run;
 for(let i=0;i<5;i++){
   if(i){const next=(await f.ok("pyramid/start",body(0),0)).player;practice=next.tower.pyramid.run;assert.equal(next.tickets,0);assert.equal(practice.rewardEligible,false);maps.add(JSON.stringify(practice.map));}
   practice=(await api(practice,{action:"boon",boonId:practice.boonOffers[0].id},0)).player.tower.pyramid.run;
   const played=await api(practice,{action:"choose",nodeId:practice.nodes[0].id},0),live=played.player.tower.pyramid.run;
   foes.add(played.battle.opponent.species);
   const resumed=await f.ok("pyramid",undefined,0);assert.deepEqual(resumed.player.tower.pyramid.run,live);assert.equal(resumed.battle.opponent.species,played.battle.opponent.species);
   await api(live,{action:"abandon"},0);
 }
 assert.equal(maps.size,6);assert.ok(foes.size>=3);
 await f.ok("pyramid/start",{ids:[0,1,2].map(j=>`${f.names[0]}-${j}`)},0,400);
});

test("actual authenticated catch-first summary survives retry/reload, recruit precedes draft, BP settles only once",{timeout:60000},async t=>{
 const f=await battleRoomFixture(fn=>t.after(fn),{seedPlayer(p,i){
   if(i)return;
   p.regionChampions=["kanto","johto","hoenn","sinnoh"];p.tower={bp:0,best:0,symbols:{},run:null};
   for(let seed=1;seed<=300;seed++){
     const q=structuredClone(p),r=startPyramid(q,{ids:q.party.slice(0,3).map(m=>m.id),rewardDraft:1},seed,now);
     chooseBoon(q,r);if(!r.nodes.some(n=>n.kind==="wild"))continue;
     r.supplies.ball=5;win(q,r,choose(q,r,"wild"));
     const saved=structuredClone(q);action(q,r,"catch");if(r.reward.catchOutcome!=="failed")continue;
     while(r.reward.catch)action(q,r,"catch");
     if(r.reward.recruit){Object.assign(p,saved);return;}
   }
   assert.fail("No deterministic failed-then-caught scenario found");
 }});
 const profile=await f.ok("me",undefined,0),r=profile.tower.pyramid.run;
 assert.equal(r.reward.draftPending,true);assert.ok(r.reward.catch);assert.deepEqual(r.reward.draftOffers,[]);
 assert.equal(profile.pyramidPrivate,undefined);
 const api=(run,body,status=200)=>f.ok("pyramid/action",{id:run.id,revision:run.revision,...body},0,status);
 await api(r,{action:"skipDraft"},400);await api(r,{action:"descend"},400);
 let current=(await api(r,{action:"catch"})).player.tower.pyramid.run;
 assert.equal(current.reward.catchOutcome,"failed");assert.equal(current.supplies.ball,r.supplies.ball-1);assert.equal(current.reward.draftPending,true);
 await api(r,{action:"catch"},400);
 const saved=(await f.ok("pyramid",undefined,0)).player.tower.pyramid.run;assert.deepEqual(saved,current);
 while(current.reward.catch)current=(await api(current,{action:"catch"})).player.tower.pyramid.run;
 assert.ok(current.reward.recruit);assert.equal(current.reward.draftPending,true);assert.deepEqual(current.reward.draftOffers,[]);
 await api(current,{action:"skipDraft"},400);
 const target=current.team.find(m=>m.species===current.reward.recruit.species)||current.team[0];
 const recruited=(await api(current,{action:"recruit",targetId:target.id})).player.tower.pyramid.run;
 assert.equal(recruited.reward.draftPending,false);assert.equal(recruited.reward.draftOffers.length,3);assert.ok(recruited.reward.draftOffers.every(o=>o.targetId!==target.id&&!o.targets?.some(x=>(typeof x==="string"?x:x.id)===target.id)));
 await api(current,{action:"recruit",targetId:target.id},400);
 const done=(await api(recruited,{action:"skipDraft"})).player;
 assert.equal(done.money,profile.money);assert.deepEqual(done.items,profile.items);
 assert.equal(done.tower.bp,profile.tower.bp);assert.equal(done.tower.pyramid.run.unbankedBP,2);
 await api(done.tower.pyramid.run,{action:"catch"},400);
 const extracted=(await api(done.tower.pyramid.run,{action:"extract"})).player;
 assert.equal(extracted.tower.bp,profile.tower.bp+2);assert.equal(extracted.tower.pyramid.lastRun.bankedBP,2);
 await api(done.tower.pyramid.run,{action:"extract"},400);
});

test("connected early floors only spawn natural base-stage enemies; first two avoid Ghost, Steel and Rock",()=>{
 const seen=new Set(),sampleCount=[0,0,0,0];
 for(let seed=1;seed<=36;seed++){
   const p=fixture(),r=draftRun(p,seed);
   for(let depth=1;depth<=4;depth++){
     const node=r.nodes.find(n=>["trainer","wild","elite"].includes(n.kind))||r.nodes[0];
     const e=choose(p,r,node);
     if(e){
       for(const mon of e.setup.foes){
         sampleCount[depth-1]++;seen.add(mon.species);
         assert.equal(earliestPyramidSpecies(mon.species),mon.species);
         if(depth<=2)assert.ok(!catalog.pokemon[mon.species.toLowerCase()]?.types?.some(type=>["Ghost","Steel","Rock"].includes(type)));
         if(depth<=2)assert.ok(!e.battle.p2.pokemon.find(m=>m.set.rivalsId===mon.id).types.some(type=>["Ghost","Steel","Rock"].includes(type)));
       }
       win(p,r,e);if(r.reward.catch)action(p,r,"skipCatch");action(p,r,"skipDraft");
     }
     if(depth<4)action(p,r,"descend");
   }
 }
 assert.ok(sampleCount.every(n=>n>=15));assert.ok(seen.size>15);
});

test("early draft reserves a real legal damaging type move when living team lacks one, never teaches it automatically",()=>{
 const varied=id=>catalog.moves[id]?.power>0&&!["Normal","Fighting"].includes(catalog.moves[id].type);
 let opportunities=0,picks=0;
 for(let seed=1;seed<=20;seed++){
   const p=fixture();
   p.party[1].species="Blastoise";p.party[2].species="Venusaur";
   const r=draftRun(p,seed);
   for(const m of r.team)assert.ok(!m.moves.some(x=>varied(x.id)));
   const node=r.nodes.find(n=>n.kind==="trainer")||r.nodes[0];
   win(p,r,choose(p,r,node));if(r.reward.catch)action(p,r,"skipCatch");
   const legal=r.team.flatMap(m=>movesFor(m.species,m.level).filter(id=>varied(id)&&!m.moves.some(x=>x.id===id)).map(move=>({id:m.id,move})));
   if(!legal.length)continue;
   opportunities++;const offer=r.reward.draftOffers.find(x=>x.kind==="move"&&varied(x.move));
   assert.ok(offer);assert.ok(legal.some(x=>x.id===offer.targetId&&x.move===offer.move));
   assert.ok(!r.team.find(m=>m.id===offer.targetId).moves.some(x=>x.id===offer.move));
   const copy=JSON.parse(JSON.stringify(p));assert.deepEqual(copy.tower.pyramid.run.reward.draftOffers,r.reward.draftOffers);
   draftPick(p,r,offer);assert.ok(r.team.find(m=>m.id===offer.targetId).moves.some(x=>x.id===offer.move));picks++;
 }
 assert.ok(opportunities>=15);assert.equal(picks,opportunities);
 // A legacy run gets exactly its original natural growth and ordinary loot.
 const p=fixture(),r=begin(p,12),e=choose(p,r,"wild");assert.equal(e.setup.foes[0].species,"Mudkip");win(p,r,e);assert.equal(r.reward.draftOffers,undefined);
});

test("ranked daily limits combined legendary and mythical starters without consuming rejected entry; practice remains unrestricted",()=>{
 const p=fixture();p.party[0].species="Mewtwo";p.party[1].species="Mew";p.party[2].species="Garchomp";p.tickets=1;
 const opts={ids:p.teamIds,rewardDraft:1};
 assert.throws(()=>startPyramid(p,opts,123,now),/at most one legendary or mythical/);
 assert.equal(pyramidDailyEntry(p,now).eligible,true);assert.equal(p.tower.pyramid,undefined);assert.equal(p.pyramidPrivate,undefined);
 p.party[1].species="Machamp";
 const daily=startPyramid(p,opts,123,now);assert.equal(daily.rewardEligible,true);assert.equal(daily.team[0].species,"Mewtwo");
 action(p,daily,"abandon");p.party[1].species="Mew";p.party[2].species="Rayquaza";
 const practice=startPyramid(p,opts,123,now);assert.equal(practice.rewardEligible,false);assert.deepEqual(practice.team.map(x=>x.species),["Mewtwo","Mew","Rayquaza"]);
 action(p,practice,"abandon");
 assert.throws(()=>startPyramid(p,opts,123,now+86400000),/at most one legendary or mythical/);
 assert.equal(pyramidDailyEntry(p,now+86400000).eligible,true);
});

import {armBattleBreakdown} from "../shared/battle-breakdown.js";
const strongCollection=names=>Object.fromEntries(names.map(species=>[species,{species,runs:30,damage:3000,bestFloor:30}]));
test("separate collection defaults, mastery thresholds, deterministic neutral copies and no outside source",()=>{
 const p=fixture(),original=structuredClone({party:p.party,builds:p.builds,items:p.items,money:p.money,tickets:p.tickets});
 assert.deepEqual(pyramidCollectionView(p).map(x=>x.species).sort(),["Bulbasaur","Charmander","Squirtle"]);
 assert.ok(pyramidCollectionView(p).every(x=>x.iv===11&&x.rank===0));
 const invalids=[{collectionSpecies:["Charmander","Squirtle","Charizard"],rewardDraft:1},{collectionSpecies:["Charmander","Charmander","Bulbasaur"],rewardDraft:1},{...collectionBody,ids:p.teamIds},{...collectionBody,builds:{}}];
 for(const body of invalids)assert.throws(()=>startPyramid(p,body,13,now));
 assert.equal(pyramidDailyEntry(p,now).eligible,true);
 p.tower.pyramid={collection:{Charmander:{runs:5,damage:1000,bestFloor:10},Squirtle:{runs:30,damage:3000,bestFloor:30}}};
 const rows=pyramidCollectionView(p),char=rows.find(x=>x.species==="Charmander");
 assert.equal(char.rank,5);assert.equal(char.iv,21);assert.equal(rows.find(x=>x.species==="Squirtle").iv,31);
 const r=startPyramid(p,collectionBody,13,now);
 assert.equal(r.collectionVersion,1);assert.deepEqual(r.mastery,[]);
 assert.equal(competitiveRunIds(p).size,0);
 for(const m of r.team){const row=rows.find(x=>x.species===m.species);assert.equal(m.level,5);assert.equal(m.masterySpecies,m.species);assert.equal(m.nature,"Hardy");assert.equal(m.abilitySlot,0);assert.ok(Object.values(m.ivs).every(v=>v===row.iv));assert.equal(m.sourceId,undefined);assert.equal(m.item,null);}
 action(p,r,"abandon");assert.deepEqual({party:p.party,builds:p.builds,items:p.items,money:p.money,tickets:p.tickets},{...original,tickets:original.tickets-1});
 const after=pyramidCollectionView(p);assert.deepEqual(after,rows); // abandoned before a clear is not a useful run
});

test("mastery counts each family once per useful run, updates best floor, increments in practice, rank affects only next run",()=>{
 const p=fixture();p.tower.pyramid={collection:{Charmander:{runs:4,damage:0,bestFloor:0}}};
 const r=startPyramid(p,collectionBody,7,now);chooseBoon(p,r);
 const original=structuredClone(p.party);
 for(let floor=1;floor<=5;floor++){
   const node=r.nodes.find(n=>["trainer","wild","elite","champion"].includes(n.kind))||r.nodes[0];
   const e=choose(p,r,node);
   if(e){win(p,r,e);if(r.reward.catch)action(p,r,"skipCatch");action(p,r,"skipDraft");}
   if(floor<5)action(p,r,"descend");
 }
 assert.equal(r.mastery.length,3);assert.ok(r.mastery.every(m=>m.runs===1&&m.bestFloor===5));
 const char=pyramidCollectionView(p).find(x=>x.species==="Charmander");assert.equal(char.runs,5);assert.equal(char.bestFloor,5);assert.equal(char.rank,2);assert.equal(char.iv,15);
 assert.ok(Object.values(r.team[0].ivs).every(v=>v===11));
 const last=action(p,r,"extract");assert.deepEqual(last.mastery,r.mastery);
 const practice=startPyramid(p,collectionBody,7,now);assert.equal(practice.rewardEligible,false);assert.ok(Object.values(practice.team[0].ivs).every(v=>v===15));
 chooseBoon(p,practice);
 for(let floor=1;floor<=3;floor++){
   const e=choose(p,practice,practice.nodes[0]);if(e){win(p,practice,e);if(practice.reward.catch)action(p,practice,"skipCatch");action(p,practice,"skipDraft");}
   if(floor<3){assert.equal(pyramidCollectionView(p).find(x=>x.species==="Charmander").runs,5);action(p,practice,"descend");}
 }
 assert.equal(practice.unbankedBP,0);assert.equal(pyramidCollectionView(p).find(x=>x.species==="Charmander").runs,6);
 assert.deepEqual(p.party,original);
});

test("successful capture immediately unlocks base family even if declined; duplicate capture does not add another entry",()=>{
 const p=fixture(),r=startPyramid(p,collectionBody,2,now);chooseBoon(p,r);
 // Deterministically find an early wild route with a capturable non-starter.
 let picked=null;
 for(let seed=1;seed<=300&&!picked;seed++){
   const q=fixture(),run=startPyramid(q,collectionBody,seed,now);chooseBoon(q,run);if(!run.nodes.some(n=>n.kind==="wild"))continue;
   run.supplies.ball=5;win(q,run,choose(q,run,"wild"));if(!run.reward.catch)continue;
   const saved=structuredClone(q);while(run.reward.catch)action(q,run,"catch");
   if(run.reward.recruit&&run.reward.collectionUnlock.new){picked={q,run,saved,seed};}
 }
 assert.ok(picked);const {q,run,saved,seed}=picked,species=run.reward.collectionUnlock.species;
 assert.equal(species,earliestPyramidSpecies(run.reward.recruit.species));assert.equal(run.reward.recruit.masterySpecies,species);
 assert.equal(pyramidCollectionView(q).length,4);assert.ok(pyramidCollectionView(q).some(x=>x.species===species&&x.runs===0));
 action(q,run,"skipCatch");action(q,run,"skipDraft");action(q,run,"abandon");
 assert.ok(pyramidCollectionView(q).some(x=>x.species===species));assert.deepEqual(q.party,fixture().party);
 const previous=saved.tower.pyramid.run;
 saved.tower.pyramid.collection[species]={species,runs:2,damage:99,bestFloor:3};
 while(previous.reward.catch)action(saved,previous,"catch");
 assert.equal(previous.reward.collectionUnlock.new,false);assert.equal(pyramidCollectionView(saved).filter(x=>x.species===species).length,1);
 assert.equal(pyramidCollectionView(saved).find(x=>x.species===species).runs,2);
 const next=startPyramid(q,{collectionSpecies:[species,"Charmander","Squirtle"],rewardDraft:1},seed,now);assert.equal(next.team[0].species,species);assert.equal(next.team[0].level,5);assert.ok(Object.values(next.team[0].ivs).every(v=>v===11));
});

test("mastery records actual direct HP move damage exactly once after checkpoint restore, not residual or fabricated kills",()=>{
 const p=fixture();p.tower.pyramid={collection:strongCollection(["Mewtwo","Charmander","Squirtle"])};
 const r=startPyramid(p,{collectionSpecies:["Mewtwo","Charmander","Squirtle"],rewardDraft:1},7,now);chooseBoon(p,r);
 const node=r.nodes[0],setup=pyramidBattleSetup(p,r,node.id,undefined,now);
 let b=armBattleBreakdown(new Battle({formatid:"gen4customgame",seed:[2,3,4,5]}),{hpUnit:"hp"});
 b.setPlayer("p1",{name:p.name,team:setup.playerTeam});b.setPlayer("p2",{name:"Pyramid CPU",team:setup.opponentTeam});useBasePP(b);applyPyramidConditions(b,r);
 const lead=b.p1.pokemon[0],foe=b.p2.pokemon[0];
 const moveIndex=lead.moves.findIndex(id=>catalog.moves[id]?.power>0);assert.ok(moveIndex>=0);
 b.makeChoices("move "+(moveIndex+1),"move 1");
 const copy=Battle.fromJSON(b.toJSON());b.destroy();b=armBattleBreakdown(copy,{restore:true});
 const id=b.p1.pokemon[0].rivalsBreakdownId,row=b.rivalsBreakdown.rows[id];assert.ok(row.moves.some(m=>m.damage>0));
 const actual=row.moves.filter(x=>!x.support).reduce((n,x)=>n+x.damage,0);assert.ok(actual>0&&actual<=foe.maxhp);
 for(const mon of b.p2.pokemon){mon.hp=0;mon.fainted=true;}b.win("p1");
 const entry={battle:b};assert.ok(settlePyramidBattle(p,entry,now));assert.equal(settlePyramidBattle(p,entry,now),false);
 assert.equal(r.mastery.find(x=>x.species==="Mewtwo").damage,actual);
 assert.equal(pyramidCollectionView(p).find(x=>x.species==="Mewtwo").damage,3000+actual);
 assert.equal(r.mastery.find(x=>x.species==="Charmander").damage,0);
 b.destroy();
});

test("actual HTTP new collection protocol rejects owned import and locked species, plays a real battle, persists mastery and isolates account",{timeout:60000},async t=>{
 const f=await battleRoomFixture(fn=>t.after(fn),{seedPlayer(p){
   p.regionChampions=["kanto","johto","hoenn","sinnoh"];p.tower={bp:0,best:0,symbols:{},pyramid:{collection:strongCollection(["Mewtwo","Charmander","Squirtle"])}};
   p.tickets=1;
 }});
 const profile=await f.ok("me",undefined,0);assert.equal(profile.pyramidCollectionVersion,1);assert.equal(profile.tower.pyramid.collectionVersion,1);
 await f.ok("pyramid/start",{ids:["LobbyHost-0","LobbyHost-1","LobbyHost-2"],rewardDraft:1},0,400);
 await f.ok("pyramid/start",{collectionSpecies:["Mewtwo","Charmander","Garchomp"],rewardDraft:1},0,400);
 const start=await f.ok("pyramid/start",{collectionSpecies:["Mewtwo","Charmander","Squirtle"],rewardDraft:1},0);
 let r=start.player.tower.pyramid.run;assert.ok(r.rewardEligible);assert.equal(r.collectionVersion,1);
 assert.ok(r.team.every(m=>m.sourceId===undefined&&Object.values(m.ivs).every(v=>v===31)));
 const api=(run,body,status=200)=>f.ok("pyramid/action",{id:run.id,revision:run.revision,...body},0,status);
 r=(await api(r,{action:"boon",boonId:preferredBoon(r)})).player.tower.pyramid.run;
 let result=await api(r,{action:"choose",nodeId:r.nodes[0].id}),b=result.battle;
 for(let n=0;!b.ended&&n<40;n++){
   const req=b.request;
   let choice;
   if(req.forceSwitch?.[0]||b.opponent?.types?.includes("Dark")&&b.self.species==="Mewtwo"){
     const i=b.party.findIndex(x=>!x.active&&!x.fainted);assert.ok(i>=0);choice=`switch ${i+1}`;
   }else {const i=req.active[0].moves.findIndex(m=>!m.disabled&&catalog.moves[m.id]?.power>0);choice=`move ${i<0?1:i+1}`;}
   const body={choice,pyramidRevision:b.tower.revision};result=await f.ok("move",body,0);b=result.battle;
   if(b.ended)assert.ok([400,409].includes((await f.call("move",body,0)).status));
 }
 assert.ok(b.ended);assert.equal(b.tower.result.won,true);r=result.player.tower.pyramid.run;
 const dealt=r.mastery.reduce((n,x)=>n+x.damage,0);
 assert.ok(dealt>0);
 const observed=b.breakdown?.teams?.[0]?.pokemon?.flatMap(m=>m.moves||[]).filter(m=>!m.support).reduce((n,m)=>n+m.damage,0);
 assert.equal(dealt,observed);
 for(const delta of r.mastery){const row=result.player.tower.pyramid.collection.find(x=>x.species===delta.species);assert.equal(row.runs,30);assert.equal(row.damage,3000+delta.damage);}
 const persisted=(await f.ok("pyramid",undefined,0)).player;assert.deepEqual(persisted.tower.pyramid.collection,result.player.tower.pyramid.collection);assert.deepEqual(persisted.tower.pyramid.run.mastery,r.mastery);
 assert.equal(result.player.money,profile.money);assert.deepEqual(result.player.items,profile.items);
 assert.deepEqual(result.player.party.map(({condition,...m})=>m),profile.party.map(({condition,...m})=>m));
 await api(r,{action:"abandon"});const final=await f.ok("me",undefined,0);assert.deepEqual(final.tower.pyramid.lastRun.mastery,r.mastery);
});

test("full mastery checkpoint unlocks only surviving mint/pill selection, starter choices validate before entry",()=>{
 const p=fixture();p.tower.pyramid={collection:{...strongCollection(["Machop","Charmander","Squirtle"]),Machop:{runs:0,damage:0,bestFloor:0}}};
 const body={collectionSpecies:["Machop","Charmander","Squirtle"],rewardDraft:1};
 for(const starterChoices of [{Machop:{nature:"Adamant"}},{Machop:{abilitySlot:1}},{Machop:{memoryMove:"dynamicpunch"}},{Mewtwo:{nature:"Hardy"}}])assert.throws(()=>startPyramid(p,{...body,starterChoices},7,now));
 assert.equal(pyramidDailyEntry(p,now).eligible,true);
 const r=startPyramid(p,body,7,now);assert.equal(r.supplies.ball,2);assert.equal(competitiveRunIds(p).size,0);
 const m=r.team[0];r.supplies.natureMint=2;r.supplies.abilityPill=1;
 action(p,r,"item",{item:"natureMint",targetId:m.id,nature:"Adamant"});action(p,r,"item",{item:"abilityPill",targetId:m.id,ability:"No Guard"});chooseBoon(p,r);
 const clear=()=>{const e=choose(p,r,r.nodes[0]);if(e){win(p,r,e);if(r.reward.catch)action(p,r,"skipCatch");action(p,r,"skipDraft");}};
 clear();assert.equal(pyramidCollectionView(p).find(x=>x.species==="Machop").runs,0);
 assert.deepEqual(pyramidCollectionView(p).find(x=>x.species==="Machop").natures,["Hardy"]);
 action(p,r,"item",{item:"natureMint",targetId:m.id,nature:"Jolly"});action(p,r,"descend");clear();action(p,r,"descend");clear();
 const row=pyramidCollectionView(p).find(x=>x.species==="Machop");assert.equal(row.runs,1);assert.ok(row.natures.includes("Jolly"));assert.ok(!row.natures.includes("Adamant"));assert.ok(row.abilities.some(a=>a.slot===1&&a.name==="No Guard"&&a.available));
 assert.ok(r.reward.masteryUnlocks.some(x=>x.kind==="nature"&&x.value==="Jolly"));assert.ok(r.reward.masteryUnlocks.some(x=>x.kind==="ability"&&x.value===1));
 action(p,r,"extract");
 const next=startPyramid(p,{...body,starterChoices:{Machop:{nature:"Jolly",abilitySlot:1}}},7,now);
 assert.equal(next.team[0].nature,"Jolly");assert.equal(next.team[0].ability,"No Guard");assert.equal(next.team[0].abilitySlot,1);assert.equal(next.rewardEligible,false);
});

test("real simulator support outcome distinguishes six successes from the failed seventh Growl; memory credits once per completed battle",()=>{
 const p=fixture();p.tower.pyramid={collection:{Charmander:{memories:{growl:4},runs:0,damage:0,bestFloor:0}}};
 const r=startPyramid(p,collectionBody,7,now);chooseBoon(p,r);
 const setup=pyramidBattleSetup(p,r,r.nodes[0].id,undefined,now),lead=r.team[0];lead.acquiredMoves=["growl"];
 let b=armBattleBreakdown(new Battle({formatid:"gen4customgame",seed:[1,2,3,4]}),{hpUnit:"hp",trackSuccessfulMoves:true});
 b.setPlayer("p1",{name:p.name,team:[{...setup.playerTeam[0],moves:["growl"]},...setup.playerTeam.slice(1)]});
 b.setPlayer("p2",{name:"Pyramid CPU",team:[{species:"Magikarp",level:5,moves:["splash"]}]});
 for(let i=0;i<4;i++)b.makeChoices("move 1","move 1");
 const copy=Battle.fromJSON(b.toJSON());b.destroy();b=armBattleBreakdown(copy,{restore:true});
 for(let i=0;i<3;i++)b.makeChoices("move 1","move 1");
 const row=b.rivalsBreakdown.rows.find(x=>x.side==="p1").moves.find(m=>m.name==="Growl");assert.equal(row.uses,7);assert.equal(row.successfulUses,6);
 for(const mon of b.p2.pokemon){mon.hp=0;mon.fainted=true;}b.win("p1");const entry={battle:b};assert.ok(settlePyramidBattle(p,entry,now));assert.equal(settlePyramidBattle(p,entry,now),false);
 const result=pyramidCollectionView(p).find(x=>x.species==="Charmander");
 assert.equal(result.supportMoves,6);assert.equal(result.memories.find(x=>x.move==="growl").uses,5);assert.equal(result.memories.find(x=>x.move==="growl").unlocked,true);
 assert.deepEqual(r.mastery.find(x=>x.species==="Charmander").memoriesUnlocked,["growl"]);
 assert.equal(result.damage,0);b.destroy();
});

test("remembered move stays optional, legal level + safe floor gate, cannot auto-equip or replace without choice; relic journal discovery only",()=>{
 const p=fixture();p.tower.pyramid={collection:{Charmander:{memories:{dragonrage:5,ember:5},runs:0,damage:0,bestFloor:0}}};
 const r=startPyramid(p,{...collectionBody,starterChoices:{Charmander:{memoryMove:"dragonrage"}}},7,now),m=r.team[0];assert.ok(!m.moves.some(x=>x.id==="dragonrage"));
 chooseBoon(p,r);let eligible=false;
 for(let floor=1;floor<=8;floor++){
   const node=r.nodes.find(n=>["trainer","wild","elite"].includes(n.kind))||r.nodes[0],e=choose(p,r,node);
   if(e){win(p,r,e);if(r.reward.catch)action(p,r,"skipCatch");action(p,r,"skipDraft");}
   const offer=r.reward.memoryOffers?.find(x=>x.id===m.id);
   if(floor<5){assert.equal(offer,undefined);assert.throws(()=>action(p,r,"learnMemory",{targetId:m.id,move:"dragonrage"}),/not available/);}
   if(offer){
     assert.ok(floor>=5&&m.level>=16);assert.equal(offer.move,"dragonrage");assert.ok(!m.moves.some(x=>x.id===offer.move));
     // Simulate a full legal run learnset to exercise replacement protection.
     m.moves=["scratch","growl","ember","smokescreen"].map(id=>({id,pp:5,maxpp:5}));
     assert.throws(()=>action(p,r,"learnMemory",{targetId:m.id,move:offer.move}),/replace/);
     action(p,r,"learnMemory",{targetId:m.id,move:offer.move,replace:"growl"});assert.ok(m.moves.some(x=>x.id===offer.move));assert.equal(m.memoryLearned,true);
     assert.throws(()=>action(p,r,"learnMemory",{targetId:m.id,move:offer.move,replace:"ember"}),/not available/);eligible=true;
   }
   if(r.reward.relicOffers.length){
     const offer=r.reward.relicOffers[0],offeredCount=p.tower.pyramid.relicJournal?.[offer.id]||0;
     action(p,r,"relic",{relicId:offer.id});assert.equal(p.tower.pyramid.relicJournal[offer.id],offeredCount+1);
   }
   if(floor<8)action(p,r,"descend");
 }
 assert.ok(eligible);const journal=structuredClone(p.tower.pyramid.relicJournal||{});
 action(p,r,"extract");const next=startPyramid(p,collectionBody,7,now);assert.deepEqual(next.relics,[]);assert.deepEqual(p.tower.pyramid.relicJournal||{},journal);
});

test("actual authenticated starter mastery choices and optional memory claim use current legal level; draft remains separate",{timeout:60000},async t=>{
 const f=await battleRoomFixture(fn=>t.after(fn),{seedPlayer(p,i){
   p.regionChampions=["kanto","johto","hoenn","sinnoh"];p.tower={bp:0,best:0,symbols:{},pyramid:{collection:{...strongCollection(["Mewtwo","Charmander","Squirtle"]),Charmander:{runs:30,damage:3000,bestFloor:30,natures:["Hardy","Modest"],memories:{ember:5}}}}};
 }});
 const body={collectionSpecies:["Mewtwo","Charmander","Squirtle"],rewardDraft:1,starterChoices:{Charmander:{nature:"Modest",memoryMove:"ember"}}};
 await f.ok("pyramid/start",{...body,starterChoices:{Charmander:{nature:"Jolly"}}},0,400);
 const opened=await f.ok("pyramid/start",body,0),initial=opened.player.tower.pyramid.run;
 assert.equal(opened.player.tower.pyramid.masteryVersion,1);assert.equal(initial.supplies.ball,2);
 const char=initial.team.find(m=>m.species==="Charmander");assert.equal(char.nature,"Modest");assert.equal(char.memoryMove,"ember");assert.ok(!char.moves.some(m=>m.id==="ember"));
 const api=(r,x,status=200)=>f.ok("pyramid/action",{id:r.id,revision:r.revision,...x},0,status);
 let r=(await api(initial,{action:"boon",boonId:preferredBoon(initial)})).player.tower.pyramid.run;
 let result=await api(r,{action:"choose",nodeId:r.nodes[0].id}),b=result.battle;
 for(let n=0;!b.ended&&n<40;n++){
   const req=b.request;let choice;
   if(req.forceSwitch?.[0]||b.opponent?.types?.includes("Dark")&&b.self.species==="Mewtwo"){
     const i=b.party.findIndex(m=>!m.active&&!m.fainted);assert.ok(i>=0);choice=`switch ${i+1}`;
   }else {const i=req.active[0].moves.findIndex(m=>!m.disabled&&catalog.moves[m.id]?.power>0);choice=`move ${i<0?1:i+1}`;}
   result=await f.ok("move",{choice,pyramidRevision:b.tower.revision},0);b=result.battle;
 }
 assert.equal(b.tower.result.won,true);r=result.player.tower.pyramid.run;
 if(r.reward.catch)r=(await api(r,{action:"skipCatch"})).player.tower.pyramid.run;
 const offer=r.reward.memoryOffers.find(o=>o.id===char.id);assert.ok(offer);assert.equal(offer.move,"ember");
 assert.equal(r.reward.draftOffers.length,3);await api(r,{action:"learnMemory",targetId:char.id,move:"ember"},400);
 r=(await api(r,{action:"skipDraft"})).player.tower.pyramid.run;
 const after=(await api(r,{action:"learnMemory",targetId:char.id,move:"ember"})).player.tower.pyramid.run;
 assert.equal(after.reward.draftSkipped,true);assert.ok(after.team.find(m=>m.id===char.id).moves.some(m=>m.id==="ember"));
 assert.equal(after.team.find(m=>m.id===char.id).memoryLearned,true);
 await api(r,{action:"learnMemory",targetId:char.id,move:"ember"},400);
});

test("modern Champion opponents retain three diverse held-item foes with modest level/BST limits, starter kit grants balls only in collection mode",()=>{
 const p=fixture(),r=startPyramid(p,collectionBody,7,now);
 assert.equal(r.supplies.ball,2);assert.equal(begin(fixture()).supplies.ball,0);
 chooseBoon(p,r);
 for(let floor=1;floor<=30;floor++){
   const node=r.nodes.find(n=>["trainer","wild","elite","champion"].includes(n.kind))||r.nodes[0],e=choose(p,r,node);
   if(e){
     if(floor%10===0){
       const act=floor/10,average=Math.round(r.team.reduce((n,m)=>n+m.level,0)/3);
       assert.equal(e.setup.foes.length,3);assert.ok(e.setup.foes.every(m=>m.item&&m.level===Math.min([25,45,65][act-1],Math.max([20,38,60][act-1],average+(act===1?1:2)))));
       const bst=m=>Object.values(catalog.pokemon[m.species]?.baseStats||Object.values(catalog.pokemon).find(s=>s.name===m.species).baseStats).reduce((n,x)=>n+x,0);
       if(act<3)assert.ok(e.setup.foes.every(m=>bst(m)<=[410,515][act-1]));
     }
     win(p,r,e);if(r.reward.catch)action(p,r,"skipCatch");action(p,r,"skipDraft");
   }
   if(floor<30)action(p,r,"descend");
 }
 const rows=pyramidCollectionView(p);assert.ok(rows.every(x=>x.championWins===3&&x.fullClears===1&&x.acts.length===3));
});

test("collection's two starter balls can be spent and subsequent wild victory omits catch at zero",()=>{
 let verified=false;
 for(let seed=1;seed<=250&&!verified;seed++){
   const p=fixture(),r=startPyramid(p,collectionBody,seed,now);chooseBoon(p,r);
   assert.equal(r.supplies.ball,2);
   for(let floor=1;floor<=6;floor++){
     const node=r.nodes.find(n=>n.kind==="wild")||r.nodes.find(n=>n.kind==="trainer")||r.nodes[0],e=choose(p,r,node);
     const before=r.supplies.ball;
     if(e){
       win(p,r,e);
       if(node.kind==="wild"&&before===0&&r.supplies.ball===0){assert.equal(r.reward.catch,null);assert.equal(r.reward.draftPending,false);assert.ok(r.reward.draftOffers.length===3);verified=true;break;}
       while(r.reward.catch)action(p,r,"catch");
       if(r.reward.recruit)action(p,r,"skipCatch");
       action(p,r,"skipDraft");
     }
     if(floor<6)action(p,r,"descend");
   }
 }
 assert.ok(verified);
});

test("support and damage share the same three permanent contribution ranks without double-counting",()=>{
 const p=fixture();p.tower.pyramid={collection:{Charmander:{runs:30,bestFloor:30,damage:0,supportMoves:150},Squirtle:{runs:5,bestFloor:0,damage:250,supportMoves:60},Bulbasaur:{runs:0,bestFloor:0,damage:3000,supportMoves:150}}};
 const view=pyramidCollectionView(p),get=name=>view.find(x=>x.species===name);
 assert.equal(get("Charmander").rank,10);assert.equal(get("Charmander").iv,31);
 assert.equal(get("Squirtle").rank,3);assert.equal(get("Squirtle").iv,17);
 assert.equal(get("Bulbasaur").rank,3);assert.equal(get("Bulbasaur").iv,17);
 const r=startPyramid(p,{collectionSpecies:["Charmander","Squirtle","Bulbasaur"],rewardDraft:1},5,now);
 assert.deepEqual(r.team.map(m=>m.ivs.hp),[31,17,17]);
 assert.deepEqual(r.team.map(m=>m.level),[5,5,5]);
});

const kitFamilies=["Pidgey","Abra","Machop","Gastly","Geodude","Eevee","Pichu"];
function kitHistory(p,tier=2){
 p.tower.pyramid={collection:Object.fromEntries(kitFamilies.map(species=>[species,{}]))};
 p.tower.pyramid.collection.Charmander={bestFloor:10};
 if(tier>=3){for(const species of ["Charmander","Squirtle","Bulbasaur","Pidgey","Abra"])p.tower.pyramid.collection[species]={runs:15,damage:1000,bestFloor:20};p.tower.pyramid.relicJournal=Object.fromEntries(PYRAMID_RELICS.slice(0,15).map(r=>[r.id,1]));}
 if(tier>=4){for(const species of ["Charmander","Squirtle","Bulbasaur","Pidgey","Abra","Machop"])p.tower.pyramid.collection[species]={runs:30,damage:3000,bestFloor:30};p.tower.pyramid.relicJournal=Object.fromEntries(PYRAMID_RELICS.slice(0,25).map(r=>[r.id,1]));}
}
test("starter kit tiers require difficult sequential permanent milestones across families and distinct relics",()=>{
 const p=fixture(),base=pyramidStarterKitView(p);
 assert.equal(PYRAMID_STARTER_KIT_VERSION,2);assert.deepEqual(base.filter(k=>k.unlocked).map(k=>k.id),["tier1"]);assert.equal(base[1].requirements.length,2);
 assert.equal(pyramidAccess(p,now).starterKit.id,"tier1");
 p.tower.pyramid={collection:{Charmander:{bestFloor:10}},relicJournal:{[PYRAMID_RELICS[0].id]:100}};
 assert.equal(pyramidAccess(p,now).starterKit.id,"tier1");
 kitHistory(p,2);assert.equal(pyramidAccess(p,now).starterKit.id,"tier2");
 kitHistory(p,3);assert.equal(pyramidAccess(p,now).starterKit.id,"tier3");
 kitHistory(p,4);assert.equal(pyramidAccess(p,now).starterKit.id,"tier4");
 // A single missing previous gate prevents skipping tiers even with later milestones.
 delete p.tower.pyramid.collection.Pichu;assert.equal(pyramidAccess(p,now).starterKit.id,"tier1");
});
test("automatic starter kit upgrade replaces supplies next climb, cannot be selected or forged, active run stays fixed and legacy safe",()=>{
 const p=fixture(),before=structuredClone(p);
 for(const starterKit of ["tier4","__proto__",["tier1"],null,{}]){
  assert.throws(()=>startPyramid(p,{...collectionBody,starterKit},5,now),/automatic/i);
  assert.deepEqual(p,before);assert.equal(pyramidDailyEntry(p,now).eligible,true);
 }
 assert.throws(()=>startPyramid(p,{...collectionBody,starterKitTier:4},5,now),/automatic/i);
 kitHistory(p,2);const r=startPyramid(p,collectionBody,5,now);
 assert.equal(r.starterKit,"tier2");assert.deepEqual(r.supplies,PYRAMID_STARTER_KITS[1].supplies);
 assert.equal(r.rewardEligible,true);assert.equal(p.tickets,before.tickets-1);assert.deepEqual(p.party,before.party);assert.deepEqual(p.items,before.items);assert.equal(p.money,before.money);
 const state=p.tower.pyramid;for(const species of ["Charmander","Squirtle","Bulbasaur","Pidgey","Abra"])state.collection[species]={runs:15,damage:1000,bestFloor:20};state.relicJournal=Object.fromEntries(PYRAMID_RELICS.slice(0,15).map(x=>[x.id,1]));
 assert.equal(pyramidAccess(p,now).starterKit.id,"tier3");assert.equal(r.starterKit,"tier2");assert.deepEqual(r.supplies,PYRAMID_STARTER_KITS[1].supplies);
 action(p,r,"abandon");const next=startPyramid(p,collectionBody,5,now);
 assert.equal(next.rewardEligible,false);assert.equal(next.starterKit,"tier3");assert.deepEqual(next.supplies,PYRAMID_STARTER_KITS[2].supplies);assert.deepEqual(next.relics,[]);
 assert.deepEqual(begin(fixture()).supplies,PYRAMID_START_SUPPLIES);
});
test("upgraded kit medicine genuinely improves HP, PP and revival; never consumes unavailable or inappropriate supplies",()=>{
 const p=fixture();kitHistory(p,4);const r=startPyramid(p,collectionBody,5,now),m=r.team[0];
 assert.equal(r.starterKit,"tier4");assert.deepEqual(r.supplies,PYRAMID_STARTER_KITS[3].supplies);
 m.hp=1;const oldHP=m.maxhp;action(p,r,"item",{item:"maxpotion",targetId:m.id});assert.equal(m.hp,oldHP);assert.equal(r.supplies.maxpotion,1);
 assert.throws(()=>action(p,r,"item",{item:"maxpotion",targetId:m.id}),/injured/);assert.equal(r.supplies.maxpotion,1);
 const move=m.moves[0];move.pp=0;action(p,r,"item",{item:"maxether",targetId:m.id,move:move.id});assert.equal(move.pp,move.maxpp);assert.equal(r.supplies.maxether,0);
 m.hp=0;m.status="par";action(p,r,"item",{item:"maxrevive",targetId:m.id});assert.equal(m.hp,m.maxhp);assert.equal(m.status,"");assert.equal(r.supplies.maxrevive,0);
 for(const [tier,id,amount] of [[2,"superpotion",100],[3,"hyperpotion",150]]){const q=fixture();kitHistory(q,tier);const v=startPyramid(q,collectionBody,5,now),n=v.team[0];n.maxhp=200;n.hp=1;action(q,v,"item",{item:id,targetId:n.id});assert.equal(n.hp,amount+1);assert.equal(v.supplies[id],1);}
});
test("Great and Ultra Balls offer true catch odds and spend the selected upgraded ball before reward draft",()=>{
 let exercised=0;
 for(const tier of [2,3]){
  const ball=tier===2?"greatBall":"ultraBall";
  for(let seed=1;seed<=50;seed++){const p=fixture();kitHistory(p,tier);const r=startPyramid(p,collectionBody,seed,now);chooseBoon(p,r);if(!r.nodes.some(n=>n.kind==="wild"))continue;
   win(p,r,choose(p,r,"wild"));assert.ok(r.reward.catch);assert.ok(pyramidBallCount(r)>0);
   const offer=r.reward.catch;assert.ok(offer.chances[ball]>=offer.chance&&offer.chances[ball]<=.95);
   r.supplies.ball=1;const before=structuredClone(r.supplies),rev=r.revision;
   assert.throws(()=>action(p,r,"catch",{ball:"master"}),/available Poké Ball/);assert.deepEqual(r.supplies,before);assert.equal(r.revision,rev);
   action(p,r,"catch",{ball});assert.equal(r.supplies[ball],before[ball]-1);assert.equal(r.supplies.ball,before.ball);assert.equal(pyramidBallCount(r),before.ball+before[ball]-1);
   exercised++;break;
  }
 }
 assert.equal(exercised,2);
});
test("actual HTTP auto-upgraded kit validates no forged tier and persists exact state and ordinary Bag parity", {timeout:60000},async t=>{
 const f=await battleRoomFixture(fn=>t.after(fn),{seedPlayer(p){p.regionChampions=["kanto","johto","hoenn","sinnoh"];p.tower={bp:0,symbols:{}};kitHistory(p,4);}});
 const before=await f.ok("me",undefined,0);assert.equal(before.pyramidStarterKitVersion,2);assert.equal(before.tower.pyramid.starterKit.id,"tier4");
 await f.ok("pyramid/start",{...collectionBody,starterKit:"tier2"},0,400);
 assert.equal((await f.ok("me",undefined,0)).tower.pyramid.dailyEntry.eligible,true);
 const {player}=await f.ok("pyramid/start",collectionBody,0);
 const run=player.tower.pyramid.run;assert.equal(run.rewardEligible,true);assert.deepEqual(run.supplies,PYRAMID_STARTER_KITS[3].supplies);assert.deepEqual(run.relics,[]);
 const saved=(await f.ok("pyramid",undefined,0)).player;assert.deepEqual(saved.tower.pyramid.run.supplies,run.supplies);assert.equal(saved.tower.pyramid.run.starterKit,"tier4");
 assert.deepEqual(saved.items,before.items);assert.equal(saved.money,before.money);assert.equal(saved.tickets,before.tickets-1);
});

import {ITEMS} from "../shared/items.js";
const equipRelics=(r,...ids)=>{r.relics=PYRAMID_RELICS.filter(x=>ids.includes(x.id.replace("relic-",""))).map(x=>({...x}));};
function modern(p=fixture(),seed=2){const r=startPyramid(p,collectionBody,seed,now);chooseBoon(p,r);return r;}
function leaveDraft(p,r){if(r.reward.catch||r.reward.recruit)action(p,r,"skipCatch");if(r.reward.draftOffers?.length)action(p,r,"skipDraft");}
function reachNode(p,r,kind){
 for(;r.floor<10;){const node=r.nodes.find(n=>n.kind===kind);if(node)return node;
   const e=choose(p,r,r.nodes[0]);if(e){win(p,r,e);leaveDraft(p,r);}action(p,r,"descend");}
 return null;
}
test("expanded collection relic catalog has 56 distinct valid icons/categories; acquisition and journal remain run-only",()=>{
 assert.equal(PYRAMID_RELICS.length,56);assert.equal(new Set(PYRAMID_RELICS.map(r=>r.id)).size,56);
 assert.ok(PYRAMID_RELICS.every(r=>ITEMS[r.icon]&&r.category&&r.description));
 let discovered=false;
 for(let seed=1;seed<=25&&!discovered;seed++){
   const p=fixture(),r=modern(p,seed),node=reachNode(p,r,"elite");if(!node)continue;
   win(p,r,choose(p,r,node));leaveDraft(p,r);const offers=r.reward.relicOffers;
   const offer=offers.find(o=>!PYRAMID_RELICS.slice(0,8).some(x=>x.id===o.id));if(!offer)continue;
   assert.equal(p.tower.pyramid.relicJournal,undefined);
   const rev=r.revision;action(p,r,"relic",{relicId:offer.id});assert.equal(p.tower.pyramid.relicJournal[offer.id],1);
   assert.throws(()=>pyramidAction(p,{id:r.id,revision:rev,action:"relic",relicId:offer.id}),/already changed/);
   assert.throws(()=>action(p,r,"relic",{relicId:offer.id}),/offered/);assert.equal(p.tower.pyramid.relicJournal[offer.id],1);
   action(p,r,"abandon");const next=startPyramid(p,collectionBody,seed,now);assert.deepEqual(next.relics,[]);assert.equal(p.tower.pyramid.relicJournal[offer.id],1);assert.equal(p.items[offer.id],undefined);discovered=true;
 }
 assert.ok(discovered);
});

test("new recovery and supply-use relics adjust exact amounts, no quantity/faint/cap bypass",()=>{
 const p=fixture(),r=modern(p);equipRelics(r,"medicBadge","firstAidBadge","purifyCharm","reserveCapsule");
 const m=r.team[0];m.maxhp=100;m.hp=1;r.supplies.potion=1;action(p,r,"item",{item:"potion",targetId:m.id});assert.equal(m.hp,41);assert.equal(r.supplies.potion,0);
 m.hp=0;r.supplies.revive=1;action(p,r,"item",{item:"revive",targetId:m.id});assert.equal(m.hp,75);
 m.status="par";r.supplies.antidote=1;action(p,r,"item",{item:"antidote",targetId:m.id});assert.equal(m.hp,85);assert.equal(m.status,"");
 m.moves[0].pp=0;m.moves[0].maxpp=30;r.supplies.ether=1;action(p,r,"item",{item:"ether",targetId:m.id,move:m.moves[0].id});assert.equal(m.moves[0].pp,15);
 assert.deepEqual(p.items,{oranberry:4});
});

test("new shop specializations stack within 40% cap, extra ball stock paid, and recovery effects bounded",()=>{
 const p=fixture(),r=modern(p,2),node=reachNode(p,r,"supply");assert.ok(node);
 // identical persisted route in control vs specialized run.
 const original=JSON.parse(JSON.stringify(p)),rr=original.tower.pyramid.run;
 r.boons=[{id:"merchant"}];rr.boons=[{id:"merchant"}];equipRelics(r,"merchantToken","bargainTicket","stockLedger","traderBadge","safePassage");equipRelics(rr,"merchantToken");
 r.team[0].hp=1;rr.team[0].hp=1;
 pyramidBattleSetup(p,r,node.id,undefined,now);pyramidBattleSetup(original,rr,node.id,undefined,now);
 const prices=r.reward.shop.items,old=rr.reward.shop.items;
 const ball=prices.find(x=>x.id==="ball"),revive=prices.find(x=>x.id==="revive");
 assert.equal(ball.price,Math.ceil(ball.listPrice*.65));assert.equal(revive.price,Math.ceil(revive.listPrice*.6));assert.equal(ball.stock,old.find(x=>x.id==="ball").stock+1);
 assert.equal(r.team[0].hp,Math.min(r.team[0].maxhp,1+Math.ceil(r.team[0].maxhp*.1)));assert.equal(rr.team[0].hp,1);
 assert.equal(r.reward.shop.items.some(x=>x.kind==="relic"),false);
 const p2=fixture(),r2=modern(p2,2),rest=reachNode(p2,r2,"recovery");assert.ok(rest);
 equipRelics(r2,"restStone","etherRing","campfireToken");const m=r2.team[0];m.hp=1;m.moves[0].pp=0;r2.team[1].hp=0;
 const copy=JSON.parse(JSON.stringify(p2));copy.tower.pyramid.run.relicUses={campfireAct:r2.act};
 pyramidBattleSetup(p2,r2,rest.id,undefined,now);pyramidBattleSetup(copy,copy.tower.pyramid.run,rest.id,undefined,now);
 assert.equal(m.hp,Math.min(m.maxhp,1+Math.ceil(m.maxhp*.5)));assert.equal(m.moves[0].pp,Math.ceil(m.moves[0].maxpp*.3));
 assert.equal(r2.team[1].hp,Math.ceil(r2.team[1].maxhp*.25));assert.equal(copy.tower.pyramid.run.team[1].hp,0);assert.equal(r2.relicUses.campfireAct,r2.act);
});

test("new periodic supply effects stack safely, capture odds capped and Nest Sigil heal only recruited run copy",()=>{
 const p=fixture(),r=modern(p,2);equipRelics(r,"ballScrip","amberFlask","captureSeal","smokeTag","apricornCharm","nestSigil","cleanseSeal","leppaTalisman");
 r.relicUses={"relic-ballScrip":2,"relic-amberFlask":2};r.supplies.ball=8;r.supplies.ether=9;
 const e=choose(p,r,"wild"),m=e.battle.p1.pokemon[0];m.status="par";m.baseMoveSlots[0].pp-=3;const pp=m.baseMoveSlots[0].pp;
 win(p,r,e);assert.equal(r.supplies.ball,9);assert.equal(r.supplies.ether,9);assert.equal(r.team[0].status,"");assert.equal(r.team[0].moves[0].pp,pp+1);assert.ok(r.reward.catch.chance<=.95);assert.equal(r.reward.catch.fleeChance,.05);
 let caught=false;
 for(let seed=1;seed<=100&&!caught;seed++){
   const q=fixture(),v=modern(q,seed);if(!v.nodes.some(n=>n.kind==="wild"))continue;
   equipRelics(v,"captureSeal","smokeTag","nestSigil");win(q,v,choose(q,v,"wild"));while(v.reward.catch)action(q,v,"catch");
   if(v.reward.recruit){assert.equal(v.reward.recruit.hp,Math.ceil(v.reward.recruit.maxhp*.75));assert.equal(v.reward.recruit.item,null);assert.deepEqual(q.party,fixture().party);caught=true;}
 }assert.ok(caught);
});

test("new growth/draft relics preserve exactly three choices and capped levels; checkpoint shard only once",()=>{
 const p=fixture(),r=modern(p,2);equipRelics(r,"studyLens","moveArchive","evolutionSeal");r.supplies.ball=0;
 win(p,r,choose(p,r,"wild"));assert.equal(r.reward.draftOffers.length,3);
 assert.ok(r.reward.draftOffers.some(x=>x.kind==="growth"));assert.ok(r.reward.draftOffers.some(x=>x.kind==="move"));
 leaveDraft(p,r);action(p,r,"descend");
 for(let floor=2;floor<=3;floor++){
   const node=r.nodes[0],e=choose(p,r,node);if(e){win(p,r,e);leaveDraft(p,r);}
   if(floor===2)action(p,r,"descend");
 }
 assert.ok(r.supplies.evolutionToken>=1);assert.ok(r.team.every(m=>m.level<=pyramidFloorLevelCap(r.floor)));
});

test("opening Combat relics apply real Gen IV stages only once, survive checkpoint restore and reset on switching",()=>{
 for(const [kind,id,stat] of [["wild","hunterCrest","atk"],["trainer","tacticianSeal","spa"],["elite","bulwarkBadge","def"],["champion","championWard","spd"]]){
   const p=fixture(),r=modern(p,2);equipRelics(r,id,"desperateFeather");r.team[0].hp=1;r.selected={kind};
   let b=new Battle({formatid:"gen4customgame",seed:[1,2,3,4]});
   const sets=r.team.map(m=>({rivalsId:m.id,species:m.species,level:m.level,name:m.name,moves:["growl"]}));
   b.setPlayer("p1",{name:"P",team:sets});b.setPlayer("p2",{name:"CPU",team:[{species:"Magikarp",level:5,moves:["splash"]}]});
   applyPyramidConditions(b,r);assert.equal(b.p1.active[0].boosts[stat],1);assert.equal(b.p1.active[0].boosts.spe,1);
   applyPyramidConditions(b,r);assert.equal(b.p1.active[0].boosts[stat],1);
   const copy=Battle.fromJSON(b.toJSON());b.destroy();b=copy;assert.equal(b.p1.active[0].boosts[stat],1);
   b.makeChoices("switch 2","move 1");assert.equal(b.p1.active[0].boosts[stat],0);assert.equal(b.p1.active[0].boosts.spe,0);
   b.destroy();
 }
});

test("actual authenticated expanded relic acquisition persists journal once and next run has no relic effects",{timeout:60000},async t=>{
 const f=await battleRoomFixture(fn=>t.after(fn),{seedPlayer(p,i){
   if(i)return;p.regionChampions=["kanto","johto","hoenn","sinnoh"];p.tower={bp:0,best:0,symbols:{},run:null};
   for(let seed=1;seed<=35;seed++){
     const q=structuredClone(p),r=modern(q,seed),node=reachNode(q,r,"elite");if(!node)continue;
     win(q,r,choose(q,r,node));leaveDraft(q,r);const offer=r.reward.relicOffers.find(x=>!PYRAMID_RELICS.slice(0,8).some(y=>y.id===x.id));
     if(offer){Object.assign(p,q);return;}
   }assert.fail("No expanded relic fixture found");
 }});
 const profile=await f.ok("me",undefined,0),r=profile.tower.pyramid.run;
 const offer=r.reward.relicOffers.find(x=>!PYRAMID_RELICS.slice(0,8).some(y=>y.id===x.id));
 assert.ok(offer);assert.deepEqual(profile.tower.pyramid.relicJournal,[]);
 const api=(run,body,status=200)=>f.ok("pyramid/action",{id:run.id,revision:run.revision,...body},0,status);
 const claimed=(await api(r,{action:"relic",relicId:offer.id})).player;
 assert.ok(claimed.tower.pyramid.run.relics.some(x=>x.id===offer.id));
 assert.deepEqual(claimed.tower.pyramid.relicJournal,[{...offer,discoveries:1}]);
 await api(r,{action:"relic",relicId:offer.id},400);
 const saved=(await f.ok("pyramid",undefined,0)).player;assert.deepEqual(saved.tower.pyramid.relicJournal,claimed.tower.pyramid.relicJournal);
 const ended=(await api(saved.tower.pyramid.run,{action:"abandon"})).player;
 const next=(await f.ok("pyramid/start",collectionBody,0)).player;
 assert.deepEqual(next.tower.pyramid.run.relics,[]);assert.deepEqual(next.tower.pyramid.relicJournal,ended.tower.pyramid.relicJournal);
 assert.deepEqual(next.items,profile.items);assert.equal(next.money,profile.money);
});

test("rarity catalog is stable and meaningful; weights sum to 100 and improve modestly at depth and Elite/Champion",()=>{
 const totals=PYRAMID_RELICS.reduce((n,r)=>(n[r.rarity]=(n[r.rarity]||0)+1,n),{});
 assert.deepEqual(totals,{uncommon:25,rare:9,common:22});
 assert.equal(PYRAMID_RELICS.find(x=>x.id==="relic-healingStone").rarity,"rare");
 assert.equal(PYRAMID_RELICS.find(x=>x.id==="relic-ancientMap").rarity,"common");
 for(const floor of [1,11,21])for(const kind of ["wild","trainer","elite","champion"]){
   const w=pyramidRarityWeights(floor,kind);assert.equal(Object.values(w).reduce((a,b)=>a+b,0),100);assert.ok(w.common>w.uncommon&&w.uncommon>w.rare);
   if(kind==="elite"||kind==="champion")assert.ok(w.rare>pyramidRarityWeights(floor,"wild").rare);
 }
 assert.ok(pyramidRarityWeights(21,"trainer").rare>pyramidRarityWeights(1,"trainer").rare);
 assert.ok(pyramidRarityWeights(21,"elite").rare>pyramidRarityWeights(1,"elite").rare);
});

// Build an isolated legal battle at the desired depth, rather than playing
// thousands of preceding rooms to measure the actual production settlement
// and draft generator. Real simulator rosters and exact reward rolls used.
function raritySample(seed,floor,kind){
 const p=fixture(),r=startPyramid(p,collectionBody,seed,now);
 chooseBoon(p,r);
 r.floor=floor;r.act=Math.ceil(floor/10);r.actFloor=(floor-1)%10+1;r.room=1;
 const node={id:`${floor}-1-test`,kind,label:kind,floor,room:1,column:0,nextIds:[]};r.nodes=[node];r.map.current=[node.id];
 for(const m of r.team){m.level=Math.max(5,pyramidFloorLevelCap(floor,r.progressionVersion)-8);m.hp=1;}
 r.supplies.ball=0;
 win(p,r,choose(p,r,node));
 if(r.reward.catch)action(p,r,"skipCatch");
 return r.reward;
}
test("tier-first actual settlement samples favor Common and increase Rare deeper / elite, preserve exactly three viable choices without duplicates",()=>{
 const summary={};
 for(const floor of [5,15,25])for(const kind of ["trainer","elite"]){
   const sample={draftFirst:{common:0,uncommon:0,rare:0},draftAll:{common:0,uncommon:0,rare:0},relicFirst:{common:0,uncommon:0,rare:0},relicAll:{common:0,uncommon:0,rare:0}};
   for(let seed=1;seed<=420;seed++){
     const reward=raritySample(seed,floor,kind);
     assert.equal(reward.draftOffers.length,3);
     assert.equal(new Set(reward.draftOffers.map(o=>o.id)).size,3);
     assert.equal(new Set(reward.draftOffers.map(o=>o.kind)).size,3);
     sample.draftFirst[reward.draftOffers[0].rarity]++;
     for(const offer of reward.draftOffers){assert.ok(["common","uncommon","rare"].includes(offer.rarity));sample.draftAll[offer.rarity]++;}
     if(kind==="elite"){
       assert.equal(reward.relicOffers.length,2);assert.notEqual(reward.relicOffers[0].id,reward.relicOffers[1].id);
       sample.relicFirst[reward.relicOffers[0].rarity]++;
       for(const offer of reward.relicOffers)sample.relicAll[offer.rarity]++;
     }else assert.equal(reward.relicOffers.length,0);
   }
   for(const group of [sample.draftFirst,sample.draftAll,...(kind==="elite"?[sample.relicFirst,sample.relicAll]:[])]){
     assert.ok(group.common>group.uncommon&&group.uncommon>group.rare,JSON.stringify({floor,kind,group}));
   }
   summary[`${floor}-${kind}`]=sample;
 }
 console.log("Pyramid actual weighted rarity sample",JSON.stringify(summary));
 assert.ok(summary["25-elite"].relicFirst.rare>summary["5-elite"].relicFirst.rare);
 assert.ok(summary["25-trainer"].draftFirst.rare>summary["5-trainer"].draftFirst.rare);
 assert.ok(summary["25-elite"].draftFirst.rare>summary["25-trainer"].draftFirst.rare);
});

test("rarity stored with actual draft receipt; legacy unannotated pending choices remain claimable and do not reroll",()=>{
 const p=fixture(),r=modern(p,2);r.supplies.ball=0;
 win(p,r,choose(p,r,"wild"));
 const persisted=JSON.parse(JSON.stringify(p)),rr=persisted.tower.pyramid.run;
 assert.deepEqual(rr.reward.draftOffers,r.reward.draftOffers);
 const offer=r.reward.draftOffers[0];draftPick(p,r,offer);assert.equal(r.reward.draftClaimed.rarity,offer.rarity);
 delete rr.reward.draftOffers[0].rarity;const old=rr.reward.draftOffers[0];draftPick(persisted,rr,old);
 assert.equal(rr.reward.draftClaimed.rarity,"common"); // old offer stays unchanged; receipt retains fallback tier.
 assert.equal(rr.reward.draftClaimed.id,offer.id);
});

test("actual API modern rarity offer, receipt and persisted choices retain exact tier and selection",{timeout:60000},async t=>{
 const f=await battleRoomFixture(fn=>t.after(fn),{seedPlayer(p,i){
   if(i)return;p.regionChampions=["kanto","johto","hoenn","sinnoh"];p.tower={bp:0,symbols:{},run:null};
   const r=modern(p,2);r.supplies.ball=0;win(p,r,choose(p,r,"wild"));
 }});
 const before=(await f.ok("me",undefined,0)).tower.pyramid.run;
 assert.equal(before.reward.draftOffers.length,3);assert.ok(before.reward.draftOffers.every(o=>o.rarity));
 const selected=before.reward.draftOffers[0],targetId=selected.targetId||(typeof selected.targets?.[0]==="string"?selected.targets[0]:selected.targets?.[0]?.id);
 const mon=before.team.find(m=>m.id===targetId);
 const body={id:before.id,revision:before.revision,action:"draft",offerId:selected.id,targetId,...(selected.kind==="move"&&mon.moves.length===4?{replace:mon.moves[0].id}:{})};
 const result=(await f.ok("pyramid/action",body,0)).player.tower.pyramid.run;assert.equal(result.reward.draftClaimed.rarity,selected.rarity);
 assert.deepEqual((await f.ok("pyramid",undefined,0)).player.tower.pyramid.run,result);
 await f.ok("pyramid/action",body,0,400);
});

test("last started Pyramid team and legal mastery loadout survive abandon, recruitment and invalid entry",()=>{
 const p=fixture();
 p.tower.pyramid={collection:{Charmander:{natures:["Hardy","Adamant"],memories:{ember:5}},Machop:{abilitySlots:[0,1]},Mewtwo:{},Mew:{}}};
 assert.equal(pyramidAccess(p,now).lastStarterTeam,null);
 const species=["Machop","Charmander","Squirtle"],choices={Machop:{abilitySlot:1},Charmander:{nature:"Adamant",memoryMove:"ember"}};
 const r=startPyramid(p,{collectionSpecies:species,rewardDraft:1,starterChoices:choices},7,now);
 assert.deepEqual(pyramidAccess(p,now).lastStarterTeam,{species,choices});
 // Simulate the evolution/recruitment of a team member within this run.
 r.team[0].species="Machoke";r.team[0].masterySpecies="Mew";
 assert.deepEqual(pyramidAccess(p,now).lastStarterTeam,{species,choices});
 action(p,r,"abandon");
 const saved=JSON.parse(JSON.stringify(p));assert.deepEqual(pyramidAccess(saved,now).lastStarterTeam,{species,choices});
 assert.throws(()=>startPyramid(saved,{collectionSpecies:["Machop","Machop","Squirtle"],rewardDraft:1},7,now));
 assert.deepEqual(pyramidAccess(saved,now).lastStarterTeam,{species,choices});
 const next=startPyramid(saved,{collectionSpecies:["Bulbasaur","Squirtle","Machop"],rewardDraft:1},7,now);
 assert.equal(next.rewardEligible,false);
 assert.deepEqual(pyramidAccess(saved,now).lastStarterTeam,{species:["Bulbasaur","Squirtle","Machop"],choices:{}});
 action(saved,next,"abandon");
 // A malformed historic preference never becomes a valid starting roster.
 saved.tower.pyramid.lastStarterTeam={species:["Machop","Machop","Mew"]};
 assert.equal(pyramidAccess(saved,now).lastStarterTeam,null);
});

test("versioned node RNG breaks same-floor lane repetition while old active seed remains exactly Shellos on all three branches",()=>{
 const p=fixture(),r=startPyramid(p,collectionBody,1,now);chooseBoon(p,r);assert.equal(r.randomVersion,PYRAMID_RANDOM_VERSION);
 assert.deepEqual(r.nodes.map(x=>x.kind),["trainer","trainer","trainer"]);
 const initial=JSON.parse(JSON.stringify(p)),newSpecies=new Set(),newSeeds=new Set();
 for(const node of r.nodes){
   const copy=structuredClone(initial),run=copy.tower.pyramid.run;
   const selected=pyramidBattleSetup(copy,run,node.id,undefined,now);newSpecies.add(selected.foes[0].species);newSeeds.add(pyramidBattleSeed(copy,run));
   const replay=structuredClone(initial),rr=replay.tower.pyramid.run,same=pyramidBattleSetup(replay,rr,node.id,undefined,now);
   assert.deepEqual(selected.foes,same.foes);assert.equal(pyramidBattleSeed(copy,run),pyramidBattleSeed(replay,rr));
   const legacy=structuredClone(initial),old=legacy.tower.pyramid.run;delete old.randomVersion;delete old.progressionVersion;
   const original=pyramidBattleSetup(legacy,old,node.id,undefined,now);assert.equal(original.foes[0].species,"Shellos");
 }
 assert.equal(newSeeds.size,3);assert.ok(newSpecies.size>=2);
});

test("practice selection streams preserve shop stock, shrine, draft, relic and catch choices across persisted reloads",()=>{
 let counts={shop:0,event:0,elite:0,wild:0};const variants={shop:new Set(),event:new Set(),elite:new Set(),wild:new Set()};
 for(let seed=1;seed<=48;seed++){
   for(const kind of ["supply","event","elite","wild"]){
     const p=fixture(),r=startPyramid(p,collectionBody,seed,now);chooseBoon(p,r);
     r.floor=5;r.act=1;r.actFloor=5;r.room=1;
     const row={id:"5-1-lane-0",kind,label:kind,floor:5,room:1,column:0,nextIds:[]};
     r.nodes=[row];r.map.current=[row.id];r.rewardEligible=false;
     const saved=JSON.parse(JSON.stringify(p)),rr=saved.tower.pyramid.run;
     if(kind==="supply"||kind==="event"){
       pyramidBattleSetup(p,r,row.id,undefined,now);pyramidBattleSetup(saved,rr,row.id,undefined,now);
       assert.deepEqual(r.reward,rr.reward);assert.deepEqual(r.supplies,rr.supplies);
       if(kind==="supply"){counts.shop++;variants.shop.add(JSON.stringify(r.reward.shop.items));}
       else{counts.event++;variants.event.add(JSON.stringify({history:r.history.at(-1)?.text,supplies:r.supplies,team:r.team.map(m=>m.hp)}));}
     }else{
       const e=choose(p,r,row),ee=choose(saved,rr,row);
       assert.deepEqual(e.setup.foes,ee.setup.foes);win(p,r,e);win(saved,rr,ee);assert.deepEqual(r.reward,rr.reward);
       if(kind==="elite"){counts.elite++;variants.elite.add(r.reward.relicOffers.map(x=>x.id).join(","));}
       else{
         counts.wild++;const before=r.supplies.ball;
         if(r.reward.catch){action(p,r,"catch");action(saved,rr,"catch");assert.deepEqual(r.reward,rr.reward);assert.equal(r.supplies.ball,before-1);assert.equal(r.supplies.ball,rr.supplies.ball);}
         variants.wild.add(JSON.stringify({species:e.setup.foes[0].species,catch:r.reward.catchOutcome,relics:r.reward.relicOffers,draft:r.reward.draftOffers?.map(x=>x.label)}));
       }
     }
     assert.equal(p.tower.bp,0);
   }
 }
 assert.ok(variants.shop.size>=15);assert.ok(variants.event.size>=3);assert.ok(variants.elite.size>=20);assert.ok(variants.wild.size>=10);
 console.log("Pyramid persisted variation",JSON.stringify({counts,unique:Object.fromEntries(Object.entries(variants).map(([k,v])=>[k,v.size]))}));
});

test("named Pyramid Elite Gym Leaders preserve seeded identity, specialty, stage, level and team count across Acts",()=>{
 const regions=new Set(),names=new Set(),teams=new Map(),bst=[[],[],[]],oldBst=[[],[],[]];
 for(const [floor,level,act] of [[2,9,1],[6,17,1],[15,34,2],[25,54,3]]){
  for(let seed=1;seed<=150;seed++){
   const p=fixture(),r=startPyramid(p,collectionBody,seed,now);chooseBoon(p,r);
   Object.assign(r,{floor,act,room:1});r.team.forEach(m=>m.level=level);
   const node={kind:"elite",id:floor+"-1-lane-1",floor,room:1,nextIds:[]};
   r.nodes=[node];r.map.current=[node.id];
   const saved=JSON.parse(JSON.stringify(p)),rr=saved.tower.pyramid.run;
   const legacy=structuredClone(saved),lr=legacy.tower.pyramid.run;delete lr.eliteVersion;
   const a=pyramidBattleSetup(p,r,node.id,undefined,now),b=pyramidBattleSetup(saved,rr,node.id,undefined,now),old=pyramidBattleSetup(legacy,lr,node.id,undefined,now);
   assert.deepEqual(a,b);assert.equal(a.trainer.pyramidElite,true);assert.equal(old.trainer.name,"Elite Explorer");
   assert.match(a.trainer.id,/^pyramid-/);assert.equal(a.trainer.kind,undefined);assert.equal(a.ai,old.ai);assert.equal(a.foes.length,act===1?2:3);
   assert.ok(a.foes.every(m=>m.level===Math.min(level+1,pyramidFloorLevelCap(floor,PYRAMID_PROGRESSION_VERSION))&&!m.item&&speciesData(m.species)?.types.includes(a.trainer.specialty)));
   assert.equal(new Set(a.foes.map(m=>m.species)).size,a.foes.length);
   for(const m of a.foes){assert.ok(m.moves.some(x=>catalog.moves[x.id]?.power>0));}
   const totals=ms=>ms.map(m=>Object.values(speciesData(m.species).baseStats).reduce((sum,n)=>sum+n,0));
   bst[act-1].push(...totals(a.foes));oldBst[act-1].push(...totals(old.foes));
   regions.add(a.trainer.region);names.add(a.trainer.name);
   const set=teams.get(a.trainer.name)||new Set();set.add(a.foes.map(m=>m.species).sort().join(","));teams.set(a.trainer.name,set);
   // Committed leader cannot return while another eligible specialist exists.
   const next=structuredClone(saved);const nr=next.tower.pyramid.run;nr.phase="route";nr.nodes=[node];nr.map.current=[node.id];nr.map.visited=[];
   const second=pyramidBattleSetup(next,nr,node.id,undefined,now);assert.notEqual(second.trainer.name,a.trainer.name);
  }
 }
 assert.equal(regions.size,4);assert.ok(names.size>=24);assert.ok([...teams.values()].filter(x=>x.size>=2).length>=24);
 const mean=rows=>rows.map(row=>Math.round(row.reduce((s,x)=>s+x,0)/row.length));
 console.log("Elite specialists audit",JSON.stringify({names:names.size,regions:[...regions],distinctLineups:[...teams.values()].reduce((sum,x)=>sum+x.size,0),oldBST:mean(oldBst),newBST:mean(bst)}));
});


test("natural Pyramid evolution commits immediately at victory and keeps injuries, moves, traits and mastery",()=>{
 const p=fixture(),original=structuredClone(p.party),r=modern(p,2);
 r.boons=[];r.relics=[];r.supplies.ball=0;
 // A legitimate floor-five combat state at the new evolution threshold.
 r.floor=5;r.actFloor=5;
 r.nodes=[{id:"5-1-lane-1",kind:"trainer",floor:5,room:1,column:1,nextIds:[]}];r.map.current=[r.nodes[0].id];
 const m=r.team[0];m.level=15;m.nickname="Ember";m.name="Ember";m.item="charcoal";m.hp=3;
 const held=m.item,moveIds=m.moves.map(x=>x.id),ivs=structuredClone(m.ivs),mastery=m.masterySpecies;
 const e=choose(p,r,r.nodes[0]);
 e.battle.p1.pokemon[0].hp=3;
 const faint=e.battle.p1.pokemon[1];faint.hp=0;faint.fainted=true;
 const ppBefore=m.moves[0].pp;
 win(p,r,e);
 assert.equal(m.species,"Charmeleon");assert.equal(m.name,"Ember");assert.equal(m.item,held);assert.deepEqual(m.ivs,ivs);assert.equal(m.masterySpecies,mastery);assert.deepEqual(m.moves.map(x=>x.id),moveIds);assert.equal(m.moves[0].pp,ppBefore);
 assert.ok(m.hp>0&&m.hp<m.maxhp);assert.equal(r.team[1].species,"Squirtle");assert.equal(r.team[1].hp,0);
 const receipt=r.reward.summary.evolutionReceipts.find(x=>x.id===m.id);
 assert.equal(receipt.from,"Charmander");assert.equal(receipt.to,"Charmeleon");assert.ok(receipt.stats.atk>0&&receipt.stats.hp>0&&receipt.automatic);
 assert.equal(r.reward.evolutions.some(x=>x.id===m.id),false);assert.deepEqual(p.party,original);
 assert.equal(JSON.parse(JSON.stringify(p)).tower.pyramid.run.reward.summary.evolutionReceipts[0].to,"Charmeleon");
});
test("branching and shard evolutions retain choices rather than auto-spending or forcing a branch",()=>{
 const p=fixture();p.party[0].species="Eevee";p.party[1].species="Vulpix";const r=begin(p);
 r.boons=[];r.supplies.evolutionToken=2;r.floor=5;r.team[0].level=r.team[1].level=19;
 win(p,r,choose(p,r,"trainer"));
 assert.equal(r.team[0].species,"Eevee");assert.equal(r.team[1].species,"Vulpix");assert.equal(r.supplies.evolutionToken,2);
 assert.ok(r.reward.evolutions.find(e=>e.id===r.team[0].id).targets.includes("Vaporeon"));
 assert.equal(r.reward.evolutions.find(e=>e.id===r.team[1].id).costs.Ninetales,1);
});

test("room receipts persist exact event and recovery changes through caps, relics, and reload",()=>{
 const titles=new Set();
 for(let seed=1;seed<=64;seed++){
  const p=fixture(),r=modern(p,seed);delete r.eventVersion;r.floor=5;r.actFloor=5;r.supplies.ball=8;r.supplies.potion=9;r.supplies.revive=8;r.supplies.evolutionToken=8;
  equipRelics(r,"shrinePurse","ancientMap");
  const node={id:"5-1-lane-1",kind:"event",floor:5,room:1,column:1,nextIds:[]};r.nodes=[node];r.map.current=[node.id];
  const old={supplies:{...r.supplies},money:r.money,hp:r.team.reduce((s,m)=>s+m.hp,0)};
  pyramidBattleSetup(p,r,node.id);
  const result=r.reward.roomReceipt;assert.ok(result.description);titles.add(result.title);
  assert.deepEqual(result.supplies,Object.entries(r.supplies).map(([id,n])=>({id,quantity:n-(old.supplies[id]||0)})).filter(x=>x.quantity>0));
  assert.equal(result.moneyEarned,r.money-old.money);
  assert.equal(result.hpLost,old.hp-r.team.reduce((sum,m)=>sum+m.hp,0));
  if(result.title==="Hidden cache"){assert.equal(result.supplies.find(s=>s.id==="ball").quantity,1);assert.equal(result.supplies.some(s=>s.id==="potion"),false);}
  assert.deepEqual(JSON.parse(JSON.stringify(p)).tower.pyramid.run.reward.roomReceipt,result);
  if(titles.size===3)break;
 }
 assert.deepEqual([...titles].sort(),["Ancient shrine","Ancient trap","Hidden cache"]);
 const p=fixture(),r=modern(p,5);r.floor=5;r.actFloor=5;
 equipRelics(r,"restStone","etherRing","campfireToken");
 const m=r.team[0],fallen=r.team[1];m.hp=1;m.status="par";m.moves[0].pp=0;fallen.hp=0;
 const node={id:"5-1-lane-1",kind:"recovery",floor:5,room:1,column:1,nextIds:[]};r.nodes=[node];r.map.current=[node.id];
 pyramidBattleSetup(p,r,node.id);
 const result=r.reward.roomReceipt;assert.equal(result.title,"Recovery room");assert.equal(result.hpRestored,m.hp-1);assert.equal(result.ppRestored,m.moves[0].pp);assert.equal(result.statusCured,1);assert.equal(result.revived[0].id,fallen.id);
});

test("versioned slow Pyramid progression follows 25/45/65 caps and natural late evolutions along varied seeded routes",()=>{
 const profiles=["combat","mixed","recovery"],summary={};
 for(const profile of profiles){
  const actLevels=[[],[],[]],encounterLevels=[[],[],[]],fights=[];
  for(let seed=1;seed<=20;seed++){
   const p=fixture();p.tower.pyramid={symbols:{},collection:{Dratini:{},Larvitar:{},Charmander:{}}};
   const r=startPyramid(p,{collectionSpecies:["Dratini","Larvitar","Charmander"],rewardDraft:1},seed,now);
   assert.equal(r.progressionVersion,PYRAMID_PROGRESSION_VERSION);chooseBoon(p,r);
   let count=0;
   for(let floor=1;floor<=30;floor++){
    const combat=r.nodes.filter(n=>["trainer","wild","elite","champion"].includes(n.kind)),safe=r.nodes.filter(n=>!combat.includes(n));
    const preferSafe=profile==="recovery"||profile==="mixed"&&floor%3===0;
    const choices=preferSafe&&safe.length?safe:combat.length?combat:safe,node=choices[0];
    const e=choose(p,r,node);
    if(e){
     count++;
     if(floor%10===0)encounterLevels[(floor/10)-1].push(e.setup.foes[0].level);
     win(p,r,e);if(r.reward.catch)action(p,r,"skipCatch");
     const bonus=r.reward.draftOffers.find(o=>o.kind==="growth");
     if(profile==="combat"&&bonus)action(p,r,"draft",{offerId:bonus.id,targetId:bonus.targets[0].id});
     else action(p,r,"skipDraft");
    }
    assert.ok(r.team.every(m=>m.level<=pyramidFloorLevelCap(floor,r.progressionVersion)));
    assert.ok(r.team.every(m=>!(m.species==="Dragonite"||m.species==="Tyranitar")||m.level>=55));
    if(floor%10===0){
     const act=floor/10;actLevels[act-1].push(r.team.reduce((sum,m)=>sum+m.level,0)/3);
     const min=[20,38,60][act-1],max=[25,45,65][act-1];assert.ok(e.setup.foes.every(m=>m.level>=min&&m.level<=max));
    }
    if(floor<30)action(p,r,"descend");
   }
   assert.equal(p.tower.bp,0);assert.equal(r.pendingSecuredBP,120);if(profile==="combat")assert.ok(r.team.some(m=>m.species==="Dragonite")&&r.team.some(m=>m.species==="Tyranitar"));fights.push(count);
  }
  const averages=rows=>rows.map(a=>Math.round(a.reduce((s,x)=>s+x,0)/a.length*10)/10);
  summary[profile]={averageTeam:averages(actLevels),averageChampion:averages(encounterLevels),avgBattles:averages([fights])[0],range:actLevels.map(a=>[Math.min(...a),Math.max(...a)])};
 }
 assert.ok(summary.combat.averageTeam[2]>=60);assert.ok(summary.mixed.averageTeam[2]>=57);assert.ok(summary.recovery.averageTeam[2]>=52);
 assert.equal(PYRAMID_SLOW_LEVEL_CAP,65);
 console.log("Pyramid slow progression route balance",JSON.stringify(summary));
});

test("prior collection run preserves prior growth cap, opponent levels and persisted offers while new starts use slower progression",()=>{
 const p=fixture(),r=startPyramid(p,collectionBody,7,now);chooseBoon(p,r);
 const saved=JSON.parse(JSON.stringify(p)),old=saved.tower.pyramid.run;delete old.progressionVersion;
 const node=r.nodes[0],e=choose(p,r,node),prev=choose(saved,old,node);
 win(p,r,e);win(saved,old,prev);
 assert.ok(r.team.every(m=>m.level<=8));assert.ok(old.team.every(m=>m.level>=9));
 const before=JSON.parse(JSON.stringify(saved)),pending=before.tower.pyramid.run.reward.draftOffers;
 assert.deepEqual(pending,old.reward.draftOffers);
 assert.equal(pyramidFloorLevelCap(10),40);assert.equal(pyramidFloorLevelCap(20),70);assert.equal(pyramidFloorLevelCap(30),100);
 assert.equal(pyramidFloorLevelCap(10,PYRAMID_PROGRESSION_VERSION),25);assert.equal(pyramidFloorLevelCap(20,PYRAMID_PROGRESSION_VERSION),45);assert.equal(pyramidFloorLevelCap(30,PYRAMID_PROGRESSION_VERSION),65);
});


test("Pyramid daily ticket charges atomically once, rejects zero balance and duplicate start, repeats remain free", {timeout:60000}, async t=>{
 const f=await battleRoomFixture(fn=>t.after(fn),{seedPlayer(p,i){p.regionChampions=["kanto","johto","hoenn","sinnoh"];p.tower={bp:0,best:0,symbols:{},run:null};p.tickets=i?1:0;}});
 let insufficient=await f.ok("me",undefined,0);assert.equal(insufficient.tower.pyramid.entryTickets,1);assert.equal(insufficient.tower.pyramid.canAffordEntry,false);
 await f.ok("pyramid/start",collectionBody,0,400);
 insufficient=await f.ok("me",undefined,0);assert.equal(insufficient.tickets,0);assert.equal(insufficient.tower.pyramid.dailyEntry.eligible,true);assert.equal(insufficient.tower.pyramid.run,null);
 const start=await f.ok("pyramid/start",collectionBody,1),r=start.player.tower.pyramid.run;assert.equal(start.player.tickets,0);assert.equal(r.rewardEligible,true);assert.equal(start.player.tower.pyramid.entryTickets,0);
 await f.ok("pyramid/start",collectionBody,1,400);const resumed=await f.ok("pyramid",undefined,1);assert.equal(resumed.player.tickets,0);assert.equal(resumed.player.tower.pyramid.run.id,r.id);
 await f.ok("pyramid/action",{id:r.id,revision:r.revision,action:"abandon"},1);
 for(let i=0;i<3;i++){const repeat=await f.ok("pyramid/start",collectionBody,1),rr=repeat.player.tower.pyramid.run;assert.equal(repeat.player.tickets,0);assert.equal(rr.rewardEligible,false);await f.ok("pyramid/action",{id:rr.id,revision:rr.revision,action:"abandon"},1);}
});

test("Act I move mentorship offers genuinely useful legal early moves, exactly one optional draft selection, and keeps other Acts unchanged",()=>{
 const distribution={new:{moves:0,mentor:0,types:new Set(),choices:new Set()},old:{moves:0,mentor:0,types:new Set(),choices:new Set()}};
 let verified=0;
 for(let seed=1;seed<=120;seed++){
   const p=fixture(),r=startPyramid(p,collectionBody,seed,now);chooseBoon(p,r);
   assert.equal(r.act1BalanceVersion,1);r.supplies.ball=0;
   // Floor 3 is when the bounded 60-power mentorship tier opens.
   r.floor=3;r.actFloor=3;r.team.forEach(m=>m.level=8);
   const probe={kind:"trainer",id:"3-1-lane-0",floor:3,room:1,nextIds:[]};r.nodes=[probe];r.map.current=[probe.id];
   const saved=JSON.parse(JSON.stringify(p)),old=saved.tower.pyramid.run;delete old.act1BalanceVersion;
   const origMoves=r.team.map(m=>m.moves.map(x=>x.id)),node=r.nodes[0];
   const e=choose(p,r,node),oldBattle=choose(saved,old,node);
   assert.deepEqual(e.setup.foes,oldBattle.setup.foes);assert.equal(e.setup.ai,oldBattle.setup.ai);
   win(p,r,e);win(saved,old,oldBattle);
   if(r.reward.catch)action(p,r,"skipCatch");if(old.reward.catch)action(saved,old,"skipCatch");
   for(const [key,run] of [["new",r],["old",old]]){
     assert.equal(run.reward.draftOffers.length,3);assert.equal(new Set(run.reward.draftOffers.map(o=>o.kind)).size,3);
     const o=run.reward.draftOffers.find(x=>x.kind==="move");if(!o)continue;
     distribution[key].moves++;const m=run.team.find(x=>x.id===o.targetId),s=speciesData(m.species,m.form),move=catalog.moves[o.move];
     distribution[key].types.add(move.type);distribution[key].choices.add(o.move);
     const natural=(s.naturalLevelUp||s.levelUp).some(row=>row.move===o.move&&row.level<=m.level);
     if(!natural){
       distribution[key].mentor++;
       assert.ok(s.gen3Learnable.some(e=>e.move===o.move&&(e.methods.includes("machine")||e.methods.includes("tutor")))||tutorMoveIds(m.species,m.form).includes(o.move));
       assert.ok(move.power>=35&&move.power<=60);assert.ok(m.hp>0);
     }
   }
   assert.deepEqual(r.team.map(m=>m.moves.map(x=>x.id)),origMoves);
   const offer=r.reward.draftOffers.find(x=>x.kind==="move");
   assert.ok(offer&&catalog.moves[offer.move].power>=35);
   const reloaded=JSON.parse(JSON.stringify(p)),rr=reloaded.tower.pyramid.run;
   assert.deepEqual(rr.reward.draftOffers,r.reward.draftOffers);
   assert.throws(()=>action(reloaded,rr,"draft",{offerId:offer.id,targetId:rr.team.find(m=>m.id!==offer.targetId).id}),/eligible/);
   const initialBP=reloaded.tower.bp,oldParty=structuredClone(reloaded.party);
   action(reloaded,rr,"draft",{offerId:offer.id,targetId:offer.targetId});
   assert.ok(rr.team.find(m=>m.id===offer.targetId).moves.some(x=>x.id===offer.move));
   assert.throws(()=>action(reloaded,rr,"draft",{offerId:offer.id,targetId:offer.targetId}),/pending reward/);
   assert.equal(reloaded.tower.bp,initialBP);assert.deepEqual(reloaded.party,oldParty);verified++;
 }
 assert.equal(verified,120);assert.equal(distribution.new.moves,120);assert.ok(distribution.new.mentor>0);assert.equal(distribution.old.mentor,0);
 console.log("Act I early draft distribution",JSON.stringify(Object.fromEntries(Object.entries(distribution).map(([k,v])=>[k,{moves:v.moves,mentor:v.mentor,types:[...v.types],choices:[...v.choices]}]))));
 // At a later Act, deterministic old/new seed streams remain identical.
 for(const floor of [11,21]){
   const p=fixture(),r=startPyramid(p,collectionBody,7,now);chooseBoon(p,r);r.floor=floor;r.act=Math.ceil(floor/10);r.room=1;r.supplies.ball=0;
   const node={kind:"elite",id:floor+"-1-lane-0",floor,room:1,nextIds:[]};r.nodes=[node];r.map.current=[node.id];
   r.team.forEach(m=>m.level=floor===11?25:45);
   const prior=structuredClone(p),pr=prior.tower.pyramid.run;delete pr.act1BalanceVersion;
   const a=choose(p,r,node),b=choose(prior,pr,node);assert.deepEqual(a.setup,b.setup);win(p,r,a);win(prior,pr,b);assert.deepEqual(r.reward,pr.reward);
 }
});

test("actual authenticated Act I mentorship reward claims exactly once and never changes real owned Pokémon", {timeout:60000}, async t=>{
 let offered;
 const f=await battleRoomFixture(fn=>t.after(fn),{seedPlayer(p,i){
  if(i!==0)return;p.regionChampions=["kanto","johto","hoenn","sinnoh"];p.tower={bp:0,best:0,symbols:{}};
  // Prepare a genuine committed post-victory draft with production engine.
  for(let seed=1;seed<=100;seed++){
    const r=startPyramid(p,collectionBody,seed,now);chooseBoon(p,r);r.supplies.ball=0;
    r.floor=3;r.actFloor=3;r.team.forEach(m=>m.level=8);
    const node={kind:"trainer",id:"3-1-lane-0",floor:3,room:1,nextIds:[]};r.nodes=[node];r.map.current=[node.id];
    win(p,r,choose(p,r,node));
    offered=r.reward.draftOffers.find(x=>x.kind==="move"&&x.description.includes("TM/tutor"));
    if(offered)break;action(p,r,"abandon");
  }
  assert.ok(offered);
 }});
 const before=await f.ok("me",undefined,0),r=before.tower.pyramid.run,offer=r.reward.draftOffers.find(x=>x.id===offered.id);
 const api=(payload)=>f.call("pyramid/action",{id:r.id,revision:r.revision,action:"draft",...payload},0);
 assert.equal((await api({offerId:"forged",targetId:offer.targetId})).status,400);
 const accepted=await api({offerId:offer.id,targetId:offer.targetId});assert.equal(accepted.status,200);
 const after=accepted.data.player,run=after.tower.pyramid.run;assert.ok(run.team.find(m=>m.id===offer.targetId).moves.some(x=>x.id===offer.move));
 assert.equal(after.tower.bp,before.tower.bp);const stableParty=party=>party.map(mon=>({...mon,condition:{...mon.condition,asOf:0}}));assert.deepEqual(stableParty(after.party),stableParty(before.party));
 assert.equal((await api({offerId:offer.id,targetId:offer.targetId})).status,400);
 const reload=await f.ok("me",undefined,0);assert.deepEqual(reload.tower.pyramid.run.reward.draftClaimed,run.reward.draftClaimed);
});

test("18 seeded Mystery events span five weighted categories, exact capped receipts, and existing hazard relics",()=>{
 const tally={},groups={},outcomeValues={hp:0,pp:0,money:0,loot:0};
 const beforeView=r=>({supplies:{...r.supplies},money:r.money,team:r.team.map(m=>({id:m.id,hp:m.hp,status:m.status,pp:m.moves.reduce((s,x)=>s+x.pp,0)}))});
 function probe(seed,floor=5,withRelics=false){
   const p=fixture(),r=modern(p,seed);r.floor=floor;r.act=Math.ceil(floor/10);r.actFloor=(floor-1)%10+1;
   r.team[0].hp=Math.max(1,Math.floor(r.team[0].maxhp*.45));r.team[0].status="par";r.team[0].moves[0].pp=0;
   r.team[1].hp=0;r.team[1].status="";r.team[2].hp=1;
   r.supplies.ball=8;r.supplies.potion=9;r.supplies.revive=8;
   const node={id:floor+"-1-lane-0",kind:"event",floor,room:1,column:0,nextIds:[]};r.nodes=[node];r.map.current=[node.id];
   if(withRelics)equipRelics(r,"shrinePurse","ancientMap");
   const initial=beforeView(r),external=structuredClone(p.party),money=p.money,oldBP=p.tower.bp;
   const saved=JSON.parse(JSON.stringify(p)),rr=saved.tower.pyramid.run;
   pyramidBattleSetup(p,r,node.id,undefined,now);pyramidBattleSetup(saved,rr,node.id,undefined,now);
   const receipt=r.reward.roomReceipt;
   assert.deepEqual(receipt,rr.reward.roomReceipt);assert.equal(r.eventHistory.at(-1).id,receipt.eventId);
   assert.equal(receipt.moneyEarned,r.money-initial.money);assert.equal(r.reward.moneyEarned,receipt.moneyEarned);
   assert.deepEqual(receipt.supplies,Object.entries(r.supplies).map(([id,n])=>({id,quantity:n-(initial.supplies[id]||0)})).filter(x=>x.quantity>0));
   const hpGains=r.team.reduce((sum,m,i)=>sum+(initial.team[i].hp>0?Math.max(0,m.hp-initial.team[i].hp):0),0),hpLoss=r.team.reduce((sum,m,i)=>sum+Math.max(0,initial.team[i].hp-m.hp),0);
   assert.equal(receipt.hpRestored,hpGains);assert.equal(receipt.hpLost,hpLoss);
   assert.equal(receipt.ppRestored,r.team.reduce((sum,m,i)=>sum+Math.max(0,m.moves.reduce((s,x)=>s+x.pp,0)-initial.team[i].pp),0));
   assert.equal(receipt.revived.length,r.team.filter((m,i)=>m.hp>0&&initial.team[i].hp<=0).length);
   assert.equal(receipt.statusCured,r.team.filter((m,i)=>!m.status&&initial.team[i].status).length);
   assert.ok(r.team.every((m,i)=>initial.team[i].hp===0||m.hp>=1));assert.ok(Object.values(r.supplies).every(n=>n<=9));
   assert.deepEqual(p.party,external);assert.equal(p.money,money);assert.equal(p.tower.bp,oldBP);
   assert.deepEqual(JSON.parse(JSON.stringify(p)).tower.pyramid.run.reward.roomReceipt,receipt);
   assert.throws(()=>pyramidBattleSetup(p,r,node.id,undefined,now),/finishing this one/);
   return {receipt,initial,run:r};
 }
 for(let seed=1;seed<=600;seed++){
   const {receipt:r}=probe(seed);tally[r.eventId]=(tally[r.eventId]||0)+1;groups[r.eventGroup]=(groups[r.eventGroup]||0)+1;
   outcomeValues.hp+=r.hpRestored-r.hpLost;outcomeValues.pp+=r.ppRestored;outcomeValues.money+=r.moneyEarned;outcomeValues.loot+=r.supplies.reduce((sum,s)=>sum+s.quantity,0);
   const {receipt:buff}=probe(seed,5,true);
   assert.equal(buff.eventId,r.eventId);
   assert.equal(buff.moneyEarned,r.moneyEarned+105);
   if(r.eventGroup==="hazard"){assert.ok(buff.hpLost<=r.hpLost&&buff.hpLost>0);}else assert.equal(buff.hpLost,r.hpLost);
 }
 assert.equal(PYRAMID_EVENT_COUNT,18);assert.equal(Object.keys(tally).length,18);assert.equal(Object.keys(groups).length,5);
 assert.ok(groups.hazard>120&&groups.hazard<240);assert.ok(groups.rare>10&&groups.rare<60);
 console.log("Mystery event distribution",JSON.stringify({tally,groups,mean:Object.fromEntries(Object.entries(outcomeValues).map(([k,n])=>[k,Math.round(n/600*100)/100]))}));
});

test("Mystery events are deterministic without repeats until exhausted; persisted old runs preserve original three-result behavior",()=>{
 for(let seed=1;seed<=20;seed++){
   const p=fixture(),r=modern(p,seed);assert.equal(r.eventVersion,1);assert.ok(r.map.nodes.filter(n=>n.kind==="event").every(n=>n.label==="Mystery event"));
   const old=JSON.parse(JSON.stringify(p)),o=old.tower.pyramid.run;delete o.eventVersion;delete o.eventHistory;
   const visited=[];
   for(let floor=2;floor<=29;floor++){
     if(floor%10===0)continue;
     r.phase="route";r.floor=floor;r.act=Math.ceil(floor/10);r.actFloor=(floor-1)%10+1;
     const node={id:floor+"-1-lane-0",kind:"event",floor,room:1,nextIds:[]};r.nodes=[node];r.map.current=[node.id];
     const saved=JSON.parse(JSON.stringify(p)),rr=saved.tower.pyramid.run;
     pyramidBattleSetup(p,r,node.id,undefined,now);pyramidBattleSetup(saved,rr,node.id,undefined,now);
     assert.equal(r.reward.roomReceipt.eventId,rr.reward.roomReceipt.eventId);
     const id=r.reward.roomReceipt.eventId;
     if(visited.length<18)assert.ok(!visited.includes(id));
     assert.ok(!visited.slice(-3).includes(id));visited.push(id);
     o.phase="route";o.floor=floor;o.act=r.act;o.actFloor=r.actFloor;o.nodes=[node];o.map.current=[node.id];
     pyramidBattleSetup(old,o,node.id,undefined,now);
     assert.ok(["Ancient shrine","Ancient trap","Hidden cache"].includes(o.reward.roomReceipt.title));assert.equal(o.reward.roomReceipt.eventId,undefined);
   }
   assert.equal(new Set(visited).size,18);assert.deepEqual(r.eventHistory.map(x=>x.id),visited);
 }
});

test("actual authenticated Mystery event path persists receipt, no double claim or outside wallet mutation",{timeout:60000},async t=>{
 const f=await battleRoomFixture(fn=>t.after(fn),{seedPlayer(p,i){
   if(i!==0)return;p.regionChampions=["kanto","johto","hoenn","sinnoh"];p.tower={bp:0,best:0,symbols:{}};
   const r=startPyramid(p,collectionBody,13,now);chooseBoon(p,r);
   r.floor=5;r.actFloor=5;const node={id:"5-1-lane-1",kind:"event",label:"Mystery event",floor:5,room:1,nextIds:[]};r.nodes=[node];r.map.current=[node.id];
 }});
 const p=await f.ok("me",undefined,0),r=p.tower.pyramid.run;
 const body={id:r.id,revision:r.revision,action:"choose",nodeId:r.nodes[0].id};
 const next=await f.ok("pyramid/action",body,0),run=next.player.tower.pyramid.run,receipt=run.reward.roomReceipt;
 assert.ok(receipt.eventId&&receipt.title&&receipt.description);assert.equal(next.player.money,p.money);
 assert.equal(run.eventHistory.length,1);assert.equal(run.reward.floorAward.bpEarned,r.rewardEligible===false?0:PYRAMID_BP[4]);
 assert.equal((await f.call("pyramid/action",body,0)).status,400);
 const reload=await f.ok("me",undefined,0);assert.deepEqual(reload.tower.pyramid.run.reward.roomReceipt,receipt);assert.deepEqual(reload.tower.pyramid.run.eventHistory,run.eventHistory);
});

test("opted expedition Day Care map places one or two optional depth-appropriate rooms per Act without changing legacy maps",()=>{
 for(let seed=1;seed<=80;seed++){
  for(const act of [1,2,3]){
   const p=fixture(),r=modern(p,seed);r.expeditionVersion=1;r.reserve=[];r.boons=[];r.phase="reward";r.floor=(act-1)*10;r.cleared=r.floor;
   const old=structuredClone(p),o=old.tower.pyramid.run;delete o.expeditionVersion;
   action(p,r,"descend");action(old,o,"descend");
   const day=r.map.nodes.filter(n=>n.kind==="daycare");assert.ok(day.length>=1&&day.length<=2);
   assert.ok(day.every(n=>n.floor>=3&&n.floor%10!==0));assert.equal(o.map.nodes.some(n=>n.kind==="daycare"),false);
   assert.deepEqual(r.map.nodes.map(n=>[n.id,n.nextIds]),o.map.nodes.map(n=>[n.id,n.nextIds]));
   for(const n of day){const original=o.map.nodes.find(x=>x.id===n.id);assert.ok(original&&original.kind!=="champion");}
   assert.ok(r.map.nodes.some(n=>n.kind==="supply"));assert.ok(r.map.nodes.some(n=>n.kind==="recovery"));
   const other=structuredClone(p);assert.deepEqual(other.tower.pyramid.run.map,r.map);
  }
 }
});

function dayCareFixture(seed=7,{reserve=true,floor=6}={}){
 const p=fixture(),r=modern(p,seed);r.expeditionVersion=1;r.floor=floor;r.act=Math.ceil(floor/10);r.actFloor=(floor-1)%10+1;
 r.reserve=reserve?[r.team.pop()]:[];
 if(reserve)r.team.push({...structuredClone(r.team[0]),id:"qa-daycare-active",species:"Pidgey",name:"Pidgey",masterySpecies:"Pidgey"});
 const node={kind:"daycare",id:floor+"-1-lane-0",label:"Day Care",floor,room:1,column:0,nextIds:[]};r.nodes=[node];r.map.current=[node.id];
 return {p,r,node};
}

test("Day Care reserve training is capped, triggers natural evolution, preserves injury and one service only",()=>{
 const {p,r,node}=dayCareFixture(7,{floor:6}),reserve=r.reserve[0],before=structuredClone(p.party);
 reserve.level=15;reserve.hp=4;const initialXP=reserve.earnedXP,previousMax=reserve.maxhp;
 const saved=structuredClone(p),sr=saved.tower.pyramid.run;
 pyramidBattleSetup(p,r,node.id,undefined,now);pyramidBattleSetup(saved,sr,node.id,undefined,now);
 assert.deepEqual(r.reward.daycare,sr.reward.daycare);assert.equal(r.phase,"reward");
 const offer=r.reward.daycare.train[0];assert.equal(offer.id,reserve.id);assert.equal(offer.levelAfter,18);
 const bp=p.tower.bp,revision=r.revision;
 assert.throws(()=>action(p,r,"daycare",{kind:"train",targetId:r.team[0].id}),/available|eligible/);
 action(p,r,"daycare",{kind:"train",targetId:reserve.id});
 assert.equal(reserve.level,18);assert.equal(reserve.species,"Ivysaur");assert.equal(reserve.earnedXP,initialXP+offer.xp);
 assert.ok(reserve.hp<reserve.maxhp&&reserve.maxhp>=previousMax);
 assert.equal(r.reward.daycare.claimed.levelAfter,18);assert.equal(r.reward.evolutionReceipts[0].to,"Ivysaur");
 assert.equal(p.tower.bp,bp);assert.deepEqual(p.party,before);
 assert.throws(()=>pyramidAction(p,{id:r.id,revision,expeditionVersion:1,action:"daycare",kind:"train",targetId:reserve.id},now),/already changed/);
 assert.throws(()=>action(p,r,"daycare",{kind:"heal",targetId:reserve.id}),/no longer available/);
 assert.deepEqual(JSON.parse(JSON.stringify(p)).tower.pyramid.run.reward.daycare.claimed,r.reward.daycare.claimed);
});

test("Day Care move lesson uses legal persisted choices, explicit replacement and cannot revive or repeat",()=>{
 const {p,r,node}=dayCareFixture(13,{floor:5}),m=r.team[0];
 m.level=10;m.moves=["scratch","growl","ember","smokescreen"].map(id=>({id,pp:5,maxpp:5}));
 m.hp=1;r.reserve[0].hp=0;
 pyramidBattleSetup(p,r,node.id,undefined,now);
 assert.ok(!r.reward.daycare.train.length&&!r.reward.daycare.heal.some(x=>x.id===r.reserve[0].id)&&!r.reward.daycare.teach.some(x=>x.id===r.reserve[0].id));
 const offer=r.reward.daycare.teach.find(x=>x.id===m.id);assert.ok(offer&&offer.moves.length>0&&offer.moves.length<=3);
 const move=offer.moves[0],before=structuredClone(m.moves);
 assert.throws(()=>action(p,r,"daycare",{kind:"teach",targetId:m.id,move:"fissure",replace:"scratch"}),/offered legal/);
 assert.throws(()=>action(p,r,"daycare",{kind:"teach",targetId:m.id,move}),/replace/);
 assert.deepEqual(m.moves,before);
 action(p,r,"daycare",{kind:"teach",targetId:m.id,move,replace:"growl"});
 assert.equal(m.moves.length,4);assert.ok(m.moves.some(x=>x.id===move)&&!m.moves.some(x=>x.id==="growl"));assert.equal(r.reward.daycare.claimed.move,move);
 assert.equal(r.reserve[0].hp,0);assert.throws(()=>action(p,r,"daycare",{kind:"teach",targetId:m.id,move}),/no longer available/);
});

test("Day Care restores exact bounded HP and PP, never revives, can skip with no reserve, and old run rejects node",()=>{
 const {p,r,node}=dayCareFixture(7,{reserve:false,floor:5});
 const m=r.team[0],fallen=r.team[1];m.hp=1;m.moves[0].pp=0;fallen.hp=0;
 const old=structuredClone(p);delete old.tower.pyramid.run.expeditionVersion;
 assert.throws(()=>pyramidBattleSetup(old,old.tower.pyramid.run,node.id,undefined,now),/unavailable/);
 pyramidBattleSetup(p,r,node.id,undefined,now);assert.equal(r.reward.daycare.train.length,0);
 const expected=r.reward.daycare.heal.find(x=>x.id===m.id),hp=m.hp,pp=m.moves.reduce((a,x)=>a+x.pp,0);
 assert.ok(expected.hp>0&&expected.pp>0);assert.ok(!r.reward.daycare.heal.some(x=>x.id===fallen.id));
 action(p,r,"daycare",{kind:"heal",targetId:m.id});
 assert.equal(m.hp-hp,expected.hp);assert.equal(m.moves.reduce((a,x)=>a+x.pp,0)-pp,expected.pp);assert.equal(fallen.hp,0);assert.ok(r.reserve.includes(fallen));
 const next=dayCareFixture(7,{reserve:false,floor:5});pyramidBattleSetup(next.p,next.r,next.node.id,undefined,now);
 action(next.p,next.r,"skipDaycare");assert.ok(next.r.reward.daycare.skipped);
 assert.throws(()=>action(next.p,next.r,"daycare",{kind:"heal",targetId:next.r.team[0].id}),/no longer available/);
});

test("actual authenticated Day Care room selection and service persists across reload without double rewards",{timeout:60000},async t=>{
 const f=await battleRoomFixture(fn=>t.after(fn),{seedPlayer(p,i){
  if(i!==0)return;p.regionChampions=["kanto","johto","hoenn","sinnoh"];p.tower={bp:0,best:0,symbols:{}};
  const r=startPyramid(p,collectionBody,13,now);chooseBoon(p,r);
  r.expeditionVersion=1;r.reserve=[r.team.pop()];r.team.push({...structuredClone(r.team[0]),id:"qa-daycare-active",species:"Pidgey",name:"Pidgey",masterySpecies:"Pidgey"});r.floor=6;r.actFloor=6;r.reserve[0].level=15;r.reserve[0].hp=4;
  const node={id:"6-1-lane-1",kind:"daycare",label:"Day Care",floor:6,room:1,nextIds:[]};r.nodes=[node];r.map.current=[node.id];
 }});
 const before=await f.ok("me",undefined,0),r=before.tower.pyramid.run;
 const chooseBody={id:r.id,revision:r.revision,expeditionVersion:1,action:"choose",nodeId:r.nodes[0].id};
 const opened=await f.ok("pyramid/action",chooseBody,0),run=opened.player.tower.pyramid.run,offer=run.reward.daycare.train[0];
 assert.ok(offer);const body={id:run.id,revision:run.revision,expeditionVersion:1,action:"daycare",kind:"train",targetId:offer.id};
 const result=await f.ok("pyramid/action",body,0),after=result.player.tower.pyramid.run;
 assert.equal(after.reserve[0].species,"Ivysaur");assert.equal(after.reward.daycare.claimed.levelAfter,18);
 assert.equal(result.player.money,before.money);assert.equal(result.player.tower.bp,opened.player.tower.bp);
 assert.equal((await f.call("pyramid/action",body,0)).status,400);
 assert.deepEqual((await f.ok("me",undefined,0)).tower.pyramid.run.reward.daycare.claimed,after.reward.daycare.claimed);
});

test("Champions restore every surviving active and reserve only between Acts",()=>{
 for(const floor of [9,10,20,30]){
   const p=fixture(),r=startPyramid(p,{...collectionBody,expeditionVersion:1},floor+13,now);chooseBoon(p,r);r.boons=[];r.relics=[];
   r.floor=floor;r.act=Math.ceil(floor/10);r.actFloor=(floor-1)%10+1;
   const alive={...structuredClone(r.team[0]),id:"qa-recovery-reserve",species:"Pidgey",name:"Pidgey",masterySpecies:"Pidgey",hp:1,status:"par",sleepTime:0};
   const fainted={...structuredClone(r.team[0]),id:"qa-fainted-reserve",species:"Rattata",name:"Rattata",masterySpecies:"Rattata",hp:0};
   for(const m of [...r.team,alive,fainted])for(const move of m.moves)move.pp=1;
   r.reserve=[alive,fainted];r.team[0].hp=1;r.team[0].status="par";
   const kind=floor===9?"trainer":"champion",node={id:floor+"-1-lane-0",kind,floor,room:1,column:0,nextIds:[]};r.nodes=[node];r.map.current=[node.id];
   win(p,r,choose(p,r,node));const receipt=r.reward.championRecovery;
   if(floor===10||floor===20){
    assert.equal(receipt.survivors,4);assert.equal(receipt.fainted,1);assert.ok(receipt.hpRestored>0);assert.ok(receipt.ppRestored>0);assert.ok(receipt.statusCured>0);
    assert.ok([...r.team,...r.reserve].filter(m=>m.hp>0).every(m=>m.hp===m.maxhp&&!m.status&&m.moves.every(x=>x.pp===x.maxpp)));
    assert.deepEqual(r.reward.summary.championRecovery,receipt);
    assert.equal(r.history.filter(x=>x.detail?.kind==="championRecovery").length,1);
    assert.deepEqual(JSON.parse(JSON.stringify(p)).tower.pyramid.run.reward.championRecovery,receipt);
   }else{assert.equal(receipt,undefined);assert.ok(alive.hp<alive.maxhp);}
   assert.equal(fainted.hp,0);assert.ok(fainted.moves.every(x=>x.pp===1));
 }
});

test("new expedition relic reward rules: two Elite choices, three Act I/II Champions; previously saved summit journal persists",()=>{
 function start(seed=18,legacy=false){const p=fixture(),r=startPyramid(p,{...collectionBody,expeditionVersion:1},seed,now);assert.equal(r.relicRewardVersion,1);if(legacy)delete r.relicRewardVersion;chooseBoon(p,r);return {p,r};}
 for(const [floor,kind,count] of [[4,"elite",2],[10,"champion",3],[20,"champion",3],[30,"champion",3]]){
   const {p,r}=start(floor+13);if(floor===30)delete r.refinementVersion;r.floor=floor;r.act=Math.ceil(floor/10);r.actFloor=(floor-1)%10+1;
   const node={id:floor+"-1-lane-0",kind,floor,room:1,column:0,nextIds:[]};r.nodes=[node];r.map.current=[node.id];
   const owned=structuredClone(PYRAMID_RELICS[0]);r.relics.push(owned);
   win(p,r,choose(p,r,node));leaveDraft(p,r);
   const offers=r.reward.relicOffers;assert.equal(offers.length,count);assert.equal(r.reward.relicSource,kind);assert.equal(new Set(offers.map(x=>x.id)).size,count);assert.ok(!offers.some(x=>x.id===owned.id));
   const saved=JSON.parse(JSON.stringify(p)),rr=saved.tower.pyramid.run;assert.deepEqual(rr.reward.relicOffers,offers);
   action(saved,rr,"relic",{relicId:offers[0].id});assert.equal(saved.tower.pyramid.relicJournal[offers[0].id],1);assert.equal(rr.reward.relicOffers.length,0);assert.throws(()=>action(saved,rr,"relic",{relicId:offers[1].id}),/offered/);
   if(floor===30){action(saved,rr,"descend");assert.equal(saved.tower.pyramid.run,null);assert.equal(saved.tower.pyramid.relicJournal[offers[0].id],1);}
 }
 for(const [floor,count] of [[10,2],[20,2],[30,0]]){
   const {p,r}=start(floor,true);r.floor=floor;r.act=Math.ceil(floor/10);r.actFloor=10;
   const node={id:floor+"-1-lane-0",kind:"champion",floor,room:1,column:0,nextIds:[]};r.nodes=[node];r.map.current=[node.id];win(p,r,choose(p,r,node));assert.equal(r.reward.relicOffers.length,count);
 }
});

test("every modern Mystery Event has a seeded 1-in-8 relic roll, including early floors, while legacy rules stay intact",()=>{
 const counts={};
 for(const floor of [1,2,3,12,29]){
   let found=0;
   for(let seed=1;seed<=320;seed++){
     const p=fixture(),r=startPyramid(p,{...collectionBody,expeditionVersion:1},seed,now);chooseBoon(p,r);r.floor=floor;r.act=Math.ceil(floor/10);r.actFloor=(floor-1)%10+1;
     const node={id:floor+"-1-lane-0",kind:"event",floor,room:1,column:0,nextIds:[]};r.nodes=[node];r.map.current=[node.id];
     const saved=JSON.parse(JSON.stringify(p)),rr=saved.tower.pyramid.run;
     pyramidBattleSetup(p,r,node.id,undefined,now);pyramidBattleSetup(saved,rr,node.id,undefined,now);
     assert.deepEqual(rr.reward.relicOffers,r.reward.relicOffers);
     if(r.reward.relicOffers.length){found++;assert.equal(r.reward.relicOffers.length,2);assert.equal(r.reward.relicSource,"event");assert.equal(new Set(r.reward.relicOffers.map(x=>x.id)).size,2);}
   }
   counts[floor]=found;assert.ok(found>=18&&found<=65,"Rare roll should approximate 12.5%, floor "+floor+": "+found+"/320");
 }
 const p=fixture(),r=startPyramid(p,{...collectionBody,expeditionVersion:1},8,now);delete r.relicRewardVersion;chooseBoon(p,r);r.floor=2;r.actFloor=2;
 const node={id:"2-1-lane-0",kind:"event",floor:2,room:1,column:0,nextIds:[]};r.nodes=[node];r.map.current=[node.id];pyramidBattleSetup(p,r,node.id,undefined,now);assert.deepEqual(r.reward.relicOffers,[]);
 console.log("Event relic rolls across 320 seeded draws per floor:",counts);
});

test("expedition reward log snapshots the claimed recipient, persists after ascending, and upgrades only a still-present legacy receipt",()=>{
 const p=fixture(),r=modern(p,2),node=r.nodes.find(n=>["wild","trainer"].includes(n.kind));
 assert.ok(node);win(p,r,choose(p,r,node));
 if(r.reward.catch||r.reward.recruit)action(p,r,"skipCatch");
 const target=r.team[1],floor=r.floor;
 r.reward.draftOffers=[{id:"log-black-belt",kind:"held",item:"blackbelt",label:"Black Belt",rarity:"common",targets:[target.id]}];
 draftPick(p,r,r.reward.draftOffers[0]);
 const row=r.history.find(x=>x.detail?.kind==="reward");
 assert.equal(row.floor,floor);assert.equal(row.detail.reward.target.species,target.species);assert.equal(row.detail.reward.targetName,target.name);
 assert.equal(row.detail.reward.item,"blackbelt");assert.deepEqual(JSON.parse(JSON.stringify(row)),row);
 // Introduce the old-format row to simulate an expedition already saved before the update.
 delete row.detail;
 action(p,r,"descend");
 const logged=r.history.filter(x=>x.floor===floor&&x.text==="Chose reward: Black Belt.");
 assert.equal(logged.length,1);assert.equal(logged[0].detail.reward.target.species,target.species);
 assert.equal(r.floor,floor+1);assert.equal(r.reward,null);
 assert.deepEqual(JSON.parse(JSON.stringify(logged[0])),logged[0]);
});
