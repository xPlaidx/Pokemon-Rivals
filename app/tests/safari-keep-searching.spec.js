import {test,expect} from "@playwright/test";
import {setup} from "../server/test-support/hoenn-journey.js";
import {GUEST_KEY} from "../src/guest.js";
import {startSafari,safariSearch} from "../shared/safari.js";
import {creature} from "../server/game.js";
import {catalog} from "../shared/game-data.js";
async function enter(page,{lastStep=false,stepsLeft=null}={}) {
 const {store}=setup(), d=JSON.parse(store.getItem(GUEST_KEY)), p=d.player;
 p.currentRegion="kanto";p.regionsOpen=[];p.regionChampions=[];p.trainerBattles.rival.done=[];p.badges=["boulder","cascade","thunder","rainbow"];p.tickets=9;
 p.pokedex.seen=Object.keys(catalog.pokemon);
 startSafari(p,{now:Date.parse("2026-12-14T16:00:00Z")});
 safariSearch(p,{area:"north",mode:"grass"},{creature,randomInt:()=>0});
 if(lastStep)p.safari.searches=0;
 if(stepsLeft!==null)p.safari.searches=stepsLeft;
 await page.clock.setFixedTime(new Date("2026-12-14T16:00:00Z"));
 await page.emulateMedia({colorScheme:"dark"});
 await page.addInitScript(({d,key})=>{
  localStorage.setItem("rivals.mode","guest");localStorage.setItem(key,JSON.stringify(d));localStorage.setItem("rivals.whats-changed.v1","999.9.9");localStorage.setItem("rivals.tipsSeen.v1",JSON.stringify(["safari","pokemon","trainers","gym"]));window.safariRolls=[];crypto.getRandomValues=array=>array.fill(window.safariRolls.shift()??0);
 },{d,key:GUEST_KEY});
 await page.goto("/");await expect(page.locator(".opening-animation")).toHaveCount(0);
 const close=page.getByRole("button",{name:"Close what's changed"});if(await close.isVisible())await close.click();
 await page.getByRole("navigation",{name:"Main navigation"}).getByRole("button",{name:/^Expeditions/}).click();
 await page.getByRole("button",{name:/^Kanto .*destinations/}).click();
 await page.getByRole("button",{name:"Open Safari Zone",exact:true}).click();
 await expect(page.locator(".safari-encounter")).toBeVisible();
}
const save=page=>page.evaluate(key=>JSON.parse(localStorage.getItem(key)).player,GUEST_KEY);
test("Keep Searching on actual Safari encounter: one step, same area, same mode, no balls used",async({page})=>{
 await enter(page);
 const old=(await save(page)).safari;
 const search=page.getByRole("button",{name:/Keep Searching/});
 const leave=page.getByRole("button",{name:/^Leave Let it go/});
 await expect(search).toBeEnabled();await expect(leave).toBeVisible();
 await expect(search).toHaveClass(/safari-action--keep-searching/);await expect(leave).toHaveClass(/safari-action--leave/);
 await expect(leave).toHaveClass(/secondary/);await expect(search).toHaveClass(/secondary/);
 const color=locator=>locator.evaluate(el=>getComputedStyle(el).backgroundColor);
 expect(await color(leave)).toBe(await color(page.getByRole("button",{name:/^Bait/})));
 expect(await color(search)).toBe(await color(leave));
 await expect(page.locator(".safari-action-divider")).toBeVisible();
 
 
 for(const width of [320,393]){
   await page.setViewportSize({width,height:852});
   expect(await page.locator(".safari-actions").evaluate(el=>el.scrollWidth<=el.clientWidth)).toBe(true);
   const [a,b]=await Promise.all([search.boundingBox(),leave.boundingBox()]);
   expect(Math.abs(a.y-b.y)).toBeLessThan(2);
 }
 if(process.env.RIVALS_SAFARI_PREVIEW)await page.screenshot({path:process.env.RIVALS_SAFARI_PREVIEW+"/Safari keep searching.png"});
 await search.click();
 await expect.poll(async()=>(await save(page)).safari.searches).toBe(old.searches-1);
 const next=(await save(page)).safari;expect(next.area).toBe(old.area);expect(next.mode).toBe(old.mode);expect(next.balls).toBe(old.balls);expect(next.report.escaped.length).toBe(old.report.escaped.length+1);expect(next.encounter.mon.id).not.toBe(old.encounter.mon.id);
 await expect(page.locator(".safari-encounter")).toBeVisible();await expect(page.locator(".safari-plan")).toHaveCount(0);
 await search.click();await expect.poll(async()=>(await save(page)).safari.searches).toBe(old.searches-2);
 await leave.click();await expect(page.locator(".safari-plan")).toBeVisible();expect((await save(page)).safari.searches).toBe(old.searches-2);
});
test("No steps remaining disables Keep Searching, retains catch or leave",async({page})=>{
 await enter(page,{lastStep:true});
 await expect(page.getByRole("button",{name:/Keep Searching/})).toBeDisabled();
 await expect(page.getByRole("button",{name:/Keep Searching/})).toContainText("No steps left");
 await expect(page.getByRole("button",{name:/Throw Safari Ball/})).toBeEnabled();
 await page.getByRole("button",{name:/^Leave Let it go/}).click();await expect(page.locator(".safari-report")).toBeVisible();
});

