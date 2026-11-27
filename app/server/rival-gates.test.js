import test from 'node:test';
import assert from 'node:assert/strict';
import { requiredRivalForGym, requiredRivalForLeague, trainerList, trainerStatus } from '../shared/trainers.js';
const p = (region, badges = [], done = []) => ({ currentRegion:region, regionsOpen:['johto','hoenn','sinnoh'], badges, trainerBattles:{rival:{done},trainers:{}}, party:[], teamIds:[], pokedex:{caught:[]} });
test('gym milestones find the first unfinished required rival and preserve existing progression', () => {
  const k=p('kanto',['boulder','cascade']);
  assert.equal(requiredRivalForGym(k,'vermilion-gym')?.id,'rival-1');
  k.trainerBattles.rival.done=['rival-1'];
  assert.equal(requiredRivalForGym(k,'vermilion-gym')?.id,'rival-2');
  k.trainerBattles.rival.done=['rival-1','rival-2'];
  assert.equal(requiredRivalForGym(k,'vermilion-gym')?.id,'rival-3');
  assert.equal(requiredRivalForGym(p('kanto',['boulder','cascade','thunder']),'vermilion-gym'),null);
  assert.equal(requiredRivalForGym(p('hoenn'),'rustboro-gym')?.id,'rival-hoenn-1');
  assert.equal(requiredRivalForGym(p('johto'),'violet-gym')?.id,'rival-johto-1');
  assert.equal(requiredRivalForGym(p('sinnoh'),'oreburgh-gym')?.id,'rival-sinnoh-1');
  assert.equal(requiredRivalForGym({...k,simulated:true},'vermilion-gym'),null);
});
test('rival battles block the Gym and League in order and point to the next location', () => {
  const k=p('kanto',['boulder','cascade']);
  assert.ok(trainerList(k,'route-22').some(t=>t.id==='rival-1'));
  assert.equal(trainerStatus(k,'rival-3').reason,'Win the earlier battles first.');
  assert.equal(requiredRivalForLeague(k,'kanto')?.id,'rival-1');
  assert.equal(requiredRivalForGym(k,'vermilion-gym')?.area,'route-22');
  k.trainerBattles.rival.done=['rival-1','rival-2','rival-3','rival-4','rival-5'];
  assert.equal(requiredRivalForLeague(k,'kanto'),null);
});
