import { test, expect } from '@playwright/test';
import { setup } from '../server/test-support/hoenn-journey.js';
import { GUEST_KEY } from '../src/guest.js';
async function seed(page, away = false, quests = false, rods = false) {
 page.setDefaultTimeout(10000);
 const {store}=setup(), data=JSON.parse(store.getItem(GUEST_KEY));
 const p=data.player;
 Object.assign(p,{currentRegion:'kanto',regionsOpen:[],regionChampions:[],badges:['boulder','cascade'],rivalPending:false});
 p.trainerBattles.rival.done=[];
 if(rods) p.areaQuests={version:2,legacyGoodRod:false,legacyRods:[],baitCatches:['bug-1','bug-2','bug-3'],catches:Array.from({length:10},(_,i)=>`fish-${i}`),superCatches:Array.from({length:12},(_,i)=>({id:`survey-${i}`,species:['Magikarp','Goldeen','Poliwag'][i%3]})),eeveeExpedition:null,claimed:{}};
 if(quests) p.areaQuests={version:1,legacyGoodRod:false,catches:Array.from({length:10},(_,i)=>`actual-${i}`),eeveeExpedition:'completed-trip',claimed:{}};
 p.party=p.party.map((m,i)=>({...m,species:['Pidgey','Rattata','Bulbasaur','Charmander','Squirtle','Pikachu'][i],level:20,xp:0,moveIds:undefined}));
 if(away) p.idleExpedition={id:'away-test',seed:123,region:'route-1',method:'land',startedAt:Date.now(),endsAt:Date.now()+14400000,away:[p.party[0].id,p.party[5].id],team:[structuredClone(p.party[0]),structuredClone(p.party[5])],balls:0,great:0,ultra:0};
 const errors=[],calls=[];page.on('pageerror',e=>{errors.push(e.message);console.log('PAGE ERROR',e.message)});
 await page.route('**/api/**',r=>{calls.push(r.request().url());return r.abort()});
 await page.addInitScript(({saved})=>{
 localStorage.setItem('rivals.mode','guest');localStorage.setItem('rivals.guest.v1',saved);
 localStorage.setItem('rivals.tipsSeen.v1',JSON.stringify(['gym','trainers','research','quests','journal','pokemon','idle','oak-lab']));
 },{saved:JSON.stringify(data)});
 await page.goto('/'); await expect(page.getByRole('navigation',{name:'Main navigation'})).toBeVisible({timeout:30000});
 await expect(page.locator('.opening-animation')).toHaveCount(0);
 const got=page.getByRole('button',{name:'Got it',exact:true});if(await got.isVisible())await got.click();
 return {errors,calls};
}
const nav=p=>p.getByRole('navigation',{name:'Main navigation'});
async function kanto(p){await nav(p).getByRole('button',{name:/^Expeditions/}).click();await p.locator('.expedition-region').filter({hasText:'Kanto'}).click()}
test('location list survives tab round-trip and real back swipe at the same scroll position',async({page})=>{
 const {errors,calls}=await seed(page);await kanto(page);
 const target=page.getByRole('button',{name:'Open Route 11',exact:true});await page.evaluate(async()=>{await document.fonts.ready;await Promise.allSettled(document.getAnimations().filter(a=>a.effect?.getComputedTiming().iterations!==Infinity).map(a=>a.finished))});await target.scrollIntoViewIfNeeded();
 const y=await page.evaluate(()=>scrollY);expect(y).toBeGreaterThan(100);
 await target.click();await expect(page.locator('.expedition-title-row')).toContainText('Route 11');
 await nav(page).getByRole('button',{name:/^Home/}).click();await nav(page).getByRole('button',{name:/^Expeditions/}).click();
 await expect(page.locator('.expedition-title-row')).toContainText('Route 11');
 const client=await page.context().newCDPSession(page);
 await client.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:25,y:400}]});
 for(const x of [55,95,150,210,280,350])await client.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x,y:400}]});
 await client.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
 await expect(page.getByRole('searchbox',{name:'Find a location'})).toBeVisible();
 await page.waitForTimeout(700);expect(Math.abs((await page.evaluate(()=>scrollY))-y)).toBeLessThan(5);
 await page.screenshot({path:'/private/tmp/rivals-scroll-restored.png'});expect(errors).toEqual([]);expect(calls).toEqual([]);
});
test('picker shows fit beside name, type chips and HP; headers show tickets only',async({page})=>{
 const {errors,calls}=await seed(page);await kanto(page);
 await page.getByRole('searchbox',{name:'Find a location'}).fill('Route 1');
 await page.getByRole('button',{name:'Open Route 1',exact:true}).click();
 await expect(page.locator('.expedition-heading .money-pill')).toHaveCount(0);
 await page.getByRole('button',{name:'Idle Route 1',exact:true}).click();
 await page.getByRole('button',{name:/Expedition Party/i}).click();
 const row=page.locator('.idle-picker-party-row').filter({hasText:'Pidgey'});
 await expect(row.locator('.idle-picker-name')).toContainText('Great Fit');
 await expect(row.locator('.type')).toHaveCount(2);await expect(row.getByRole('meter',{name:'HP'})).toBeVisible();
 for(const viewport of [{width:320,height:740},{width:393,height:852},{width:852,height:393}]){
 await page.setViewportSize(viewport);expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
 await page.screenshot({path:`/private/tmp/rivals-picker-${viewport.width}.png`});}
 expect(errors).toEqual([]);expect(calls).toEqual([]);
});
test('away collection Pokémon remain movable and Home party remains accessible',async({page})=>{
 const {errors,calls}=await seed(page,true);
 const home=page.locator('.home-party-sprites .is-away');await expect(home).toHaveCount(2);await expect(home.first()).toBeEnabled();
 await nav(page).getByRole('button',{name:/^Pokémon|^My Pokémon/}).click();
 await page.getByRole('tab',{name:'Collection',exact:true}).click();
 const slot=page.locator('.storage-board .party-slots .is-away').first();await expect(slot).toBeEnabled();await slot.click();
 await page.getByRole('button',{name:'Move to box',exact:true}).click();
 await expect(page.locator('.box-grid .is-away')).toHaveCount(1);
 const p=await page.evaluate(()=>JSON.parse(localStorage.getItem('rivals.guest.v1')).player);
 expect(p.teamIds).not.toContain('qa-0');expect(p.idleExpedition.away).toContain('qa-0');
 await page.screenshot({path:'/private/tmp/rivals-away-storage.png'});expect(errors).toEqual([]);expect(calls).toEqual([]);
});

