import {test,expect} from '@playwright/test';
import {setup} from '../server/test-support/hoenn-journey.js';
import {GUEST_KEY} from '../src/guest.js';
import {PROJECTS} from '../shared/items.js';
import {catalog} from '../shared/game-data.js';
import {trainerThreshold} from '../shared/trainer-progress.js';
import {progressSnapshot} from '../shared/level-notices.js';
import {ensureResearch} from '../shared/research-quests.js';
import {mkdirSync} from 'node:fs';
const nav=(page,name)=>page.getByRole('navigation',{name:'Main navigation'}).getByRole('button',{name:new RegExp(`^${name}(,|$)`)});
const saved=page=>page.evaluate(()=>JSON.parse(localStorage.getItem('rivals.guest.v1')).player);
function fixture(change=()=>{}) {
 const {store}=setup(),d=JSON.parse(store.getItem(GUEST_KEY)),p=d.player;
 Object.assign(p,{currentRegion:'kanto',regionsOpen:[],regionChampions:[],teamIds:['qa-0'],idleExpedition:null,money:99999});p.trainerBattles.rival.done=[];p.trainer.xp=trainerThreshold(25);
 p.pokedex={seen:Object.keys(catalog.pokemon),caught:Object.keys(catalog.pokemon)};
 p.oak={projects:Object.fromEntries(PROJECTS.map(g=>[g.id,g.cost])),bonuses:Object.fromEntries(PROJECTS.map(g=>[g.id,true]))};
 p.party.forEach(c=>{c.level=50;c.xp=0;});p.party[0].heldItem=null;p.party[0].evs={hp:20,atk:100,def:10};p.party[1].evs={atk:200};p.items={...p.items,kelpsyberry:2,pomegberry:2};
 p.areaQuests={version:2,claimed:{},ticketRuns:[],catches:[],baitCatches:[],superCatches:[],legacyRods:['old-rod','good-rod','super-rod']};change(p);return d;
}
async function enter(page,d,options={}) {
 page.setDefaultTimeout(12000);await page.emulateMedia({colorScheme:'dark'});
 await page.addInitScript(({d,options})=>{
 localStorage.setItem('rivals.mode','guest');localStorage.setItem('rivals.huntIntroSeen','1');if(!localStorage.getItem('rivals.guest.v1'))localStorage.setItem('rivals.guest.v1',JSON.stringify(d));
 if(!localStorage.getItem('qa.initialized')) {
 localStorage.setItem('rivals.whats-changed.v1',options.holdNotes?'1.3.0':'1.3.1');
 if(options.before)localStorage.setItem(`rivals.level-notices.v1:guest:${d.player.trainerId||d.player.name}`,JSON.stringify(options.before));localStorage.setItem('qa.initialized','1');
 }
 localStorage.setItem('rivals.tipsSeen.v1',JSON.stringify(['idle','safari','pokemon','quests','journal','gym','trainers','research','oak-lab','shiny-hunt']));
 },{d,options});
 await page.goto('/');await expect(page.locator('.opening-animation')).toHaveCount(0);mkdirSync('work/progression-refinements',{recursive:true});
}
test('Oak capacity claim expands wallet, enables buying above ten and persists',async({page})=>{
 await enter(page,fixture(p=>{p.tickets=10;p.areaQuests.ticketRuns=Array.from({length:15},(_,i)=>`run-${i}`);}));
 await expect(page.locator('.research-wallet-link .card-new-dot')).toBeVisible();await page.getByRole('button',{name:'Open research',exact:true}).click();
 const quest=page.getByRole('article',{name:'Oak’s expedition supplies',exact:true});await expect(quest).toContainText('10 → 15');
 for(const [width,height] of [[320,740],[393,852],[852,393]]){await page.setViewportSize({width,height});expect(await quest.evaluate(el=>el.scrollWidth<=el.clientWidth)).toBe(true);await quest.screenshot({path:`work/progression-refinements/oak-${width}.png`});}
 await quest.getByRole('button',{name:'Claim reward',exact:true}).click();
 await expect.poll(async()=>!!(await saved(page)).areaQuests.claimed['ticket-capacity-1']).toBe(true);
 await expect(page.getByRole('heading',{name:'Ticket pouch expanded',exact:true})).toBeVisible();
 await page.getByRole('button',{name:'Close rewards',exact:true}).click();await expect(quest).toContainText('15 → 20');
 await nav(page,'Items').click();await expect(page.locator('.ticket-max').first()).toHaveText('/15');await page.getByRole('tab',{name:'Pokémart',exact:true}).click();
 await page.getByRole('combobox',{name:'Item category'}).selectOption({label:'All'});
 await page.getByRole('button',{name:/^Buy Expedition Ticket,/}).click();await page.getByRole('dialog',{name:/^Expedition Ticket x/}).getByRole('button',{name:'Buy 1',exact:true}).click();
 await expect.poll(async()=>(await saved(page)).tickets).toBe(11);await page.reload();await expect(page.locator('.opening-animation')).toHaveCount(0);await nav(page,'Items').click();await expect(page.locator('.ticket-max').first()).toHaveText('/15');
});
test('detail berry shows fixed-stat preview, uses the selected Pokémon and original sprite',async({page})=>{
 await enter(page,fixture());await nav(page,'Pokémon').click();await page.locator('.pokemon-row').first().click();await page.getByRole('button',{name:'Item',exact:true}).click();
 await page.locator('section[data-item-id="kelpsyberry"]').click();await page.getByRole('dialog').getByRole('button',{name:'Use',exact:true}).click();
 await expect(page.locator('.ev-berry-preview')).toContainText('Attack: 100 → 110 EVs');await expect(page.locator('.item-recipient-collection')).toHaveCount(0);
 for(const [width,height] of [[320,740],[393,852],[852,393]]){await page.setViewportSize({width,height});await page.locator('.inventory-action').screenshot({path:`work/progression-refinements/berry-${width}.png`});}
 await page.getByRole('button',{name:'Use 1 Kelpsy Berry',exact:true}).click();await expect.poll(async()=>(await saved(page)).items.kelpsyberry).toBe(1);
 const p=await saved(page);expect(p.party[0].evs.atk).toBe(110);expect(p.party[1].evs.atk).toBe(200);
 await nav(page,'Items').click();const sprite=page.locator('section[data-item-id="kelpsyberry"] img.item-icon');await expect(sprite).toBeVisible();await expect.poll(()=>sprite.evaluate(el=>el.complete&&el.naturalWidth>0)).toBe(true);
});
test('trainer unlock popup waits for notes, survives reload and requires acknowledgement',async({page})=>{
 const d=fixture(p=>p.trainer.xp=trainerThreshold(15)),old=structuredClone(d.player);old.trainer.xp=trainerThreshold(14);
 await enter(page,d,{before:progressSnapshot(old),holdNotes:true});
 const popup=page.getByRole('dialog',{name:'Level 15',exact:true}),notes=page.getByRole('dialog',{name:"What's changed",exact:true});await expect(notes).toBeVisible();await expect(popup).toHaveCount(0);
 await expect.poll(()=>page.evaluate(()=>Object.keys(localStorage).filter(k=>k.startsWith('rivals.level-pending')).map(k=>localStorage.getItem(k)).join())).toContain('Net Ball');
 await page.reload();await expect(page.locator('.opening-animation')).toHaveCount(0);await notes.getByRole('button',{name:'Got it',exact:true}).click();await expect(popup).toBeVisible();
 await expect(popup).toContainText('Net Ball · Pokémart');await expect(popup).toContainText('Nest Ball · Pokémart');
 for(const [width,height] of [[320,740],[393,852],[852,393]]){await page.setViewportSize({width,height});expect(await popup.evaluate(el=>el.scrollWidth<=el.clientWidth)).toBe(true);await popup.screenshot({path:`work/progression-refinements/trainer-${width}.png`});}
 await popup.getByRole('button',{name:'Continue',exact:true}).click();await expect(popup).toHaveCount(0);await page.reload();await expect(page.locator('.opening-animation')).toHaveCount(0);await expect(popup).toHaveCount(0);
});
test('ordinary trainer level uses a notice without opening a popup',async({page})=>{
 const d=fixture(p=>{p.trainer.xp=trainerThreshold(16);p.oak={projects:{},bonuses:{}};}),old=structuredClone(d.player);old.trainer.xp=trainerThreshold(15);await enter(page,d,{before:progressSnapshot(old)});
 await expect(page.getByRole('dialog',{name:'Level 16',exact:true})).toHaveCount(0);await expect(page.getByText('Trainer reached Lv. 16',{exact:true})).toBeVisible();
});
test('hatched Tentacruel hunts at its real Johto fishing location',async({page})=>{
 await enter(page,fixture(p=>{p.currentRegion='johto';p.regionsOpen=['johto'];p.trainerBattles.rival.done=['champion'];p.party[1].species='Tentacruel';p.party[1].hatched=true;p.pokedex.seen=p.pokedex.seen.filter(id=>id!=='tentacruel');p.pokedex.caught=p.pokedex.caught.filter(id=>id!=='tentacruel');}));
 await nav(page,'Expeditions').click();await page.getByRole('button',{name:/^Johto .*destinations/}).click();await page.getByRole('searchbox',{name:'Find a location'}).fill('New Bark Town');await page.getByRole('button',{name:'Open New Bark Town',exact:true}).click();
 await page.getByRole('combobox',{name:'Encounter Method'}).selectOption('super-rod');await page.getByRole('button',{name:'Hunt shiny Tentacruel',exact:true}).click();await expect.poll(async()=>(await saved(page)).huntTarget).toBe('Tentacruel');
 await page.getByRole('button',{name:'Hunt Tentacruel at New Bark Town',exact:true}).click();await expect.poll(async()=>(await saved(page)).encounter?.species).toBe('Tentacruel');
});
test('new weekly objectives display longer targets and larger rewards',async({page})=>{
 await enter(page,fixture(p=>{ensureResearch(p);p.quests.weekly.balanceVersion=3;p.quests.weekly.goalLevel=25;p.quests.weekly.picks=['daily','typefocus','marathon','terrain'];}));
 await page.getByRole('button',{name:'Open the Journal',exact:true}).click();await page.getByRole('button',{name:'Weekly',exact:true}).click();await expect(page.locator('.quest-task')).toContainText(['Claim 20 daily assignments.','Catch 110 Pokémon that share a type.','Catch 275 wild Pokémon.','Finish 8 successful wild encounters on routes, 8 in cities/towns, and 8 in landmarks.']);
 for(const [width,height] of [[320,740],[393,852],[852,393]]){await page.setViewportSize({width,height});expect(await page.locator('.research-journal').evaluate(el=>el.scrollWidth<=el.clientWidth)).toBe(true);await page.locator('.research-journal').screenshot({path:`work/progression-refinements/weekly-${width}.png`});}
});
