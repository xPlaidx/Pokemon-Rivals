import test from "node:test";
import assert from "node:assert/strict";
import {Battle} from "@pkmn/sim";
import {createFfaBattle,armFfa,commitFfa,forfeitFfa,foeTargets,FFA_SPREAD_MODIFIER} from "../shared/ffa.js";
import {createQuadsBattle} from "../shared/quads.js";
const mon=(species,moves=["splash"],extra={})=>({name:species,species,level:50,moves,ability:"No Ability",nature:"Hardy",gender:"M",evs:{hp:0,atk:0,def:0,spa:0,spd:0,spe:0},ivs:{hp:31,atk:31,def:31,spa:31,spd:31,spe:31},rivalsId:species,...extra});
const three=(a=mon("Sandshrew",["earthquake"]),b=mon("Snorlax"),c=mon("Machop"))=>createFfaBattle([{name:"Ann",team:[a]},{name:"Bob",team:[b]},{name:"Cal",team:[c]}],{seed:[1,2,3,4]});
const actualHp=b=>["p2","p3"].map(side=>b[side].active[0].maxhp-b[side].active[0].hp);
const turn=b=>{for(const side of ["p1","p2","p3"])assert.ok(b[side].choose("move 1"));commitFfa(b);return actualHp(b);};
function damage(state,{arm=false,spread=true,explicit,source="p1",target="p2"}={}){
 const b=Battle.fromJSON(state);if(arm)armFfa(b);
 const move=b.dex.getActiveMove("earthquake");move.spreadHit=spread;
 if(explicit!==undefined)move.spreadModifier=explicit;
 const result=b.actions.modifyDamage(60,b[source].active[0],b[target].active[0],move,true);
 assert.equal(move.spreadModifier,explicit,"temporary override must never leak into the active move");
 assert.equal(move.spreadHit,spread,"target-resolution flag preserved");
 return result;
}
test("triples spread exactly matches Gen IV's 0.75 modifier, including rounding and restoration",()=>{
 assert.equal(FFA_SPREAD_MODIFIER,0.75);
 for(const target of ["p2","p3"]){
  const state=three().toJSON();
  const old=damage(state,{target}),patched=damage(state,{arm:true,target}),reference=damage(state,{explicit:.75,target});
  assert.equal(patched,reference);assert.ok(patched>old);
  assert.equal(damage(state,{arm:true,spread:false,target}),damage(state,{spread:false,target}),"single-target damage unchanged");
 }
 const b=three();const old=Battle.fromJSON(b.toJSON());const patched=armFfa(Battle.fromJSON(b.toJSON()));
 const previous=turn(old),next=turn(patched);
 assert.ok(previous.every(x=>x>0));
 assert.ok(next.every((x,i)=>x>previous[i]),`both foes take higher damage: ${previous} vs ${next}`);
 assert.ok(!Object.keys(patched.actions).includes("modifyDamage"));
});
test("spread respects individual immunity and Protect while hitting the other foe",()=>{
 const immune=three(mon("Sandshrew",["earthquake"]),mon("Pidgey"),mon("Machop"));
 const [fly,hit]=turn(immune);assert.equal(fly,0);assert.ok(hit>0);
 const shield=three(mon("Sandshrew",["earthquake"]),mon("Snorlax",["protect"]),mon("Machop"));
 const [blocked,other]=turn(shield);assert.equal(blocked,0);assert.ok(other>0);
});
test("single-target multihit still strikes only the selected opponent, unchanged",()=>{
 const b=three(mon("Cloyster",["iciclespear"],{ability:"Skill Link"}),mon("Blissey"),mon("Snorlax"));
 const loc=foeTargets(b,"p1").find(t=>t.side==="p2").loc;
 assert.ok(b.p1.choose(`move 1 ${loc}`));assert.ok(b.p2.choose("move 1"));assert.ok(b.p3.choose("move 1"));commitFfa(b);
 assert.ok(actualHp(b)[0]>0);assert.equal(actualHp(b)[1],0);
 assert.ok(b.log.some(l=>l.startsWith("|-hitcount|p2")&&l.endsWith("|5")));
});
test("restoration does not alter original cartridge spread in doubles and Quads",()=>{
 const d=new Battle({formatid:"gen4doublescustomgame",seed:[1,2,3,4]});
 for(const side of ["p1","p2"])d.setPlayer(side,{name:side,team:[mon("Sandshrew",["earthquake"]),mon("Machop")]});
 const q=createQuadsBattle(["Ann","Bob","Cal","Dan"].map(name=>({name,team:[mon("Sandshrew",["earthquake"])]})),{seed:[1,2,3,4]});
 for(const b of [d,q]){
  const state=b.toJSON();
  assert.equal(damage(state,{arm:true}),damage(state,{arm:false}));
  assert.equal(damage(state,{arm:true}),damage(state,{arm:false,explicit:.75}));
  assert.ok(damage(state,{spread:false})>damage(state,{spread:true}));
 }
});
test("spread damage is full when only one opponent remains",()=>{
 const b=three();forfeitFfa(b,"p3");assert.equal(foeTargets(b,"p1").length,1);
 const state=b.toJSON();
 const old=Battle.fromJSON(state),patched=armFfa(Battle.fromJSON(state));
 for(const board of [old,patched]){assert.ok(board.p1.choose("move 1"));assert.ok(board.p2.choose("move 1"));commitFfa(board);}
 assert.equal(actualHp(old)[0],actualHp(patched)[0],"no spread penalty when there is only one target");
 assert.ok(actualHp(patched)[0]>0);
});