test('Lab field quest cards claim authoritative rewards once and remain readable in portrait and landscape',async({page})=>{
 const {errors,calls}=await seed(page,false,true);await page.getByRole('button',{name:'Open research',exact:true}).click();
 const fisher=page.getByRole('article',{name:'The fisherman’s challenge'});await expect(fisher).toContainText('10/10');
 await fisher.getByRole('button',{name:'Claim reward',exact:true}).click();await expect(page.getByRole('heading',{name:'Good Rod received',exact:true})).toBeVisible();
 await page.getByRole('button',{name:'Done',exact:true}).click();await expect(fisher.getByRole('button',{name:'Received',exact:true})).toBeDisabled();

 const eevee=page.getByRole('article',{name:'Eevee’s expedition'});await expect(eevee).toContainText('1/1');
 for(const size of [{width:320,height:740},{width:852,height:393},{width:393,height:852}]){
  await page.setViewportSize(size);await eevee.scrollIntoViewIfNeeded();expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
 }
 await page.screenshot({path:'/private/tmp/rivals-area-quests.png'});
 await eevee.getByRole('button',{name:'Claim reward',exact:true}).click();await expect(page.getByRole('heading',{name:'Eevee received',exact:true})).toBeVisible();
 await page.getByRole('button',{name:'Done',exact:true}).click();await expect(eevee.getByRole('button',{name:'Received',exact:true})).toBeDisabled();
 const saved=await page.evaluate(()=>JSON.parse(localStorage.getItem('rivals.guest.v1')).player);expect(saved.party.filter(c=>c.id===saved.gifts['celadon-eevee'].pokemonId)).toHaveLength(1);
 expect(errors).toEqual([]);expect(calls).toEqual([]);
});

