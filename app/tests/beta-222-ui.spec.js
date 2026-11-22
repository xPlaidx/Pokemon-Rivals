import {test,expect} from '@playwright/test';
import {setup} from '../server/test-support/hoenn-journey.js';
import {GUEST_KEY} from '../src/guest.js';
import {addEgg,incubateEgg} from '../shared/eggs.js';
test('Research removes Next up, Home uses an egg glyph plus rarity sprite, and Collection marks fit their corners',async({page})=>{
 const {store}=setup(),data=JSON.parse(store.getItem(GUEST_KEY)),p=data.player;
 Object.assign(p,{currentRegion:'kanto',regionsOpen:[],regionChampions:[]});p.trainerBattles.rival.done=[];p.teamIds=['qa-0','qa-1'];p.party[2].hatched=true;p.party[2].favorite=true;
 const egg=addEgg(p,{species:'Lapras',tier:'rare'});incubateEgg(p,egg.id);
 await page.addInitScript(saved=>{localStorage.setItem('rivals.mode','guest');localStorage.setItem('rivals.guest.v1',saved);localStorage.setItem('rivals.homeLayout.v1',JSON.stringify({added:['eggs'],hidden:[],order:['eggs','party','research']}));localStorage.setItem('rivals.tipsSeen.v1',JSON.stringify(['idle','gym','trainers','research','quests','journal','pokemon','oak-lab']));const p=JSON.parse(saved).player;localStorage.setItem(`rivals.egg-notice.v1:guest:${p.trainerId||p.name}`,String(p.eggs.receivedCount));},JSON.stringify(data));
 await page.goto('/');await expect(page.locator('.opening-animation')).toHaveCount(0);const got=page.getByRole('button',{name:'Got it',exact:true});if(await got.isVisible())await got.click();
 await expect(page.locator('.home-eggs .home-card-label .egg-glyph')).toBeVisible();await expect(page.locator('.home-eggs .home-incubator-ring .egg-art img')).toHaveAttribute('src',/-rare\.png$/);
 await page.getByRole('button',{name:'Open research',exact:true}).click();await expect(page.locator('.oak-lab')).toBeVisible();await expect(page.locator('.lab-next')).toHaveCount(0);
 await page.getByRole('navigation',{name:'Main navigation'}).getByRole('button',{name:/^Pokémon/}).click();await page.getByRole('tab',{name:'Collection',exact:true}).click();
 const slot=page.locator('.box-slot').filter({has:page.locator('.egg-provenance')}).first();await expect(slot).toBeVisible();await expect(slot.locator('.egg-provenance svg')).toHaveCount(1);await expect(slot.locator('.egg-provenance')).not.toContainText('🥚');
 const dims=await slot.evaluate(e=>{const r=e.getBoundingClientRect(),egg=e.querySelector('.egg-provenance').getBoundingClientRect(),star=e.querySelector('.pokemon-favorite-mark').getBoundingClientRect();return{egg:egg.width,star:star.width,eggRight:r.right-egg.right,starLeft:star.left-r.left};});
 expect(dims.egg).toBe(dims.star);expect(dims.egg).toBe(14);expect(Math.abs(dims.eggRight-dims.starLeft)).toBeLessThan(2);
 await page.screenshot({path:'work/release-1.0.22-beta/collection-eggs.png'});
});
