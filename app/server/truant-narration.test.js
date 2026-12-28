import test from "node:test";
import assert from "node:assert/strict";
import {Battle,Dex} from "@pkmn/sim";
import online from "pokemon-showdown";
import {applyTruantRechargeFix} from "../shared/truant-recharge.js";
import {battleEvents} from "../shared/battle.js";
for(const [label,Engine,dex] of [["local",Battle,Dex],["server",online.Battle,online.Dex]])test(`${label}: Truant gets exactly one public cue on loafing turn and no phantom cue after replacement`,()=>{
 applyTruantRechargeFix(dex);
 const b=new Engine({formatid:"gen4customgame",seed:[1,2,3,4]});
 try{
  b.setPlayer("p1",{name:"A",team:[{species:"Slaking",name:"Slay",ability:"Truant",moves:["slackoff"]},{species:"Magikarp",moves:["splash"]}]});
  b.setPlayer("p2",{name:"B",team:[{species:"Shuckle",moves:["splash"]}]});
  const turn=choice=>{assert.ok(b.choose("p1",choice));assert.ok(b.choose("p2","move 1"));};
  turn("move 1");turn("switch 2");turn("switch 2");turn("move 1");turn("move 1");turn("move 1");
  const lines=s=>battleEvents(b,s).filter(e=>e.text?.includes("loafing")).map(e=>e.text);
  assert.deepEqual(lines("p1"),["SLAY is loafing around!"]);
  assert.deepEqual(lines("p2"),["Foe SLAY is loafing around!"]);
  assert.equal(battleEvents(b,"p1").filter(e=>e.move==="Slack Off").length,3);
 }finally{b.destroy();}
});
