import test from 'node:test';
import assert from 'node:assert/strict';
import { offspringSpecies, rewardEggSpecies, specialEggSpecies, idleEggRoll } from '../shared/eggs.js';
import { areasOf } from '../shared/expeditions.js';
const pairs = [['Electabuzz',null,'Elekid'],['Magmar',null,'Magby'],['Jigglypuff',null,'Igglybuff'],['Sudowoodo','rockincense','Bonsly'],['Mr. Mime','oddincense','Mime Jr.'],['Chansey','luckincense','Happiny']];
test('six babies are bred from catchable adults and are absent from random and special pools',()=>{
 const p={name:'test',regionsOpen:['johto','hoenn','sinnoh'],party:[],pokedex:{caught:[]}};
 const targets=new Set(pairs.map(x=>x[2]));
 for(const [parent,item,baby] of pairs){
  assert.ok(['kanto','johto','hoenn','sinnoh'].some(r=>areasOf(r).some(a=>a.tables.some(t=>t.slots.some(s=>s.species===parent)))),parent);
  assert.equal(offspringSpecies({id:'a',species:parent,heldItem:item},{id:'b',species:'Ditto'}),baby);
 }
 for(const tier of ['common','uncommon','rare','legendary'])assert.ok(rewardEggSpecies(p,tier).every(n=>!targets.has(n)));
 assert.ok(specialEggSpecies(p).every(n=>!targets.has(n)));
 for(let i=0;i<500;i++){const egg=idleEggRoll(p,'route-3',32,`test-${i}`,1);if(egg)assert.ok(!targets.has(egg.species),egg.species);}
});
