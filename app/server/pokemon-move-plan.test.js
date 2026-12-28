import test from "node:test";
import assert from "node:assert/strict";
import {moveDestinations,planPokemonMove,pokemonStorageLocation} from "../src/pokemon-move-plan.js";
import {applyParty,BOX_SIZE,ensureBoxStorage} from "../shared/storage.js";
const make=()=>({party:Array.from({length:9},(_,i)=>({id:"m"+i,species:"Pikachu"})),teamIds:["m0","m1","m2","m3","m4","m5"],boxSlots:["m6","m7","m8",...Array(717).fill(null)],boxNames:{1:"Training"}});
test("a full Party does not block named box destinations; transfer is atomic and preserves other slots",()=>{
 const p=make(),before=structuredClone(p);
 assert.equal(moveDestinations(p,"m6")[0].disabled,true);
 assert.throws(()=>planPokemonMove(p,"m6","party"),/available/);
 assert.throws(()=>planPokemonMove(p,"m6","0"),/available/);
 const boxed=planPokemonMove(p,"m6","1");
 assert.deepEqual(p,before);assert.deepEqual(boxed.ids,p.teamIds);assert.equal(boxed.boxSlots[BOX_SIZE],"m6");
 applyParty(p,boxed.ids,boxed.boxSlots);assert.equal(p.boxSlots[0],null);assert.equal(p.boxSlots[1],"m7");
 const out=planPokemonMove(p,"m0","1");applyParty(p,out.ids,out.boxSlots);assert.equal(p.boxSlots[BOX_SIZE+1],"m0");
 const intoParty=planPokemonMove(p,"m6","party");applyParty(p,intoParty.ids,intoParty.boxSlots);assert.ok(p.teamIds.includes("m6"));assert.equal(p.teamIds.length,6);
});
test("no party changes midbattle, no move to full/current box, no Day Care or idle reservation move, one lead retained",()=>{
 const p=make();
 assert.throws(()=>planPokemonMove(p,"m0","1",true),/available/);
 assert.equal(planPokemonMove(p,"m6","1",true).boxSlots[BOX_SIZE],"m6");
 p.daycare={pairs:[{a:"m6",b:"m7"}]};assert.throws(()=>planPokemonMove(p,"m6","1"),/available/);
 p.idleExpedition={team:[{id:"m8"}],away:["m8"]};assert.throws(()=>planPokemonMove(p,"m8","1"),/available/);
 p.daycare={pairs:[]};delete p.idleExpedition;
 p.teamIds=["m0"];ensureBoxStorage(p);assert.throws(()=>planPokemonMove(p,"m0","1"),/available/);
 const full=make();for(let i=0;i<24;i++){const id="new"+i;full.party.push({id,species:"Pikachu"});full.boxSlots[24+i]=id;}
 assert.throws(()=>planPokemonMove(full,"m6","1"),/available/);
});

test("full named boxes are omitted and storage location follows the real Pokémon",()=>{
  const p=make();
  for(let i=0;i<BOX_SIZE;i++){
    const id="occupied-"+i;
    p.party.push({id,species:"Pikachu"});
    p.boxSlots[BOX_SIZE+i]=id;
  }
  p.boxNames={0:"Competitive",1:"Full",2:"Training"};
  p.daycare={pairs:[{a:"occupied-0",b:"occupied-1"}]};
  assert.equal(moveDestinations(p,"m6").some(x=>x.value==="1"),false);
  assert.equal(moveDestinations(p,"m6").find(x=>x.value==="2").label,"Training");
  assert.equal(moveDestinations(p,"m6").find(x=>x.value==="0").disabled,true);
  assert.deepEqual(pokemonStorageLocation(p,"m6"),{kind:"box",label:"Competitive",box:0,slot:1});
  assert.deepEqual(pokemonStorageLocation(p,"m0"),{kind:"party",label:"Party"});
  assert.deepEqual(pokemonStorageLocation(p,"occupied-0"),{kind:"daycare",label:"Day Care"});
  assert.equal(pokemonStorageLocation(p,"unknown"),null);
  // The current box may itself be full, but its source label remains correct.
  assert.equal(moveDestinations(p,"occupied-2").some(x=>x.value==="1"),false);
  assert.equal(pokemonStorageLocation(p,"occupied-2").label,"Full");
  const moved=planPokemonMove(p,"m6","2");applyParty(p,moved.ids,moved.boxSlots);
  assert.equal(pokemonStorageLocation(p,"m6").label,"Training");
  assert.throws(()=>planPokemonMove(p,"occupied-0","2"),/available/);
  assert.equal(p.boxSlots[BOX_SIZE],"occupied-0");
});
