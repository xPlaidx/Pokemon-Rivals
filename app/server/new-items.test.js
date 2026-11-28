import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ITEMS, battleUsable } from '../shared/items.js';
import { MART } from '../shared/mart-data.js';
import { TOWER_SHOP, buyTowerItem } from '../shared/battle-tower.js';
import { itemAvailable } from '../shared/region-content.js';
import { ballMultiplier, isBallId } from '../shared/balls.js';
import { catchChance } from '../shared/economy.js';
import { awardEVs } from '../shared/individuals.js';
import { Dex } from '@pkmn/sim';

test('new items have functional simulator data and acquisition routes', () => {
  for (const id of ['machobrace','silkscarf','cheriberry','liechiberry','ganlonberry','salacberry','petayaberry','apicotberry','lansatberry','starfberry','enigmaberry']) {
    assert.ok(ITEMS[id], id); assert.ok(Dex.mod('gen4').items.get(ITEMS[id].name).exists, id);
    assert.ok(id === 'silkscarf' ? MART[id] : TOWER_SHOP[id], id);
  }
  for (const id of ['xaccuracy','xspdef']) { assert.ok(MART[id]); assert.ok(battleUsable(id)); }
  const p={simulated:true, tower:{bp:100,run:null},items:{}}; buyTowerItem(p,'machobrace'); assert.equal(p.items.machobrace,1); assert.equal(p.tower.bp,84);
});
test('Macho Brace and Pokérus multiply EV yields together', () => {
  const p={party:[{id:'a',heldItem:'machobrace',pokerus:true,evs:{}}]}; awardEVs(p,'Pidgey',['a']); assert.equal(p.party[0].evs.spe,4);
});
test('Apricorn Ball bonuses follow their conditions and are gated to Johto', () => {
  for(const id of ['fastball','friendball','heavyball','levelball','loveball','lureball','moonball']) { assert.ok(isBallId(id)); assert.ok(ITEMS[id]); assert.ok(MART[id]); assert.equal(itemAvailable({},id),false); assert.equal(itemAvailable({regionsOpen:['johto']},id),true); }
  assert.equal(ballMultiplier('fastball',{species:'Electrode'}),40); assert.equal(ballMultiplier('fastball',{species:'Pikachu'}),10);
  assert.equal(ballMultiplier('levelball',{level:10,leadLevel:40}),80); assert.equal(ballMultiplier('levelball',{level:10,leadLevel:10}),10);
  assert.equal(ballMultiplier('lureball',{method:'good-rod'}),30); assert.equal(ballMultiplier('lureball',{method:'surf'}),10);
  assert.equal(ballMultiplier('loveball',{species:'Pikachu',leadSpecies:'Pikachu',leadGender:'M',wildGender:'F'}),80); assert.equal(ballMultiplier('loveball',{species:'Pikachu',leadSpecies:'Pikachu',leadGender:'M',wildGender:'M'}),10);
  assert.equal(ballMultiplier('moonball',{species:'Clefairy'}),40); assert.equal(ballMultiplier('moonball',{species:'Pikachu'}),10);
  const wild={hp:20,maxhp:20}; assert.ok(catchChance('Snorlax',wild,'heavyball') > catchChance('Snorlax',wild,'basic')); assert.ok(catchChance('Pikachu',wild,'heavyball') < catchChance('Pikachu',wild,'basic'));
});
