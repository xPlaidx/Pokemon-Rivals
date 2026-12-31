import test from "node:test";
import assert from "node:assert/strict";
import {startPyramid,pyramidAction,pyramidCollectionView,pyramidBattleSetup,settlePyramidBattle,applyPyramidConditions,earliestPyramidSpecies} from "../shared/battle-pyramid.js";
import {Battle} from "@pkmn/sim";
import {useBasePP} from "../shared/battle.js";
const now=Date.UTC(2026,11,29,18);
const base={name:"Example",regionChampions:["kanto","johto","hoenn","sinnoh"],tower:{bp:5,symbols:{}},tickets:1,money:12,research:5,items:{oranberry:4},builds:[],party:[{id:"real",nickname:"Owned only",species:"Charmander",level:50}]};
const fixture=()=>structuredClone(base);
const starts=["Charmander","Squirtle","Bulbasaur"];
const start=(p,seed=2)=>startPyramid(p,{collectionSpecies:starts,rewardDraft:1},seed,now);
const act=(p,r,action,extra={})=>pyramidAction(p,{id:r.id,revision:r.revision,action,...extra},now);
test("Pyramid family names are NFC, bounded, owner-scoped and retained across runs and evolution",()=>{
 const p=fixture(),r=start(p),m=r.team[0],before=structuredClone(m);
 const bad=()=>assert.equal(r.revision,1);
 for(const nickname of [null,"<a>","bad|name","zero\u0000","abcdefghijklm"]){assert.throws(()=>act(p,r,"nickname",{targetId:m.id,nickname}));bad();}
 assert.throws(()=>act(p,r,"nickname",{targetId:"real",nickname:"Try"}));bad();
 act(p,r,"nickname",{targetId:m.id,nickname:"  Cafe\u0301  "});
 assert.equal(m.name,"Café");assert.equal(m.nickname,"Café");assert.equal(pyramidCollectionView(p).find(x=>x.species==="Charmander").nickname,"Café");
 assert.deepEqual({...m,name:before.name,nickname:undefined},{...before,nickname:undefined});assert.deepEqual(p.party,base.party);assert.deepEqual(p.items,base.items);
 assert.throws(()=>pyramidAction(p,{id:r.id,revision:1,action:"nickname",targetId:m.id,nickname:"Stale"}),/changed/);
 // Force an offered zero-cost evolution, the same server transition as a real reward.
 r.phase="reward";r.reward={items:[],moves:[],evolutions:[{id:m.id,targets:["Charmeleon"],costs:{Charmeleon:0}}]};
 m.level=16;act(p,r,"evolve",{targetId:m.id,species:"Charmeleon"});
 assert.equal(m.species,"Charmeleon");assert.equal(m.name,"Café");assert.equal(m.nickname,"Café");
 act(p,r,"abandon");const next=start(p);assert.equal(next.team[0].name,"Café");assert.equal(next.team[0].species,"Charmander");
 act(p,next,"nickname",{targetId:next.team[0].id,nickname:" "});
 assert.equal(next.team[0].name,"Charmander");assert.equal(next.team[0].nickname,undefined);assert.equal(pyramidCollectionView(p).find(x=>x.species==="Charmander").nickname,undefined);
 assert.deepEqual(p.party,base.party);assert.deepEqual(p.items,base.items);
 assert.equal(start(fixture()).team[0].nickname,undefined);
});

test("a captured member of an already named evolutionary family adopts its Pyramid nickname",()=>{
 let found=false;
 for(let seed=1;seed<=300&&!found;seed++){
  const p=fixture(),r=start(p,seed);
  act(p,r,"boon",{boonId:r.boonOffers[0].id});
  const node=r.nodes.find(n=>n.kind==="wild");if(!node)continue;
  const setup=pyramidBattleSetup(p,r,node.id,undefined,now);
  const b=new Battle({formatid:"gen4customgame",seed:[1,2,3,4]});
  b.setPlayer("p1",{name:p.name,team:setup.playerTeam});b.setPlayer("p2",{name:"Wild",team:setup.opponentTeam});useBasePP(b);applyPyramidConditions(b,r);
  for(const m of b.p2.pokemon){m.hp=0;m.fainted=true;}b.win("p1");settlePyramidBattle(p,{battle:b},now);b.destroy();
  if(!r.reward.catch)continue;const species=earliestPyramidSpecies(r.reward.catch.species);
  if(starts.includes(species))continue;
  p.tower.pyramid.collection[species]={species,nickname:"Scout"};
  r.supplies.ball=5;
  while(r.reward.catch)act(p,r,"catch");
  if(!r.reward.recruit)continue;
  assert.equal(r.reward.recruit.nickname,"Scout");assert.equal(r.reward.recruit.name,"Scout");assert.equal(r.reward.recruit.masterySpecies,species);assert.equal(r.reward.collectionUnlock.new,false);
  act(p,r,"recruit",{targetId:r.team[2].id});assert.equal(r.team[2].name,"Scout");assert.deepEqual(p.party,base.party);found=true;
 }
 assert.ok(found);
});
