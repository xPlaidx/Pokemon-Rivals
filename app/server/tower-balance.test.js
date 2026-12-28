import assert from "node:assert/strict";
import test from "node:test";
import {Battle} from "@pkmn/sim";
import {capTowerEvs, towerOpponent, towerNext, softenTowerDoublesMon, TOWER_DOUBLES_TRAINING_SCALE} from "../shared/battle-tower.js";
import {towerCommunityOpponent} from "./tower-community.js";
import {STAT_KEYS} from "../shared/individuals.js";
const total=values=>Object.values(values).reduce((a,b)=>a+b,0);
const legal=m=>{assert.ok(total(m.evs)<=510);assert.ok(Object.values(m.evs).every(v=>Number.isInteger(v)&&v>=0&&v<=252));assert.ok(Object.values(m.ivs).every(v=>v>=0&&v<=31));};
test("all Singles tiers including Brains and post-70 enforce legal EVs in actual simulator sets",()=>{
 for(let floor=1;floor<=100;floor++){
  for(let seed=0;seed<10;seed++){
   const team=towerOpponent({seed},floor).team;
   for(const m of team)legal(m);
   if(floor!==35&&floor!==70)assert.ok(team.every(m=>total(m.evs)===Math.min(510,24*Math.min(10,Math.ceil(floor/7))**2)));
  }
 }
 for(const floor of [1,29,43,64,70,100]){
  const team=towerOpponent({seed:123},floor).team;
  const b=new Battle({formatid:"gen4customgame"});
  try{b.setPlayer("p1",{name:"Player",team});b.setPlayer("p2",{name:"Opponent",team});
   for(const m of b.p2.pokemon)legal(m.set);
  }finally{b.destroy();}
 }
 assert.deepEqual(capTowerEvs(Object.fromEntries(STAT_KEYS.map(k=>[k,252]))),Object.fromEntries(STAT_KEYS.map(k=>[k,85])));
 assert.equal(total(capTowerEvs({hp:252,atk:252,def:252,spa:7,spd:0,spe:6})),510);
});
test("Doubles weakens opponent training only, including Anabel, without changing roster, moves, items or other formats",()=>{
 assert.equal(TOWER_DOUBLES_TRAINING_SCALE,.97);
 for(const floor of [1,8,15,22,29,35,36,43,50,57,64,70,100])
  for(let seed=0;seed<12;seed++){
   const run={seed,format:"doubles",wins:floor-1};
   // Non-Tower callers retain the underlying unscaled authored trainer.
   const original=towerOpponent(run,floor,"castle"), actual=towerNext(run);
   assert.deepEqual(actual.trainer,original.trainer);
   assert.deepEqual(actual.team,original.team.map(m=>softenTowerDoublesMon(m)));
   assert.deepEqual(towerOpponent(run,floor,"arcade"),original);
   for(let i=0;i<actual.team.length;i++){
    legal(actual.team[i]);
    const {ivs,evs,...rest}=actual.team[i], {ivs:oldIV,evs:oldEV,...old}=original.team[i];
    assert.deepEqual(rest,old);
    for(const k of Object.keys(ivs))assert.equal(ivs[k],Math.floor(oldIV[k]*.97));
    for(const k of Object.keys(evs))assert.equal(evs[k],Math.floor(oldEV[k]*.97));
   }
  }
});
test("legacy cached mixed Singles copies with no exposure proof fall back without rerolling",()=>{
 const run={id:"r",seed:7,wins:63},ordinary=towerNext(run);
 const old=structuredClone(ordinary);
 old.team[0].evs=Object.fromEntries(STAT_KEYS.map(k=>[k,252]));
 const p={name:"Viewer",towerCommunityPrivate:{runId:run.id,seed:run.seed,format:"singles",battle:64,opponent:{team:old.team,trainer:old.trainer},recent:[]}};
 const before=JSON.stringify(p);
 const result=towerCommunityOpponent(p,run,ordinary,()=>{throw Error("Must not reroll");});
 assert.deepEqual(result.team,ordinary.team);
 assert.equal(JSON.stringify(p),before);
});
