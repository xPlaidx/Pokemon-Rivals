import { test, expect } from '@playwright/test';
import { setup } from '../server/test-support/hoenn-journey.js';
import { GUEST_KEY, SIMULATED_KEY } from '../src/guest.js';

async function openFrontier(page) {
  const { store } = setup(), d = JSON.parse(store.getItem(GUEST_KEY)), p = d.player;
  Object.assign(p, { simulated: true, simRegionLock: true, currentRegion: 'kanto', regionsOpen: [], regionChampions: [], teamIds: p.party.slice(0, 3).map(c => c.id) });
  p.trainerBattles.rival.done = [];
  p.items = { ...p.items, quickclaw: 2, focusband: 2 };
  p.tower = { bp: 22, best: 14, symbols: {}, run: null };
  await page.addInitScript(({ d, key }) => {
    localStorage.setItem('rivals.mode', 'simulated');
    localStorage.setItem('rivals.appearance','dark');
    localStorage.setItem(key, JSON.stringify(d));
    localStorage.setItem('rivals.whats-changed.v1', '1.6.4');
  }, { d, key: SIMULATED_KEY });
  await page.goto('/');
  await expect(page.locator('.opening-animation')).toHaveCount(0);
  const close = page.getByRole('button', { name: "Close what's changed" });
  if (await close.isVisible()) await close.click();
  await page.getByRole('navigation', { name: 'Main navigation' }).getByRole('button', { name: /^Battles/ }).click();
  await page.getByRole('button', { name: 'Explore the Frontier' }).click();
}

test("Tower actual reference",async({page})=>{
 await page.setViewportSize({width:393,height:852});
 await page.addLocatorHandler(page.getByRole("button",{name:"Got it",exact:true}),b=>b.click());
 await page.addLocatorHandler(page.getByRole("dialog",{name:/Season countdown|Season welcome|Season ending/}).getByRole("button",{name:"Continue",exact:true}),async b=>b.click());
 await openFrontier(page);
 await page.getByRole("button",{name:/Battle Tower/}).click();
 const tower=page.getByRole("dialog",{name:"Enter the Battle Tower"});
 if(!(await tower.isVisible())){
   const guide=page.getByRole("dialog").filter({hasText:/Battle Tower/});
   const cont=guide.getByRole("button",{name:/Continue|Got it|Enter/}).last();if(await cont.isVisible())await cont.click();
 }
 await expect(tower).toBeVisible();
 const party=tower.locator(".party-slots > button");
 for(const n of [0,1,2])await party.nth(n).click();
 const item=tower.getByRole("button",{name:/^Held item for Dragonite:/});await item.click();
 const picker=tower.getByRole("group",{name:"Choose held item for Dragonite"});
 await expect(picker.getByRole("button",{name:"No item",exact:true})).toBeVisible();
 await picker.scrollIntoViewIfNeeded();
 await tower.screenshot({path:"../qa/tower-actual.png",animations:"disabled",scale:"css"});
 const search=picker.getByRole("searchbox");await search.fill("quick");
 await tower.screenshot({path:"../qa/tower-search.png",animations:"disabled",scale:"css"});
 const style=await picker.evaluate(el=>({picker:Object.fromEntries(["backgroundColor","borderRadius","padding","gap"].map(k=>[k,getComputedStyle(el)[k]])),input:Object.fromEntries(["fontSize","minHeight","borderRadius"].map(k=>[k,getComputedStyle(el.querySelector("input"))[k]])),button:Object.fromEntries(["backgroundColor","borderRadius","fontSize","minHeight","padding"].map(k=>[k,getComputedStyle(el.querySelector("button"))[k]]))}));
 console.log("tower styles",JSON.stringify(style));
});
