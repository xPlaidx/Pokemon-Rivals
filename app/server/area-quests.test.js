import test from 'node:test';
import assert from 'node:assert/strict';
import { ensureAreaQuests, recordAreaCatch, recordAreaIdle, areaQuestsAt, FISHING_QUEST, EEVEE_QUEST, OLD_ROD_QUEST, SUPER_ROD_QUEST, rodEarned } from '../shared/area-quests.js';
import { claimAreaQuest } from '../shared/area-quest-rewards.js';
import { ensureTrainer, approachBlock, trainerThreshold } from '../shared/trainer-progress.js';
import { setup } from './test-support/hoenn-journey.js';
import { GUEST_KEY, createGuestClient } from '../src/guest.js';
import { startIdle, settleIdle, idleView, IDLE_DURATION, IDLE_INTERVAL, IDLE_ENCOUNTERS } from '../shared/idle.js';
import { discoverItem } from '../shared/items.js';
import { Battle, Dex } from '@pkmn/sim';
const engine={Battle,dex:Dex.mod('gen4')};
const player=()=>{const p=JSON.parse(setup().store.getItem(GUEST_KEY)).player;p.currentRegion='kanto';p.areaQuests.legacyGoodRod=false;p.areaQuests.legacyRods=['old-rod'];return p};
const caught=(p,i,extra={})=>recordAreaCatch(p,{id:`catch-${i}`,species:'Magikarp',area:'vermilion-city',method:'old-rod',...extra});

