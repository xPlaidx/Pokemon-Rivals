import test from "node:test";
import assert from "node:assert/strict";
import {Battle} from "@pkmn/sim";
import {useBasePP} from "../shared/battle.js";
import {pyramidAct,pyramidActFloor,startPyramid,pyramidAction,pyramidBattleSetup,applyPyramidConditions,settlePyramidBattle,PYRAMID_RELICS} from "../shared/battle-pyramid.js";
const now=Date.UTC(2026,11,31,18);
const fixture=()=>({name:"Loot QA",regionChampions:["kanto","johto","hoenn","sinnoh"],tower:{bp:0,symbols:{},pyramid:{best:30,relicQualifiedClimbs:3,symbols:{}}},tickets:4,money:15,items:{oranberry:4},party:[],builds:[]});
const act=(p,r,action,extra={})=>pyramidAction(p,{id:r.id,revision:r.revision,action,expeditionVersion:1,...extra},now);
function fresh(seed=18,modern=true){const p=fixture(),r=startPyramid(p,{collectionSpecies:["Charmander","Squirtle","Bulbasaur"],rewardDraft:1,expeditionVersion:1,...(modern?{lootVersion:1}:{})},seed,now);act(p,r,"boon",{boonId:r.boonOffers[0].id});r.boons=[];return {p,r};}
function stage(r,floor,kind){r.floor=floor;r.act=pyramidAct(floor);r.actFloor=pyramidActFloor(floor);r.phase="route";r.reward=null;const n={id:`${floor}-1-lane-1`,kind,floor,room:1,column:1,nextIds:[]};r.nodes=[n];r.map.current=[n.id];r.map.visited=[];return n;}
function room(p,r,floor,kind){const n=stage(r,floor,kind);return pyramidBattleSetup(p,r,n.id,undefined,now);}
function battle(p,r,floor,kind){const setup=room(p,r,floor,kind);const b=new Battle({formatid:"gen4customgame",seed:[1,2,3,4]});b.setPlayer("p1",{name:p.name,team:setup.playerTeam});b.setPlayer("p2",{name:"CPU",team:setup.opponentTeam});useBasePP(b);applyPyramidConditions(b,r);return b;}
function win(p,r,floor,kind){const b=battle(p,r,floor,kind);for(const m of b.p2.pokemon){m.hp=0;m.fainted=true;}b.win("p1");assert.equal(settlePyramidBattle(p,{battle:b},now),true);b.destroy();}
const grant=(r,...ids)=>{r.relics=PYRAMID_RELICS.filter(x=>ids.includes(x.id.slice(6))).map(x=>({...x}));};
test("premium stock deterministic, deeper availability rises; no revives/relics or duplicate stock",()=>{
 const offerings={};let held=0;
 for(let seed=1;seed<=100;seed++){
  const a=fresh(seed),b=fresh(seed),old=fresh(seed,false);assert.equal(old.r.relicDropPool.length,44);assert.equal(a.r.relicDropPool.length,56);
  for(const floor of [3,8,13,18,23,28]){
   for(const x of [a,b,old])room(x.p,x.r,floor,"supply");
   const rows=a.r.reward.shop.items;const normalize=(run,entries)=>entries.map(x=>({...x,...(x.targets?{targets:x.targets.map(t=>({...t,id:run.team.findIndex(m=>m.id===t.id)}))}:{})}));assert.deepEqual(normalize(a.r,rows),normalize(b.r,b.r.reward.shop.items));
   assert.ok(rows.some(x=>x.id==="ball")&&rows.some(x=>x.id==="potion"));
   assert.equal(new Set(rows.map(x=>x.id)).size,rows.length);
   assert.ok(rows.every(x=>!["revive","maxrevive"].includes(x.id)&&x.kind!=="relic"));
   assert.ok(old.r.reward.shop.items.every(x=>!x.kind&&!["greatBall","ultraBall","hyperpotion","superpotion","maxpotion","maxether"].includes(x.id)));
   for(const row of rows){const k=`${floor}:${row.kind==="held"?"held":row.id}`;offerings[k]=(offerings[k]||0)+1;if(row.kind==="held")held++;}
  }
 }
 assert.ok(held>150&&held<350);assert.ok(offerings["28:ultraBall"]>offerings["8:ultraBall"]);assert.ok(offerings["28:maxpotion"]>0);assert.equal(offerings["8:maxpotion"],undefined);console.log(JSON.stringify(offerings));
});
test("paid held item goes into run-only stash, exact stock and wallet; premium medicine/cure purchase stays run-only",()=>{
 let context;for(let seed=1;seed<=100;seed++){const x=fresh(seed);room(x.p,x.r,23,"supply");if(x.r.reward.shop.items.some(row=>row.kind==="held")){context=x;break;}}
 const {p,r}=context,held=r.reward.shop.items.find(x=>x.kind==="held"),m=r.team[0];r.money=100000;r.supplies.antidote=0;grant(r,"marketLedger");
 assert.throws(()=>act(p,r,"buy",{item:held.id,targetId:m.id,quantity:2}));
 let before=r.money;act(p,r,"buy",{item:held.id});assert.equal(r.heldStash[held.id],1);assert.notEqual(m.item,held.id);assert.equal(r.money,before-held.price);assert.equal(held.stock,0);assert.equal(r.supplies[held.id],undefined);assert.deepEqual(p.items,{oranberry:4});assert.equal(p.money,15);
 act(p,r,"buy",{item:"potion"});assert.equal(r.supplies.antidote,1);act(p,r,"buy",{item:"potion"});assert.equal(r.supplies.antidote,1);
});
test("new opening stage risk/reward and medicine interaction; repeat application and fainted members protected",()=>{
 const {p,r}=fresh();grant(r,"bareGuard","riskBanner","stillwaterLens");r.team[0].item=null;const b=battle(p,r,4,"trainer");const lead=b.p1.active[0];assert.equal(lead.boosts.atk,1);assert.equal(lead.boosts.def,0);assert.equal(lead.boosts.spd,1);assert.equal(lead.boosts.spa,1);assert.equal(lead.boosts.spe,-1);applyPyramidConditions(b,r);assert.equal(lead.boosts.atk,1);b.destroy();
 const x=fresh();grant(x.r,"poulticeRoll");room(x.p,x.r,8,"supply");const m=x.r.team[0];m.hp=1;m.status="par";x.r.supplies.superpotion=1;act(x.p,x.r,"item",{item:"superpotion",targetId:m.id});assert.equal(m.status,"");assert.ok(m.hp>1);
});
test("actual draft generator supplies all five strategic rewards, three offers, resolution and no fainted revival",()=>{
 const seen=new Set();for(let seed=1;seed<=250;seed++){
  const {p,r}=fresh(seed);for(const mon of r.team){mon.hp=1;mon.moves[0].pp=1;mon.status="par";}
  r.reserve.push({...structuredClone(r.team[0]),id:"fallen",hp:0});win(p,r,8,"trainer");assert.equal(r.reward.draftOffers.length,3);
  const offer=r.reward.draftOffers.find(o=>["teamHeal","teamPP","cleanse","mend","bundle"].includes(o.kind)&&!seen.has(o.kind));
  if(!offer)continue;seen.add(offer.kind);const targetId=offer.targets?.[0];act(p,r,"draft",{offerId:offer.id,...(targetId?{targetId}:{})});assert.equal(r.reward.draftClaimed.kind,offer.kind);assert.equal(r.reserve.find(m=>m.id==="fallen").hp,0);assert.equal(r.reward.draftOffers.length,0);if(offer.kind==="teamHeal")assert.ok(r.reward.draftClaimed.hpRestored>0);if(offer.kind==="teamPP")assert.ok(r.reward.draftClaimed.ppRestored>0);if(offer.kind==="cleanse")assert.equal(r.team.find(x=>x.id===targetId).status,"");if(offer.kind==="mend")assert.ok(r.reward.draftClaimed.hpRestored>0&&r.reward.draftClaimed.ppRestored>0);
  if(seen.size===5)break;
 }
 assert.equal(seen.size,5);
});
test("elite and champion choices, unchanged summit and no locked relic leak",()=>{
 for(let seed=1;seed<30;seed++){
  const {p,r}=fresh(seed);win(p,r,8,"elite");assert.equal(r.reward.relicOffers.length,2);assert.ok(r.reward.relicOffers.every(x=>r.relicDropPool.includes(x.id)));
  win(p,r,10,"champion");assert.equal(r.reward.relicOffers.length,3);win(p,r,30,"champion");assert.equal(r.reward.relicOffers.length,0);assert.equal(r.reward.draftOffers.length,0);
 }
});

