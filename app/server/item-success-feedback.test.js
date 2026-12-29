import test from "node:test";
import assert from "node:assert/strict";
import {itemSuccessText} from "../src/item-success-feedback.js";
import {addNotice} from "../src/notice-rules.js";
const base={party:[{id:"p",species:"Heracross",nature:"Hardy",ability:"Swarm",heldItem:null,moveIds:["tackle"],evs:{hp:10}}],items:{naturemint:2,abilitypill:2,rarecandy:5,leftovers:2}};
const clone=()=>structuredClone(base);
test("receipt reflects actual confirmed mutation; no false success on unchanged result",()=>{
 const after=clone();after.items.naturemint--;after.party[0].nature="Adamant";
 assert.equal(itemSuccessText("items/candy",{id:"p",item:"naturemint"},base,after),"Nature Mint used on Heracross · Adamant.");
 assert.equal(itemSuccessText("items/candy",{id:"p",item:"naturemint"},base,base),null);
 assert.equal(itemSuccessText("items/candy",{id:"absent",item:"naturemint"},base,after),null);
 const free=clone();free.party[0].ability="Guts";
 assert.equal(itemSuccessText("items/candy",{id:"p",item:"abilitypill"},base,free),"Heracross: Guts · No item consumed.");
 const batch=clone();batch.items.rarecandy-=3;
 assert.equal(itemSuccessText("items/candy",{id:"p",item:"rarecandy",quantity:3},base,batch),"3× Rare Candy used on Heracross.");
 const held=clone();held.party[0].heldItem="leftovers";held.items.leftovers--;
 assert.equal(itemSuccessText("items/equip",{id:"p",item:"leftovers"},base,held),"Heracross is holding Leftovers.");
});
test("repeated successful use resets toast lifespan without additional stacked toasts",()=>{
 const n={id:1,text:"Potion used on Heracross.",tier:"toast",category:"item-feedback"};
 assert.deepEqual(addNotice([n],{...n,id:2}).map(x=>x.id),[2]);
 assert.equal(addNotice([n],{...n,id:3,category:"general"})[0].id,1);
});