test('fisherman counts only unique actual Magikarp catches with the Old Rod in Vermilion',()=>{
 const p=player();ensureAreaQuests(p);
 for(const extra of [{species:'Goldeen'},{area:'route-1'},{method:'good-rod'},{id:null}])caught(p,0,extra);
 assert.equal(p.areaQuests.catches.length,0);
 caught(p,1);caught(p,1);assert.equal(p.areaQuests.catches.length,1);
 for(let i=2;i<=15;i++)caught(p,i);
 assert.equal(p.areaQuests.catches.length,10);assert.equal(areaQuestsAt(p,'vermilion-city')[0].ready,true);
 const party=structuredClone(p.party),ids=[...p.teamIds],money=p.money,tickets=p.tickets;
 const reward=claimAreaQuest(p,FISHING_QUEST,()=>{throw Error('No Pokémon reward expected')},123);
 assert.equal(reward.pokemon,null);assert.equal(approachBlock(p,'good-rod'),null);
 assert.deepEqual(p.party,party);assert.deepEqual(p.teamIds,ids);assert.equal(p.money,money);assert.equal(p.tickets,tickets);
 const saved=JSON.stringify(p);assert.throws(()=>claimAreaQuest(p,FISHING_QUEST),/already/);assert.equal(JSON.stringify(p),saved);
});
test('invalid area-quest claims cannot fabricate progress or mutate saves',()=>{
 for(const change of [{},{encounter:{}},{gymRun:{active:true}},{leagueRun:{active:true}},{badges:[]}]){
  const p=Object.assign(player(),change),before=JSON.stringify(p);
  for(const id of [FISHING_QUEST,EEVEE_QUEST,'forged'])assert.throws(()=>claimAreaQuest(p,id,()=>({id:'fake'})));
  assert.equal(JSON.stringify(p),before);
 }
});
test('Eevee checks all four starting types, full time and correct area; dual types cover requirements',()=>{
 const p=player(),session={id:'typed-trip',region:'celadon-city',team:[{species:'Pidgey'},{species:'Squirtle'},{species:'Pikachu'},{species:'Charmander'}]};
 ensureAreaQuests(p);
 for(const [s,info] of [[session,{fullTime:false,encounters:32}],[session,{fullTime:true,encounters:0}],[{...session,region:'route-1'},{fullTime:true,encounters:32}],[{...session,team:session.team.slice(1)},{fullTime:true,encounters:32}]])recordAreaIdle(p,s,info);
 assert.equal(p.areaQuests.eeveeExpedition,null);
 recordAreaIdle(p,session,{fullTime:true,encounters:32});assert.equal(p.areaQuests.eeveeExpedition,'typed-trip');
 const ids=[...p.teamIds],count=p.party.length;
 const r=claimAreaQuest(p,EEVEE_QUEST,(species,level)=>({id:'reward-eevee',species,level}),123);
 assert.equal(r.pokemon.species,'Eevee');assert.equal(r.pokemon.level,25);assert.equal(p.party.length,count+1);assert.deepEqual(p.teamIds,ids);
 const saved=JSON.stringify(p);assert.throws(()=>claimAreaQuest(p,EEVEE_QUEST),/already/);assert.equal(JSON.stringify(p),saved);
});
test('claimed legacy Eevee cannot be duplicated through the quest',()=>{
 const p=player();p.gifts={'celadon-eevee':{pokemonId:'legacy',receivedAt:1}};ensureAreaQuests(p).eeveeExpedition='trip';
 const before=JSON.stringify(p);assert.throws(()=>claimAreaQuest(p,EEVEE_QUEST),/already/);assert.equal(JSON.stringify(p),before);
});
test('Guest rewards persist across reload and reject client-supplied progress',()=>{
 const {client,store}=setup();
 const initial=JSON.parse(store.getItem(GUEST_KEY));initial.player.areaQuests.legacyGoodRod=false;initial.player.areaQuests.legacyRods=['old-rod'];store.setItem(GUEST_KEY,JSON.stringify(initial));
 const before=client.api('me');assert.throws(()=>client.api('area-quests/claim',{id:FISHING_QUEST,catches:10,ready:true}),/10 Magikarp/);
 const data=JSON.parse(store.getItem(GUEST_KEY));for(let i=0;i<10;i++)caught(data.player,i);store.setItem(GUEST_KEY,JSON.stringify(data));
 const reward=client.api('area-quests/claim',{id:FISHING_QUEST});assert.equal(reward.player.tickets,before.tickets);
 assert.ok(createGuestClient(store).api('me').areaQuests.claimed[FISHING_QUEST]);
});
test('new expeditions support 32 scheduled encounters and balls; legacy sessions retain 24 and ten-minute slots',()=>{
 const a=player();a.balls=50;startIdle(a,{region:'route-1',team:['qa-0'],balls:32},0,'new-32',123,engine.dex);
 assert.equal(a.idleExpedition.endsAt,IDLE_DURATION);assert.equal(a.idleExpedition.rules.encounters,32);
 assert.equal(idleView(a,engine,IDLE_INTERVAL-1).encounters.length,0);
 const before=JSON.stringify(a);const preview=idleView(a,engine,IDLE_DURATION);assert.equal(preview.encounters.length,32);assert.equal(JSON.stringify(a),before);
 settleIdle(a,engine,IDLE_DURATION);assert.equal(a.idleSummary.encounters.length,32);assert.equal(a.idleSummary.encounters.at(-1).at,IDLE_DURATION);
 const b=player();startIdle(b,{region:'route-1',team:['qa-0'],balls:0},0,'old-24',123,engine.dex);delete b.idleExpedition.rules;
 assert.equal(idleView(b,engine,IDLE_INTERVAL).encounters.length,0);
 settleIdle(b,engine,IDLE_DURATION);assert.equal(b.idleSummary.encounters.length,24);assert.equal(b.idleSummary.encounters[0].at,600000);
});
test('idle finds use one in three, retain old one in four when requested, and active keeps one in twenty',()=>{
 for(const [idle,denom,expected] of [[true,undefined,3],[true,4,4],[false,undefined,20]]){
  const p=player(),bounds=[];discoverItem(p,n=>{bounds.push(n);return 1},idle,null,denom);assert.equal(bounds[0],expected);
 }
});