test("paid training and tutor preserve money, cap and explicit legal replacement; enough cost to require choices",()=>{
 let count=0,fullCosts=0,threeBattles=0;
 for(let seed=1;seed<=100;seed++){const {p,r}=fresh(seed);room(p,r,13,"supply");const rows=r.reward.shop.items;
 fullCosts+=rows.reduce((n,x)=>n+x.price*x.stock,0);threeBattles+=100+30*10+100+30*11+100+30*12;
 const train=rows.find(x=>x.kind==="training"),tutor=rows.find(x=>x.kind==="tutor");if(!train||!tutor)continue;count++;r.money=10000;
 const t=train.targets[0],m=r.team.find(x=>x.id===t.id);assert.throws(()=>act(p,r,"buy",{item:train.id,targetId:"not-mine"}));let before=r.money;
 act(p,r,"buy",{item:train.id,targetId:m.id});assert.equal(m.level,t.levelAfter);assert.equal(r.money,before-train.price);assert.throws(()=>act(p,r,"buy",{item:train.id,targetId:m.id}));
 const term=tutor.targets.find(t=>t.id===r.team[1].id)||tutor.targets.at(-1),mon=r.team.find(x=>x.id===term.id),move=term.moves[0];
 assert.throws(()=>act(p,r,"buy",{item:tutor.id,targetId:mon.id,move:"spacialrend"}));before=r.money;
 act(p,r,"buy",{item:tutor.id,targetId:mon.id,move,...(mon.moves.length===4?{replace:mon.moves[0].id}:{})});
 assert.ok(mon.moves.some(x=>x.id===move));assert.equal(r.money,before-tutor.price);assert.throws(()=>act(p,r,"buy",{item:tutor.id,targetId:mon.id,move}));
 }assert.ok(count>10);assert.ok(fullCosts>threeBattles*2);console.log({meanFullStock:Math.round(fullCosts/100),meanThreeBattleIncome:Math.round(threeBattles/100),bothServices:count});
});

