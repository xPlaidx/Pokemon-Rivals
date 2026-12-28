import { expect, test } from "@playwright/test";
import { setup } from "../server/test-support/hoenn-journey.js";
import { GUEST_KEY } from "../src/guest.js";
import { encodeBuildCode } from "../src/build-codes.js";
test.beforeEach(async ({page})=>page.clock.setFixedTime(new Date("2026-12-08T15:00:00Z")));
const button=(scope,name)=>scope.getByRole("button",{name,exact:true});
async function open(page,count) {
  const save=JSON.parse(setup().store.getItem(GUEST_KEY));
  const p=save.player;Object.assign(p,{currentRegion:"kanto",regionsOpen:[],regionChampions:[],badges:[]});p.trainerBattles.rival.done=[];
  const mon=p.party[0];delete p.buildCapacity;
  p.builds=Array.from({length:count},(_,i)=>({id:"b-"+i,pokemonId:mon.id,name:"Preset "+String(i).padStart(2,"0"),moves:[mon.moveIds[0]],item:null}));
  await page.route("**/api/**",r=>r.abort());
  await page.addInitScript(({key,save})=>{
    if(!localStorage.getItem(key))localStorage.setItem(key,JSON.stringify(save));
    localStorage.setItem("rivals.mode","guest");localStorage.setItem("rivals.whats-changed.v1","999.9.9");
    localStorage.setItem("rivals.tipsSeen.v1",JSON.stringify(["friends","journal","research"]));
    localStorage.setItem("rivals.palette","rivals");localStorage.setItem("rivals.appearance","dark");
  },{key:GUEST_KEY,save});
  await page.emulateMedia({colorScheme:"dark",reducedMotion:"reduce"});
  await page.goto("/");
  await button(page,"Battles").tap();await button(page,"Competitive Teams").tap();await button(page,"Builds").tap();
  return {mon,read:()=>page.evaluate(key=>JSON.parse(localStorage.getItem(key)).player,GUEST_KEY)};
}
async function importOne(page,mon,name) {
  await button(page,"Import code").tap();const sheet=page.getByRole("dialog",{name:"Import build code"});
  await sheet.getByRole("textbox",{name:"Build code"}).fill(encodeBuildCode(mon,{name,moves:[mon.moveIds[0]],item:null}));
  await button(sheet,"Preview build").tap();await expect(button(sheet,"Save build")).toBeEnabled();
  await button(sheet,"Save build").tap();await expect(sheet).toHaveCount(0);
}
test("capacity expands on the 50th save and remains after deleting a build",async({page})=>{
  const {mon,read}=await open(page,49);
  const cap=page.getByLabel("Build storage",{exact:true});
  await expect(cap).toHaveText("49/60");
  await page.screenshot({path:"../qa/build-capacity-before.png",animations:"disabled"});
  await importOne(page,mon,"Threshold");
  await expect(cap).toHaveText("50/70");
  expect((await read()).buildCapacity).toBe(70);
  await page.screenshot({path:"../qa/build-capacity-after.png",animations:"disabled"});
  await button(page,"More actions for Threshold").tap();
  await button(page,"Delete").tap();
  await button(page,"Delete build").tap();
  await expect(cap).toHaveText("49/70");
  expect((await read()).buildCapacity).toBe(70);
  // Narrow and landscape header stays inside the actual viewport.
  for (const size of [{width:320,height:568},{width:852,height:393}]){
    await page.setViewportSize(size);const rect=await cap.boundingBox();expect(rect.x+rect.width).toBeLessThanOrEqual(size.width);
  }
});
test("duplicate and import are usable at and above the previous 60-build limit",async({page})=>{
  const {mon,read}=await open(page,60);
  const cap=page.getByLabel("Build storage",{exact:true});
  await expect(cap).toHaveText("60/80");
  await button(page,"More actions for Preset 00").tap();await button(page,"Duplicate").tap();
  await expect(cap).toHaveText("61/80");
  await importOne(page,mon,"Beyond sixty");
  await expect(cap).toHaveText("62/80");
  expect((await read()).builds.length).toBe(62);
  expect((await read()).builds.slice(0,60).every((b,i)=>b.id==="b-"+i)).toBe(true);
});