const rolls = (page,values) => page.evaluate(values=>{window.safariRolls=values},values);
test("Keep Searching keeps finds and empty walks on the encounter screen, then finds another Pokémon",async({page},info)=>{
 await enter(page);
 const before=await save(page), run=before.safari;
 const search=page.getByRole("button",{name:/Keep Searching/});
 const result=page.getByRole("status",{name:"Safari search result"});
 const resultLeave=page.getByRole("button",{name:/^Leave Back to areas/});
 const scan=async(values,steps)=>{
  await rolls(page,values);await search.click();
  await expect.poll(async()=>(await save(page)).safari.searches).toBe(run.searches-steps);
  const next=await save(page);
  expect(next.safari.area).toBe(run.area);expect(next.safari.mode).toBe(run.mode);expect(next.safari.balls).toBe(run.balls);
  return next;
 };
 const originalY=(await search.boundingBox()).y;
 const unchanged=async()=>{
  for(const name of [/Throw Safari Ball/,/^Bait/,/^Rock/])await expect(page.getByRole("button",{name})).toBeDisabled();
  expect(Math.abs((await search.boundingBox()).y-originalY)).toBeLessThan(2);
 };
 const found=await scan([0,70,0],1);
 expect(found.safari.encounter).toBeNull();
 expect(found.great).toBe((before.great||0)+2);
 await expect(result).toHaveText(found.safari.log);
 await expect(result).toContainText("Great Balls");
 await expect(page.locator(".safari-plan")).toHaveCount(0);
 await unchanged();
 await expect(page.locator(".safari-find-stage [data-item-id=great]")).toBeVisible();
 await expect(resultLeave).toBeVisible();
 await expect(search).toBeEnabled();
 await page.screenshot({path:info.outputPath("Safari find.png"),animations:"disabled"});
 const empty=await scan([0,90,0],2);
 expect(empty.safari.encounter).toBeNull();
 expect(empty.great).toBe(found.great);
 await expect(result).toHaveText(empty.safari.log);
 await expect(result).toContainText("nothing stirred");
 await unchanged();
 await expect(page.locator(".safari-find-art")).toHaveCount(0);
 await page.screenshot({path:info.outputPath("Safari nothing.png"),animations:"disabled"});
 const rp=await scan([0,70,490,2],3);
 expect(rp.safari.encounter).toBeNull();await expect(result).toHaveText(rp.safari.log);
 await expect(result).toContainText("research points");
 await unchanged();
 await expect(page.locator(".safari-find-art[data-kind=research]")).toBeVisible();
 const egg=await scan([0,70,999,0],4);
 expect(egg.safari.encounter).toBeNull();await expect(result).toHaveText(egg.safari.log);
 await expect(result).toContainText("an egg");
 await unchanged();
 await expect(page.locator(".safari-find-art[data-kind=egg] .egg-art")).toBeVisible();
 await page.screenshot({path:info.outputPath("Safari egg.png"),animations:"disabled"});
 await expect(page.locator(".safari-plan")).toHaveCount(0);
 const newEncounter=await scan([0,0,0],5);
 expect(newEncounter.safari.encounter).toBeTruthy();
 await expect(page.getByRole("button",{name:/Throw Safari Ball/})).toBeEnabled();
 await expect(page.getByRole("button",{name:/^Bait/})).toBeEnabled();
 await expect(page.getByRole("button",{name:/^Rock/})).toBeEnabled();
 await expect(result).toHaveCount(0);
 expect(newEncounter.safari.report.escaped.length).toBe(run.report.escaped.length+1);
 await scan([0,90,0],6);
 await expect(result).toBeVisible();
 for(const width of [320,393,852]){
   await page.setViewportSize({width,height:width===852?393:852});
   const [a,b]=await Promise.all([search.boundingBox(),resultLeave.boundingBox()]);
   expect(Math.abs(a.y-b.y)).toBeLessThan(2);
   expect(await page.locator(".safari-encounter").evaluate(el=>el.scrollWidth<=el.clientWidth+1)).toBe(true);
 }
 const beforeBack=(await save(page)).safari;
 await resultLeave.click();await expect(page.locator(".safari-plan")).toBeVisible();
 const afterBack=(await save(page)).safari;expect(afterBack).toEqual(beforeBack);
});
test("last Keep Searching step with an empty result ends the run normally",async({page})=>{
 await enter(page,{stepsLeft:1});
 await rolls(page,[0,90,0]);
 await page.getByRole("button",{name:/Keep Searching/}).click();
 await expect(page.locator(".safari-report")).toBeVisible();
 expect((await save(page)).safari.endReason).toBe("searches");
 await expect(page.getByRole("button",{name:/Keep Searching/})).toHaveCount(0);
});
