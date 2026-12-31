import test from "node:test";
import assert from "node:assert/strict";
import {battleRoomFixture} from "./test-support/battle-room-fixture.js";
import {battleChoiceError} from "../shared/battle-choice.js";
import {chooseWithItems} from "../shared/doubles-items.js";
import {Battle} from "@pkmn/sim";

import {switchSeed,startSwitchRoom} from "./test-support/friend-switch-fixture.js";

for(const format of ["singles","singles6","doubles","doubles6"])test(`${format}: honest trapping rejection; taunt-only switch succeeds and trapped turn can be retried`,{timeout:60000},async t=>{
  const fixture=await battleRoomFixture(fn=>t.after(fn),{seedPlayer:switchSeed}), {ok,call}=fixture;
  const {path,view}=await startSwitchRoom(fixture,format);
  const doubles=format.startsWith("doubles");
  const turn=async (a,b)=>{await ok(path,{choice:doubles?a+", move 1":a},0);await ok(path,{choice:doubles?b+", move 1":b},1);};
  const own=await view(0),enemy=await view(1);
  assert.ok(own.request.active[0].moves.some(m=>m.id==="psychic"));
  assert.equal(enemy.request.active[0].moves[0].id,"taunt");
  assert.equal(enemy.request.active[0].moves[1].id,"meanlook");
  // Taunt landed; the active Pokémon can still switch to a healthy reserve.
  await turn("move 1"+(doubles?" 1":""),"move 1"+(doubles?" 1":""));
  const beforeSwitch=await view(0);
  const benchSlot=beforeSwitch.request.side.pokemon.findIndex(m=>!m.active&&!m.condition.includes("fnt"))+1;
  assert.ok(benchSlot>0);
  await turn("switch "+benchSlot,"move 2"+(doubles?" 1":""));
  const trapped=await view(0);
  assert.notEqual(trapped.self.species,own.self.species);
  const currentBench=trapped.request.side.pokemon.findIndex(m=>!m.active&&!m.condition.includes("fnt"))+1;
  assert.ok(currentBench>0);
  const failure=await call(path,{choice:"switch "+currentBench+(doubles?", move 1":"")},0);
  assert.equal(failure.status,400);
  assert.match(JSON.stringify(failure.data),/trapped.*Choose a move/);
  const after=await view(0);
  assert.equal(after.turn,trapped.turn);
  assert.equal(after.self.hp,trapped.self.hp);
  assert.equal(after.waiting,false);
  // A healthy reserve was rejected because of the lock, not its health.
  assert.equal(after.request.side.pokemon[currentBench-1].condition,trapped.request.side.pokemon[currentBench-1].condition);
  // Select Fight in the same turn without losing the choice.
  await turn(doubles?"move 1":"move 1",doubles?"move 3 1":"move 3");
  assert.equal((await view(0)).turn,trapped.turn+1);
});

test("mixed double battle choice names actual action that was rejected; no hidden ability or move inference",()=>{
  const b={p1:{choice:{error:"Can't switch: The active Pokémon is trapped"}}};
  assert.match(battleChoiceError(b,"p1","move 1, switch 4"),/trapped/);
  b.p1.choice.error="Can't move: move is disabled";
  assert.doesNotMatch(battleChoiceError(b,"p1","switch 4, move 1"),/trapped/);
  b.p1.choice.error="";
  assert.doesNotMatch(battleChoiceError(b,"p1","switch 4, move 1"),/healthy teammate/);
});
test("item placeholder attempts preserve actual trapped switch failure without retaining action",()=>{
  const b=new Battle({formatid:"gen4doublescustomgame",seed:[1,2,3,4]});
  try{
    const mons=species=>species.map(s=>({species:s,level:50,moves:["protect"],ability:"Pressure"}));
    b.setPlayer("p1",{team:mons(["Exeggutor","Pikachu","Tyranitar","Eevee"])});
    b.setPlayer("p2",{team:mons(["Umbreon","Gliscor","Rattata","Ditto"])});
    b.p1.active[1].addVolatile("trapped",b.p2.active[0],b.dex.moves.get("meanlook"));
    b.p1.active[1].trapped=true;
    b.makeRequest("move");
    assert.equal(chooseWithItems(b,"p1","pass, switch 3",[{slot:0,item:"potion",id:"test"}]),false);
    assert.match(battleChoiceError(b,"p1","item potion test, switch 3"),/trapped/);
    assert.equal(b.p1.choice.actions.length,0);
    assert.ok(b.p1.choose("move 1, move 1"));
  }finally{b.destroy();}
});
test("forced replacement errors never recommend Fight or claim trapping",()=>{
  const b={p1:{activeRequest:{forceSwitch:[true,false]},choice:{error:"Can't switch: The active Pokémon is trapped"}}};
  assert.equal(battleChoiceError(b,"p1","switch 3, pass"),"Choose an available replacement Pokémon.");
  b.p1.choice.error="Can't move: You need a switch response";
  assert.equal(battleChoiceError(b,"p1","move 1, pass"),"Choose an available replacement Pokémon.");
  b.p1.choice.error="Can't switch: You can't switch to a fainted Pokémon";
  assert.match(battleChoiceError(b,"p1","switch 3, pass"),/has fainted/);
});
