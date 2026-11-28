import test from 'node:test';
import assert from 'node:assert/strict';
import { areaFor, areasOf, tablesFor } from '../shared/expeditions.js';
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
