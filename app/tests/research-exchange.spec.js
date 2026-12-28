import {test,expect} from "@playwright/test";
import {setup} from "../server/test-support/hoenn-journey.js";
import {GUEST_KEY} from "../src/guest.js";
import {PROJECTS} from "../shared/items.js";
import {catalog} from "../shared/game-data.js";
import {regionBadges} from "../shared/region-progress.js";
import {addEgg,incubateEgg} from "../shared/eggs.js";

const at=Date.parse("2026-12-22T18:00:00Z");
async function seed(page,complete=true){
 const {store}=setup();const data=JSON.parse(store.getItem(GUEST_KEY)),p=data.player;
 Object.assign(p,{research:48500,regionsOpen:["johto","hoenn","sinnoh"],regionChampions:["johto","hoenn","sinnoh"],badges:["kanto","johto","hoenn","sinnoh"].flatMap(r=>regionBadges(r).map(b=>b.id)),specialOrdersVersion:2,martOrderPolicy:1});
 p.pokedex={seen:Object.keys(catalog.pokemon),caught:Object.keys(catalog.pokemon),shiny:Object.keys(catalog.pokemon).slice(0,12)};
 p.bike={rides:100};p.quests={totals:{areas:Array.from({length:14},(_,i)=>"route-"+(i+1))}};
 p.items={...p.items,shinycharm:1};p.oak={projects:complete?Object.fromEntries(PROJECTS.map(g=>[g.id,g.cost])):{},bonuses:{}};
 p.tickets=0;p.day="2026-12-22";p.areaQuests.claimed={"ticket-capacity-1":true,"ticket-capacity-2":true,"ticket-capacity-3":true};
 const egg=addEgg(p,{tier:"rare",now:at});incubateEgg(p,egg.id,at);
 await page.clock.setFixedTime(new Date(at));
 await page.addInitScript(data=>{
  if(sessionStorage.getItem("rp-seeded"))return;
  sessionStorage.setItem("rp-seeded","1");
  localStorage.setItem("rivals.mode","guest");
  localStorage.setItem(`rivals.finale.v1:${data.player.trainerId}:${data.player.grandChampionAt||0}`,"1");
  localStorage.setItem(`rivals.finale.sinnoh.v1:${data.player.trainerId}`,"1");
  localStorage.setItem("rivals.guest.v1",JSON.stringify(data));
  localStorage.setItem("rivals.appearance","dark");
  localStorage.setItem("rivals.whats-changed.v1","999.9.9");
  localStorage.setItem("rivals.menuPreview.v1","1");
  localStorage.setItem("rivals.tipsSeen.v1",JSON.stringify(["idle","gym","trainers","research","quests","journal","pokemon","oak-lab"]));
 },data);
 await page.addLocatorHandler(page.getByRole("button",{name:"Got it",exact:true}),async b=>b.click());
 await page.goto("/");
 await page.getByRole("button",{name:"Open research",exact:true}).click();
 return page.getByRole("region",{name:"Research Exchange"});
}
const saved=page=>page.evaluate(()=>JSON.parse(localStorage.getItem("rivals.guest.v1")).player);
const shot=async(card,name)=>{await card.evaluate(el=>el.scrollIntoView({block:"center",behavior:"instant"}));await card.screenshot({path:test.info().outputPath(name),animations:"disabled"});};
test("late-game Exchange uses the actual Oak's Lab UI and completed purchases persist",async({page})=>{
 await page.setViewportSize({width:393,height:852});
 const card=await seed(page);
 await expect(card.getByRole("button",{name:"Exchange for Rare egg, 4,000 RP"})).toBeEnabled();
 const eggsFit=()=>card.locator(".research-exchange-mark:has(>.egg-art)").evaluateAll(tiles=>tiles.length===3&&tiles.every(t=>{
   const a=t.getBoundingClientRect(), b=t.querySelector(".egg-art img").getBoundingClientRect();
   return b.left>=a.left+3 && b.right<=a.right-3 && b.top>=a.top+3 && b.bottom<=a.bottom-3;
 }));
 const incubatorCentered=()=>card.locator(".research-exchange-mark > .incubator-art").evaluate(t=>{
  const a=t.getBoundingClientRect(),b=t.querySelector(".incubator-egg img").getBoundingClientRect(),v=t.querySelector("svg").getBoundingClientRect();
  return Math.abs((b.left+b.right)/2-(v.left+v.right)/2)<.5 && Math.abs((b.top+b.bottom)/2-(v.top+v.height*.45))<.5 && b.top>a.top && b.bottom<a.bottom;
 });
 await expect.poll(eggsFit).toBe(true);await expect.poll(incubatorCentered).toBe(true);
 await page.setViewportSize({width:320,height:568});await expect.poll(eggsFit).toBe(true);await expect.poll(incubatorCentered).toBe(true);
 await page.setViewportSize({width:393,height:852});

 await expect(page.getByText("Eggs received",{exact:true})).not.toBeVisible({timeout:15000});
 await page.screenshot({path:test.info().outputPath("01 Research screen.png"),animations:"disabled"});
 await shot(card,"01 Egg research.png");
 await card.getByRole("button",{name:"Exchange for Rare egg, 4,000 RP"}).click();
 const dialog=page.getByRole("dialog",{name:"Confirm research exchange"});
 await expect(dialog.getByText("4,000 RP",{exact:true})).toBeVisible();
 await dialog.screenshot({path:test.info().outputPath("02 Egg confirmation.png"),animations:"disabled"});
 let before=await saved(page);
 await dialog.getByRole("button",{name:"Exchange",exact:true}).click();await expect(dialog).not.toBeVisible();
 let after=await saved(page);expect(after.research).toBe(before.research-4000);expect(after.eggs.list.length).toBe(before.eggs.list.length+1);
 await card.getByRole("button",{name:"Exchange for Incubator accelerator, 1,500 RP"}).click();
 await dialog.getByRole("group",{name:"Choose an incubating egg"}).getByRole("button",{name:/Incubator 1:/}).click();
 await expect(dialog.getByText(/Adds 100 battles/)).toBeVisible();
 await dialog.getByRole("button",{name:"Exchange",exact:true}).click();await expect(dialog).not.toBeVisible();
 await card.getByRole("tab",{name:"Focused training"}).click();await shot(card,"03 Focused training.png");
 await card.getByRole("button",{name:"Exchange for Focused study, 1,000 RP"}).click();
 await expect(page.getByText("Egg received",{exact:true})).not.toBeVisible({timeout:15000});
 await page.screenshot({path:test.info().outputPath("04 Family selection.png"),animations:"disabled"});
 await dialog.getByRole("searchbox",{name:"Choose a registered family"}).fill("bulba");
 await dialog.getByRole("option",{name:/Bulbasaur/}).click();
 await dialog.screenshot({path:test.info().outputPath("04 Family picker.png"),animations:"disabled"});
 before=await saved(page);await dialog.getByRole("button",{name:"Exchange",exact:true}).click();await expect(dialog).not.toBeVisible();after=await saved(page);expect(after.pokemonCandies.Bulbasaur).toBe((before.pokemonCandies?.Bulbasaur||0)+10);
 await card.getByRole("tab",{name:"Field supplies"}).click();await shot(card,"05 Field supplies.png");
 await card.getByRole("button",{name:"Exchange for Expedition Ticket, 1,500 RP"}).click();before=await saved(page);
 await dialog.getByRole("button",{name:"Exchange",exact:true}).click();await expect(dialog).not.toBeVisible();after=await saved(page);expect(after.tickets).toBe(before.tickets+1);
 await card.getByRole("tab",{name:"Battle points"}).click();await expect(card.getByText("+20 Battle Points",{exact:true})).toBeVisible();await expect(card.getByText(/fixed amount|exchange for 20 BP/i)).toHaveCount(0);await shot(card,"06 Battle points.png");
 await card.getByRole("button",{name:"Exchange for +20 Battle Points, 10,000 RP"}).click();before=await saved(page);
 await dialog.getByRole("button",{name:"Exchange",exact:true}).click();await expect(dialog).not.toBeVisible();
 after=await saved(page);expect(after.tower.bp).toBe((before.tower?.bp||0)+20);expect(after.research).toBe(before.research-10000);
 await page.setViewportSize({width:320,height:568});
 await expect.poll(()=>card.evaluate(e=>e.scrollWidth<=e.clientWidth+1)).toBe(true);
});
test("Exchange is locked before all four-region projects are completed",async({page})=>{
 const card=await seed(page,false);
 await card.getByRole("button",{name:/Research Exchange/}).click();
 await expect(card.getByText("Complete Oak’s research")).toBeVisible();
 await expect(card.getByRole("button",{name:/Exchange for/})).toHaveCount(0);
});
