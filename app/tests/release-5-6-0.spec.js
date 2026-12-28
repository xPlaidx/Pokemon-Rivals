import {test,expect} from '@playwright/test';
import {setup} from '../server/test-support/hoenn-journey.js';
import {GUEST_KEY} from '../src/guest.js';
for(const {width,height} of [{width:393,height:852},{width:320,height:568},{width:852,height:393}])test(`Main 5.6.0 consolidated notes and walkthrough ${width}×${height}`,async({page})=>{
 await page.setViewportSize({width,height});await page.clock.setFixedTime(new Date('2026-12-14T14:00:00Z'));await page.emulateMedia({reducedMotion:'reduce',colorScheme:'dark'});
 const {store}=setup(),data=JSON.parse(store.getItem(GUEST_KEY));Object.assign(data.player,{currentRegion:'kanto',regionChampions:[],regionsOpen:[]});data.player.trainerBattles.rival.done=[];
 await page.route('**/api/**',r=>r.abort());await page.addInitScript(({key,data})=>{Object.assign(localStorage,{'rivals.mode':'guest','rivals.whats-changed.v1':'5.5.0','rivals.tipsSeen.v1':JSON.stringify(['items','journal','research','pokemon','quests','gym','trainers'])});if(!localStorage.getItem(key))localStorage.setItem(key,JSON.stringify(data));},{key:GUEST_KEY,data});await page.goto('/');
 const wrap=page.getByRole('dialog',{name:"What's changed"});await expect(wrap.getByRole('heading',{name:'Version 5.6.0'})).toBeVisible();await expect(wrap.getByText('Expedition Focus',{exact:true})).toBeVisible();await expect(wrap.getByText('Trainer ID',{exact:true})).toBeVisible();await expect(wrap.getByText('Pokérus',{exact:true})).toBeVisible();await expect(wrap.getByText('Version 5.5.6',{exact:true})).toHaveCount(0);
 await wrap.getByRole('button',{name:'See what changed',exact:true}).click();const stage=wrap.locator('.release-tour-stage');for(const [i,id] of ['expedition-focus','frontier-fairness','messages-native','trainer-id','pokerus-rotation','collection-indicators','journal-ready'].entries()){
 await expect(stage).toHaveAttribute('data-demo',id);await expect.poll(()=>stage.locator('img').evaluateAll(xs=>xs.length>0&&xs.every(x=>x.complete&&x.naturalWidth>0))).toBe(true);
 if(i===3&&width===393)await page.screenshot({path:'../qa/main-trainer-tour.png',animations:'disabled',scale:'css'});
 if(i<6)await wrap.getByRole('button',{name:/^Next/}).click();
 }
 await wrap.getByRole('button',{name:'Done',exact:true}).click();await expect(wrap).toHaveCount(0);await expect(page.getByRole('navigation',{name:'Main navigation'})).toBeVisible();
});
