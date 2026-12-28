import {test, expect} from '@playwright/test';
import {setup} from '../server/test-support/hoenn-journey.js';
import {GUEST_KEY} from '../src/guest.js';
import {catalog} from '../shared/game-data.js';
import {regionBadges} from '../shared/region-progress.js';
import {trainerThreshold} from '../shared/trainer-progress.js';
import {recordLegacyClear} from '../shared/trainer-legacy.js';

const regions=['kanto','johto','hoenn','sinnoh'];
function fixture(advanced) {
  const {store}=setup(), data=JSON.parse(store.getItem(GUEST_KEY)),p=data.player;
  Object.assign(p,{name:advanced?'Avery':'Morgan',rivalName:'Blue',money:950000, currentRegion:advanced?'sinnoh':'kanto',
    regionsOpen:advanced?regions.slice(1):[],regionChampions:advanced?regions:[],badges:advanced?regions.flatMap(r=>regionBadges(r).map(b=>b.id)):regionBadges('kanto').slice(0,3).map(b=>b.id),
    trainer:{...p.trainer,xp:trainerThreshold(advanced?148:16)+20},
    items:advanced?{shinycharm:2}: {},premiumServicesVersion:1,
    cosmetics:advanced?{owned:{styles:['gold'],backgrounds:['water']},equipped:{style:'gold',background:'water',pins:['grand-champion','champion-sinnoh','tower-silver','shiny-25','dex-150','trainer-50']}}:{}
  });
  p.trainerBattles.rival.done=advanced?['champion','champion-johto','champion-hoenn','champion-sinnoh']:[];
  const ids=Object.values(catalog.pokemon).filter(s=>s.number<=(advanced?493:151)).map(s=>s.id);
  p.pokedex={seen:ids.slice(0,advanced?420:44),caught:ids.slice(0,advanced?386:29),shiny:advanced?ids.slice(0,28):[]};
  if(advanced){
    p.tower={bp:94,best:38,totalWins:146,symbols:{silver:true}};
    p.premiumServices={owned:{'platinum-card':true},equipped:{'platinum-card':true},receipts:[],camp:null};
    for(const r of regions) recordLegacyClear(p,r,p.party,Date.UTC(2026,11,15));
  }
  return data;
}
for (const [width,height,scheme,advanced] of [[393,852,'dark',true],[320,568,'light',false],[852,393,'dark',true],[393,852,'light',true]]) {
 test(`Trainer showcase ${width} × ${height} ${scheme} ${advanced?'champion':'new trainer'}`,async({page})=>{
  await page.setViewportSize({width,height});await page.emulateMedia({colorScheme:scheme,reducedMotion:'reduce'});
  const data=fixture(advanced);
  await page.route('**/*',r=>r.request().url().startsWith(process.env.RIVALS_TEST_URL||'http://127.0.0.1:5173')&&!r.request().url().includes('/api/')?r.continue():r.abort());
  await page.addInitScript(({data,key,scheme})=>{
    const p=data.player;
    Object.assign(localStorage,{'rivals.mode':'guest','rivals.whats-changed.v1':'999.9.9','rivals.palette':'rivals','rivals.appearance':scheme,'rivals.legendChainIntroSeen':'1','rivals.tipsSeen.v1':JSON.stringify(['gym','trainers','pokemon','research','oak-lab','quests','journal','expeditions','items','idle','bike','friends'])});
    localStorage.setItem(key,JSON.stringify(data));
    localStorage.setItem('rivals.finale.v1:'+p.trainerId+':'+(p.grandChampionAt||0),'1');
    localStorage.setItem('rivals.finale.sinnoh.v1:'+p.trainerId,'1');
    localStorage.setItem('rivals.egg-notice.v1:guest:'+(p.trainerId||p.name),'999');
  },{data,key:GUEST_KEY,scheme});
  await page.goto('/'); await page.getByRole('navigation',{name:'Main navigation'}).waitFor();
  for(const label of ['Got it','Later',"Close what's changed"]){const b=page.getByRole('button',{name:label,exact:true});if(await b.isVisible()) await b.click();}
  await page.getByRole('button',{name:/Trainer ID\. Press/}).click();
  const card=page.getByRole('dialog',{name:'Trainer ID',exact:true}), root=card.locator('.trainer-id-root');
  await expect(root.getByRole('heading',{name:advanced?'Avery':'Morgan',exact:true})).toBeVisible();
  await expect(root.getByRole('progressbar',{name:'Trainer level progress'})).toBeVisible();
  await expect(root.locator('details[open]')).toHaveCount(0);
  await expect(root.getByText('Badges',{exact:true})).toBeVisible();
  const customize=root.getByRole('button',{name:'Customize',exact:true});
  await expect(customize).toBeVisible();
  await expect(root.locator(':scope > :last-child')).toHaveClass('trainer-showcase-footer');
  const shot=async(name)=>{if(process.env.TRAINER_SHOTS){await page.evaluate(async()=>{await document.fonts.ready;await Promise.all([...document.images].filter(i=>i.getBoundingClientRect().top<900).map(i=>i.decode().catch(()=>{})));});await page.screenshot({path:`${process.env.TRAINER_SHOTS}/${width}-${scheme}-${name}.png`,animations:'disabled',scale:'css'});}};
  await shot('trainer-showcase');
  await customize.scrollIntoViewIfNeeded();
  const [buttonBox,rootBox]=await Promise.all([customize.boundingBox(),root.boundingBox()]);
  expect(Math.abs(buttonBox.x+buttonBox.width/2-rootBox.x-rootBox.width/2)).toBeLessThan(2);
  await shot('trainer-bottom');
  await root.evaluate(e=>e.scrollTop=0);
  expect(await root.evaluate(e=>e.scrollWidth-e.clientWidth)).toBeLessThanOrEqual(1);
  if(advanced){
    await expect(card).toHaveAttribute('data-premium-card','platinum');
    await expect(root.getByRole('heading',{name:'Avery',exact:true})).toBeVisible();
    await expect(root.getByLabel('Seals',{exact:true}).locator('.trainer-card-pin')).toHaveCount(6);
    const sinnoh=card.getByRole('tab',{name:'sinnoh badges'});await sinnoh.click();await expect(sinnoh).toHaveAttribute('aria-selected','true');
    await expect(root.locator('.trainer-showcase-hunter')).toHaveText('Shiny Hunter I');
  }
  for(const title of ['Hall of Fame','Trophy Room','Adventure Log']){
    await card.getByRole('button',{name:title,exact:true}).click();
    await expect(card.getByRole('heading',{name:title,exact:true})).toBeVisible();
    await card.getByRole('button',{name:'Back',exact:true}).click();
    await expect(root.getByRole('button',{name:title,exact:true})).toBeFocused();
  }
  const details=root.locator('.trainer-profile-data');
  await details.locator('summary').click();await expect(details).toHaveAttribute('open','');
  await expect(details.getByText('Progress saved',{exact:true})).toBeVisible();
  await expect(details.getByText('Account type',{exact:true})).toBeVisible();
  await expect(details.getByRole('button',{name:/change your rival/})).toBeVisible();
  await details.getByRole('button',{name:/change your rival/}).click();
  await details.getByRole('textbox',{name:'Rival name'}).fill('Cedar');await page.keyboard.press('Enter');
  await expect(details.getByRole('button',{name:/Cedar: change/})).toBeVisible();
  if(advanced){
    await expect(details.getByText('Shiny odds',{exact:true})).toBeVisible();
    const cosmetics=root.getByRole('region',{name:'Cosmetics',exact:true});
    await cosmetics.getByRole('button',{name:/Cosmetics/}).click();
    await expect(cosmetics.getByRole('button',{name:'Remove Platinum trainer-card finish'})).toBeVisible();
    await cosmetics.scrollIntoViewIfNeeded();await shot('trainer-details');
  }
  expect(await root.evaluate(e=>e.scrollWidth-e.clientWidth)).toBeLessThanOrEqual(1);
  await card.getByRole('button',{name:'Customize',exact:true}).click();
  const cosmetics=page.getByRole('dialog',{name:'Trainer ID cosmetics'});
  await expect(cosmetics).toBeVisible();await cosmetics.getByRole('tab',{name:'Styles',exact:true}).click();await shot('customize');
  await cosmetics.getByRole('button',{name:'Close',exact:true}).click();await expect(card.getByRole('button',{name:'Customize',exact:true})).toBeFocused();
  await card.getByRole('button',{name:'Close Trainer ID'}).click();await expect(card).toHaveCount(0);
 });
}
