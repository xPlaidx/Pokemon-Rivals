import { test, expect } from "@playwright/test";
import { setup } from "../server/test-support/hoenn-journey.js";
import { GUEST_KEY } from "../src/guest.js";

test.beforeEach(async ({page}) => page.clock.setFixedTime(new Date("2026-12-08T15:00:00Z")));

async function open(page, {gym=true, preview=true, league=false}={}) {
  await page.emulateMedia({colorScheme:"dark",reducedMotion:"reduce"});
  const { store } = setup();
  const save = JSON.parse(store.getItem(GUEST_KEY));
  const p = save.player, now = Date.now();
  Object.assign(p, {currentRegion:"kanto", regionsOpen:[], regionChampions:[], badges:["boulder"], teamIds:p.teamIds.slice(0,3), items:{maxrevive:3,ether:2,potion:3,rarecandy:5}});
  p.trainerBattles.rival.done=[];
  if (gym) p.gymRun={active:true,gym:"cerulean-gym",area:"cerulean-gym",region:"kanto",step:1,teamIds:p.teamIds,startedAt:now};
  if (league) p.leagueRun={active:true,region:"kanto",step:1,startedAt:now};
  p.party[0].cond = {hp:0, maxhp:342, pp:{}, at:now, hold:gym||league};
  p.party[1].cond = {hp:100, maxhp:400, pp:{earthquake:1}, at:now, hold:gym};
  p.party[2].cond = {hp:500,maxhp:500,pp:{},at:now,hold:gym};
  await page.route("**/api/**", r=>r.abort());
  await page.addInitScript(({save,preview})=>{
    localStorage.setItem("rivals.mode","guest");
    localStorage.setItem("rivals.guest.v1",JSON.stringify(save));
    localStorage.setItem("rivals.menuPreview.v1",preview?"1":"0");
    localStorage.setItem("rivals.whats-changed.v1","999.9.9");
    localStorage.setItem("rivals.motion","reduced");
    localStorage.setItem("rivals.palette","rivals");
    localStorage.setItem("rivals.appearance","dark");
    localStorage.setItem("rivals.tipsSeen.v1",JSON.stringify(["gym","trainers","pokemon","expeditions","journal","research"]));
  },{save,preview});
  await page.goto("/");
  await expect(page.locator(".opening-animation")).toHaveCount(0);
  const nav = page.getByRole("navigation",{name:"Main navigation"});
  if(gym){
    await nav.getByRole("button",{name:/^Expeditions/}).click();
    await page.getByRole("region",{name:"Gym Trainers"}).getByRole("button",{name:"Bag",exact:true}).click();
  } else await nav.getByRole("button",{name:/^Items/}).click();
  await expect(page.getByRole("heading",{name:"Items",exact:true})).toBeVisible();
  if(gym) await page.getByLabel("Show",{exact:true}).selectOption("Healing");
  return {read:()=>page.evaluate(()=>JSON.parse(localStorage.getItem("rivals.guest.v1")).player)};
}
async function pickItem(page, name) {
  const item=page.locator(".compact-item-entry").filter({has:page.getByRole("button",{name:new RegExp("^"+name+"(?: |$)")})}).first().locator(".compact-item-summary");
  await item.click();
  await page.getByRole("button",{name:"Find Pokémon",exact:true}).click();
  return page.getByRole("region",{name:"Choose an item recipient"});
}

test("Gym Bag Max Revive applies one item directly, without confirmation or quantity",async({page})=>{
  const {read}=await open(page);
  const picker=await pickItem(page,"Max Revive");
  await expect(picker.getByRole("button",{name:/Mewtwo/})).toBeEnabled();
  await expect(picker.getByRole("button",{name:/Dragonite/})).toBeDisabled();
  await expect(picker.getByRole("button",{name:/Lugia/})).toHaveCount(0);
  await expect(picker.getByText(/HP: 0 →/)).toBeVisible();
  expect((await read()).items.maxrevive).toBe(3);
  await page.screenshot({path:"../qa/gym-max-revive-picker.png",animations:"disabled"});
  await picker.getByRole("button",{name:/Mewtwo/}).click();
  await expect.poll(async()=>(await read()).items.maxrevive).toBe(2);
  await expect(page.getByRole("heading",{name:"Items",exact:true})).toBeVisible();
  await expect(page.locator(".bag-selected-recipient")).toHaveCount(0);
  expect((await read()).party[0].cond.hp).toBeGreaterThan(0);
  expect((await read()).gymRun.active).toBe(true);
  await page.screenshot({path:"../qa/gym-max-revive-used.png",animations:"disabled"});
});
test("Gym Bag Ether asks for a depleted move within Find Pokémon; cancel spends nothing",async({page})=>{
  const {read}=await open(page);
  const picker=await pickItem(page,"Ether");
  await picker.getByRole("button",{name:/Dragonite/}).click();
  const moves=picker.getByRole("region",{name:"Choose a move"});
  await expect(moves.getByRole("button",{name:/Earthquake/})).toBeEnabled();
  await expect(moves.getByRole("button",{name:/Rock Slide/})).toBeDisabled();
  expect((await read()).items.ether).toBe(2);
  await page.screenshot({path:"../qa/gym-ether-move.png",animations:"disabled"});
  await picker.getByRole("button",{name:"Back to Pokémon"}).click();
  await expect(picker.getByRole("button",{name:/Dragonite/})).toBeVisible();
  expect((await read()).items.ether).toBe(2);
  await picker.getByRole("button",{name:/Dragonite/}).click();
  await moves.getByRole("button",{name:/Earthquake/}).click();
  await expect.poll(async()=>(await read()).items.ether).toBe(1);
  expect((await read()).party[1].cond.pp.earthquake).toBeGreaterThan(1);
  await expect(page.locator(".bag-selected-recipient")).toHaveCount(0);
});
test("ordinary Bag still confirms Max Revive rather than applying on selection",async({page})=>{
  const {read}=await open(page,{gym:false});
  const picker=await pickItem(page,"Max Revive");
  await picker.getByRole("button",{name:/Mewtwo/}).click();
  await expect(page.locator(".bag-selected-recipient")).toContainText("Mewtwo");
  expect((await read()).items.maxrevive).toBe(3);
  await page.getByRole("button",{name:"Use Max Revive",exact:true}).click();
  await expect.poll(async()=>(await read()).items.maxrevive).toBe(2);
});

test("League run healing is direct even when opened from the navigation Bag",async({page})=>{
  const {read}=await open(page,{gym:false,league:true});
  const picker=await pickItem(page,"Max Revive");
  await expect(picker.getByRole("tab",{name:"Collection"})).toHaveCount(0);
  await picker.getByRole("button",{name:/Mewtwo/}).click();
  await expect.poll(async()=>(await read()).items.maxrevive).toBe(2);
  await expect(page.locator(".bag-selected-recipient")).toHaveCount(0);
});
test("legacy Gym Bag also applies one item upon choosing the Pokémon",async({page})=>{
  const {read}=await open(page,{preview:false});
  await page.locator('section[data-item-id="maxrevive"]').click();
  await page.getByRole("dialog").getByRole("button",{name:/Use/}).click();
  await page.getByRole("button",{name:/Mewtwo/}).click();
  await expect.poll(async()=>(await read()).items.maxrevive).toBe(2);
  await expect(page.locator(".item-confirm-popup")).toHaveCount(0);
});
