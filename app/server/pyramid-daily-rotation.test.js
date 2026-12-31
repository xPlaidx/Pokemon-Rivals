import test from "node:test";
import assert from "node:assert/strict";
import {DatabaseSync} from "node:sqlite";
import {existsSync} from "node:fs";
import {Battle} from "@pkmn/sim";
import {useBasePP} from "../shared/battle.js";
import {createPyramidDailySeedStore} from "./pyramid-daily-seed.js";
import {startPyramid,pyramidAct,pyramidActFloor,pyramidAction,pyramidBattleSetup,pyramidBattleSeed,pyramidRarityWeights,applyPyramidConditions,settlePyramidBattle} from "../shared/battle-pyramid.js";
const now=Date.UTC(2026,11,31,18);
const fixture=name=>({name,regionChampions:["kanto","johto","hoenn","sinnoh"],tower:{bp:0,symbols:{},pyramid:{best:30,relicQualifiedClimbs:3,symbols:{}}},tickets:4,items:{},party:[],builds:[]});
const body={collectionSpecies:["Charmander","Squirtle","Bulbasaur"],rewardDraft:1,expeditionVersion:1,lootVersion:1};
const act=(p,r,action,extra={},at=now)=>pyramidAction(p,{id:r.id,revision:r.revision,action,expeditionVersion:1,...extra},at);
function fresh(seed,name="Daily QA",at=now){const p=fixture(name),r=startPyramid(p,body,seed,at),map=structuredClone(r.map),boons=r.boonOffers.map(o=>o.id);act(p,r,"boon",{boonId:r.boonOffers[0].id},at);r.boons=[];return {p,r,map,boons};}
function stage(r,floor,kind){r.floor=floor;r.act=pyramidAct(floor);r.actFloor=pyramidActFloor(floor);r.phase="route";r.reward=null;const n={id:floor+"-1-lane-1",kind,floor,room:1,column:1,nextIds:[]};r.nodes=[n];r.map.current=[n.id];r.map.visited=[];return n;}
function room(p,r,floor,kind){const n=stage(r,floor,kind);return pyramidBattleSetup(p,r,n.id,undefined,now);}
const normalizeTeam=s=>s.foes.map(m=>({species:m.species,level:m.level,nature:m.nature,gender:m.gender,item:m.item,moves:m.moves.map(x=>x.id),ivs:m.ivs}));
function sample(seed,name,at){
 const x=fresh(seed,name,at),champions=x.r.championLineup.map(c=>c.name),weights=pyramidRarityWeights(11,"trainer",x.r);
 const sampleRoom=(floor,kind)=>{const {p,r}=fresh(seed,name,at),s=room(p,r,floor,kind);if(s){assert.ok(existsSync(new URL("../public/emerald/trainers/"+s.trainer.pic+".png",import.meta.url)));return {p,r,s};}return {p,r};};
 const win=(floor,kind)=>{const {p,r,s}=sampleRoom(floor,kind),b=new Battle({formatid:"gen4customgame",seed:[1,2,3,4]});b.setPlayer("p1",{name,team:s.playerTeam});b.setPlayer("p2",{name:"CPU",team:s.opponentTeam});useBasePP(b);applyPyramidConditions(b,r);for(const m of b.p2.pokemon){m.hp=0;m.fainted=true;}b.win("p1");settlePyramidBattle(p,{battle:b});b.destroy();return {r,s};};
 const trainer=sampleRoom(5,"trainer").s,elite=win(8,"elite"),wild=win(5,"wild"),championTeams=[10,20,30].map(f=>{const {s}=sampleRoom(f,"champion");return {name:s.trainer.name,team:normalizeTeam(s)};});
 const shop=sampleRoom(13,"supply").r.reward.shop.items.map(({id,stock,price})=>[id,stock,price]),event=sampleRoom(6,"event").r.reward.roomReceipt;
 assert.equal(elite.r.reward.relicOffers.length,2);
 const champWin=win(10,"champion");assert.equal(champWin.r.reward.relicOffers.length,3);
 const finish=win(30,"champion");assert.equal(finish.r.reward.relicOffers.length,0);
 return {champions,map:x.map,boons:x.boons,weights,trainer:trainer.trainer.name,trainerTeam:normalizeTeam(trainer),elite:elite.s.trainer.name,eliteTeam:normalizeTeam(elite.s),relics:elite.r.reward.relicOffers.map(o=>o.id),championTeams,championRelics:champWin.r.reward.relicOffers.map(o=>o.id),wild:normalizeTeam(wild.s),catchOdds:wild.r.reward.catch?.chances,shop,event:event.eventId,drops:elite.r.reward.draftOffers.map(o=>[o.kind,o.item,o.move,o.label])};
}
test("daily seed rotates all encounter content and keeps same-seed outcomes fair",()=>{
 const db=new DatabaseSync(":memory:");createPyramidDailySeedStore(db);db.prepare("UPDATE pyramid_daily_seed_secret SET secret=? WHERE id=1").run("a5".repeat(32));const daily=createPyramidDailySeedStore(db);
 const samples=[];
 for(let i=0;i<16;i++){const at=now+i*86400000,seed=daily(at);assert.equal(seed,daily(at+60000));const a=sample(seed,"A",at),b=sample(seed,"B",at);assert.deepEqual(a,b);assert.equal(new Set(a.champions).size,3);assert.equal(Object.values(a.weights).reduce((n,v)=>n+v,0),100);assert.ok(a.weights.rare>=6&&a.weights.rare<=8);samples.push(a);}
 for(const key of ["champions","map","boons","weights","trainer","trainerTeam","elite","eliteTeam","relics","championTeams","championRelics","wild","catchOdds","shop","event","drops"]){const n=new Set(samples.map(s=>JSON.stringify(s[key]))).size;assert.ok(n>1,key+" must vary across the daily seeds");console.log(key,n+"/16 unique");}
 db.close();
});
test("saved runs keep old identity and static weight policy; new runs keep snapshot across reload",()=>{
 const {p,r}=fresh(123);const saved=structuredClone(p),a=room(p,r,10,"champion"),b=room(saved,saved.tower.pyramid.run,10,"champion");assert.equal(a.trainer.name,b.trainer.name);assert.deepEqual(normalizeTeam(a),normalizeTeam(b));assert.equal(pyramidBattleSeed(p,r),pyramidBattleSeed(saved,saved.tower.pyramid.run));
 const legacy=fresh(123);delete legacy.r.seedContentVersion;delete legacy.r.championLineup;delete legacy.r.lootBias;assert.match(room(legacy.p,legacy.r,10,"champion").trainer.name,/Granite/);
 assert.deepEqual(pyramidRarityWeights(11,"trainer",legacy.r),pyramidRarityWeights(11,"trainer"));const coop=fresh(123);coop.r.coopMode=1;assert.deepEqual(pyramidRarityWeights(11,"trainer",coop.r),pyramidRarityWeights(11,"trainer"));
 const x=fresh(123);const names=[];for(let floor=1;floor<=8;floor++){const s=room(x.p,x.r,floor,"trainer");names.push(s.trainer.name);}assert.equal(new Set(names).size,8);
});
