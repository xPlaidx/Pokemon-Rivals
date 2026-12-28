import {catalog} from "../shared/game-data.js";
import test from 'node:test';
import assert from 'node:assert/strict';
import {setup} from './test-support/hoenn-journey.js';
import {GUEST_KEY,createGuestClient} from '../src/guest.js';
import {ticketCapacity,ticketDaily,ticketQuest,recordTicketExpedition,TICKET_UPGRADES} from '../shared/ticket-capacity.js';
import {claimAreaQuest} from '../shared/area-quest-rewards.js';
import {recordAreaIdle} from '../shared/area-quests.js';
import {refresh} from '../shared/economy.js';
import {grantRewards} from '../shared/rewards.js';
import {martPurchaseRoom,buyItem} from '../shared/mart.js';
import {EV_BERRIES} from '../shared/ev-berries.js';
import {ensureItems,useGrowthItem,PROJECTS} from '../shared/items.js';
import {trainerThreshold} from '../shared/trainer-progress.js';
import {progressSnapshot,levelNotices} from '../shared/level-notices.js';
import {ensureResearch,questGoals,claimResearch,periodKeys} from '../shared/research-quests.js';
import {hatchEgg} from '../shared/eggs.js';
import {trackSpecies} from '../shared/trainer-actions.js';
import {encounterFor,areasOf} from '../shared/expeditions.js';
import {readyLongTermGoals,readyResearchField} from '../src/quest-ready.js';
const player=()=>JSON.parse(setup().store.getItem(GUEST_KEY)).player;
const now=Date.UTC(2026,10,23,12);
test('Oak ticket stages require full unique expeditions, claim in order and stop at 25 capacity and 5 daily',()=>{
 const p=player();p.areaQuests={version:2,claimed:{},catches:[],baitCatches:[],superCatches:[],legacyRods:[]};delete p.encounter;p.gymRun=null;p.leagueRun=null;
 assert.equal(ticketCapacity(p),10);assert.equal(ticketQuest(p).target,15);
 for(const flags of [{fullTime:false,encounters:4},{fullTime:true,encounters:0}])recordTicketExpedition(p,{id:'bad'},flags);
 assert.equal(p.areaQuests.ticketRuns,undefined);
 assert.throws(()=>claimAreaQuest(p,'ticket-capacity-2',()=>{}),/current/);
 const stock=p.tickets;
 for(let i=1;i<=75;i++) {
   recordAreaIdle(p,{id:`run-${i}`,region:'route-1'},{fullTime:true,encounters:1});
   recordAreaIdle(p,{id:`run-${i}`,region:'route-1'},{fullTime:true,encounters:1});
   const step=TICKET_UPGRADES.find(q=>q.target===i);
   if(step){ const [cap0,daily0]=[ticketCapacity(p),ticketDaily(p)];assert.ok(readyResearchField(p).some(r=>r.goal.id===step.id&&r.page==='research-points'));assert.ok(!readyLongTermGoals(p).some(r=>r.goal.id===step.id));claimAreaQuest(p,step.id,()=>{},now);if(step.kind==='capacity'){assert.equal(cap0,step.capacity-5);assert.equal(ticketCapacity(p),step.capacity);}else{assert.equal(daily0,step.daily-1);assert.equal(ticketDaily(p),step.daily);assert.equal(ticketCapacity(p),cap0);}assert.throws(()=>claimAreaQuest(p,step.id,()=>{},now),/already/); }
 }
 assert.equal(p.areaQuests.ticketRuns.length,75);assert.equal(ticketCapacity(p),25);assert.equal(ticketDaily(p),5);assert.equal(ticketQuest(p),null);assert.equal(p.tickets,stock);
});
test('earned ticket room applies to refill, reward overflow and Mart; no retroactive refill on claim',()=>{
 const p=player();p.areaQuests={claimed:{'ticket-capacity-1':{at:now}}};p.tickets=14;p.money=99999;
 assert.equal(martPurchaseRoom(p,'ticket'),1);grantRewards(p,{tickets:3});assert.equal(p.tickets,15);assert.equal(p.money,100999);
 p.tickets=14;p.day='2026-11-01';refresh(p);assert.equal(p.tickets,15);
 p.tickets=14;buyItem(p,'ticket',1,now);assert.equal(p.tickets,15);assert.throws(()=>buyItem(p,'ticket',1,now),/15 tickets/);
 const old=player();old.tickets=10;assert.equal(ticketCapacity(old),10);assert.equal(martPurchaseRoom(old,'ticket'),0);
});
test('Guest capacity claim persists and ignores client-supplied capacity and progress',()=>{
 const {store}=setup();const d=JSON.parse(store.getItem(GUEST_KEY));d.player.areaQuests={version:2,claimed:{},ticketRuns:Array.from({length:15},(_,i)=>`r${i}`),catches:[],baitCatches:[],superCatches:[],legacyRods:[]};store.setItem(GUEST_KEY,JSON.stringify(d));
 const client=createGuestClient(store);client.api('area-quests/claim',{id:'ticket-capacity-1',capacity:999});
 assert.equal(ticketCapacity(createGuestClient(store).api('me')),15);
 assert.throws(()=>client.api('area-quests/claim',{id:'ticket-capacity-3',runs:60}),/current/);
});
test('each EV training berry adds ten to its own stat and raises friendship',()=>{
 for(const [id,berry] of Object.entries(EV_BERRIES)){
  const p=player();ensureItems(p);const c=p.party[0];p.idleExpedition=null;c.friendship=70;c.evs={hp:200,atk:100,def:7,spa:50,spd:10,spe:0};c.heldItem=null;c.ball='basic';p.items[id]=2;
  const before=structuredClone(c.evs);useGrowthItem(p,c.id,id,1);assert.equal(c.evs[berry.stat],before[berry.stat]+10);assert.equal(c.friendship,80);assert.equal(p.items[id],1);
  for(const stat of Object.keys(before))if(stat!==berry.stat)assert.equal(c.evs[stat],before[stat]);
  c.friendship=255;c.evs[berry.stat]=252;const state=structuredClone(p);assert.throws(()=>useGrowthItem(p,c.id,id,1),/effect/);assert.deepEqual(p,state);
 }
});
test('Pomeg clamps damaged or fainted HP to the new max, preserving IVs and level',()=>{
 const p=player();ensureItems(p);p.idleExpedition=null;const c=p.party[0];c.species='Bulbasaur';c.level=50;c.evs={hp:200,atk:0};c.ivs={hp:31};c.cond={hp:300,maxhp:300};p.items.pomegberry=3;
 useGrowthItem(p,c.id,'pomegberry');assert.equal(c.evs.hp,210);assert.equal(c.cond.maxhp,146);assert.equal(c.cond.hp,146);assert.equal(c.ivs.hp,31);assert.equal(c.level,50);
 c.cond.hp=0;useGrowthItem(p,c.id,'pomegberry');assert.equal(c.cond.hp,0);
 assert.throws(()=>useGrowthItem(p,c.id,'pomegberry',0),/how many/);
 p.items.pomegberry=30;c.friendship=255;c.evs.hp=227;c.cond={hp:300,maxhp:300};
 assert.throws(()=>useGrowthItem(p,c.id,'pomegberry',4),/more berries than/);
 assert.equal(p.items.pomegberry,30);assert.equal(c.evs.hp,227);
 useGrowthItem(p,c.id,'pomegberry',3);assert.equal(c.evs.hp,252);assert.equal(p.items.pomegberry,27);
 assert.throws(()=>useGrowthItem(p,c.id,'pomegberry',31),/do not own/);
});
test('bulk EV berries with full stat EVs raise friendship until full without wasting an extra berry', () => {
 const p = player(); ensureItems(p); p.idleExpedition = null;
 const c = p.party[0];
 Object.assign(c, { friendship: 250, evs: { atk: 252, spe: 14 }, heldItem: 'soothebell', ball: 'luxuryball' });
 p.items.kelpsyberry = 8;
 const before = structuredClone(p);
 assert.throws(() => useGrowthItem(p, c.id, 'kelpsyberry', 3), /more berries than/);
 assert.deepEqual(p, before);
 useGrowthItem(p, c.id, 'kelpsyberry', 2);
 assert.deepEqual(c.evs, { atk: 252, spe: 14 });
 assert.equal(c.friendship, 255);
 assert.equal(p.items.kelpsyberry, 6);
 assert.throws(() => useGrowthItem(p, c.id, 'kelpsyberry', 1), /effect/);
 assert.equal(p.items.kelpsyberry, 6);
});

