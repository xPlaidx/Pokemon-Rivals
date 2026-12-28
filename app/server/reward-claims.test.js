import test from "node:test";
import assert from "node:assert/strict";
import { performance } from "node:perf_hooks";
import { claimReadyRewards } from "../shared/reward-claims.js";
import { ensureResearch, questGoals, chainViews, claimResearch, CHAINS, eligibleChainSteps } from "../shared/research-quests.js";
import { allSpeciesResearch, allAreaMastery, claimSpeciesResearch, claimAreaMastery } from "../shared/field-research.js";
import { areaFor, speciesAt } from "../shared/expeditions.js";
import { speciesData } from "../shared/game-data.js";
import { GUEST_KEY, createGuestClient } from "../src/guest.js";
import { setup } from "./test-support/hoenn-journey.js";
import { battleRoomFixture } from "./test-support/battle-room-fixture.js";
import { trainerThreshold } from "../shared/trainer-progress.js";
const now=Date.now();
function seed(p) {
  p.currentRegion="kanto";p.regionsOpen=[];p.regionChampions=[];if(p.trainerBattles?.rival)p.trainerBattles.rival.done=[];
  p.trainer??={sources:{},monLevels:{},areas:[]};p.trainer.xp=trainerThreshold(50);p.money=995000;p.research=0;p.tickets=9;p.balls=998;
  p.quests={};const q=ensureResearch(p,now);
  q.daily.picks=["catch","defeat","explore","water"];
  q.weekly.picks=["daily","explore","collector","types"];q.weekly.goalLevel=50;
  for(const row of [q.daily.stats,q.weekly.stats]) Object.assign(row,{catches:1000,defeats:1000,areas:Array.from({length:100},(_,i)=>"route-"+i),byType:{Water:100},species:Array.from({length:100},(_,i)=>"species"+i),types:["Normal","Grass","Water","Fire","Flying","Dark","Bug","Poison","Steel","Psychic","Fighting","Dragon","Electric","Ground","Rock","Ice","Ghost"]});
  q.weekly.stats.dailyClaims=questGoals(p,"weekly",now).find(g=>g.id==="daily").target-4;
  Object.assign(q.totals,{catches:160,defeats:160,idleRuns:5});
  p.speciesResearch={};p.speciesLog={Pidgey:{caught:12,defeated:10}};
  p.areaMastery={};const species=speciesAt(areaFor("route-1"),p);
  p.pokedex={caught:species.map(n=>speciesData(n).id),seen:[]};
  p.areaEncounters={counts:{"route-1":{[speciesData(species[0]).id]:{active:150,idle:0}}}};
}
const body=(p,mode)=>({mode,...mode==="journal"&&{dailyKey:p.quests.daily.key,weeklyKey:p.quests.weekly.key}});
const fields=p=>({research:p.research,money:p.money,items:p.items,tickets:p.tickets,balls:p.balls,great:p.great,ultra:p.ultra,master:p.master,trainer:p.trainer.xp,daily:p.quests.daily.claimed,weekly:p.quests.weekly.claimed,chains:p.quests.chains,species:p.speciesResearch,mastery:p.areaMastery,candy:p.pokemonCandies,weeklyDailyClaims:p.quests.weekly.stats.dailyClaims,eggCount:p.eggs?.list?.length});
function requests(p, mode) {
  if(mode==="journal") {
    const list=[];
    for(const period of ["daily","weekly"]){
      const ready=questGoals(p,period,now).filter(g=>g.value>=g.target&&!p.quests[period].claimed.includes(g.id));
      for(const {id} of ready){const b={period,key:p.quests[period].key,id};claimResearch(p,b,now);list.push(b);}
    }
    return list;
  }
  const list=[];
  for(let n=0;n<40;n++){
    const goal=chainViews(p,now).find(v=>v.ready);if(!goal)break;
    const b={period:"chain",id:goal.id};claimResearch(p,b,now);list.push(b);
  }
  if(allSpeciesResearch(p).some(v=>v.ready))claimSpeciesResearch(p);
  if(allAreaMastery(p).some(v=>v.ready))claimAreaMastery(p);
  return list;
}

test("batch receipt and capped balances equal the former individual sequence; daily opens weekly, field claims preserve eligibility",()=>{
  const p=JSON.parse(setup().store.getItem(GUEST_KEY)).player;seed(p);
  for(const mode of ["journal","goals"]){
    const old=structuredClone(p),updated=structuredClone(p);
    const list=requests(old,mode),receipt=claimReadyRewards(updated,body(updated,mode),now);
    assert.deepEqual(receipt.claimed,list);assert.deepEqual(fields(updated),fields(old));
    if(mode==="journal"){assert.equal(receipt.claimed.length,8);assert.ok(receipt.claimed.some(v=>v.period==="weekly"&&v.id==="daily"));}
    else {assert.ok(receipt.claimed.length>1);assert.equal(receipt.field,true);assert.equal(updated.speciesResearch.Pidgey,2);assert.equal(updated.areaMastery["route-1"],4);assert.ok(CHAINS.every(c=>(updated.quests.chains[c.id]?.claimed||0)<=eligibleChainSteps(updated,c).length));}
    const before=fields(updated);const again=claimReadyRewards(updated,body(updated,mode),now);assert.equal(again.claimed.length,0);assert.equal(again.field,false);assert.deepEqual(fields(updated),before);
  }
  const before=fields(p);assert.throws(()=>claimReadyRewards(p,{...body(p,"journal"),dailyKey:"2000-01-01"},now),/refreshed/);assert.deepEqual(fields(p),before);
});

