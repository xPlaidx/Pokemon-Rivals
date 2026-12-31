import test from "node:test";
import assert from "node:assert/strict";
import {Battle} from "@pkmn/sim";
import {useBasePP} from "../shared/battle.js";
import {pyramidAct,pyramidActFloor,pyramidFloorLevelCap,startPyramid,pyramidAction,pyramidBattleSetup,applyPyramidConditions,settlePyramidBattle,PYRAMID_BOONS,PYRAMID_EXPANDED_BOONS,PYRAMID_RELICS} from "../shared/battle-pyramid.js";
import {PYRAMID_NEW_BOONS,PYRAMID_BOON_ART,expandedBoonActive} from "../shared/pyramid-boons.js";
const now=Date.UTC(2026,11,31,18);
const fixture=()=>({name:"Boon QA",regionChampions:["kanto","johto","hoenn","sinnoh"],tower:{bp:0,symbols:{}},tickets:4,money:15,items:{oranberry:4},party:[],builds:[]});
const act=(p,r,action,extra={})=>pyramidAction(p,{id:r.id,revision:r.revision,action,...(r.expeditionVersion===1?{expeditionVersion:1}:{}),...extra},now);
function fresh(seed=18,modern=true,select=true){const p=fixture(),r=startPyramid(p,{collectionSpecies:["Charmander","Squirtle","Bulbasaur"],rewardDraft:1,...(modern?{expeditionVersion:1}:{})},seed,now);if(select){act(p,r,"boon",{boonId:r.boonOffers[0].id});r.boons=[];}return {p,r};}
function grant(r,...ids){r.boons=PYRAMID_EXPANDED_BOONS.filter(x=>ids.includes(x.id));}
function stage(r,floor,kind){r.floor=floor;r.act=pyramidAct(floor);r.actFloor=pyramidActFloor(floor);r.phase="route";r.reward=null;const n={id:`${floor}-1-lane-1`,kind,floor,room:1,column:1,nextIds:[]};r.nodes=[n];r.map.current=[n.id];r.map.visited=[];return n;}
function battle(p,r,floor,kind){const n=stage(r,floor,kind),setup=pyramidBattleSetup(p,r,n.id,undefined,now);const b=new Battle({formatid:"gen4customgame",seed:[1,2,3,4]});b.setPlayer("p1",{name:p.name,team:setup.playerTeam});b.setPlayer("p2",{name:"CPU",team:setup.opponentTeam});useBasePP(b);applyPyramidConditions(b,r);return b;}
function win(p,r,floor,kind){const b=battle(p,r,floor,kind);for(const m of b.p2.pokemon){m.hp=0;m.fainted=true;}b.win("p1");assert.equal(settlePyramidBattle(p,{battle:b},now),true);b.destroy();}
function reserve(r){const m={...structuredClone(r.team[0]),id:"reserve",name:"Reserve"};r.reserve.push(m);return m;}
function room(p,r,floor,kind){const n=stage(r,floor,kind);assert.equal(pyramidBattleSetup(p,r,n.id,undefined,now),null);}
function goNextAct(p,r,floor){r.floor=floor;r.cleared=floor;r.phase="reward";r.reward={};act(p,r,"descend");assert.equal(r.phase,"boon");}
test("24 stable unique artwork definitions; modern deck never repeats across Acts, old nine unchanged and replay deterministic",()=>{
 assert.equal(PYRAMID_NEW_BOONS.length,15);assert.equal(PYRAMID_BOONS.length,9);assert.equal(PYRAMID_EXPANDED_BOONS.length,24);
 assert.equal(new Set(PYRAMID_EXPANDED_BOONS.map(x=>x.id)).size,24);assert.equal(new Set(Object.values(PYRAMID_BOON_ART).map(x=>x[0])).size,24);
 assert.ok(PYRAMID_EXPANDED_BOONS.every(x=>PYRAMID_BOON_ART[x.id]&&x.description.length));
 const selectedAcrossSeeds=new Set();
 for(let seed=1;seed<=80;seed++){
  const {p,r}=fresh(seed,true,false),replay=fresh(seed,true,false),legacy=fresh(seed,false,false);
  assert.equal(r.boonDeckVersion,1);assert.equal(legacy.r.boonDeckVersion,undefined);
  const seen=[],old=[];
  for(let i=1;i<=3;i++){
   assert.deepEqual(r.boonOffers,replay.r.boonOffers);assert.equal(r.boonOffers.length,3);
   seen.push(...r.boonOffers.map(x=>x.id));old.push(...legacy.r.boonOffers.map(x=>x.id));
   assert.equal(new Set(seen).size,seen.length);for(const id of seen)selectedAcrossSeeds.add(id);
   assert.throws(()=>act(p,r,"boon",{boonId:"forged"}),/offered/);
   act(p,r,"boon",{boonId:r.boonOffers[0].id});act(replay.p,replay.r,"boon",{boonId:replay.r.boonOffers[0].id});act(legacy.p,legacy.r,"boon",{boonId:legacy.r.boonOffers[0].id});
   if(i<3){goNextAct(p,r,i*10);goNextAct(replay.p,replay.r,i*10);goNextAct(legacy.p,legacy.r,i*10);}
  }
  assert.deepEqual(old.sort(),PYRAMID_BOONS.map(x=>x.id).sort());
 }
 assert.equal(selectedAcrossSeeds.size,24);
 const {p,r}=fresh(18,true,false),old=fresh(18,false,false);r.boonOffers=structuredClone(old.r.boonOffers);delete r.boonDeckVersion;
 act(p,r,"boon",{boonId:r.boonOffers[0].id});act(old.p,old.r,"boon",{boonId:old.r.boonOffers[0].id});
 goNextAct(p,r,10);goNextAct(old.p,old.r,10);assert.deepEqual(r.boonOffers.map(x=>x.id),old.r.boonOffers.map(x=>x.id));
 assert.equal(expandedBoonActive({...r,boons:PYRAMID_NEW_BOONS},"reserveTutor"),false);
});
test("Trailguard, Steady Mind and Last Stand use real battle stages; same-stat relic cannot stack",()=>{
 for(const [kind,ids,stat] of [["wild",["trailguard"],"def"],["trainer",["trailguard"],"def"],["elite",["steadyMind"],"spd"],["trainer",["lastStand"],"spe"]]){
  const {p,r}=fresh();grant(r,...ids);if(stat==="spe"){r.team[0].hp=1;r.relics=PYRAMID_RELICS.filter(x=>x.id==="relic-desperateFeather");}
  const b=battle(p,r,4,kind);assert.equal(b.p1.active[0].boosts[stat],1);applyPyramidConditions(b,r);assert.equal(b.p1.active[0].boosts[stat],1);b.destroy();
 }
 const {p,r}=fresh();grant(r,"steadyMind","lastStand");const b=battle(p,r,4,"trainer");assert.equal(b.p1.active[0].boosts.spd,0);assert.equal(b.p1.active[0].boosts.spe,0);b.destroy();
});
test("Reserve Tutor and Trail Rations affect living reserves only, no mastery or outside state",()=>{
 const base=fresh(),improved=fresh(),m=reserve(base.r),n=reserve(improved.r);m.hp=n.hp=1;grant(improved.r,"reserveTutor","trailRations");
 win(base.p,base.r,3,"trainer");win(improved.p,improved.r,3,"trainer");
 const exp=improved.r.reward.summary.team.find(x=>x.id===improved.r.team[0].id).xpGained;
 assert.equal(improved.r.reward.summary.team.find(x=>x.id===n.id).xpGained,Math.floor(exp*.65));
 assert.ok(n.earnedXP>m.earnedXP);assert.ok(n.hp>=Math.ceil(n.maxhp*.1)+1);
 assert.deepEqual(improved.p.items,fixture().items);assert.deepEqual(improved.p.party,fixture().party);assert.equal(improved.p.money,fixture().money);
});
test("Second Wind heals only most injured active; Move Focus caps PP and picks lowest fraction; Ballwright grants each second wild victory",()=>{
 const baseline=fresh(),improved=fresh();for(const q of [baseline,improved]){q.r.team[0].hp=1;q.r.team[0].moves[0].pp=2;q.r.team[1].moves[0].pp=3;}
 grant(improved.r,"secondWind","moveFocus","ballwright");
 win(baseline.p,baseline.r,3,"trainer");win(improved.p,improved.r,3,"trainer");
 assert.equal(improved.r.team[0].hp,Math.min(improved.r.team[0].maxhp,baseline.r.team[0].hp+Math.ceil(improved.r.team[0].maxhp*.15)));
 assert.equal(improved.r.team[1].hp,baseline.r.team[1].hp);assert.equal(improved.r.team[0].moves[0].pp,baseline.r.team[0].moves[0].pp+3);
 assert.equal(improved.r.team[1].moves[0].pp,baseline.r.team[1].moves[0].pp);
 const first=improved.r.supplies.ball;win(improved.p,improved.r,4,"wild");assert.equal(improved.r.supplies.ball,first);win(improved.p,improved.r,5,"wild");assert.equal(improved.r.supplies.ball,first+1);
});
test("Camp Craft and Day Care Mentor increase recovery/training only within HP PP and level cap",()=>{
 const base=fresh(),improved=fresh();
 for(const q of [base,improved]){q.r.team[0].hp=1;q.r.team[0].moves[0].pp=1;reserve(q.r);}
 grant(improved.r,"campCraft","mentor");room(base.p,base.r,8,"recovery");room(improved.p,improved.r,8,"recovery");
 assert.equal(improved.r.team[0].hp,Math.min(improved.r.team[0].maxhp,1+Math.ceil(improved.r.team[0].maxhp*.45)));
 assert.equal(improved.r.team[0].moves[0].pp,Math.min(improved.r.team[0].moves[0].maxpp,1+Math.ceil(improved.r.team[0].moves[0].maxpp*.3)));
 room(base.p,base.r,8,"daycare");room(improved.p,improved.r,8,"daycare");
 assert.equal(base.r.reward.daycare.train[0].levelAfter,9);assert.equal(improved.r.reward.daycare.train[0].levelAfter,Math.min(11,pyramidFloorLevelCap(8,improved.r.progressionVersion)));
 act(improved.p,improved.r,"daycare",{kind:"train",targetId:"reserve"});assert.equal(improved.r.reserve[0].level,improved.r.reward.daycare.claimed.levelAfter);
});
test("Wayfinder attenuates real seeded hazard loss, Ancient Map still caps reduction; Scavenger adds one ordinary supply",()=>{
 let hazard=false;
 for(let seed=1;seed<=60&&!hazard;seed++){
  const plain=fresh(seed),improved=fresh(seed),stacked=fresh(seed),mapOnly=fresh(seed);
  grant(improved.r,"wayfinder","scavenger");grant(stacked.r,"wayfinder");
  for(const q of [stacked,mapOnly])q.r.relics=PYRAMID_RELICS.filter(x=>x.id==="relic-ancientMap");
  for(const q of [plain,improved,stacked,mapOnly])room(q.p,q.r,8,"event");
  const lost=plain.r.reward.roomReceipt?.hpLost;
  const differences=["potion","ether","ball","antidote"].map(k=>(improved.r.supplies[k]||0)-(plain.r.supplies[k]||0));
  assert.equal(differences.reduce((a,b)=>a+b,0),1);
  if(!lost)continue;
  assert.ok(improved.r.reward.roomReceipt.hpLost<=lost);assert.equal(stacked.r.reward.roomReceipt.hpLost,mapOnly.r.reward.roomReceipt.hpLost);hazard=true;
 }
 assert.equal(hazard,true);
});
test("Wild Rapport is +8 points capped; Pocket Trader caps stacked discounts; Checkpoint Cache excludes summit",()=>{
 const a=fresh(13),b=fresh(13);grant(b.r,"rapport");win(a.p,a.r,4,"wild");win(b.p,b.r,4,"wild");
 for(const [key,chance] of Object.entries(a.r.reward.catch.chances))assert.ok(Math.abs(b.r.reward.catch.chances[key]-Math.min(.95,chance+.08))<1e-9);
 const tested=new Set();
 for(let seed=1;seed<=20;seed++){
  const x=fresh(seed),y=fresh(seed);grant(y.r,"merchant","pocketTrader");y.r.relics=PYRAMID_RELICS.filter(x=>x.id==="relic-merchantToken");room(x.p,x.r,8,"supply");room(y.p,y.r,8,"supply");
  for(const key of ["potion","ether","antidote"]){const full=x.r.reward.shop.items.find(v=>v.id===key),offer=y.r.reward.shop.items.find(v=>v.id===key);if(!full){assert.equal(offer,undefined);continue;}assert.equal(offer.price,Math.ceil(full.price*.6));tested.add(key);}
 }
 assert.deepEqual([...tested].sort(),["antidote","ether","potion"]);
 const q=fresh();grant(q.r,"checkpointCache");const before={...q.r.supplies};room(q.p,q.r,3,"recovery");assert.equal(q.r.supplies.potion,before.potion+1);assert.equal(q.r.supplies.ether,before.ether+1);
 const later={...q.r.supplies};room(q.p,q.r,30,"recovery");assert.equal(q.r.supplies.potion,later.potion);assert.equal(q.r.supplies.ether,later.ether);
});

