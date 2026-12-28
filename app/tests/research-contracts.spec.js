import {test,expect} from "@playwright/test";
import {setup} from "../server/test-support/hoenn-journey.js";
import {GUEST_KEY} from "../src/guest.js";
import {regionBadges} from "../shared/region-progress.js";
import {PROJECTS} from "../shared/items.js";
import {catalog} from "../shared/game-data.js";
const at=Date.parse("2026-12-22T18:00:00Z");
async function enter(page,complete=true,unsupported=false) {
 const {store}=setup(),data=JSON.parse(store.getItem(GUEST_KEY)),p=data.player;
 Object.assign(p,{regionsOpen:["johto","hoenn","sinnoh"],regionChampions:["kanto","johto","hoenn","sinnoh"],currentRegion:"sinnoh",research:86400,money:347816,tickets:18,badges:["kanto","johto","hoenn","sinnoh"].flatMap(r=>regionBadges(r).map(b=>b.id)),specialOrdersVersion:2,martOrderPolicy:1});
 p.trainerBattles.rival.done=["champion","champion-johto","champion-hoenn","champion-sinnoh"];p.grandChampionAt=1;
 p.pokedex={seen:Object.keys(catalog.pokemon),caught:Object.keys(catalog.pokemon),shiny:Object.keys(catalog.pokemon).slice(0,12)};
 p.bike={rides:100};p.quests={totals:{areas:Array.from({length:14},(_,i)=>"route-"+(i+1))}};
 if(!complete)p.researchExchange={unlockedAt:1};
 p.items={...p.items,shinycharm:1};p.oak={projects:Object.fromEntries(PROJECTS.filter(g=>complete||g.id!=="parallelidle").map(g=>[g.id,g.cost])),bonuses:Object.fromEntries(PROJECTS.map(g=>[g.id,true]))};
 await page.clock.setFixedTime(new Date(at));await page.emulateMedia({colorScheme:"dark",reducedMotion:"reduce"});
 await page.route("**/api/**",r=>r.abort());
 if(unsupported)await page.route("**/src/guest.js*",async route=>{
   const response=await route.fetch(),body=await response.text();
   const oldPayload=body.replace("researchContractsVersion: RESEARCH_CONTRACTS_VERSION","researchContractsVersion: 0");
   if(body===oldPayload)throw Error("Old-server test fixture did not intercept module capability");
   await route.fulfill({response,body:oldPayload});
 });
 await page.addInitScript(data=>{
  const p=data.player;localStorage.setItem("rivals.mode","guest");localStorage.setItem("rivals.guest.v1",JSON.stringify(data));localStorage.setItem("rivals.whats-changed.v1","999.9.9");localStorage.setItem("rivals.palette","rivals");localStorage.setItem("rivals.appearance","dark");localStorage.setItem("rivals.legendChainIntroSeen","1");localStorage.setItem("rivals.tipsSeen.v1",JSON.stringify(["pokemon","research","journal","quests","oak-lab","expeditions","idle","bike"]));localStorage.setItem(`rivals.finale.v1:${p.trainerId}:${p.grandChampionAt||0}`,"1");localStorage.setItem(`rivals.finale.sinnoh.v1:${p.trainerId}`,"1");
 },data);
 await page.goto("/");await expect(page.locator(".opening-animation")).toHaveCount(0);
 await page.getByRole("button",{name:"Open research",exact:true}).click();
 const tabs=page.getByRole("group",{name:"Research sections"});await expect(tabs.getByRole("button")).toHaveCount(4);await expect(tabs.getByRole("button",{name:"Contracts"})).toHaveCount(0);await tabs.getByRole("button",{name:"Services"}).click();
 await expect(page.getByText("Fossil Revival",{exact:true})).toBeVisible();
 await expect(page.getByRole("region",{name:"Advanced Contracts",exact:true})).toHaveCount(0);
 await tabs.getByRole("button",{name:"Exchange"}).click();
 await expect(page.getByRole("region",{name:"Research Exchange",exact:true})).toBeVisible();
 await expect(page.getByText("Fossil Revival",{exact:true})).toHaveCount(0);
 await expect(page.getByRole("region",{name:"Advanced Contracts",exact:true})).toHaveCount(0);
}
const shot=async(page,name)=>{await page.evaluate(()=>window.scrollTo(0,0));await page.waitForTimeout(300);await page.screenshot({path:"../qa/"+name+".png",animations:"disabled"});};
const readSave=page=>page.evaluate(()=>JSON.parse(localStorage.getItem("rivals.guest.v1")).player);
test("Locked targeted exchanges explain prerequisite in their category",async({page})=>{
 await enter(page,false);
 await expect(page.getByText("Complete Oak’s regular research projects").first()).toBeVisible();
 await expect(page.getByRole("button",{name:/Exchange for Targeted Rare Egg/})).toBeDisabled();
 await page.getByRole("tab",{name:"Field supplies"}).click();
 await expect(page.getByRole("button",{name:/Exchange for Habitat Scanner/})).toBeDisabled();
 await shot(page,"contracts-locked");
});
test("Integrated Exchange categories, scanner quote and persistent pending target",async({page})=>{
 await enter(page);await expect(page.getByRole("button",{name:/Exchange for Regional Legendary Egg/})).toBeEnabled();
 await expect(page.getByRole("button",{name:/Exchange for Habitat Scanner/})).toHaveCount(0);
 await shot(page,"exchange-egg-research");
 await page.getByRole("tab",{name:"Field supplies"}).click();
 await expect(page.getByRole("button",{name:/Exchange for Habitat Scanner/})).toBeEnabled();
 await expect(page.getByRole("button",{name:/Exchange for Regional Legendary Egg/})).toHaveCount(0);
 await shot(page,"exchange-field-supplies");
 await page.getByRole("button",{name:/Exchange for Habitat Scanner/}).click();
 const d=page.getByRole("dialog",{name:"Confirm research exchange"});
 await expect(d.getByRole("button",{name:"Exchange"})).toBeDisabled();
 await d.getByRole("searchbox",{name:"Previously seen Pokémon"}).fill("pidgey");
 await d.getByRole("option",{name:/^Pidgey/}).click();
 await d.getByRole("combobox",{name:"Expedition location and method"}).selectOption("route-1|land");
 await expect(d.getByText("5,000 RP",{exact:true}).first()).toBeVisible();
 await shot(page,"contracts-scanner-quote");
 const before=await readSave(page);
 // A quote opened before midnight remains valid after midnight.
 await page.clock.setFixedTime(new Date("2026-12-23T06:00:01Z"));
 await d.getByRole("button",{name:"Exchange"}).click();
 await expect.poll(async()=>(await readSave(page)).research).toBe(before.research-5000);
 await expect(page.getByText("Pidgey scanner active")).toBeVisible();await expect(page.getByRole("button",{name:/Exchange for Habitat Scanner/})).toBeDisabled();
 await shot(page,"contracts-scanner-active");
 // The scanner stays attached to the account after midnight (no paid expiration).
 await page.clock.setFixedTime(new Date("2026-12-23T06:00:03Z"));
 await expect(page.getByText("Pidgey scanner active")).toBeVisible();
 for(const width of [320,393]){
  await page.setViewportSize({width,height:740});await expect.poll(()=>page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1)).toBe(true);
  const fit=await page.getByRole("group",{name:"Research sections"}).getByRole("button").evaluateAll(els=>els.every(e=>e.scrollWidth<=e.clientWidth+1));
  expect(fit).toBe(true);
 }
 await page.setViewportSize({width:320,height:740});await shot(page,"contracts-narrow");
 await page.setViewportSize({width:393,height:852});
 const nav=page.getByRole("navigation",{name:"Main navigation"});
 await nav.getByRole("button",{name:/^Expeditions/}).click();
 await page.locator(".expedition-region").filter({hasText:"Kanto"}).click();
 await page.getByRole("searchbox",{name:"Find a location"}).fill("Route 1");
 await page.getByRole("button",{name:"Open Route 1",exact:true}).click();
 await page.getByRole("button",{name:"Idle Route 1",exact:true}).click();
 await expect(page.getByText(/Scanner ready · Pidgey · 2×/)).toBeVisible();
 await shot(page,"contracts-scanner-departure");
 await page.getByRole("button",{name:/Expedition Party/}).click();
 await page.locator(".idle-picker-party-row:not(:disabled)").first().click();
 await page.getByRole("button",{name:/^Done/}).click();
 await page.getByRole("button",{name:"Start expedition",exact:true}).click();
 await expect.poll(async()=>(await readSave(page)).idleExpedition?.habitatScanner?.species).toBe("Pidgey");
 expect((await readSave(page)).researchContracts.pendingScanner).toBe(undefined);
 await nav.getByRole("button",{name:/^Home/}).click();
 const homeIdle=page.locator(".home-idle-card");
 await homeIdle.getByRole("button",{name:"Progress Summary",exact:true}).click();
 await expect(page.locator(".rc-scanner-pill")).toHaveText("Scanner active · Pidgey · 2×");await shot(page,"contracts-scanner-active-report");
 // Server tests verify a second scanner may be purchased immediately; the live report proves the first was consumed.

});
test("Targeted Rare and Regional Legendary confirmations grant ordinary hidden eggs and accept multiple purchases immediately",async({page})=>{
 await enter(page);const before=await readSave(page);
 await page.getByRole("button",{name:/Exchange for Targeted Rare Egg/}).click();let d=page.getByRole("dialog",{name:"Confirm research exchange"});
 await d.getByRole("combobox",{name:"Pokémon type"}).selectOption("Dragon");
 await shot(page,"contracts-rare-quote");
 await d.getByRole("button",{name:"Exchange"}).click();await expect.poll(async()=>(await readSave(page)).research).toBe(before.research-6000);
 await expect(page.getByText("Egg received",{exact:true})).toHaveCount(0,{timeout:12000});
 await page.getByRole("button",{name:/Exchange for Regional Legendary Egg/}).click();d=page.getByRole("dialog",{name:"Confirm research exchange"});
 await d.getByRole("combobox",{name:"Region"}).selectOption("hoenn");
 await shot(page,"contracts-legendary-quote");
 await d.getByRole("button",{name:"Exchange"}).click();await expect.poll(async()=>(await readSave(page)).research).toBe(before.research-18000);
 await expect(page.getByRole("button",{name:/Exchange for Regional Legendary Egg/})).toBeEnabled();
 await page.getByRole("button",{name:/Exchange for Regional Legendary Egg/}).click();d=page.getByRole("dialog",{name:"Confirm research exchange"});await d.getByRole("combobox",{name:"Region"}).selectOption("hoenn");
 await d.getByRole("button",{name:"Exchange"}).click();await expect.poll(async()=>(await readSave(page)).research).toBe(before.research-30000);
 const after=await readSave(page);expect(after.eggs.list.length).toBe(before.eggs.list.length+3);expect(after.eggs.list.at(-1).tier).toBe("legendary");expect(after.eggs.list.at(-2).tier).toBe("legendary");expect(after.eggs.list.at(-3).tier).toBe("rare");
 await page.locator("details.rc-completed summary").click();await expect(page.getByText("Dragon-type Rare Egg · 6,000 RP")).toBeVisible();await expect(page.getByText("Hoenn · Legendary Egg · 12,000 RP").first()).toBeVisible();
 await page.locator("details.rc-completed").scrollIntoViewIfNeeded();await page.screenshot({path:"../qa/contracts-receipts.png",animations:"disabled"});
});

test("An older server payload leaves Contracts safely inert",async({page})=>{
 await enter(page,true,true);
 await expect(page.getByRole("button",{name:/Exchange for Targeted Rare Egg/})).toHaveCount(0);
 await page.getByRole("tab",{name:"Field supplies"}).click();
 await expect(page.getByRole("button",{name:/Exchange for Habitat Scanner/})).toHaveCount(0);
 await shot(page,"contracts-old-server");
});
