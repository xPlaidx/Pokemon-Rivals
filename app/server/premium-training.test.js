import test from "node:test";
import assert from "node:assert/strict";
import { useGrowthItem, ITEMS, ensureItems } from "../shared/items.js";
import { TOWER_SHOP, buyTowerItem } from "../shared/battle-tower.js";
import { MART } from "../shared/mart-data.js";
import { initialKitTraining } from "../shared/premium-training.js";
import { availableBuildTraining } from "../shared/build-training.js";
import { speciesData } from "../shared/game-data.js";
const keys=["hp","atk","def","spa","spd","spe"];
const ivs=Object.fromEntries(keys.map(k=>[k,31]));
const evs={hp:10,atk:20,def:0,spa:0,spd:0,spe:0};
const make=(extra={})=>{
 const c={id:"a",species:"Heracross",level:10,xp:0,ivs:{...ivs},evs:{...evs},nature:"Hardy",ability:"Swarm",abilitySlot:0,moveIds:["tackle"],learnedMoveIds:["tackle"],heldItem:"machobrace",...extra};
 const p={name:"Test",items:{rustybottlecap:3,mastertrainingcandy:2,competitivetrainingkit:2,bottlecap:1},party:[c],teamIds:["a"],regionsOpen:[],pokedex:{seen:[],caught:[]},badges:[],tower:{bp:535},simulated:true};
 ensureItems(p); return {p,c};
};
test("premium training items are BP-exclusive and prices are exact",()=>{
 const {p}=make();
 for(const [id,price] of Object.entries({rustybottlecap:35,mastertrainingcandy:150,competitivetrainingkit:350})){
  assert.equal(ITEMS[id].kind,"growth");assert.equal(TOWER_SHOP[id].bp,price);assert.equal(TOWER_SHOP[id].group,"Hyper training");assert.equal(MART[id],undefined);
  buyTowerItem(p,id);
 }
 assert.equal(p.tower.bp,0);
});
test("Rusty Cap zeros only chosen IV and cannot waste stock; Silver restores it",()=>{
 const {p,c}=make();
 assert.throws(()=>useGrowthItem(p,c.id,"rustybottlecap",1,"not-stat"),/Choose one stat/);
 assert.throws(()=>useGrowthItem(p,c.id,"rustybottlecap",2,"spe"),/one Bottle Cap/);
 useGrowthItem(p,c.id,"rustybottlecap",1,"spe");
 assert.deepEqual(c.ivs,{...ivs,spe:0});assert.deepEqual(c.evs,evs);
 assert.equal(p.items.rustybottlecap,2);
 assert.throws(()=>useGrowthItem(p,c.id,"rustybottlecap",1,"spe"),/already 0/);
 assert.equal(p.items.rustybottlecap,2);
 useGrowthItem(p,c.id,"bottlecap",1,"spe");assert.equal(c.ivs.spe,31);
});
test("Rusty HP cap updates maximum without fainting, healing or reviving",()=>{
 const {p,c}=make({species:"Pikachu",level:50,evs:{},cond:{hp:5,maxhp:110,pp:{tackle:1},status:"brn"}});
 useGrowthItem(p,c.id,"rustybottlecap",1,"hp");assert.equal(c.cond.maxhp,95);assert.equal(c.cond.hp,1);assert.equal(c.cond.pp.tackle,1);assert.equal(c.cond.status,"brn");
 c.ivs.hp=31;c.cond.hp=0;c.cond.maxhp=110;
 useGrowthItem(p,c.id,"rustybottlecap",1,"hp");assert.equal(c.cond.hp,0);assert.equal(c.cond.maxhp,95);
});
test("Master Training Candy fills the EV bank without changing the current spread",()=>{
 const {p,c}=make();
 useGrowthItem(p,c.id,"mastertrainingcandy");
 assert.deepEqual(c.trainedEvs,Object.fromEntries(keys.map(k=>[k,252])));
 assert.deepEqual(c.evs,evs);assert.deepEqual(c.ivs,ivs);assert.equal(c.level,10);
 assert.equal(p.items.mastertrainingcandy,1);
 assert.throws(()=>useGrowthItem(p,c.id,"mastertrainingcandy"),/already 252/);
 assert.equal(p.items.mastertrainingcandy,1);
});
test("Kit validates every choice before changing data, then trains exactly the chosen Pokémon",()=>{
 const {p,c}=make();
 const plan=initialKitTraining(c);plan.ivs.spe=0;plan.evs={hp:252,atk:252,def:0,spa:0,spd:6,spe:0};plan.nature="Brave";plan.ability="Guts";
 const before=structuredClone(c);
 for(const bad of [{...plan,ivs:{...plan.ivs,spe:1}},{...plan,evs:{...plan.evs,spe:10}},{...plan,ability:"Huge Power"},{...plan,nature:"Foo"},null]){
  assert.throws(()=>useGrowthItem(p,c.id,"competitivetrainingkit",1,bad));
  assert.deepEqual(c,before);assert.equal(p.items.competitivetrainingkit,2);
 }
 useGrowthItem(p,c.id,"competitivetrainingkit",1,plan);
 assert.equal(c.level,50);assert.equal(c.species,"Heracross");assert.deepEqual(c.moveIds,before.moveIds);assert.equal(c.heldItem,"machobrace");
 assert.deepEqual(c.ivs,plan.ivs);assert.deepEqual(c.evs,plan.evs);assert.ok(c.activeEVAllocationManual);assert.equal(c.nature,"Brave");assert.equal(c.ability,"Guts");
 assert.deepEqual(c.trainedEvs,Object.fromEntries(keys.map(k=>[k,252])));
 assert.ok(availableBuildTraining(c).abilities.includes("Swarm"));assert.ok(availableBuildTraining(c).abilities.includes("Guts"));assert.ok(availableBuildTraining(c).natures.includes("Hardy"));
 assert.equal(p.items.competitivetrainingkit,1);
 assert.throws(()=>useGrowthItem(p,c.id,"competitivetrainingkit",1,plan),/already has/);
});
test("All three new items are blocked for away Pokémon",()=>{
 const {p,c}=make();p.daycare={pairs:[{a:c.id}]};
 for(const id of ["rustybottlecap","mastertrainingcandy","competitivetrainingkit"])assert.throws(()=>useGrowthItem(p,c.id,id,1,id==="rustybottlecap"?"spe":initialKitTraining(c)),/busy/);
});
