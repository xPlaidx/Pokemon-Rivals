import test from 'node:test';
import assert from 'node:assert/strict';
import {readEncounterMethods,writeEncounterMethods,selectedEncounterMethod} from '../src/encounter-method.js';
test('last encounter method survives remount/reload and stays independent per location',()=>{
 const values=new Map(),storage={getItem:k=>values.get(k),setItem:(k,v)=>values.set(k,v)};
 writeEncounterMethods(storage,{'route-12':'good-rod','route-13':'surf'});
 const restored=readEncounterMethods(storage);
 assert.equal(selectedEncounterMethod(restored,'route-12',['land','old-rod','good-rod']),'good-rod');
 assert.equal(selectedEncounterMethod(restored,'route-13',['land','surf']),'surf');
 assert.equal(selectedEncounterMethod(restored,'route-14',['land','surf']),'land');
});
test('unavailable remembered methods fall back safely without forgetting the choice',()=>{
 const saved={lake:'good-rod'};
 assert.equal(selectedEncounterMethod(saved,'lake',['land','old-rod']),'land');
 assert.equal(selectedEncounterMethod(saved,'lake',[]),undefined);
 assert.equal(selectedEncounterMethod(saved,'lake',['land','good-rod']),'good-rod');
});
test('invalid or blocked storage does not prevent choosing an encounter method',()=>{
 for(const value of ['null','[]','broken','42'])assert.deepEqual(readEncounterMethods({getItem:()=>value}),{});
 const blocked={getItem:()=>{throw Error('blocked')},setItem:()=>{throw Error('blocked')}};
 assert.deepEqual(readEncounterMethods(blocked),{});assert.doesNotThrow(()=>writeEncounterMethods(blocked,{lake:'surf'}));
});
