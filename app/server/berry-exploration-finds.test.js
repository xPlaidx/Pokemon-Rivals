import test from 'node:test';
import assert from 'node:assert/strict';
import {discoverItem,ensureItems,PROJECTS} from '../shared/items.js';
import {EV_BERRIES} from '../shared/ev-berries.js';
import {setup} from './test-support/hoenn-journey.js';
import {GUEST_KEY} from '../src/guest.js';
const player=()=>{const p=JSON.parse(setup().store.getItem(GUEST_KEY)).player;ensureItems(p);p.oak={projects:{},bonuses:{},trades:{}};return p;};
test('each EV berry takes exactly one of 100 active and idle item rolls without extra draws',()=>{
 for (const idle of [false,true]) {
  const p = player(), counts = Object.create(null);
  for (let roll = 0; roll < 100; roll++) {
   const rolls = roll === 99 ? [0, roll, 0] : [0, roll], bounds=[];
   const found=discoverItem(p,n=>{bounds.push(n);return rolls.shift();},idle,null,4);
   counts[found]=(counts[found]||0)+1;
   assert.deepEqual(bounds,roll === 99 ? [idle?4:20,100,2] : [idle?4:20,100]);
   assert.equal(rolls.length,0);
  }
  for (const id of Object.keys(EV_BERRIES)) assert.equal(counts[id],1,id);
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
 for(const [roll,id]of [[0,'ultra'],[13,'pomegberry'],[23,'tamatoberry'],[24,'potion'],[99,'abilitypill']]){
  const draws=[0,roll];assert.equal(discoverItem(p,()=>draws.shift()),id);
 }
});
test('Rare Candy finds have a separate fifty percent roll',()=>{
 for(const [coin,expected] of [[0,'rarecandy'],[1,'potion']]){
  const p=player(),draws=[0,99,coin];
  assert.equal(discoverItem(p,()=>draws.shift()),expected);
 }
});
