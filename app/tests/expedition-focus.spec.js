import { test,expect } from "@playwright/test";
import { setup } from "../server/test-support/hoenn-journey.js";
import { GUEST_KEY } from "../src/guest.js";
import { regionBadges } from "../shared/region-progress.js";
const T=new Date("2026-12-20T15:00:00Z");
const nav=p=>p.getByRole("navigation",{name:"Main navigation"});
const saved=p=>p.evaluate(key=>JSON.parse(localStorage.getItem(key)).player,GUEST_KEY);
async function seed(page,{champion=true,tickets=10,funded=champion,focusFunded=champion}={}){
 await page.clock.setFixedTime(T);
 await page.emulateMedia({colorScheme:"dark",reducedMotion:"reduce"});
 const {store}=setup(),data=JSON.parse(store.getItem(GUEST_KEY)),p=data.player;
 Object.assign(p,{currentRegion:"hoenn",regionsOpen:["johto","hoenn","sinnoh"],regionChampions:champion?["johto","hoenn","sinnoh"]:["johto","hoenn"],badges:["kanto","johto","hoenn","sinnoh"].flatMap(r=>regionBadges(r).map(b=>b.id)),rivalPending:false,simulated:false,balls:100,great:100,ultra:100,research:20000,tickets,items:{escaperope:2,torkoalcoal:3},oak:{projects:{parallelidle:10000,...(funded?{eliteexpeditions:10000}:{}),...(focusFunded?{expeditionfocus:12000}:{})}}});
 p.trainerBattles.rival.done=["champion","champion-johto","champion-hoenn",...(champion?["champion-sinnoh"]:[])];
 p.party[0].evs={hp:4,atk:120,def:0,spa:0,spd:0,spe:100};p.party[0].trainedEvs={...p.party[0].evs};
 p.party[1].evs={hp:80,atk:110,def:0,spa:0,spd:0,spe:0};p.party[1].trainedEvs={...p.party[1].evs};
 await page.route("**/api/**",r=>r.abort());
 await page.addInitScript(({key,data})=>{
   localStorage.setItem("rivals.mode","guest");
   if(!localStorage.getItem(key)) localStorage.setItem(key,JSON.stringify(data));
   localStorage.setItem("rivals.whats-changed.v1","999.9.9");
   localStorage.setItem("rivals.finale.v1:"+data.player.trainerId+":"+(data.player.grandChampionAt||0),"1");
   localStorage.setItem("rivals.finale.sinnoh.v1:"+data.player.trainerId,"1");
   localStorage.setItem("rivals.tipsSeen.v1",JSON.stringify(["gym","trainers","research","quests","journal","pokemon","idle","oak-lab","bike"]));
 },{key:GUEST_KEY,data});
 await page.addLocatorHandler(page.getByRole("button",{name:"Got it",exact:true}),b=>b.click());
 await page.goto("/");
 await expect(nav(page)).toBeVisible({timeout:30000});await expect(page.locator(".opening-animation")).toHaveCount(0);
}
async function openIdle(page,area,region){
 await nav(page).getByRole("button",{name:/^Expeditions/}).click();
 const idle=page.getByRole("button",{name:"Idle "+area,exact:true});
 if(await idle.isVisible()){await idle.click();return;}
 const global=page.getByRole("searchbox",{name:"Search places or Pokémon across all regions"});
 if(await global.isVisible()){
   await global.fill(area);
   await page.getByRole("button",{name:"Open "+area+", "+region,exact:true}).click();
 }else{
   const search=page.getByRole("searchbox",{name:"Find a location"});
   await search.fill(area);await page.getByRole("button",{name:"Open "+area,exact:true}).click();
 }
 await page.getByRole("button",{name:"Idle "+area,exact:true}).click();
}
const shot=async(page,path)=>{if(process.env.RIVALS_ELITE_QA)await page.screenshot({path:process.env.RIVALS_ELITE_QA+"/"+path,animations:"disabled"});};

