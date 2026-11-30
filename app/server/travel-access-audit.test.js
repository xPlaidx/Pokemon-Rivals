import test from 'node:test';
import assert from 'node:assert/strict';
import { areaFor, areasOf, tablesFor, SPLIT_TABLE_BADGES } from '../shared/expeditions.js';
import { regionBadges } from '../shared/region-progress.js';
import { areaUnlocked } from '../shared/trainer-progress.js';
import { trainerStatus } from '../shared/trainers.js';
import { journeyChapters, chapterShouldOpen } from '../shared/location-journey.js';
const player = badges => ({badges, regionsOpen:['johto','hoenn','sinnoh'], trainer:{xp:0}});
test('Diglett’s Cave and Vermilion side routes are available and visible before the gym',()=>{
 const p=player(['boulder']);
 for(const id of ['route-5','route-6','vermilion-city','ss-anne','route-11','digletts-cave']) assert.ok(areaUnlocked(p,id),id);
 assert.equal(areaUnlocked(p,'vermilion-gym'),false);
 const chapter=journeyChapters(areasOf('kanto'),'kanto').find(c=>c.areas.some(a=>a.id==='digletts-cave'));
 assert.ok(chapterShouldOpen(chapter,1,a=>areaUnlocked(p,a),()=>false));
});
test('Route 204 south is open before Coal, while northern encounters and trainers need it',()=>{
 const before=player([]),after=player(['coal']),route=areaFor('sinnoh-route-204');
 assert.ok(areaUnlocked(before,route));
 const maps=p=>new Set(tablesFor(route.id,'land',undefined,p).map(t=>t.map));
 assert.deepEqual([...maps(before)],['MAP_SINNOH_ROUTE_204_SOUTH']);
 assert.ok(maps(after).has('MAP_SINNOH_ROUTE_204_NORTH'));
 for(const id of ['sinnoh-bug_catcher_brandon','sinnoh-aroma_lady_taylor','sinnoh-twins_liv_and_liz']) assert.equal(trainerStatus(before,id).state,'locked',id);
 assert.notEqual(trainerStatus(after,'sinnoh-bug_catcher_brandon').state,'locked');
});
test('representative field move gates require their actual regional badges',()=>{
 assert.equal(areaUnlocked(player(['stone','knuckle']),'hoenn-fiery-path'),false);
 assert.equal(areaUnlocked(player(['stone','dynamo']),'hoenn-fiery-path'),true);
 assert.equal(areaUnlocked(player(['boulder','cascade']),'route-19'),false);
 assert.equal(areaUnlocked(player(['boulder','cascade','soul']),'route-19'),true);
});
test('Oreburgh Gate B1F is behind Rock Smash rocks: the ground floor is open, the basement needs Coal',()=>{
 const before=player([]),after=player(['coal']),gate=areaFor('sinnoh-oreburgh-gate');
 assert.ok(areaUnlocked(before,gate));
 const maps=(p,m)=>new Set(tablesFor(gate.id,m,undefined,p).map(t=>t.map));
 for(const m of ['land','surf','old-rod'])for(const map of maps(before,m))assert.equal(map,'MAP_SINNOH_OREBURGH_GATE_1F',m);
 assert.ok(maps(before,'land').has('MAP_SINNOH_OREBURGH_GATE_1F'));
 assert.ok(maps(after,'land').has('MAP_SINNOH_OREBURGH_GATE_B1F'));
 assert.equal(trainerStatus(player([]),'sinnoh-picnicker_diana').state==='locked',false);
});
test('Route 211 West opens with the Mt. Coronet floor it leads to; the Celestic Town side and its trainers wait for five badges',()=>{
 const ids=['coal','forest','relic','cobble','fen'],route=areaFor('sinnoh-route-211'),mtCoronet=areaFor('sinnoh-mt-coronet');
 assert.equal(route.badges,mtCoronet.badges);
 assert.equal(areaUnlocked(player(['coal']),route),false);
 const two=player(ids.slice(0,2)),five=player(ids);
 assert.ok(areaUnlocked(two,route));
 const maps=p=>new Set(tablesFor(route.id,'land',undefined,p).map(t=>t.map));
 assert.deepEqual([...maps(two)],['MAP_SINNOH_ROUTE_211_WEST']);
 assert.deepEqual([...maps(five)].sort(),['MAP_SINNOH_ROUTE_211_EAST','MAP_SINNOH_ROUTE_211_WEST']);
 for(const id of ['sinnoh-bird_keeper_katherine','sinnoh-ninja_boy_nick','sinnoh-black_belt_sean','sinnoh-ruin_maniac_harry']){
  assert.equal(trainerStatus(two,id).state,'locked',id);assert.notEqual(trainerStatus(five,id).state,'locked',id);
 }
 for(const id of ['sinnoh-bird_keeper_alexandra','sinnoh-hiker_louis','sinnoh-ninja_boy_zach'])assert.notEqual(trainerStatus(two,id).state,'locked',id);
});
test('every split Sinnoh place names real tables and real regional badges',()=>{
 for(const [id,split] of Object.entries(SPLIT_TABLE_BADGES)){
  const maps=new Set(areaFor(id).tables.map(t=>t.map));
  for(const [map,badges] of Object.entries(split)){
   assert.ok(maps.has(map),map);
   for(const b of badges)assert.ok(regionBadges('sinnoh').some(x=>x.id===b),b);
   assert.ok(areaFor(id).tables.filter(t=>t.map===map).every(t=>t.requiredBadges.length));
  }
  assert.ok(areaFor(id).tables.some(t=>!t.requiredBadges?.length),`${id} keeps an open half`);
 }
});
