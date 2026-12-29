import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { catalog } from "../shared/game-data.js";
import { competitiveRunIds } from "../shared/idle-sessions.js";
import { gameDay, gameWeek } from "../shared/reset-clock.js";
import { coopCounter } from "../shared/cooperative-research.js";
import { battleRoomFixture } from "./test-support/battle-room-fixture.js";
import { useBasePP, movesFor } from "../shared/battle.js";
import { earliestPyramidSpecies, startPyramid, pyramidBattleSetup, pyramidAction, applyPyramidConditions, settlePyramidBattle, syncPyramidConditions, PYRAMID_BP, PYRAMID_LEVEL_CAP, pyramidUnlocked, pyramidFleeChance, pyramidBattleMoney, PYRAMID_FLOORS, PYRAMID_CHECKPOINTS, PYRAMID_BOONS, PYRAMID_RELICS, pyramidFloorLevelCap } from "../shared/battle-pyramid.js";
import { guestSaveFromAccount } from "../shared/save-export.js";
const {Battle}=createRequire(import.meta.url)("pokemon-showdown");
const now=Date.UTC(2026,11,31,18);
function fixture(){
  const p={name:"TestTrainer",regionChampions:["kanto","johto","hoenn","sinnoh"],tower:{bp:0,best:0,symbols:{silver:true}},tickets:4,money:12,research:5,items:{oranberry:4},builds:[],party:[
    {id:"a",species:"Charizard",level:100,moveIds:["flamethrower"],heldItem:"leftovers",ivs:{hp:31,atk:31,def:31,spa:31,spd:31,spe:31},nature:"Timid",gender:"M",abilitySlot:0},
    {id:"b",species:"Raichu",level:50,moveIds:["thunderbolt"],gender:"M",nature:"Modest",abilitySlot:0},
    {id:"c",species:"Gengar",level:50,moveIds:["shadowball"],gender:"F",nature:"Modest",abilitySlot:0}
  ],teamIds:["a","b","c"]};
  return p;
}
const preferredBoon=r=>["rescue","herbal","forager","scholar","medic","reserves","merchant","prospector","calming"].find(id=>r.boonOffers.some(x=>x.id===id));
function chooseBoon(p,r,id=preferredBoon(r)){
  return pyramidAction(p,{id:r.id,revision:r.revision,action:"boon",boonId:id},now);
}
function begin(p,seed=13){const r=startPyramid(p,{ids:p.teamIds},seed,now);chooseBoon(p,r);return r;}
function action(p,r,action,extra={}){
  const result=pyramidAction(p,{id:r.id,revision:r.revision,action,...extra},now);
  if(action==="descend"&&result?.phase==="boon")chooseBoon(p,r);
  return result;
}
function choose(p,r,kind){
  if(r.phase==="boon")chooseBoon(p,r);
  if(kind==="guardian"&&r.floor%10===0)kind="champion";
  const node=r.nodes.find(x=>x.kind===kind);assert.ok(node);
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
  assert.equal(coopCounter(p,gameWeek(now),"frontier"),contributionBefore+1);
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
    assert.equal(p.tower.bp,PYRAMID_BP.slice(0,cp).reduce((a,b)=>a+b,0));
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
  assert.equal(bossNames.size,3);assert.equal(p.tower.bp,120);assert.deepEqual(p.tower.pyramid.symbols,{silver:true,gold:true});
  assert.deepEqual(p.tower.pyramid.champions,[1,2,3]);assert.equal(p.tower.pyramid.bestAct,3);
  assert.equal(r.boons.length,3);assert.equal(new Set(r.boons.map(x=>x.id)).size,3);assert.equal(r.relics.length,2);
  const last=action(p,r,"descend");assert.equal(last.reason,"victory");assert.equal(p.tower.pyramid.run,null);assert.equal(last.bankedBP,120);assert.equal(last.clearedAct,3);assert.deepEqual(last.champions,[1,2,3]);assert.equal(competitiveRunIds(p).size,0);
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
  const denied=await f.call("pyramid/start",{ids:[0,1,2].map(i=>`LobbyRival-${i}`)},1);assert.equal(denied.status,400);assert.match(denied.data.error,/Sinnoh Champion/);
  const lockedAfter=await f.ok("me",undefined,1);assert.equal(lockedAfter.tickets,locked.tickets);assert.deepEqual(lockedAfter.tower.symbols,locked.tower.symbols);
  const p=await f.ok("me",undefined,0);assert.deepEqual(p.tower.symbols,{});assert.ok(p.tower.pyramid.unlocked);assert.equal(p.pyramidVersion,1);
  const start=await f.ok("pyramid/start",{ids:[0,1,2].map(i=>`LobbyHost-${i}`)},0);
  let run=start.player.tower.pyramid.run;assert.equal(start.player.pyramidPrivate,undefined);
  assert.equal(run.team[2].species,"Pichu");
  assert.ok(start.player.competitiveReservedIds.includes("LobbyHost-0"));
  const idle=await f.call("idle/start",{team:["LobbyHost-0"]},0);assert.equal(idle.status,400);assert.match(idle.data.error,/registered/i);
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
  const start=await req("pyramid/start",{ids:saved.teamIds});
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
  const pichu=r.team.find(m=>m.species==="Pichu");
  assert.ok(pichu.level>=10);
  const pikachu=r.reward.evolutions.find(x=>x.id===pichu.id);
  assert.ok(pikachu.targets.includes("Pikachu"));action(p,r,"evolve",{targetId:pichu.id,species:"Pikachu"});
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
  }});
  const before=await f.ok("me",undefined,0);
  const start=await f.ok("pyramid/start",{ids:["LobbyHost-0","LobbyHost-1","LobbyHost-2"]},0);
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
  assert.ok(r.reward.catch);assert.ok(r.team.some(m=>m.level>5));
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
  const q=fixture(),v=begin(q,10);win(q,v,choose(q,v,"wild"));v.supplies.ball=0;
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
  assert.equal(extracted.player.tower.bp,checkpoint.tower.bp);
  assert.equal(extracted.player.money,checkpoint.money);assert.deepEqual(extracted.player.items,checkpoint.items);
  const restarted=await f.ok("pyramid/start",{ids:checkpoint.party.slice(0,3).map(m=>m.id)},1);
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
  r.boons=PYRAMID_BOONS.map(x=>({...x}));r.relics=PYRAMID_RELICS.map(x=>({...x}));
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
  win(p,r,choose(p,r,"wild"));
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