test("refined summit has no reward choice; saved b612 climbs retain draft and original catalog",()=>{
 for(let seed=1;seed<=12;seed++){
  const newer=fresh(seed),saved=fresh(seed);
  delete saved.r.refinementVersion;
  assert.equal(newer.r.boonDeckVersion,1);assert.equal(newer.r.relicRewardVersion,1);
  win(newer.p,newer.r,30,"champion");win(saved.p,saved.r,30,"champion");
  assert.equal(newer.r.reward.summit,true);assert.equal(newer.r.reward.draftOffers.length,0);
  assert.equal(newer.r.reward.relicOffers.length,0);assert.equal(saved.r.reward.relicOffers.length,3);
  assert.equal(saved.r.reward.draftOffers.length,3);assert.ok(saved.r.reward.relicOffers.every(o=>PYRAMID_RELICS.slice(0,41).some(x=>x.id===o.id)));
  const before=newer.r.reward.floorAward.bpEarned;assert.equal(before,10);
  act(newer.p,newer.r,"descend");assert.equal(newer.p.tower.pyramid.lastRun.reason,"victory");assert.equal(newer.p.tower.pyramid.run,null);
  assert.ok(newer.p.tower.pyramid.lastRun.relicUnlocks.some(r=>r.id==="relic-campfireToken"));
 }
});
test("final approach modern Elite has two choices and guaranteed combat relic, with no useless balls or money",()=>{
 for(let seed=1;seed<=24;seed++){
  const {p,r}=fresh(seed);win(p,r,29,"elite");
  assert.equal(r.reward.relicOffers.length,2);
  assert.ok(r.reward.relicOffers.some(o=>["relic-championWard","relic-desperateFeather"].includes(o.id)));
  assert.equal(r.reward.draftOffers.length,3);
  assert.ok(!r.reward.draftOffers.some(o=>o.kind==="money"||o.item==="ball"));
 }
});
test("after all-Common Elite choices next refined Elite offers non-Common, version flag persists through save",()=>{
 for(let seed=1;seed<=24;seed++){
  const freshRun=fresh(seed);freshRun.r.eliteCommonPair=true;
  const p=structuredClone(freshRun.p),r=p.tower.pyramid.run;
  win(p,r,4,"elite");assert.ok(r.reward.relicOffers.some(o=>o.rarity!=="common"));assert.equal(r.eliteCommonPair,false);
 }
});
test("locked milestone relics cannot appear or be forged in actual Elite rewards; persisted pool remains fixed",()=>{
 for(let seed=1;seed<=48;seed++){
  const {p,r}=fresh(seed);assert.equal(r.relicDropPool.length,32);
  const captured=[...r.relicDropPool];p.tower.pyramid.best=30; // progress cannot expand this already-started run
  win(p,r,4,"elite");leave();
  function leave(){if(r.reward.draftOffers.length)act(p,r,"skipDraft");}
  assert.ok(r.reward.relicOffers.every(o=>captured.includes(o.id)));
  assert.throws(()=>act(p,r,"relic",{relicId:"relic-campfireToken"}),/offered/);
  assert.deepEqual(JSON.parse(JSON.stringify(p)).tower.pyramid.run.relicDropPool,captured);
 }
});