test('all rod quest cards enforce the sequence and show fishing variety progress',async({page})=>{
 const {errors,calls}=await seed(page,false,false,true);await page.getByRole('button',{name:'Open research',exact:true}).click();const survey=page.getByRole('article',{name:'The angler’s field survey'});
 await expect(survey).toContainText('12/12');await expect(survey).toContainText('Different species: 3/3');await expect(survey.getByRole('button',{name:'Claim reward',exact:true})).toBeDisabled();

 const intro=page.getByRole('article',{name:'A fisherman’s first lesson'});await expect(intro).toContainText('3/3');await expect(intro).toContainText('Trainer Lv. 3');
 await intro.getByRole('button',{name:'Claim reward',exact:true}).click();await expect(page.getByRole('heading',{name:'Old Rod received',exact:true})).toBeVisible();await page.getByRole('button',{name:'Done',exact:true}).click();

 const good=page.getByRole('article',{name:'The fisherman’s challenge'});await expect(good).toContainText('Trainer Lv. 10');await good.getByRole('button',{name:'Claim reward',exact:true}).click();
 await expect(page.getByRole('heading',{name:'Good Rod received',exact:true})).toBeVisible();await page.getByRole('button',{name:'Done',exact:true}).click();
await expect(survey).toContainText('Trainer Lv. 20');
 for(const size of [{width:320,height:740},{width:852,height:393},{width:393,height:852}]){await page.setViewportSize(size);await survey.scrollIntoViewIfNeeded();expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true)}
 await page.screenshot({path:'/private/tmp/rivals-super-rod-quest.png'});await survey.getByRole('button',{name:'Claim reward',exact:true}).click();
 await expect(page.getByRole('heading',{name:'Super Rod received',exact:true})).toBeVisible();await page.getByRole('button',{name:'Done',exact:true}).click();await expect(survey.getByRole('button',{name:'Received',exact:true})).toBeDisabled();
 const saved=await page.evaluate(()=>JSON.parse(localStorage.getItem('rivals.guest.v1')).player);expect(Object.keys(saved.areaQuests.claimed)).toHaveLength(3);expect(saved.areaQuests.eeveeExpedition).toBeNull();
 expect(errors).toEqual([]);expect(calls).toEqual([]);
});

test("route Trainers start expanded and collapsing brings Area sightings closer", async ({ page }) => {
  await seed(page);
  await kanto(page);
  await page.getByRole("button", { name: "Open Route 11", exact: true }).click();
  const trainers = page.getByRole("region", { name: "Trainers", exact: true });
  const toggle = trainers.getByRole("button", { name: "Trainers", exact: true });
  const rows = trainers.locator(".trainer-row");
  const sightings = page.getByRole("heading", { name: "Area sightings", exact: true });
  const distance = () => page.evaluate(() => {
    const above = document.querySelector(".trainer-battles .section-title-row").getBoundingClientRect();
    const below = document.querySelector(".area-sightings").getBoundingClientRect();
    return below.top - above.bottom;
  });
  await expect(toggle).toHaveAttribute("aria-expanded", "true");
  await expect(rows.first()).toBeVisible();
  await expect(sightings).toBeVisible();
  const before = await distance();
  await toggle.click();
  await expect(toggle).toHaveAttribute("aria-expanded", "false");
  await expect(rows.first()).toBeHidden();
  expect(await distance()).toBeLessThan(before - 80);
  await toggle.click();
  await expect(toggle).toHaveAttribute("aria-expanded", "true");
  await expect(rows.first()).toBeVisible();
});