test('real Guest captures count for the fisherman through settlement and persist without API calls',()=>{
 const {client,store}=setup();const data=JSON.parse(store.getItem(GUEST_KEY));
 Object.assign(data.player,{tickets:10,master:10,currentRegion:'kanto'});store.setItem(GUEST_KEY,JSON.stringify(data));
 for(let i=0;i<10;i++){
  const e=client.api('expedition',{region:'vermilion-city',method:'old-rod'});assert.equal(e.player.encounter.species,'Magikarp');
  client.api('catch',{ball:'master'});
 }
 const p=client.api('me');assert.equal(p.areaQuests.catches.length,10);
 assert.equal(createGuestClient(store).api('me').areaQuests.catches.length,10);
});
test('Eevee progress is granted by actual full idle settlement, never by preview or Escape Rope',()=>{
 const p=player();
 const wanted=['Pidgey','Squirtle','Pikachu','Charmander'];
 p.party=p.party.map((c,i)=>({...c,species:wanted[i]||c.species,moveIds:undefined}));
 startIdle(p,{region:'celadon-city',method:'old-rod',team:['qa-0','qa-1','qa-2','qa-3'],balls:0},0,'eevee-full',99,engine.dex);
 const before=JSON.stringify(p);idleView(p,engine,IDLE_DURATION);assert.equal(JSON.stringify(p),before);assert.equal(p.areaQuests.eeveeExpedition,null);
 const recalled=structuredClone(p);recalled.items.escaperope=1;settleIdle(recalled,engine,IDLE_DURATION-1,'Recalled');assert.equal(recalled.areaQuests.eeveeExpedition,null);
 settleIdle(p,engine,IDLE_DURATION);assert.equal(p.areaQuests.eeveeExpedition,'eevee-full');
});

test('Good Rod preserves legacy unlocks but new saves must earn the quest and Trainer Lv.10',()=>{
 const legacy={party:[],teamIds:[],trainer:{xp:trainerThreshold(15)}};ensureTrainer(legacy);assert.equal(legacy.areaQuests.legacyGoodRod,true);assert.equal(approachBlock(legacy,'good-rod'),null);
 const fresh={party:[],teamIds:[]};ensureTrainer(fresh);fresh.trainer.xp=trainerThreshold(10);
 assert.match(approachBlock(fresh,'good-rod'),/fisherman/);
 for(let i=0;i<10;i++)caught(fresh,i);
 fresh.badges=['boulder'];fresh.areaQuests.legacyRods=['old-rod'];claimAreaQuest(fresh,FISHING_QUEST);assert.equal(approachBlock(fresh,'good-rod'),null);
 fresh.trainer.xp=0;assert.match(approachBlock(fresh,'good-rod'),/10/);
});
test('direct gift claims cannot bypass Eevee expedition eligibility',async()=>{
 const {claimGift}=await import('../shared/gifts.js');const p=player(),before=JSON.stringify(p);
 assert.throws(()=>claimGift(p,'celadon-eevee',()=>{throw Error('Must not create Pokémon')}),/Complete Eevee/);assert.equal(JSON.stringify(p),before);
});

