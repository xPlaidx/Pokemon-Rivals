import test from 'node:test';
import assert from 'node:assert/strict';
import { MART_CATEGORIES, MART_SORTS, martCategoryMatches, martUnownedItems, sortMartRows } from '../shared/mart-browse.js';
import { readMartPreferences, writeMartPreferences } from '../src/mart-preferences.js';
import { setup } from './test-support/hoenn-journey.js';
import { GUEST_KEY } from '../src/guest.js';
import { useGrowthItem, equipItem } from '../shared/items.js';
import { healOutsideBattle } from '../shared/condition.js';
import { spendBall } from '../shared/balls.js';
import { buyItem, sellItem, teachTM } from '../shared/mart.js';
import { Dex } from '@pkmn/sim';

test('shop categories separate cures from healing while retaining hybrid medicines in both',()=>{
 assert.deepEqual(MART_CATEGORIES.map(x=>x[1]),['All Items','Not Owned','New','Heals','Status','TM','Vitamins','Balls','Evolution','Held','Berries']);
 assert.deepEqual(MART_SORTS.map(x=>x[1]),['Alphabetical','Type','Price high','Price low','Most used']);
 for(const [id,category] of [['potion','heals'],['ether','heals'],['revive','heals'],['antidote','status'],['fullrestore','heals'],['fullrestore','status'],['basic','balls'],['tm01','tm'],['protein','vitamins'],['fire_stone','evolution'],['charcoal','held']]) assert.ok(martCategoryMatches(id,category),`${id}: ${category}`);
 assert.equal(martCategoryMatches('antidote','heals'),false);
 assert.equal(martCategoryMatches('potion','status'),false);
});
test('every sort is deterministic and leaves inventory intact; All pins tickets first',()=>{
 const rows=[{id:'basic',name:'Poké Ball',price:200},{id:'potion',name:'Potion',price:300},{id:'antidote',name:'Antidote',price:100},{id:'ticket',name:'Expedition Ticket',price:500}],before=structuredClone(rows);
 assert.deepEqual(sortMartRows(rows,'type').map(x=>x.id),['basic','ticket','antidote','potion']);
 assert.deepEqual(sortMartRows(rows,'alphabetical').map(x=>x.id),['antidote','ticket','basic','potion']);
 assert.deepEqual(sortMartRows(rows,'price-high').map(x=>x.id),['ticket','potion','basic','antidote']);
 assert.deepEqual(sortMartRows(rows,'price-low').map(x=>x.id),['antidote','basic','potion','ticket']);
 assert.deepEqual(sortMartRows(rows,'most-used',{potion:7,basic:20}).map(x=>x.id),['basic','potion','antidote','ticket']);
 assert.equal(sortMartRows(rows,'most-used',{basic:20},true)[0].id,'ticket');
 assert.deepEqual(rows,before);
});
test('category and sort persist per trainer and recover safely from malformed settings',()=>{
 const values=new Map(),storage={getItem:k=>values.get(k),setItem:(k,v)=>values.set(k,v)};
 const a={name:'A',guest:true},b={name:'B',guest:true};
 writeMartPreferences(a,{category:'status',sort:'price-high'},storage);
 assert.deepEqual(readMartPreferences(a,'all',storage),{category:'status',sort:'price-high'});
 assert.deepEqual(readMartPreferences(b,'tms',storage),{category:'tm',sort:'alphabetical'});
 for(const key of values.keys())values.set(key,'bad-json');
 assert.deepEqual(readMartPreferences(a,'all',storage),{category:'all',sort:'alphabetical'});
});
test('All places the Center Voucher immediately after Expedition Tickets for every sort',()=>{
 const rows=[{id:'potion',name:'Potion',price:300},{id:'centervoucher',name:'Pokémon Center Voucher',price:100},{id:'ticket',name:'Expedition Ticket',price:500}];
 for(const [sort] of MART_SORTS) assert.deepEqual(sortMartRows(rows,sort,{},true).slice(0,2).map(x=>x.id),['ticket','centervoucher']);
});
test('use history counts successful medicine, candy quantities, balls, held items and TMs, but not purchases, sales or failed uses',()=>{
 const {store}=setup(),p=JSON.parse(store.getItem(GUEST_KEY)).player;
 p.party.forEach(c=>{c.level=50;c.xp=0;});p.items={potion:3,rarecandy:5,charcoal:1,tm01:1};p.balls=2;
 useGrowthItem(p,'qa-0','rarecandy',2);assert.equal(p.itemUsage.rarecandy,2);
 equipItem(p,'qa-0','charcoal');equipItem(p,'qa-0','charcoal');assert.equal(p.itemUsage.charcoal,1);
 spendBall(p,'basic');assert.equal(p.itemUsage.basic,1);
 const now=Date.now();p.party[0].cond={hp:1,maxhp:200,pp:{},at:now};
 healOutsideBattle(p,{id:'qa-0',item:'potion'},Dex.mod('gen4'),now);assert.equal(p.itemUsage.potion,1);
 const usage=structuredClone(p.itemUsage);
 assert.throws(()=>healOutsideBattle(p,{id:'missing',item:'potion'},Dex.mod('gen4'),now));assert.deepEqual(p.itemUsage,usage);
 buyItem(p,'potion',1);sellItem(p,'potion',1);assert.deepEqual(p.itemUsage,usage);
 p.party[0].moveIds=['tackle'];teachTM(p,'qa-0','tm01');assert.equal(p.itemUsage.tm01,1);
});

test('Not Owned excludes stock, permanent TM unlocks, held items and reserved supplies', () => {
 const rows = [
   {id:'potion', owned:1}, {id:'tm17', owned:1}, {id:'tm51', owned:0},
   {id:'oranberry', owned:0}, {id:'ultra', owned:0}, {id:'ticket', owned:0}, {id:'antidote', owned:0}
 ];
 const p = {party:[{heldItem:'oranberry'}], idleExpedition:{ultra:2}};
 assert.deepEqual(martUnownedItems(rows,p).map(row=>row.id), ['tm51','ticket','antidote']);
 assert.deepEqual(martUnownedItems(rows,{...p,simulated:true}).map(row=>row.id), ['tm51','antidote']);
});
