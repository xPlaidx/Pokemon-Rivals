import test from "node:test";
import assert from "node:assert/strict";
import {startPyramid,pyramidAction,pyramidAccess,addPyramidHeldItem,pyramidRoster} from "../shared/battle-pyramid.js";
import {battleRoomFixture} from "./test-support/battle-room-fixture.js";
const now=Date.UTC(2027,0,1,18);
const body={collectionSpecies:["Charmander","Squirtle","Bulbasaur"],rewardDraft:1,expeditionVersion:1};
const fixture=()=>({name:"HeldQA",regionChampions:["kanto","johto","hoenn","sinnoh"],tower:{bp:0,symbols:{}},tickets:4,money:12345,items:{leftovers:3,blackbelt:2,revive:4},party:[{id:"owned",species:"Pikachu",level:50,heldItem:"magnet"}],builds:[]});
const act=(p,r,action,extra={})=>pyramidAction(p,{id:r.id,revision:r.revision,expeditionVersion:1,action,...extra},now);
function start(p){
 const r=startPyramid(p,body,11,now);
 act(p,r,"boon",{boonId:r.boonOffers[0].id});
 return r;
}
function draft(r,id,item,targets){
 r.phase="reward";
 r.reward={items:[],moves:[],evolutions:[],catch:null,recruit:null,draftPending:false,draftOffers:[{id,kind:"held",item,label:item,targets}],evolutionMoveOffers:[]};
}
test("stash held reward once; equip, transfer to reserve, replacement and unequip conserve run items and ordinary inventory",()=>{
 const p=fixture(),r=start(p),permanent=structuredClone({items:p.items,party:p.party,money:p.money});
 const [a,b]=r.team,reserve={...structuredClone(r.team[2]),id:"reserved",species:"Pidgey",name:"Pidgey"};
 r.reserve.push(reserve);
 draft(r,"held-a","blackbelt",[a.id,b.id,reserve.id]);
 const rev=r.revision;
 act(p,r,"draft",{offerId:"held-a",stash:true});
 assert.deepEqual(r.heldStash,{blackbelt:1});assert.ok(r.reward.draftClaimed.stashed);assert.equal(r.reward.draftClaimed.targetId,undefined);
 assert.ok(r.history.some(row=>row.detail?.reward?.item==="blackbelt"&&row.detail.reward.stashed));
 assert.throws(()=>pyramidAction(p,{id:r.id,revision:rev,expeditionVersion:1,action:"draft",offerId:"held-a",stash:true},now),/already changed/);
 assert.throws(()=>act(p,r,"draft",{offerId:"held-a",stash:true}),/no pending reward/);
 act(p,r,"heldEquip",{item:"blackbelt",targetId:a.id});
 assert.equal(a.item,"blackbelt");assert.deepEqual(r.heldStash,{});
 addPyramidHeldItem(r,"leftovers");
 act(p,r,"heldEquip",{item:"leftovers",targetId:reserve.id});
 act(p,r,"heldTransfer",{item:"blackbelt",sourceId:a.id,targetId:reserve.id});
 assert.equal(a.item,null);assert.equal(reserve.item,"blackbelt");assert.deepEqual(r.heldStash,{leftovers:1});
 act(p,r,"heldEquip",{item:"leftovers",targetId:b.id});
 act(p,r,"heldUnequip",{targetId:reserve.id});
 assert.equal(reserve.item,null);assert.equal(b.item,"leftovers");assert.deepEqual(r.heldStash,{blackbelt:1});
 assert.deepEqual({items:p.items,party:p.party,money:p.money},permanent);
 const save=JSON.parse(JSON.stringify(p)),rr=save.tower.pyramid.run;
 assert.deepEqual(pyramidAccess(save,now).run.heldStash,{blackbelt:1});
 act(save,rr,"heldEquip",{item:"blackbelt",targetId:rr.team[0].id});
 assert.equal(rr.team[0].item,"blackbelt");assert.deepEqual(rr.heldStash,{});
});
test("legacy reward targets still equip; replaced gear is stashed; old runs defaults are safe",()=>{
 const p=fixture(),r=start(p),a=r.team[0];
 delete r.heldStash;assert.deepEqual(pyramidAccess(p,now).run.heldStash,{});assert.equal(r.heldStash,undefined);
 a.item="blackbelt";
 draft(r,"held-b","leftovers",[a.id]);
 act(p,r,"draft",{offerId:"held-b",targetId:a.id});
 assert.equal(a.item,"leftovers");assert.deepEqual(r.heldStash,{blackbelt:1});assert.equal(r.reward.draftClaimed.replacedItem,"blackbelt");
 r.reward.items=["sitrusberry","silkscarf"];
 act(p,r,"loot",{item:"sitrusberry",stash:true});
 act(p,r,"loot",{item:"silkscarf",targetId:a.id});
 assert.equal(a.item,"silkscarf");assert.deepEqual(r.heldStash,{blackbelt:1,sitrusberry:1,leftovers:1});
 assert.deepEqual(r.reward.items,[]);
});
test("held item inventory management is revision-checked, cannot forge or duplicate, and is prohibited during battle or unclaimed drafts",()=>{
 const p=fixture(),r=start(p),[a,b]=r.team;
 assert.throws(()=>addPyramidHeldItem(r,"potion"),/valid run held item/);
 assert.throws(()=>addPyramidHeldItem(r,"__proto__"),/valid run held item/);
 assert.throws(()=>addPyramidHeldItem(r,"blackbelt",-1),/valid held item quantity/);
 assert.throws(()=>act(p,r,"heldEquip",{item:"blackbelt",targetId:a.id}),/not in your run Bag/);
 addPyramidHeldItem(r,"blackbelt",2);
 act(p,r,"heldEquip",{item:"blackbelt",targetId:a.id});
 assert.throws(()=>act(p,r,"heldEquip",{item:"blackbelt",targetId:a.id}),/already holds/);
 assert.deepEqual(r.heldStash,{blackbelt:1});
 // Existing Pyramid battle rules never imposed a same-item clause.
 act(p,r,"heldEquip",{item:"blackbelt",targetId:b.id});
 assert.equal(b.item,"blackbelt");assert.deepEqual(r.heldStash,{});
 assert.throws(()=>act(p,r,"heldTransfer",{item:"blackbelt",sourceId:a.id,targetId:b.id}),/already holds/);
 assert.equal(a.item,"blackbelt");assert.equal(b.item,"blackbelt");
 assert.throws(()=>act(p,r,"heldTransfer",{item:"leftovers",sourceId:a.id,targetId:b.id}),/different Pokémon holding/);
 assert.throws(()=>act(p,r,"heldUnequip",{targetId:"owned"}),/Pokémon from this run/);
 r.phase="battle";assert.throws(()=>act(p,r,"heldUnequip",{targetId:a.id}),/Finish this battle/);
 draft(r,"pending","leftovers",[a.id]);assert.throws(()=>act(p,r,"heldUnequip",{targetId:a.id}),/Choose or skip one reward/);
 assert.throws(()=>act(p,r,"draft",{offerId:"pending",targetId:a.id,stash:true}),/either a Pokémon or the run Bag/);
 assert.equal(a.item,"blackbelt");assert.equal(r.reward.draftOffers.length,1);
});
test("recruit replacement keeps released member's held gear in the run bag",()=>{
 const p=fixture(),r=start(p),a=r.team[0];a.item="blackbelt";
 const recruit={...structuredClone(r.team[1]),id:"recruit",species:"Pidgey",name:"Pidgey",item:null};
 r.phase="reward";r.reward={items:[],moves:[],evolutions:[],recruit,catch:null,draftPending:true,draftOffers:[]};
 act(p,r,"recruit",{targetId:a.id});
 assert.deepEqual(r.heldStash,{blackbelt:1});assert.ok(!pyramidRoster(r).some(m=>m.id===a.id));
});
test("HTTP saved run stash transfer persists and owned collection is unchanged",{timeout:60000},async t=>{
 const f=await battleRoomFixture(fn=>t.after(fn),{seedPlayer(p,i){if(i!==0)return;Object.assign(p,{regionChampions:["kanto","johto","hoenn","sinnoh"],tickets:4,tower:{bp:0,symbols:{}}});const r=start(p);addPyramidHeldItem(r,"silkscarf",1);}});
 const before=(await f.ok("me",undefined,0)),run=before.tower.pyramid.run;
 const call=async(action,extra={})=>{const r=(await f.ok("pyramid?expeditionVersion=1",undefined,0)).player.tower.pyramid.run;return (await f.ok("pyramid/action",{action,id:r.id,revision:r.revision,expeditionVersion:1,...extra},0)).player;};
 const equip=await call("heldEquip",{item:"silkscarf",targetId:run.team[0].id});
 assert.equal(equip.tower.pyramid.run.team[0].item,"silkscarf");
 const transferred=await call("heldTransfer",{item:"silkscarf",sourceId:run.team[0].id,targetId:run.team[1].id});
 assert.equal(transferred.tower.pyramid.run.team[0].item,null);assert.equal(transferred.tower.pyramid.run.team[1].item,"silkscarf");
 const unequipped=await call("heldUnequip",{targetId:run.team[1].id});
 const saved=(await f.ok("pyramid?expeditionVersion=1",undefined,0)).player;
 assert.deepEqual(saved.tower.pyramid.run.heldStash,{silkscarf:1});
 assert.equal(unequipped.tower.pyramid.run.team[1].item,null);
 assert.deepEqual(saved.items,before.items);assert.equal(saved.money,before.money);
 assert.deepEqual(saved.party.map(m=>m.heldItem),before.party.map(m=>m.heldItem));
});
