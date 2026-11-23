import {test,expect} from '@playwright/test';
import {setup} from '../server/test-support/hoenn-journey.js';
import {GUEST_KEY} from '../src/guest.js';
import {PROJECTS} from '../shared/items.js';
import {catalog} from '../shared/game-data.js';
import {trainerThreshold} from '../shared/trainer-progress.js';
import {mkdirSync} from 'node:fs';
const nav=(page,name)=>page.getByRole('navigation',{name:'Main navigation'}).getByRole('button',{name:new RegExp(`^${name}(,|$)`)});
function fixture(simulated=false){const{store}=setup(),d=JSON.parse(store.getItem(GUEST_KEY)),p=d.player;Object.assign(p,{currentRegion:'kanto',regionsOpen:[],regionChampions:[],simulated,teamIds:['qa-0'],money:99999});p.trainerBattles.rival.done=[];p.trainer.xp=trainerThreshold(25);p.pokedex={seen:Object.keys(catalog.pokemon),caught:Object.keys(catalog.pokemon)};p.oak={projects:Object.fromEntries(PROJECTS.map(g=>[g.id,g.cost])),bonuses:Object.fromEntries(PROJECTS.map(g=>[g.id,true]))};p.friendActivity=[{kind:'trade',friend:'Grant',sent:'Bellsprout',received:'Doduo',at:300},{kind:'trade',friend:'LongTrainerName',sent:'Onix',received:'Clefairy',at:200},{kind:'battle',friend:'Older Activity',won:true,at:100}];return d;}
async function enter(page,d){await page.addInitScript(d=>{localStorage.setItem('rivals.mode',d.player.simulated?'simulated':'guest');if(!localStorage.getItem('rivals.guest.v1'))localStorage.setItem('rivals.guest.v1',JSON.stringify(d));if(d.player.simulated&&!localStorage.getItem('rivals.simulated.v1'))localStorage.setItem('rivals.simulated.v1',JSON.stringify(d));localStorage.setItem('rivals.whats-changed.v1','1.3.1');localStorage.setItem('rivals.tipsSeen.v1',JSON.stringify(['pokemon','research','oak-lab','journal','quests']));},d);await page.goto('/');await expect(page.locator('.opening-animation')).toHaveCount(0);mkdirSync('work/home-friends-mart',{recursive:true});}
test('Home shows only the latest two friend activities in readable rows and still opens Friends',async({page})=>{
 await enter(page,fixture(true));const card=page.getByRole('button',{name:'Friends',exact:true});await expect(card.locator('.home-friend-event')).toHaveCount(2);await expect(card).toContainText('Trade with Grant');await expect(card).toContainText('Onix');await expect(card).not.toContainText('Older Activity');
 for(const theme of ['dark','light'])for(const[width,height]of[[320,740],[393,852],[852,393]]){
 await page.emulateMedia({colorScheme:theme});await page.setViewportSize({width,height});
 expect(await card.evaluate(el=>el.scrollWidth<=el.clientWidth)).toBe(true);
 const rows=await card.locator('.home-friend-event').evaluateAll(els=>els.map(el=>{const r=el.getBoundingClientRect();return{top:r.top,bottom:r.bottom}}));expect(rows[1].top).toBeGreaterThanOrEqual(rows[0].bottom);
 await card.screenshot({path:`work/home-friends-mart/friends-${theme}-${width}.png`});
 }
 await page.evaluate(()=>localStorage.setItem('rivals.homeLayout.v1',JSON.stringify({order:['friends','research'],hidden:['ready','next','party','idle','journal','goals','chain','bag','eggs'],sizes:{friends:'half',research:'half'}})));await page.setViewportSize({width:393,height:852});await page.reload();await expect(page.locator('.opening-animation')).toHaveCount(0);await expect(card.locator('.home-friend-event')).toHaveCount(2);expect(await card.evaluate(el=>el.scrollWidth<=el.clientWidth)).toBe(true);await card.screenshot({path:'work/home-friends-mart/friends-half.png'});
 await card.click();await expect(page.locator('.home-friends')).toHaveCount(0);await expect(page.getByRole('heading',{name:'Battles',exact:true})).toBeVisible();
});
test('Pokemart X clears category and search together, preserves sort and remembered All category',async({page})=>{
 await enter(page,fixture());await nav(page,'Items').click();await page.getByRole('tab',{name:'Pokémart',exact:true}).click();const sort=page.getByRole('combobox',{name:'Sort items'}),category=page.getByRole('combobox',{name:'Item category'});
 await sort.selectOption('price-high');await category.selectOption('evolution');await expect(page.getByRole('button',{name:'Show all items',exact:true})).toHaveCount(0);
 for(const theme of ['dark','light'])for(const[width,height]of[[320,740],[393,852],[852,393]]){
 await page.emulateMedia({colorScheme:theme});await page.setViewportSize({width,height});await category.focus();
 const controls=await page.locator('.mart-toolbar').evaluate(el=>{const row=el.getBoundingClientRect();return{fits:el.scrollWidth<=el.clientWidth,reset:el.querySelector('.mart-reset-filters').getBoundingClientRect().height,search:el.querySelector('.mart-search-toggle').getBoundingClientRect().top,row:row.top}});expect(controls.fits).toBe(true);expect(controls.reset).toBe(44);
 await page.locator('.mart-toolbar').screenshot({path:`work/home-friends-mart/filters-${theme}-${width}.png`});
 }
 await page.getByRole('button',{name:'Search items',exact:true}).click();await page.getByRole('searchbox',{name:'Filter items'}).fill('Fire Stone');await expect(page.locator('.mart-list li[data-item-id]')).toHaveCount(1);
 await page.getByRole('button',{name:'Reset item filters',exact:true}).click();await expect(category).toHaveValue('all');await expect(sort).toHaveValue('price-high');await expect(page.getByRole('searchbox',{name:'Filter items'})).toHaveValue('');await expect(page.getByRole('button',{name:'Search items',exact:true})).toHaveAttribute('aria-expanded','false');await expect(page.getByRole('button',{name:'Reset item filters',exact:true})).toHaveCount(0);
 await expect(page.locator('.mart-list li[data-item-id="basic"]')).toBeVisible();await expect(page.locator('.mart-list li[data-item-id="potion"]')).toBeVisible();
 await page.reload();await expect(page.locator('.opening-animation')).toHaveCount(0);await nav(page,'Items').click();await page.getByRole('tab',{name:'Pokémart',exact:true}).click();await expect(category).toHaveValue('all');await expect(sort).toHaveValue('price-high');
});
test('X resets a category without search and clears a no-results search',async({page})=>{
 await enter(page,fixture());await nav(page,'Items').click();await page.getByRole('tab',{name:'Pokémart',exact:true}).click();const category=page.getByRole('combobox',{name:'Item category'});
 await category.selectOption('balls');await page.getByRole('button',{name:'Reset item filters',exact:true}).click();await expect(category).toHaveValue('all');
 await page.getByRole('button',{name:'Search items',exact:true}).click();await page.getByRole('searchbox',{name:'Filter items'}).fill('no such item');await expect(page.locator('.mart-empty')).toContainText('Tap ×');await page.getByRole('button',{name:'Reset item filters',exact:true}).click();await expect(page.locator('.mart-empty')).toHaveCount(0);
});