test("new Field Medic is 4%, legacy stays 8%, actual offering copy accurately names active team",()=>{
 let candidates;for(let seed=1;seed<=80;seed++){const x=fresh(seed),y=fresh(seed,false);if(x.r.boons.length===0){x.r.phase=y.r.phase="reward";x.r.floor=y.r.floor=10;x.r.cleared=y.r.cleared=10;x.r.reward=y.r.reward={};act(x.p,x.r,"descend");act(y.p,y.r,"descend");if(x.r.boonOffers.some(o=>o.id==="medic")){candidates={x,y};break;}}}
 assert.ok(candidates);assert.match(candidates.x.r.boonOffers.find(o=>o.id==="medic").description,/4%/);assert.match(candidates.y.r.boonOffers.find(o=>o.id==="medic").description,/8%/);
 const x=fresh(9),y=fresh(9,false),z=fresh(9);for(const q of [x,y,z])q.r.team[0].hp=1;x.r.boons=y.r.boons=[{id:"medic"}];for(const q of [x,y,z])win(q.p,q.r,1,"trainer");
 const hp=z.r.team[0].hp,max=z.r.team[0].maxhp;assert.equal(x.r.team[0].hp,hp+Math.ceil(max*.04));assert.equal(y.r.team[0].hp,hp+Math.ceil(max*.08));assert.ok(x.r.team[0].hp<y.r.team[0].hp);
});
test("new tactical victory effects activate once on recorded outcomes; money and skipped rewards are run-only",()=>{
 const x=fresh(12),baseline=fresh(12);for(const q of [x,baseline]){q.r.team[0].hp=1;q.r.team[0].moves[0].pp=1;q.r.reserve.push({...structuredClone(q.r.team[1]),id:"reserve",hp:1});}
 grant(x.r,"cleanFinish","steadyHand","comebackRibbon","reserveBlanket","precisionToken","salvagePouch");
 const ledger={hpUnit:"percent",rows:[{side:"p1",stats:{damageTaken:0},moves:[{name:"Growl",support:true,successfulUses:1},{name:"Tail Whip",support:true,successfulUses:1},...["Ember","Water Gun","Vine Whip"].map(name=>({name,damage:10}))]}]};
 for(const q of [x,baseline]){const b=battle(q.p,q.r,3,"trainer");b.rivalsBreakdown=structuredClone(ledger);for(const m of b.p2.pokemon){m.hp=0;m.fainted=true;}b.win("p1");settlePyramidBattle(q.p,{battle:b},now);b.destroy();}
 assert.equal(x.r.money,baseline.r.money+60);assert.ok(x.r.team[0].hp>=baseline.r.team[0].hp);assert.ok(x.r.reserve[0].hp>baseline.r.reserve[0].hp);assert.equal(x.r.team[0].moves[0].pp,baseline.r.team[0].moves[0].pp+1);
 const money=x.r.money;act(x.p,x.r,"skipDraft");assert.equal(x.r.money,money+44);assert.throws(()=>act(x.p,x.r,"skipDraft"));assert.equal(x.r.money,money+44);assert.equal(x.p.money,15);
});