test("guest entry point persists both batch receipts and rejects stale journal keys",()=>{
  const {store}=setup(),data=JSON.parse(store.getItem(GUEST_KEY));seed(data.player);store.setItem(GUEST_KEY,JSON.stringify(data));
  const client=createGuestClient(store);let p=client.api("me");assert.equal(p.rewardClaimsVersion,1);
  const journal=client.api("quests/claim-all",body(p,"journal"));assert.equal(journal.claimed.length,8);
  const goals=client.api("quests/claim-all",body(journal.player,"goals"));assert.ok(goals.claimed.length>1);
  p=client.api("me");assert.deepEqual(fields(p),fields(goals.player));
  assert.throws(()=>client.api("quests/claim-all",{mode:"journal",dailyKey:"stale",weeklyKey:p.quests.weekly.key}),/refreshed/);
  assert.equal(client.api("quests/claim-all",body(p,"journal")).claimed.length,0);
  assert.deepEqual(fields(client.api("me")),fields(p));
});

test("actual HTTP API compares old multiple full snapshots and new compact one-save claims; concurrent duplicate safe",async t=>{
  const fixture=await battleRoomFixture(fn=>t.after(fn),{seedPlayer(p,i){
    seed(p);
    const mon=p.party[0];p.party=Array.from({length:150},(_,j)=>({...mon,id:p.name+"-box-"+j,level:50}));p.teamIds=p.party.slice(0,6).map(m=>m.id);
  }});
  const previous=await fixture.ok("me",undefined,0),fresh=await fixture.ok("me",undefined,1);
  assert.equal(fresh.rewardClaimsVersion,1);
  for(const mode of ["journal","goals"]){
    let cur=await fixture.ok("me",undefined,0);
    const before=fields(cur);
    let n=0,bytes=0;
    const start=performance.now();
    const claim=async(path,b)=>{
      const response=await fixture.ok(path,b,0);n++;bytes+=Buffer.byteLength(JSON.stringify(response));return response.player??response;
    };
    if(mode==="journal"){
      for(const period of ["daily","weekly"]){
        const ready=questGoals(cur,period,now).filter(g=>g.value>=g.target&&!cur.quests[period].claimed.includes(g.id));
        for(const g of ready)cur=await claim("quests/claim",{period,id:g.id,key:cur.quests[period].key});
      }
    }else{
      for(let i=0;i<40;i++){const g=chainViews(cur,now).find(v=>v.ready);if(!g)break;cur=await claim("quests/claim",{period:"chain",id:g.id});}
      if(allSpeciesResearch(cur).some(v=>v.ready))cur=await claim("species-research/claim",{});
      if(allAreaMastery(cur).some(v=>v.ready))cur=await claim("area-mastery/claim",{});
    }
    const oldMs=performance.now()-start;
    const other=await fixture.ok("me",undefined,1),batchStart=performance.now();
    const res=await fixture.ok("quests/claim-all?dex=local-v1",body(other,mode),1);
    const newMs=performance.now()-batchStart;
    assert.equal(res.player.party.length,150);assert.equal(res.player.party[0].referenceData,undefined);
    assert.ok(cur.party[0].referenceData);
    assert.deepEqual(fields(res.player),fields(cur));
    const newBytes=Buffer.byteLength(JSON.stringify(res));
    assert.ok(n>1);assert.ok(newBytes<bytes);
    console.log(`${mode}: ${n}→1 requests; decoded JSON ${bytes}→${newBytes} bytes; loopback ${oldMs.toFixed(1)}→${newMs.toFixed(1)} ms`);
    const again=await fixture.ok("quests/claim-all",body(res.player,mode),1);
    assert.equal(again.claimed.length,0);assert.equal(again.field,false);assert.deepEqual(fields(again.player),fields(res.player));
    assert.notDeepEqual(fields(cur),before);
  }
  const p=await fixture.ok("me",undefined,2),req=body(p,"journal");
  const results=await Promise.all([fixture.ok("quests/claim-all",req,2),fixture.ok("quests/claim-all",req,2)]);
  assert.deepEqual(results.map(r=>r.claimed.length).sort((a,b)=>a-b),[0,8]);
  const stale=await fixture.call("quests/claim-all",{...req,weeklyKey:"stale"},2);assert.equal(stale.status,400);
  assert.deepEqual(fields(await fixture.ok("me",undefined,2)),fields(results.find(r=>r.claimed.length===8).player));
  // Individual claims keep the same payload schema and reward receipt, but omit
  // bundled Dex reference records when the caller explicitly opts in.
  const a=await fixture.ok("me",undefined,3),b=await fixture.ok("me",undefined,4);
  const oldStart=performance.now(),full=await fixture.ok("quests/claim",{period:"daily",key:a.quests.daily.key,id:"catch"},3),oldTime=performance.now()-oldStart;
  const compactStart=performance.now(),compact=await fixture.ok("quests/claim?dex=local-v1",{period:"daily",key:b.quests.daily.key,id:"catch"},4),compactTime=performance.now()-compactStart;
  assert.deepEqual(fields(compact),fields(full));
  assert.ok(full.party[0].referenceData);assert.equal(compact.party[0].referenceData,undefined);
  const fullBytes=Buffer.byteLength(JSON.stringify(full)),compactBytes=Buffer.byteLength(JSON.stringify(compact));
  assert.ok(compactBytes<fullBytes);
  console.log(`single: decoded JSON ${fullBytes}→${compactBytes} bytes; loopback ${oldTime.toFixed(1)}→${compactTime.toFixed(1)} ms`);
  assert.equal(previous.party.length,150);
});
