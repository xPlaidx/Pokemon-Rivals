import test from 'node:test';
import assert from 'node:assert/strict';
import {discoverItem,ensureItems,PROJECTS} from '../shared/items.js';
import {EV_BERRIES} from '../shared/ev-berries.js';
import {setup} from './test-support/hoenn-journey.js';
import {GUEST_KEY} from '../src/guest.js';
const player=()=>{const p=JSON.parse(setup().store.getItem(GUEST_KEY)).player;ensureItems(p);p.oak={projects:{},bonuses:{},trades:{}};return p;};
test('all six EV berries appear in active and idle finds without research or extra RNG draws',()=>{
 for(const idle of [false,true])for(const [i,id] of Object.keys(EV_BERRIES).entries())for(const offset of [0,1]){
  const p=player(),before=p.items[id]||0,rolls=[0,13+i*2+offset],bounds=[];
  const found=discoverItem(p,n=>{bounds.push(n);return rolls.shift();},idle,null,4);
  assert.equal(found,id);assert.equal(p.items[id],before+1);assert.deepEqual(bounds,[idle?4:20,100]);assert.equal(rolls.length,0);
 }
});
test('find chance/budget guards and full berry-stack overflow retain existing rules',()=>{
 const p=player(),before=structuredClone(p);let calls=0;
 assert.equal(discoverItem(p,n=>{calls++;assert.equal(n,20);return 1;}),null);assert.equal(calls,1);assert.deepEqual(p,before);
 assert.equal(discoverItem(p,()=>0,false,()=>false),null);assert.deepEqual(p,before);
 p.items.pomegberry=999;p.money=0;let rolls=[0,13];assert.equal(discoverItem(p,()=>rolls.shift()),null);assert.equal(p.items.pomegberry,999);assert.equal(p.money,250);
});
test('berry finds preserve Ultra, Ability Pill and other original loot roll ranges',()=>{
 const p=player();p.oak.projects=Object.fromEntries(PROJECTS.map(g=>[g.id,g.cost]));p.oak.bonuses=Object.fromEntries(PROJECTS.map(g=>[g.id,true]));
 // No Ultra/project gating for this baseline: the original rare items remain at the same rolls.
 p.oak={projects:{},bonuses:{}};
 for(const [roll,id]of [[0,'potion'],[10,'potion'],[25,'escaperope'],[30,'superpotion'],[54,'oranberry'],[98,'leftovers'],[99,'rarecandy']]){
  const draws=[0,roll,0];assert.equal(discoverItem(p,()=>draws.shift()),id);
 }
 p.pokedex.caught=Array.from({length:386},(_,i)=>`dex-${i}`);p.oak.projects=Object.fromEntries(PROJECTS.map(g=>[g.id,g.cost]));p.oak.bonuses=Object.fromEntries(PROJECTS.map(g=>[g.id,true]));
 for(const [roll,id]of [[0,'ultra'],[13,'pomegberry'],[24,'tamatoberry'],[99,'abilitypill']]){
  const draws=[0,roll];assert.equal(discoverItem(p,()=>draws.shift()),id);
 }
});
test('Rare Candy finds have a separate fifty percent roll',()=>{
 for(const [coin,expected] of [[0,'rarecandy'],[1,'potion']]){
  const p=player(),draws=[0,99,coin];
  assert.equal(discoverItem(p,()=>draws.shift()),expected);
 }
});
