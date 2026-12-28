import test from "node:test";
import assert from "node:assert/strict";
import {selectActiveTrait} from "../shared/active-traits.js";
import {availableBuildTraining} from "../shared/build-training.js";
import {useGrowthItem} from "../shared/items.js";
const make=()=>({party:[{id:"a",species:"Heracross",ability:"Swarm",abilitySlot:0,nature:"Jolly",evs:{atk:252,spe:252,spd:4},ivs:{hp:31},cond:{hp:12,maxhp:150,pp:{tackle:1},status:"brn"}}],items:{abilitypill:2,naturemint:2},builds:[{id:"old",training:{ability:"Swarm",nature:"Jolly"}}]});
test("per-individual unlock, free switching, no build or condition changes",()=>{
 const p=make(),c=p.party[0];
 assert.throws(()=>selectActiveTrait(p,"a","ability","Guts"),/unlocked/);
 assert.throws(()=>selectActiveTrait(p,"a","nature","Adamant"),/unlocked/);
 useGrowthItem(p,"a","abilitypill");useGrowthItem(p,"a","naturemint",1,"Adamant");
 const after=structuredClone(p); selectActiveTrait(p,"a","ability","Swarm");selectActiveTrait(p,"a","nature","Jolly");
 assert.equal(c.abilitySlot,0);assert.equal(c.nature,"Jolly");assert.deepEqual(p.items,after.items);
 assert.deepEqual(c.cond,after.party[0].cond);assert.deepEqual(c.evs,after.party[0].evs);assert.deepEqual(p.builds,after.builds);
 selectActiveTrait(p,"a","ability","Guts");selectActiveTrait(p,"a","nature","Adamant");
 assert.equal(c.abilitySlot,1);assert.deepEqual(availableBuildTraining(c).abilities,["Guts","Swarm"]);
 selectActiveTrait(p,"a","ability","Swarm");selectActiveTrait(p,"a","nature","Jolly");
 useGrowthItem(p,"a","abilitypill");useGrowthItem(p,"a","naturemint",1,"Adamant");assert.deepEqual(p.items,after.items);
});
test("invalid choice, wrong owner, encounter, and gym lock do not change save",()=>{
 const p=make(); const before=structuredClone(p);
 for(const [id,k,v]of [["b","ability","Swarm"],["a","ability","Huge Power"],["a","foo","Jolly"]])assert.throws(()=>selectActiveTrait(p,id,k,v));
 assert.deepEqual(p,before); p.encounter={};assert.throws(()=>selectActiveTrait(p,"a","ability","Swarm"),/Finish/);
 delete p.encounter;p.gymRun={active:true};assert.throws(()=>selectActiveTrait(p,"a","nature","Jolly"),/Finish/);
});