test('Old Rod bait introduction needs three new Bug catches in the forest, with no rod or Pokémon consumption',()=>{
 const p=player();p.areaQuests.legacyRods=[];p.trainer.xp=trainerThreshold(3);
 assert.match(approachBlock(p,'old-rod'),/first lesson/);
 for(const extra of [{species:'Pidgey'},{area:'route-1'},{method:'old-rod'}])recordAreaCatch(p,{id:'wrong',species:'Caterpie',area:'forest',method:'land',...extra});
 assert.equal(p.areaQuests.baitCatches.length,0);
 for(let i=0;i<3;i++)recordAreaCatch(p,{id:`bug-${i}`,species:i?'Weedle':'Caterpie',area:'forest',method:'land'});
 const before=structuredClone(p.party),ids=[...p.teamIds];
 claimAreaQuest(p,OLD_ROD_QUEST);assert.equal(approachBlock(p,'old-rod'),null);assert.deepEqual(p.party,before);assert.deepEqual(p.teamIds,ids);
 assert.throws(()=>claimAreaQuest(p,OLD_ROD_QUEST),/already/);
});
test('Super Rod survey needs twelve Good Rod catches and three species, including variety found after the twelfth catch',()=>{
 const p=player();p.areaQuests.claimed[FISHING_QUEST]={at:1};p.trainer.xp=trainerThreshold(20);
 const record=(id,species,extra={})=>recordAreaCatch(p,{id,species,area:'fuchsia-city',method:'good-rod',...extra});
 record('wrong','Goldeen',{method:'old-rod'});record('wrong2','Poliwag',{area:'vermilion-city'});assert.equal(p.areaQuests.superCatches.length,0);
 for(let i=0;i<12;i++)record(`fish-${i}`,'Magikarp');record('fish-0','Magikarp');
 assert.equal(p.areaQuests.superCatches.length,12);assert.throws(()=>claimAreaQuest(p,SUPER_ROD_QUEST),/3 different species/);
 record('fish-12','Goldeen');record('fish-13','Poliwag');
 const view=areaQuestsAt(p,'fuchsia-city')[0];assert.equal(view.value,12);assert.equal(view.species,3);assert.equal(view.ready,true);
 for(let i=14;i<30;i++)record(`fish-${i}`,'Poliwag');assert.equal(p.areaQuests.superCatches.length,14);
 claimAreaQuest(p,SUPER_ROD_QUEST);assert.equal(approachBlock(p,'super-rod'),null);assert.throws(()=>claimAreaQuest(p,SUPER_ROD_QUEST),/already/);
 p.trainer.xp=trainerThreshold(19);assert.match(approachBlock(p,'super-rod'),/20/);
});
test('rod migration uses historical thresholds, preserves version-one Good Rod progress, and never grants rods for new levels alone',()=>{
 for(const [level,expected] of [[3,[]],[5,['old-rod']],[10,['old-rod']],[15,['old-rod','good-rod']],[20,['old-rod','good-rod']],[30,['old-rod','good-rod','super-rod']]]){
  const p={party:[],teamIds:[],trainer:{xp:trainerThreshold(level)}};ensureTrainer(p);
  assert.deepEqual(p.areaQuests.legacyRods,expected);const before=JSON.stringify(p.areaQuests);ensureTrainer(p);assert.equal(JSON.stringify(p.areaQuests),before);
 }
 const v1={party:[],teamIds:[],trainer:{xp:trainerThreshold(30)},areaQuests:{version:1,legacyGoodRod:false,catches:['earned-catch'],eeveeExpedition:'earned-eevee',claimed:{}}};ensureTrainer(v1);
 assert.deepEqual(v1.areaQuests.catches,['earned-catch']);assert.equal(v1.areaQuests.eeveeExpedition,'earned-eevee');assert.equal(rodEarned(v1,'good-rod'),false);assert.equal(rodEarned(v1,'super-rod'),true);
 const fresh={party:[],teamIds:[]};ensureTrainer(fresh);fresh.trainer.xp=trainerThreshold(50);ensureTrainer(fresh);
 for(const method of ['old-rod','good-rod','super-rod'])assert.ok(approachBlock(fresh,method));
});
test('previous rods are mandatory for quest claims even if forged-in fixture progress meets the next objective',()=>{
 const p=player();p.areaQuests.legacyRods=[];for(let i=0;i<10;i++)caught(p,i);
 const before=JSON.stringify(p);assert.throws(()=>claimAreaQuest(p,FISHING_QUEST),/previous rod/);assert.equal(JSON.stringify(p),before);
 p.areaQuests.superCatches=Array.from({length:12},(_,i)=>({id:`survey-${i}`,species:['Magikarp','Goldeen','Poliwag'][i%3]}));
 assert.throws(()=>claimAreaQuest(p,SUPER_ROD_QUEST),/previous rod/);
});

test('Digital Discovery requires a full Celadon expedition with an Electric type and grants Porygon once',()=>{
 const p=player(), id='celadon-digital-discovery';
 const session={id:'digital',region:'celadon-city',team:[{species:'Pikachu'}]};
 assert.throws(()=>claimAreaQuest(p,id,()=>({id:'fake'})),/Digital Discovery/);
 recordAreaIdle(p,session,{fullTime:false,encounters:32});
 recordAreaIdle(p,session,{fullTime:true,encounters:0});
 recordAreaIdle(p,{...session,region:'route-1'},{fullTime:true,encounters:32});
 recordAreaIdle(p,{...session,team:[{species:'Pidgey'}]},{fullTime:true,encounters:32});
 assert.ok(!areaQuestsAt(p,'celadon-city').find(q=>q.id===id).ready);
 recordAreaIdle(p,session,{fullTime:true,encounters:32});
 assert.ok(areaQuestsAt(p,'celadon-city').find(q=>q.id===id).ready);
 const reward=claimAreaQuest(p,id,(species,level)=>({id:'porygon-test',species,level}));
 assert.equal(reward.pokemon.species,'Porygon');assert.equal(reward.pokemon.level,25);
 assert.ok(p.pokedex.caught.includes('porygon'));
 assert.throws(()=>claimAreaQuest(p,id,()=>({id:'fake'})),/already/);
});
