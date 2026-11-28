import test from 'node:test';
import assert from 'node:assert/strict';
import { experienceNeeded, gainExperience, manageMoves, levelUpEvolution } from '../shared/pokemon-growth.js';
import { useGrowthItem } from '../shared/items.js';
const trainer = c => ({ party:[c], teamIds:[c.id], items:{rarecandy:2}, regionsOpen:[], trainerBattles:{rival:{done:['champion']}} });
const mon = extra => ({id:'lick',species:'Lickitung',level:35,xp:0,growthVersion:1,moveIds:['rollout','wrap','supersonic','stomp'],...extra});

test('Lickitung knowing Rollout evolves on level-up even before Sinnoh opens',()=>{
 const c=mon(),p=trainer(c);gainExperience(p,c,experienceNeeded(c));
 assert.equal(c.species,'Lickilicky');assert.equal(c.level,36);assert.ok(p.pokedex.caught.includes('lickilicky'));
});
test('Rare Candy evolves only when Rollout is known and no Everstone is held',()=>{
 for(const [extra,expected] of [[{},'Lickilicky'],[{moveIds:['wrap']},'Lickitung'],[{heldItem:'everstone'},'Lickitung']]){
  const c=mon(extra),p=trainer(c);useGrowthItem(p,c.id,'rarecandy');assert.equal(c.species,expected);
 }
});
test('a level-up Rollout replacement finishes the deferred evolution, but relearning alone does not',()=>{
 const c=mon({level:32,moveIds:['wrap','supersonic','stomp','disable']}),p=trainer(c);
 gainExperience(p,c,experienceNeeded(c));assert.equal(c.species,'Lickitung');assert.ok(c.pendingMoves.includes('rollout'));
 manageMoves(p,{id:c.id,move:'rollout',replace:'wrap'});assert.equal(c.species,'Lickilicky');
 const other=mon({moveIds:['wrap','supersonic','stomp','disable'],learnedMoveIds:['rollout']}),q=trainer(other);
 manageMoves(q,{id:other.id,move:'rollout',replace:'wrap'});assert.equal(other.species,'Lickitung');
 gainExperience(q,other,experienceNeeded(other));assert.equal(other.species,'Lickilicky');
});
test('older saves without explicit move lists use the Pokémon’s actual level-up moves',()=>{
 const c=mon({level:35});delete c.moveIds;assert.equal(levelUpEvolution(c,12,trainer(c))?.target,'Lickilicky');
});

test('the displayed condition names Rollout and the required level-up',async()=>{
 const {speciesData,evolutionCondition}=await import('../shared/game-data.js');
 const e=speciesData('Lickitung').evolutions.find(e=>e.target==='Lickilicky');
 assert.equal(evolutionCondition(e),'Level up while knowing Rollout');
});
test('battle experience awards evolve and register Lickitung',async()=>{
 const {awardBattleXp}=await import('../shared/wild-result.js');
 const c=mon({xp:200}),p=trainer(c);awardBattleXp(p,{species:'Blissey',level:100},[c.id]);
 assert.equal(c.species,'Lickilicky');assert.ok(p.evolutionEvents.some(e=>e.to==='Lickilicky'));
});
test('Guest saves retain the evolved Pokémon and its evolution notice after reloading',async()=>{
 const {createGuestClient,GUEST_KEY}=await import('../src/guest.js');
 const data=new Map(),store={getItem:k=>data.get(k)||null,setItem:(k,v)=>data.set(k,v)};
 const client=createGuestClient(store);client.start('Bulbasaur');const save=JSON.parse(store.getItem(GUEST_KEY));
 const c=mon();save.player.party=[c];save.player.teamIds=[c.id];save.player.items.rarecandy=2;
 save.player.trainerBattles={rival:{done:['champion']}};save.player.regionsOpen=[];
 store.setItem(GUEST_KEY,JSON.stringify(save));
 const updated=client.api('items/candy',{id:c.id,item:'rarecandy',quantity:1});
 assert.equal(updated.party[0].species,'Lickilicky');
 const loaded=createGuestClient(store).api('me');assert.equal(loaded.party[0].species,'Lickilicky');
 assert.ok(loaded.evolutionEvents.some(e=>e.to==='Lickilicky'));
});

test('idle expedition growth evolves conscious Lickitung and records the encounter',async()=>{
 const {idleGrowth}=await import('../shared/idle.js');const {Dex}=await import('@pkmn/sim');
 const c=mon({ivs:{hp:10,atk:10,def:10,spa:10,spd:10,spe:10},evs:{hp:0,atk:0,def:0,spa:0,spd:0,spe:0},nature:'Hardy',ability:'Own Tempo'});
 const condition={hp:10,maxhp:90},events=[];idleGrowth(c,experienceNeeded(c),condition,Dex.mod('gen4'),events,3);
 assert.equal(c.species,'Lickilicky');assert.equal(events[0].encounter,3);assert.equal(condition.hp,condition.maxhp);
});
