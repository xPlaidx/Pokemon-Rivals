import { test, expect } from "@playwright/test";
import { setup } from "../server/test-support/hoenn-journey.js";
import { GUEST_KEY } from "../src/guest.js";

async function load(page, solo = false) {
  const {store,client}=setup();
  const d=JSON.parse(store.getItem(GUEST_KEY));
  Object.assign(d.player,{trainerId:"synthetic-owner",currentRegion:"kanto",regionsOpen:[],regionChampions:[],badges:[],christmasGift2026:{claimedAt:Date.now()}});
  d.player.trainerBattles.rival.done=[];
  store.setItem(GUEST_KEY,JSON.stringify(d));
  const state=solo?client.api("expedition",{region:"route-1",method:"land"}):d;
  let me=state.player;
  if(!solo) {
    me.party.push(...Array.from({length:140},(_,i)=>({...me.party[0],id:"test-"+i,species:"Eevee"})));
    delete me.boxSlots;
    store.setItem(GUEST_KEY,JSON.stringify(d));
    me=client.api('me');
  }
  const calls=[];
  await page.emulateMedia({reducedMotion:"reduce"});
  await page.addInitScript(()=>{
    Object.assign(localStorage,{"rivals.token":"synthetic","rivals.token.server":"","rivals.whats-changed.v1":"999.9.9","rivals.tipsSeen.v1":JSON.stringify(["pokemon","research","journal","quests","friends","battle","battle-shortcut"])});
  });
  await page.addLocatorHandler(page.getByRole("dialog",{name:"Delibird Special Delivery"}),d=>d.getByRole("button",{name:"Later"}).click());
  await page.addLocatorHandler(page.getByRole("button",{name:"Got it",exact:true}),b=>b.click());
  await page.route("**/api/**",async r=>{
    const path=new URL(r.request().url()).pathname.slice(5);
    calls.push([path,r.request().method()]);
    const json={me,battle:state.battle??null,rooms:[],friends:{friends:[],incoming:[],outgoing:[]},alerts:{requests:[],outgoing:[],friends:[],challenges:[]},health:{battleRoomPreview:1},"battle-rooms":[]};
    await r.fulfill({json:Object.hasOwn(json,path)?json[path]:[]});
  });
  await page.goto("/");
  await expect(page.locator(".screen-home")).toBeVisible();
  return {me,calls,tab:name=>page.getByRole("navigation",{name:"Main navigation"}).getByRole("button",{name}).click()};
}

test("saved encounter takes priority over Items with no replay",async({page})=>{
 const {calls,tab}=await load(page,true);
 await tab(/^Items/);
 await page.reload();
 await expect(page.locator(".move-grid")).toBeVisible({timeout:15000});
 expect(calls.filter(([p,m])=>m==="POST"&&["move","expedition","flee","catch"].includes(p))).toEqual([]);
});
test("account mismatch and immediate reload fall back to Home",async({page})=>{
 const {me,tab}=await load(page);
 await tab(/^Items/);me.trainerId="second";
 await page.reload();await expect(page.locator(".screen-home")).toBeVisible();
 await tab(/^Items/);await page.reload();
 await expect(page.locator('[data-tab=items][aria-current=page]')).toBeVisible();
 await page.reload();await expect(page.locator(".screen-home")).toBeVisible();
});
test("selection spans result pages and clearing search returns to boxes",async({page})=>{
 const {tab}=await load(page);
 await tab(/^Pokémon/);
 await page.getByRole("tab",{name:"Collection",exact:true}).click();
 const search=page.getByRole("searchbox",{name:"Search Pokémon"});
 await search.fill("Eevee");
 const tiles=page.locator(".box-grid button");
 await expect(tiles).toHaveCount(48);
 await page.getByRole("button",{name:"Select",exact:true}).click();
 await tiles.first().click();
 await page.getByRole("button",{name:"Next results"}).click();
 await tiles.first().click();
 await expect(page.locator(".release-count")).toHaveText("Compare 2");
 await page.getByRole("button",{name:"Previous results"}).click();
 await expect(tiles.first()).toHaveAttribute("aria-pressed","true");
 await page.getByRole("button",{name:"Done",exact:true}).click();
 await search.fill("");
 await expect(page.getByRole("button",{name:"Next results"})).toHaveCount(0);
});
