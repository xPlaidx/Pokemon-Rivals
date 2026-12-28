import {test,expect} from '@playwright/test';
import {setup} from '../server/test-support/hoenn-journey.js';
import {GUEST_KEY} from '../src/guest.js';
async function start(page){
 const {store}=setup(),data=JSON.parse(store.getItem(GUEST_KEY));
 Object.assign(data.player,{currentRegion:'kanto',regionsOpen:[],regionChampions:[],itemUsage:{potion:15,basic:20,antidote:3},items:{potion:3,antidote:2}});data.player.trainerBattles.rival.done=[];
 await page.addInitScript(saved=>{if(sessionStorage.getItem('mart-browse-seed'))return;sessionStorage.setItem('mart-browse-seed','1');localStorage.setItem('rivals.mode','guest');localStorage.setItem('rivals.guest.v1',saved);localStorage.setItem('rivals.tipsSeen.v1',JSON.stringify(['idle','gym','trainers','research','quests','journal','pokemon','oak-lab']));},JSON.stringify(data));
 await page.goto('/');await expect(page.getByRole('navigation',{name:'Main navigation'})).toBeVisible();await expect(page.locator('.opening-animation')).toHaveCount(0);
 const got=page.getByRole('button',{name:'Got it',exact:true});if(await got.isVisible())await got.click();
 await shop(page);
}
async function shop(page){await page.getByRole('button',{name:'Open Bag',exact:true}).click();await page.getByRole('tab',{name:/^Pokémart/}).click();}
test('shop dropdown categories and sorting persist through navigation and reload; search and selling still work',async({page})=>{
 const errors=[];page.on('pageerror',e=>errors.push(e.message));await start(page);
 const category=page.getByRole('combobox',{name:'Item category'}),sort=page.getByRole('combobox',{name:'Sort items'});
 await expect(category.locator('option')).toHaveText(['All Items','Not Owned','New','Heals','Status','TM','Vitamins','Balls','Evolution','Held','Berries']);
 await expect(sort.locator('option')).toHaveText(['Alphabetical','Type','Price high','Price low','Most used']);
 await category.selectOption('heals');await sort.selectOption('price-high');
 await expect(page.locator('li.mart-card:not([data-item-group=special])').first()).toHaveAttribute('data-item-id','fullrestore');
 await expect(page.locator('li.mart-card[data-item-id="antidote"]')).toHaveCount(0);
 await page.getByRole('navigation',{name:'Main navigation'}).getByRole('button',{name:/^Home/}).click();await shop(page);
 await expect(category).toHaveValue('heals');await expect(sort).toHaveValue('price-high');
 await page.reload();await expect(page.locator('.opening-animation')).toHaveCount(0);await shop(page);
 await expect(category).toHaveValue('heals');await expect(sort).toHaveValue('price-high');
 await sort.selectOption('most-used');await expect(page.locator('li.mart-card:not([data-item-group=special])').first()).toHaveAttribute('data-item-id','potion');
 await category.selectOption('berries');await expect(page.locator('li.mart-card[data-item-id="potion"]')).toHaveCount(0);for(const c of await page.locator('li.mart-card').all())expect(await c.getAttribute('data-item-id')).toMatch(/berry$/);
 await category.selectOption('status');await expect(page.locator('li.mart-card[data-item-id="antidote"]')).toBeVisible();await expect(page.locator('li.mart-card[data-item-id="potion"]')).toHaveCount(0);
 for(const size of [{width:393,height:852},{width:320,height:568},{width:852,height:393}]){
  await page.setViewportSize(size);await category.scrollIntoViewIfNeeded();
  const r=await page.locator('.mart-toolbar').evaluate(e=>{const r=e.getBoundingClientRect();return {x:r.x,right:r.right,scroll:e.scrollWidth,width:e.clientWidth}});
  expect(r.x>=0&&r.right<=size.width&&r.scroll<=r.width+1).toBe(true);
  await page.screenshot({path:`work/mart-browse/mart-${size.width}.png`});
 }
 await page.getByRole('button',{name:'Search items',exact:true}).click();await page.getByRole('searchbox',{name:'Filter items'}).fill('antidote');await expect(page.locator('li.mart-card')).toHaveCount(1);await page.getByRole('button',{name:'Close item search',exact:true}).click();
 await expect(category).toHaveValue('status');await expect(sort).toHaveValue('most-used');
 await page.getByRole('button',{name:'Sell items',exact:true}).click();await expect(category).toBeDisabled();await expect(page.getByRole('button',{name:/Sell Potion,/})).toBeVisible();await page.getByRole('button',{name:'Back to shop',exact:true}).click();await expect(category).toHaveValue('status');
 expect(errors).toEqual([]);
});

test('Not Owned shows zero-stock items, respects search, and updates after purchase', async ({page}) => {
 await page.setViewportSize({width:393,height:852});
 await page.emulateMedia({colorScheme:"dark"});
 await page.addInitScript(() => localStorage.setItem('rivals.menuPreview.v1','1'));
 await start(page);
 const category=page.getByRole('combobox',{name:'Item category'});
 const row=id=>page.locator(`li.mart-card[data-item-id="${id}"]`);
 await expect(row('potion')).toBeVisible();
 const preview=process.env.MART_FILTER_PREVIEW;
 if(preview) await page.screenshot({path:preview+'/Pokémart - All Items.png'});
 await category.selectOption('not-owned');
 await expect(row('potion')).toHaveCount(0);
 await expect(row('antidote')).toHaveCount(0);
 await expect(row('basic')).toHaveCount(0);
 await expect(row('paralyzeheal')).toBeVisible();
 if(preview) await page.screenshot({path:preview+'/Pokémart - Not Owned.png'});
 await page.getByRole('button',{name:'Search items',exact:true}).click();
 const search=page.getByRole('searchbox',{name:'Filter items'});
 await search.fill('antidote');
 await expect(page.getByText('No matching items you don’t own.')).toBeVisible();
 await search.fill('paralyze heal');
 await expect(row('paralyzeheal')).toBeVisible();
 await page.getByRole('button',{name:'Close item search',exact:true}).click();
 await page.reload();
 await expect(page.locator('.opening-animation')).toHaveCount(0);
 await shop(page);
 await expect(category).toHaveValue('not-owned');
 await row('paralyzeheal').getByRole('button',{name:'Select Paralyze Heal'}).click();
 await row('paralyzeheal').getByRole('button',{name:/^Buy 1 now/}).click();
 await expect(row('paralyzeheal')).toHaveCount(0);
});
