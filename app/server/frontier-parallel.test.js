import test from "node:test";
import assert from "node:assert/strict";
import {pyramidSeasonFixture} from "./test-support/pyramid-season-fixture.js";
import {battleChoice} from "./test-support/hoenn-journey.js";
const facility=b=>b.tower.facility;
const turnSnapshot=b=>({turn:b.turn,party:b.party,self:b.self,opponent:b.opponent,request:b.request,events:b.events});
test("parallel Tower, Pyramid and Factory checkpoints, distinct reservations and isolated retirement", {timeout:60000},async t=>{
 const cleanup=[];t.after(async()=>{for(const f of cleanup.reverse())await f()});
 const f=await pyramidSeasonFixture(fn=>cleanup.push(fn));
 const p=f.raw(0);
 p.tickets=5;
 for(const [i,species] of ["Charizard","Machamp","Garchomp","Squirtle","Bulbasaur","Charmander"].entries()){
  const base=p.party[i%p.party.length];
  if(i<3)Object.assign(base,{species,level:50,moveIds:["tackle"],heldItem:null});
  else p.party.push({...structuredClone(base),id:"parallel-extra-"+i,species,level:50,moveIds:["tackle"],heldItem:null});
 }
 p.teamIds=p.party.slice(0,3).map(m=>m.id);
 f.write(0,p);
 const ids=p.teamIds,other=["parallel-extra-3","parallel-extra-4","parallel-extra-5"],ok=(path,body,status=200)=>f.ok(path,body,0,status);
 const pause=async b=>ok("frontier/pause",{facility:facility(b),frontierToken:b.frontierToken});
 const move=async b=>ok("move",{choice:battleChoice(b),frontierToken:b.frontierToken,...(facility(b)==="pyramid"?{pyramidRevision:b.tower.revision}:{})});
 const tower=await ok("tower/start",{ids});
 assert.equal(facility(tower.battle),"tower");
 assert.equal(tower.player.frontierParallelVersion,1);
 assert.equal(tower.player.frontierBattlePrivate,undefined,"never expose simulator checkpoints");
 await ok("factory/start",{},409);
 const towerTurn=await move(tower.battle);
 assert.equal(towerTurn.battle.ended,false);
 await pause(towerTurn.battle);
 assert.equal(await ok("battle"),null);
 const shared=await ok("hall/start",{ids:[ids[0]]},400);
 assert.match(shared.error,/Battle Tower/);
 await ok("castle/start",{ids},400);
 await ok("arcade/start",{ids},400);
 const hall=await ok("hall/start",{ids:[other[0]]});
 assert.notEqual(hall.player.tower.hall.run,null);
 await ok("hall/leave",{});
 // Factory and Pyramid do not reserve owned Pokémon.
 const pyr=await ok("pyramid/start",{collectionSpecies:["Charmander","Squirtle","Bulbasaur"],rewardDraft:1});
 let r=pyr.player.tower.pyramid.run;
 const action=(r,body)=>ok("pyramid/action",{id:r.id,revision:r.revision,...body});
 r=(await action(r,{action:"boon",boonId:r.boonOffers[0].id})).player.tower.pyramid.run;
 const node=r.nodes.find(x=>["trainer","wild"].includes(x.kind));assert.ok(node);
 const pyBattle=await action(r,{action:"choose",nodeId:node.id});
 assert.equal(facility(pyBattle.battle),"pyramid");
 await pause(pyBattle.battle);
 const factorySetup=await ok("factory/start",{});
 const factory=await ok("factory/pick",{indexes:[0,1,2]});
 assert.equal(facility(factory.battle),"factory");
 await ok("tower/next",{},400); // must not destroy another live engine
 await ok("move",{choice:battleChoice(factory.battle),frontierToken:towerTurn.battle.frontierToken},409);
 await pause(factory.battle);
 const before=await ok("me");
 assert.ok(before.tower.run&&before.tower.pyramid.run&&before.tower.factory.run);
 assert.equal(before.frontierBattlePrivate,undefined);
 const resumed=await ok("tower/next",{});
 assert.equal(resumed.battle.frontierResumed,true);
 assert.notEqual(resumed.battle.frontierToken,towerTurn.battle.frontierToken);
 assert.deepEqual(turnSnapshot(resumed.battle),turnSnapshot(towerTurn.battle));
 await ok("frontier/pause",{facility:"tower",frontierToken:towerTurn.battle.frontierToken},409);
 await pause(resumed.battle);
 const pr=await ok("pyramid");
 assert.deepEqual(turnSnapshot(pr.battle),turnSnapshot(pyBattle.battle));
 await pause(pr.battle);
 const fr=await ok("factory/next",{});
 assert.deepEqual(turnSnapshot(fr.battle),turnSnapshot(factory.battle));
 await pause(fr.battle);
 const remaining=await ok("tower/leave",{});
 assert.equal(remaining.tower.run,null);
 assert.equal(remaining.tower.pyramid.run.id,before.tower.pyramid.run.id);
 assert.equal(remaining.tower.factory.run.id,before.tower.factory.run.id);
 assert.ok((await ok("hall/start",{ids:[ids[0]]})).player.tower.hall.run);
 assert.equal(f.raw(0).frontierBattlePrivate.tower,undefined);
 assert.ok(f.raw(0).frontierBattlePrivate.factory);
});