test("berries still add to the bank when the active spread reaches 510", () => {
 const p = player(); ensureItems(p); p.idleExpedition = null;
 const c = p.party[0];
 Object.assign(c, { friendship: 255, evs: { hp: 252, spe: 252, atk: 3 } });
 p.items.kelpsyberry = 2;
 useGrowthItem(p, c.id, "kelpsyberry");
 assert.deepEqual(c.evs, { hp: 252, spe: 252, atk: 6 });
 useGrowthItem(p, c.id, "kelpsyberry");
 assert.deepEqual(c.evs, { hp: 252, spe: 252, atk: 6 });
 assert.deepEqual(c.trainedEvs, { hp: 252, spe: 252, atk: 23, def: 0, spa: 0, spd: 0 });
 assert.equal(p.items.kelpsyberry, 0);
});
test('berries are sold for 5,000 with vitamin research and Guest use targets only its selected Pokémon',()=>{
 const {store}=setup();const d=JSON.parse(store.getItem(GUEST_KEY)),p=d.player;ensureItems(p);p.pokedex.caught=Object.keys(catalog.pokemon).slice(0,151);p.money=99999;p.idleExpedition=null;p.oak.projects=Object.fromEntries(PROJECTS.map(g=>[g.id,g.cost]));p.oak.bonuses=Object.fromEntries(PROJECTS.map(g=>[g.id,true]));p.party[0].evs={atk:100};p.party[1].evs={atk:200};p.items.kelpsyberry=2;buyItem(p,'kelpsyberry',1,now);assert.equal(p.money,94999);
 store.setItem(GUEST_KEY,JSON.stringify(d));const client=createGuestClient(store);client.api('items/candy',{id:p.party[0].id,item:'kelpsyberry',quantity:1});const after=JSON.parse(store.getItem(GUEST_KEY)).player;assert.equal(after.party[0].evs.atk,110);assert.equal(after.party[1].evs.atk,200);assert.equal(after.items.kelpsyberry,2);
});
test('trainer level notices include newly usable shop items, project availability and ordinary levels',()=>{
 const p=player();p.trainer.xp=trainerThreshold(14);const before=progressSnapshot(p);p.trainer.xp=trainerThreshold(15);const after=progressSnapshot(p),notice=levelNotices(before,after)[0];assert.equal(notice.level,15);assert.equal(notice.trainer,true);assert.ok(notice.unlocks.includes('Net Ball · Pokémart'));assert.ok(notice.unlocks.includes('Nest Ball · Pokémart'));
 p.trainer.xp=trainerThreshold(16);assert.deepEqual(levelNotices(after,progressSnapshot(p))[0].unlocks,[]);
 const project=player();project.pokedex.caught=Object.keys(catalog.pokemon).slice(0,151);project.oak={projects:{supplies:600},bonuses:{supplies:true}};project.trainer.xp=trainerThreshold(17);const a=progressSnapshot(project);project.trainer.xp=trainerThreshold(18);assert.ok(levelNotices(a,progressSnapshot(project))[0].unlocks.some(s=>s.includes('Vitamin')));
});
test('hatched Tentacruel can be tracked and hunted in actual Johto tables, never invented Kanto slots',()=>{
 const p=player();p.eggs={list:[{id:'test-egg',species:'Tentacruel',tier:'common'}],hatched:[],counter:0,breed:{}};const c=hatchEgg(p,p.eggs.list[0],now);assert.ok(c.hatched);assert.ok(p.pokedex.caught.includes('tentacruel'));trackSpecies(p,'Tentacruel');assert.equal(p.huntTarget,'Tentacruel');
 const encounter=encounterFor('johto-new-bark-town',()=>0,{method:'super-rod',target:'Tentacruel',player:p});assert.equal(encounter.species,'Tentacruel');assert.ok(!areasOf('kanto').some(a=>a.tables.some(t=>t.slots.some(s=>s.species==='Tentacruel'))));
});
test('new weeks use longer V3 goals with twice V2 rewards, active V2 weeks never change',()=>{
 const p=player();ensureResearch(p,now);assert.equal(p.quests.weekly.balanceVersion,3);p.quests.weekly.picks=['daily','typefocus','marathon','terrain'];const goals=questGoals(p,'weekly',now);assert.deepEqual(goals.map(g=>g.target),[20,27,400,24]);
 const prior=structuredClone(p);prior.quests.weekly.balanceVersion=2;const v2=questGoals(prior,'weekly',now);goals.forEach((g,i)=>{assert.ok(g.target>v2[i].target);if(g.rewards.research)assert.equal(g.rewards.research,v2[i].rewards.research*2);});
 const before=structuredClone(prior.quests.weekly);ensureResearch(prior,now+86400000);assert.deepEqual(prior.quests.weekly,before);
 p.quests.weekly.stats.dailyClaims=20;claimResearch(p,{period:'weekly',key:periodKeys(now).week,id:'daily'},now);assert.throws(()=>claimResearch(p,{period:'weekly',key:periodKeys(now).week,id:'daily'},now),/already/);
});
