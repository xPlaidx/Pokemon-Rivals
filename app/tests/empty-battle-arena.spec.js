import { test, expect } from "@playwright/test";
import { setup } from "../server/test-support/hoenn-journey.js";
import { GUEST_KEY } from "../src/guest.js";
import path from "node:path";
const legacy = !!process.env.RIVALS_ARENA_BASELINE;
const nav = page => page.getByRole("navigation", {name:"Main navigation"});
const showBattle = page => page.evaluate(()=>window.dispatchEvent(new Event("rivals:open-battle")));
const directBattle = page => page.evaluate(()=>window.dispatchEvent(new CustomEvent("rivals:go",{detail:{page:"battle"}})));
async function open(page,{solo=false,missing=false,failFirst=false}={}) {
  const {store,client}=setup();
  const save=JSON.parse(store.getItem(GUEST_KEY));
  Object.assign(save.player,{name:"PreviewTrainer",trainerId:"qa-arena",currentRegion:"kanto",regionsOpen:[],regionChampions:[],badges:[]});
  save.player.trainerBattles.rival.done=[];
  store.setItem(GUEST_KEY,JSON.stringify(save));
  const state=solo||missing ? client.api("expedition",{region:"route-1",method:"land"}) : save;
  await page.clock.setFixedTime(new Date("2026-12-15T15:00:00Z"));
  await page.emulateMedia({reducedMotion:"reduce",colorScheme:"dark"});
  await page.addInitScript(()=>{
    localStorage.setItem("rivals.token","qa-battle-route");
    localStorage.setItem("rivals.token.server","");
    localStorage.setItem("rivals.whats-changed.v1","999.9.9");
    localStorage.setItem("rivals.tipsSeen.v1",JSON.stringify(["pokemon","journal","quests","research","friends","daycare","gym","trainers","idle"]));
  });
  let battleReads=0;const writes=[];
  await page.route("**/api/**",route=>{
    const req=route.request(), endpoint=new URL(req.url()).pathname.slice(5);
    if(req.method()==="POST") writes.push(endpoint);
    if(endpoint==="battle"){
      battleReads++;
      if(missing&&battleReads===1)return route.fulfill({json:null});
      if(failFirst&&battleReads===2)return route.fulfill({status:503,json:{error:"Connection interrupted"}});
      return route.fulfill({json:state.battle??null});
    }
    const data={health:{ok:true,apiVersion:1,battleRoomPreview:1,friendRivalries:1,frontierExpansion:1,frontierSeasons:1,parallelIdleVersion:1,idleSpecialBallsVersion:1},me:state.player,rooms:[],"battle-rooms":[],friends:{friends:[{name:"Trainer Friend",online:true}],incoming:[],outgoing:[],loaded:true},alerts:{requests:[],outgoing:[],friends:[],challenges:[],messages:[],groupMessages:[]},messages:{messages:[{id:1,sender:"Trainer Friend",text:"Want to battle?",kind:"battle",sentAt:Date.now()}],hasOlder:false,typing:false},groups:{groups:[]},trades:{trades:[]},"rivals/stats":{}};
    return route.fulfill({json:Object.hasOwn(data,endpoint)?data[endpoint]:{}});
  });
  await page.goto("/");
  await expect(nav(page)).toBeVisible();
  await expect(page.locator(".opening-animation")).toHaveCount(0);
  return {writes,reads:()=>battleReads};
}
async function expectModern(page){
  await expect(page.getByRole("heading",{name:"Battles",exact:true})).toBeVisible();
  await expect(page.getByText("Ready to make your move?",{exact:true})).toHaveCount(0);
  await expect(page.locator(".battle-empty")).toHaveCount(0);
}
test("stale Resume battle action never opens an obsolete arena",async({page})=>{
  await open(page);
  await showBattle(page);
  if(legacy){
    await expect(page.getByText("Ready to make your move?",{exact:true})).toBeVisible();
    await page.screenshot({path:path.resolve("../qa/before.png")});
    return;
  }
  await expectModern(page);
  await page.screenshot({path:path.resolve("../qa/after.png")});
  for(const [width,height] of [[320,740],[852,393]]){
    await page.setViewportSize({width,height});
    await directBattle(page);
    await expectModern(page);
  }
});
test("challenge from the actual friend chat and close team picker",async({page})=>{
  const {writes}=await open(page);
  await nav(page).getByRole("button",{name:/^Battles/}).click();
  await page.getByRole("button",{name:"Message Trainer Friend",exact:true}).click({timeout:12000});
  const messages=page.getByRole("dialog",{name:"Messages",exact:true});
  await messages.getByRole("button",{name:"Battle Trainer Friend",exact:true}).click({timeout:12000});
  const setup=page.getByRole("dialog",{name:"Battle Trainer Friend",exact:true});
  await expect(setup).toBeVisible();
  await setup.getByRole("button",{name:"Close",exact:true}).first().click();
  if(legacy){await expect(page.getByText("Ready to make your move?",{exact:true})).toBeVisible();return;}
  await expectModern(page);
  expect(writes.filter(x=>/^(battle-rooms|friends\/challenge|ffa|quads)/.test(x))).toEqual([]);
});
test("live solo battle still opens via resume action and Battles tab",async({page})=>{
  await open(page,{solo:true});
  await showBattle(page);
  await expect(page.locator(".move-grid")).toBeVisible();
  await expect(page.locator(".battle-empty")).toHaveCount(0);
  await nav(page).getByRole("button",{name:/^Home/}).click();
  await nav(page).getByRole("button",{name:/^Battles/}).click();
  await expect(page.locator(".move-grid")).toBeVisible();
});
test("saved encounter with missing arena restores without starting a new battle",async({page})=>{
  const {writes,reads}=await open(page,{missing:true});
  await showBattle(page);
  await expect(page.locator(".move-grid")).toBeVisible();
  expect(reads()).toBe(2);
  expect(writes.filter(x=>/^(expedition|flee|battle)$/.test(x))).toEqual([]);
});
test("failed restore offers retry and never shows legacy card",async({page})=>{
  const {writes,reads}=await open(page,{missing:true,failFirst:true});
  await showBattle(page);
  await expect(page.getByText("Couldn’t restore this encounter.",{exact:true})).toBeVisible();
  await expect(page.locator(".battle-empty")).toHaveCount(0);
  await page.getByRole("button",{name:"Try again",exact:true}).click();
  await expect(page.locator(".move-grid")).toBeVisible();
  expect(reads()).toBe(3);
  expect(writes.filter(x=>/^(expedition|flee|battle)$/.test(x))).toEqual([]);
});