test("all six Frontier facilities can coexist and Castle, Arcade, Hall pause exact engines independently", {timeout:60000},async t=>{
 const cleanup=[];t.after(async()=>{for(const f of cleanup.reverse())await f()});
 const f=await pyramidSeasonFixture(fn=>cleanup.push(fn));
 const p=f.raw(0),base=structuredClone(p.party[0]);
 p.tickets=4;
 // Deliberately repeat species in separate owned copies, not IDs.
 p.party=["Charizard","Squirtle","Bulbasaur","Charizard","Squirtle","Bulbasaur","Charizard","Squirtle","Bulbasaur","Squirtle"].map((species,i)=>({...structuredClone(base),id:"multi-"+i,species,level:50,moveIds:["tackle"],heldItem:null}));
 p.teamIds=p.party.slice(0,6).map(m=>m.id);
 f.write(0,p);
 const ids=(from,to)=>p.party.slice(from,to).map(m=>m.id),ok=(path,body,status=200)=>f.ok(path,body,0,status);
 const pause=async b=>ok("frontier/pause",{facility:facility(b),frontierToken:b.frontierToken});
 const orig=await ok("tower/start",{ids:ids(0,3)});
 await pause(orig.battle);
 await ok("factory/start",{});
 await ok("pyramid/start",{collectionSpecies:["Charmander","Squirtle","Bulbasaur"],rewardDraft:1});
 const castle=await ok("castle/start",{ids:ids(3,6)});
 const cBattle=await ok("castle/next",{lead:ids(3,6)[0]});
 await pause(cBattle.battle);
 await ok("arcade/start",{ids:ids(3,6)},400); // own IDs cannot be worn in two runs
 const arcade=await ok("arcade/start",{ids:ids(6,9)});
 await ok("arcade/stop",{tile:null,battle:1,runId:arcade.player.tower.arcade.run.id});
 const aBattle=await ok("arcade/next",{lead:ids(6,9)[0]});
 await pause(aBattle.battle);
 await ok("hall/start",{ids:ids(9,10)});
 const hBattle=await ok("hall/next",{type:"Normal"});
 await pause(hBattle.battle);
 const me=await ok("me");
 assert.ok(me.tower.run&&me.tower.factory.run&&me.tower.pyramid.run&&me.tower.castle.run&&me.tower.arcade.run&&me.tower.hall.run);
 assert.equal(me.tickets,3,"only the first daily Pyramid climb costs a ticket");
 for(const [name,old,body] of [["castle",cBattle,{lead:ids(3,6)[0]}],["arcade",aBattle,{lead:ids(6,9)[0]}],["hall",hBattle,{type:"Normal"}]]){
  const saved=await ok(name+"/next",body);assert.deepEqual(turnSnapshot(saved.battle),turnSnapshot(old.battle));assert.ok(saved.battle.frontierResumed);
  const played=await ok("move",{choice:battleChoice(saved.battle),frontierToken:saved.battle.frontierToken});
  if(!played.battle.ended)await pause(played.battle);
 }
 const after=await ok("me");
 assert.equal(after.tower.run.id,me.tower.run.id);assert.equal(after.tower.factory.run.id,me.tower.factory.run.id);assert.equal(after.tower.pyramid.run.id,me.tower.pyramid.run.id);
});
