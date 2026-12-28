import { test, expect } from "@playwright/test";
import { setup } from "../server/test-support/hoenn-journey.js";
import { GUEST_KEY } from "../src/guest.js";
const nav = page => page.getByRole("navigation",{name:"Main navigation"});
const saved = page=>page.evaluate(key=>JSON.parse(localStorage.getItem(key)).player,GUEST_KEY);
async function seed(page,{funded=false}={}){
 await page.clock.setFixedTime(new Date("2026-12-20T15:00:00Z"));
 await page.emulateMedia({colorScheme:"dark",reducedMotion:"reduce"});
 const {store}=setup(),data=JSON.parse(store.getItem(GUEST_KEY)),p=data.player;
 Object.assign(p,{currentRegion:"kanto",regionsOpen:["johto"],regionChampions:["kanto"],rivalPending:false,simulated:false,finiteSupplies:true,balls:100,great:100,ultra:100,research:20000,tickets:10,items:{escaperope:2}});
 p.trainerBattles.rival.done=["champion"];
 p.oak={projects:{ultra:1000,...(funded?{parallelidle:10000}:{})}};
 p.party=p.party.map((m,i)=>({...m,species:["Pidgey","Rattata","Bulbasaur","Charmander","Squirtle","Pikachu"][i],level:20,moveIds:undefined,nickname:undefined}));
 await page.route("**/api/**",r=>r.abort());
 await page.addInitScript(({key,data})=>{
   localStorage.setItem("rivals.mode","guest");
   if (!localStorage.getItem(key)) localStorage.setItem(key,JSON.stringify(data));
   localStorage.setItem("rivals.appearance","dark");
   localStorage.setItem("rivals.whats-changed.v1","999.9.9");
   localStorage.setItem("rivals.tipsSeen.v1",JSON.stringify(["gym","trainers","research","quests","journal","pokemon","idle","oak-lab","bike"]));
   localStorage.setItem("rivals.menuPreview.v1","1");
 },{key:GUEST_KEY,data});
 await page.addLocatorHandler(page.getByRole("button",{name:"Got it",exact:true}),b=>b.click());
 await page.goto("/");
 await expect(nav(page)).toBeVisible({timeout:30000});
 await expect(page.locator(".opening-animation")).toHaveCount(0);
}
async function openIdle(page,area){
 await nav(page).getByRole("button",{name:/^Expeditions/}).click();
 if(await page.locator(".expedition-region").filter({hasText:"Kanto"}).isVisible()) await page.locator(".expedition-region").filter({hasText:"Kanto"}).click();
 const search=page.getByRole("searchbox",{name:"Find a location"});
 if(!await search.isVisible()) await page.getByRole("button",{name:/back/i}).first().click();
 await search.fill(area);
 await page.getByRole("button",{name:"Open "+area,exact:true}).click();
 await page.getByRole("button",{name:"Idle "+area,exact:true}).click();
}
async function choose(page,i){
 await page.getByRole("button",{name:"Expedition Party"}).click();
 await page.getByRole("tab",{name:"Party",exact:true}).click();
 await page.locator(".idle-picker-party-row").nth(i).click();
 await page.getByRole("button",{name:/^Done/}).click();
 await page.getByRole("button",{name:"Start expedition"}).click();
}
const shot=async (page,path)=>{if(process.env.RIVALS_PARALLEL_QA)await page.screenshot({path:process.env.RIVALS_PARALLEL_QA+"/"+path,animations:"disabled"});};
test("research card is fundable and unlocks slot two",async({page})=>{
 await seed(page);
 await page.getByRole("button",{name:"Open research",exact:true}).click();
 await page.getByRole("searchbox",{name:"Search projects"}).fill("Parallel expeditions");
 const row=page.locator(".progress-project-detail").filter({hasText:"Parallel expeditions"});await row.locator("summary").click();const card=row.locator(".lab-project");
 await expect(card).toContainText("10,000");
 await card.scrollIntoViewIfNeeded(); await shot(page,"Parallel expeditions research.png");
 await card.getByRole("button",{name:"Contribute all available points to Parallel expeditions"}).click();
 await expect.poll(async()=> (await saved(page)).oak.projects.parallelidle).toBe(10000);
});
test("start two separate trips, disable reserved Pokémon, view each progress and recall just the selected team",async({page})=>{
 await seed(page,{funded:true});
 await openIdle(page,"Route 1"); await choose(page,0);
 await expect.poll(async()=> (await saved(page)).idleExpedition?.team?.[0]?.id).toBe("qa-0");
 // Return to list, keeping current expedition underway.
 await page.getByRole("button",{name:/back/i}).first().click();
 const search=page.getByRole("searchbox",{name:"Find a location"});
 await search.fill("Route 2");await page.getByRole("button",{name:"Open Route 2",exact:true}).click();
 await page.getByRole("button",{name:"Idle Route 2",exact:true}).click();
 await expect(page.getByText("2/2 expedition slots · Separate teams")).toBeVisible();
 await page.getByRole("button",{name:"Expedition Party"}).click();
 await page.getByRole("tab",{name:"Party",exact:true}).click();
 await expect(page.locator(".idle-picker-party-row").first()).toBeDisabled();
 await expect(page.locator(".idle-picker-party-row").first()).toContainText("On an expedition");
 await shot(page,"Separate expedition teams.png");
 await page.locator(".idle-picker-party-row").nth(1).click();
 await page.getByRole("button",{name:/^Done/}).click();
 await page.getByRole("button",{name:"Start expedition"}).click();
 await expect.poll(async()=> (await saved(page)).idleSecond?.team?.[0]?.id).toBe("qa-1");
 await expect(page.getByRole("button",{name:"Idle Route 2",exact:true})).toBeDisabled();
 await nav(page).getByRole("button",{name:/^Home/}).click();
 await expect(page.locator(".home-idle-card")).toHaveCount(2);
 await page.locator(".home-idle-card").first().evaluate(el=>el.scrollIntoView({block:"center",behavior:"instant"})); await shot(page,"Two active expeditions.png");
 const second=page.locator(".home-idle-card").filter({hasText:"Route 2"});
 await second.getByRole("button",{name:"Progress Summary"}).click();
 await expect(page.getByRole("tab",{name:"Route 2",exact:true})).toHaveAttribute("aria-selected","true");
 await shot(page,"Second expedition progress.png");
 await page.getByRole("button",{name:"Use Escape Rope",exact:true}).click();
 await expect(page.getByRole("dialog",{name:"Use an Escape Rope?"})).toContainText("Route 2");
 await page.getByRole("dialog",{name:"Use an Escape Rope?"}).getByRole("button",{name:"Use Escape Rope",exact:true}).click();
 await expect.poll(async()=> (await saved(page)).idleSecond??null).toBeNull();
 expect((await saved(page)).idleExpedition.team[0].id).toBe("qa-0");
 expect((await saved(page)).idleSummary.region).toBe("route-2");
});
