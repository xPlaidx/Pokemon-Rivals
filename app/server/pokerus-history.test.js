import assert from "node:assert/strict";
import {test} from "node:test";
import {afterBattlePokerus} from "../shared/pokerus.js";
import {pokerusHistory} from "../shared/pokerus-history.js";
import {readPokemonLegacy} from "../shared/trainer-legacy.js";
const at = 1760000000000;
const create = id => ({id,species:"Pidgey"});
test("actual infection and spread produce durable memories, including offline cure", () => {
  const p={party:["a","b","c","d"].map(create),teamIds:["a","b","c"]};
  let n=0;
  const rolls=[0,1,0,0];
  afterBattlePokerus(p,max=>(rolls[n++]||0)%max,at);
  for(const mon of p.party.slice(0,3)){
    assert.equal(pokerusHistory(mon,at).state,"active");
    assert.deepEqual(readPokemonLegacy(p,mon.id,at).memories.map(e=>[e.kind,e.date]),[["pokerus",at]]);
  }
  assert.equal(pokerusHistory(p.party[3],at),null);
  const copy=JSON.parse(JSON.stringify(p)),before=structuredClone(copy);
  for(const mon of copy.party.slice(0,3)){
    const cure=mon.pokerus.until;
    assert.equal(pokerusHistory(mon,cure).state,"cured");
    assert.deepEqual(readPokemonLegacy(copy,mon.id,cure).memories.map(e=>[e.kind,e.date]),[["pokerus-cured",cure],["pokerus",at]]);
  }
  assert.deepEqual(copy,before);
  copy.party[0].species="Pidgeotto";
  assert.equal(readPokemonLegacy({party:[copy.party[0]]},"a",at).memories[0].kind,"pokerus");
});
test("legacy dates are never fabricated or inferred from species-only history",()=>{
 const p={party:[{...create("a"),pokerus:true},create("b"),{...create("c"),pokerus:{since:"bad",until:"bad"}}],timeline:[{kind:"pokerus",species:"Pidgey",at}]};
 assert.equal(pokerusHistory(p.party[0],at).state,"past");
 for(const id of ["a","c"]) assert.deepEqual(readPokemonLegacy(p,id,at).memories.map(e=>[e.kind,e.date]),[["pokerus",null]]);
 assert.deepEqual(readPokemonLegacy(p,"b",at).memories,[]);
 assert.deepEqual(readPokemonLegacy(p,"missing",at).memories,[]);
});
test("already saved per-individual history is not duplicated",()=>{
 const mon={...create("a"),pokerus:{since:at,until:at+10}};
 const previouslySaved={id:"recorded",kind:"pokerus",monId:"a",date:at};
 const p={party:[mon],trainerLegacy:{memories:{a:[previouslySaved]}}};
 assert.deepEqual(readPokemonLegacy(p,"a",at+20).memories.map(e=>e.id),["pokerus-cured:a","recorded"]);
});
