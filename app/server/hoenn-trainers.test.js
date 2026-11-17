import test from 'node:test';
import assert from 'node:assert/strict';
import {gymLeadersOf,gymTrainersAt,leagueStepsOf,rivalStepsOf,partyFor,trainerStatus,trainerDef,displayName} from '../shared/trainers.js';
import {trainerItems} from '../shared/trainer-ai.js';
import {catalog} from '../shared/game-data.js';
test('Hoenn trainers have unique IDs, valid explicit moves and held items, and independent gates',()=>{
 const gyms=gymLeadersOf('hoenn');assert.equal(gyms.length,8);assert.equal(gyms.flatMap(g=>gymTrainersAt(g.id)).length,57);
 const all=[...gyms,...gyms.flatMap(g=>gymTrainersAt(g.id)),...rivalStepsOf('hoenn')];
 assert.equal(new Set(all.map(t=>t.id)).size,all.length);
 for(const t of all){assert.equal(trainerStatus({party:[],teamIds:[]},t.id).state,'locked');for(const m of partyFor({regionStarters:{hoenn:'Mudkip'}},t,false)){for(const move of m.moveIds||[])assert.ok(catalog.moves[move],move);}}
 assert.equal(leagueStepsOf('hoenn').length,5);assert.equal(leagueStepsOf('hoenn')[4].name,'Wallace');
 assert.equal(displayName(trainerDef('champion-hoenn'),{}),'Champion Wallace');
 assert.deepEqual(trainerItems(gyms[0]),['potion','potion']);
 assert.ok(partyFor({},gyms[0],false)[0].moveIds.includes('rocktomb'));
 const r=trainerDef('rival-hoenn-1');assert.equal(partyFor({regionStarters:{hoenn:'Mudkip'}},r,false)[0].species,'Treecko');
});