test("actual focus planner, individual stat selection, stored session and settled training results",async({page},info)=>{
 await seed(page);
 await openIdle(page,"Sky Pillar","Hoenn");
 const tier=page.getByRole("region",{name:"Expedition tier"});
 const focus=page.getByRole("region",{name:"Expedition focus"});
 await expect(focus).not.toContainText(/post.?game/i);
 await expect(focus).toContainText("additional rewards at the same ticket cost");
 await tier.getByRole("button",{name:/^Elite/}).click();
 await tier.getByRole("button",{name:"Expedition tier",exact:true}).click();
 const choose=async(name)=>{await focus.getByRole("button",{name:new RegExp("^"+name)}).click();await focus.scrollIntoViewIfNeeded();};
 const shot=async(name)=>{
   await focus.evaluate(el=>{const modal=el.closest(".idle-modal");const head=modal.querySelector(".panel-heading");modal.scrollTop+=el.getBoundingClientRect().top-head.getBoundingClientRect().bottom-8;});
   await page.waitForTimeout(100);await page.screenshot({path:info.outputPath(name+".png"),animations:"disabled"});
 };
 await choose("Wildlife");await expect(focus).toContainText("3× shiny chance");await shot("wildlife");
 await focus.getByRole("button",{name:"IV specimens"}).click();await expect(focus).toContainText("2 guaranteed perfect IVs");
 await focus.getByRole("button",{name:"Egg search"}).click();await expect(focus).toContainText("50% chance of a Rare Egg");
 await choose("Resources");await expect(focus).toContainText("+1,200 RP");
 await focus.getByRole("button",{name:"Pokédollars"}).click();await expect(focus).toContainText("+50,000 Pokédollars");
 await focus.getByRole("button",{name:"Field supplies"}).click();await expect(focus).toContainText("+14 Rare Candies");await shot("resources");
 await choose("Training");
 await page.getByRole("button",{name:/Expedition Party/}).click();
 await page.getByRole("tab",{name:"Party",exact:true}).click();
 const rows=page.locator(".idle-picker-party-row");
 await rows.nth(0).click();await rows.nth(1).click();
 await page.getByRole("button",{name:/^Done/}).click();
 await expect(focus.getByRole("button",{name:/^Training/})).toHaveAttribute("aria-pressed","true");
 await focus.getByLabel("Mewtwo training stat").selectOption("atk");await focus.getByLabel("Dragonite training stat").selectOption("hp");
 await expect(focus).toContainText("120 → 168 / 252 EVs");await expect(focus).toContainText("80 → 128 / 252 EVs");
 await shot("training");
 await page.setViewportSize({width:320,height:740});expect(await focus.evaluate(el=>el.scrollWidth<=el.clientWidth)).toBe(true);
 await page.setViewportSize({width:852,height:393});expect(await focus.evaluate(el=>el.scrollWidth<=el.clientWidth)).toBe(true);
 await page.setViewportSize({width:393,height:852});
 await page.getByRole("button",{name:"Start expedition"}).click();
 await expect.poll(async()=> (await saved(page)).idleExpedition?.rules?.focus?.kind).toBe("training");
 const started=await saved(page),id=started.idleExpedition.id;
 expect(started.idleExpedition.rules.focus.targets).toEqual({"qa-0":"atk","qa-1":"hp"});
 expect(started.idleExpedition.rules.focus.rates.ev).toBe(48);expect(started.tickets).toBe(7);
 await page.clock.setFixedTime(new Date(started.idleExpedition.endsAt+1000));await page.reload();
 await nav(page).getByRole("button",{name:/^Home/}).click();
 await expect.poll(async()=> (await saved(page)).idleSummary?.id).toBe(id);
 const receipt=(await saved(page)).idleSummary.focusBonus;expect(receipt.completed).toBe(true);expect(receipt.training).toHaveLength(2);
 const collect=page.getByRole("region",{name:"Ready",exact:true}).getByRole("button",{name:"Collect",exact:true});
 const results=page.getByRole("region",{name:"Expedition focus results"});
 if(!await results.isVisible())await collect.or(page.getByRole("button",{name:/^Expedition finished Sky Pillar.*Results ready/})).first().click();
 await expect(results).toBeVisible();await expect(results).toContainText("Training focus complete");await results.scrollIntoViewIfNeeded();
 await results.screenshot({path:info.outputPath("actual-training-result.png")});
});
test("Sinnoh Champion must fund new project; nonchampion never sees focus",async({page})=>{
 await seed(page,{focusFunded:false});await openIdle(page,"Sky Pillar","Hoenn");
 await expect(page.getByText("Fund Expedition Specialization at Oak’s Lab (12,000 RP) to unlock Expedition Focus.")).toBeVisible();
 await page.getByRole("button",{name:"Close expedition summary"}).click();
 await nav(page).getByRole("button",{name:/^Home/}).click();await page.getByRole("button",{name:"Open research",exact:true}).click();
 await page.getByRole("searchbox",{name:"Search projects"}).fill("Expedition Specialization");
 const row=page.locator(".progress-project-detail").filter({hasText:"Expedition Specialization"});await expect(row).toBeVisible();await row.locator("summary").click();
 await row.getByRole("button",{name:"Contribute all available points to Expedition Specialization"}).click();
 await expect.poll(async()=> (await saved(page)).oak.projects.expeditionfocus).toBe(12000);
 await nav(page).getByRole("button",{name:/^Home/}).click();await openIdle(page,"Sky Pillar","Hoenn");
 const focus=page.getByRole("region",{name:"Expedition focus"});await expect(focus).toBeVisible();
 const toggle=focus.getByRole("button",{name:/Expedition Focus/});await toggle.click();await expect(toggle).toHaveAttribute("aria-expanded","false");
 await page.getByRole("button",{name:"Close expedition summary"}).click();await page.getByRole("button",{name:"Idle Sky Pillar",exact:true}).click();await expect(toggle).toHaveAttribute("aria-expanded","false");
});
test("ordinary player sees unchanged standard planner",async({page})=>{
 await seed(page,{champion:false});await openIdle(page,"Sky Pillar","Hoenn");await expect(page.getByRole("region",{name:"Expedition focus"})).toHaveCount(0);
});
