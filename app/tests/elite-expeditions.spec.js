import { test,expect } from "@playwright/test";
import { setup } from "../server/test-support/hoenn-journey.js";
import { GUEST_KEY } from "../src/guest.js";
import { regionBadges } from "../shared/region-progress.js";
const T=new Date("2026-12-20T15:00:00Z");
const nav=p=>p.getByRole("navigation",{name:"Main navigation"});
const saved=p=>p.evaluate(key=>JSON.parse(localStorage.getItem(key)).player,GUEST_KEY);
async function seed(page,{champion=true,tickets=10,funded=champion}={}){
 await page.clock.setFixedTime(T);
 await page.emulateMedia({colorScheme:"dark",reducedMotion:"reduce"});
 const {store}=setup(),data=JSON.parse(store.getItem(GUEST_KEY)),p=data.player;
 Object.assign(p,{currentRegion:"hoenn",regionsOpen:["johto","hoenn","sinnoh"],regionChampions:champion?["johto","hoenn","sinnoh"]:["johto","hoenn"],badges:["kanto","johto","hoenn","sinnoh"].flatMap(r=>regionBadges(r).map(b=>b.id)),rivalPending:false,simulated:false,balls:100,great:100,ultra:100,research:20000,tickets,items:{escaperope:2,torkoalcoal:3},oak:{projects:{parallelidle:10000,...(funded?{eliteexpeditions:10000}:{})}}});
 p.trainerBattles.rival.done=["champion","champion-johto","champion-hoenn",...(champion?["champion-sinnoh"]:[])];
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
test("Champion chooses Elite and Master tiers from real destination planner, with correct costs and cache choices",async({page})=>{
 await seed(page);
 await openIdle(page,"Sky Pillar","Hoenn");
 const section=page.getByRole("region",{name:"Expedition tier"});
 await expect(section).toBeVisible();
 await section.getByRole("button",{name:/^Master/}).click();
 await expect(section).toContainText("36");
 await expect(section).toContainText("106 total encounters");
 await expect(section).toContainText("+53 additional");await expect(section).toContainText("+50% catch chance per throw");
 await expect(section).toContainText("Legendary Egg");
 await expect(section).toContainText("5,000 RP");
 await expect(page.locator(".ix-hero")).toContainText("5 tickets");
 await section.scrollIntoViewIfNeeded();await shot(page,"Master expedition planner.png");
 await section.getByRole("button",{name:/^Elite/}).click();
 await expect(section).toContainText("24");
 await expect(section).toContainText("80 total encounters");
 await expect(section).toContainText("+27 additional");await expect(section).toContainText("+25% catch chance per throw");
 await expect(section).toContainText("2,000 RP");
 await expect(page.locator(".ix-hero")).toContainText("3 tickets");
 await section.scrollIntoViewIfNeeded();await shot(page,"Elite expedition planner.png");
 await page.setViewportSize({width:320,height:740});
 expect(await section.evaluate(el=>el.scrollWidth<=el.clientWidth)).toBe(true);
 await page.setViewportSize({width:393,height:852});
 await page.getByRole("button",{name:/Expedition Party/}).click();
 await page.getByRole("tab",{name:"Party",exact:true}).click();
 const rows=page.locator(".idle-picker-party-row");
 for(let i=0;i<5;i++) await rows.nth(i).click();
 await page.getByRole("button",{name:/^Done/}).click();
 await page.getByRole("button",{name:"Start expedition"}).click();
 await expect.poll(async()=> (await saved(page)).idleExpedition?.idleTier).toBe("elite");
 const started=await saved(page),id=started.idleExpedition.id;
 expect(started.idleExpedition.ticketCost).toBe(3);expect(started.idleExpedition.rules.catchMultiplier).toBe(1.25);
 expect(started.idleExpedition.endsAt-started.idleExpedition.startedAt).toBe(6*3600000);
 await page.clock.setFixedTime(new Date(started.idleExpedition.endsAt+1000));
 await page.reload();
 await nav(page).getByRole("button",{name:/^Home/}).click();
 await expect.poll(async()=> (await saved(page)).idleSummary?.id).toBe(id);
 const record=(await saved(page)).eliteExpeditionCaches[id];
 expect(record.tier).toBe("elite");
 const cache=page.getByRole("region",{name:"Elite expedition cache"});
 if(!await cache.isVisible()){
   const collect=page.getByRole("region",{name:"Ready",exact:true}).getByRole("button",{name:"Collect",exact:true});
   await collect.or(page.getByRole("button",{name:/^Expedition finished Sky Pillar.*Results ready/})).first().click();
 }
 await expect(cache).toBeVisible();
 await cache.getByRole("button",{name:"2,000 Research Points"}).click();
 await expect(page.locator(".game-notice")).toHaveCount(0,{timeout:20000});
 const egg=cache.locator(".egg-art");
 for(const width of [320,393]) {
   await page.setViewportSize({width,height:852});
   const art=await egg.boundingBox(), row=await egg.locator("..").boundingBox();
   expect(art.width).toBeLessThanOrEqual(30.1);
   expect(art.y).toBeGreaterThanOrEqual(row.y);
   expect(art.y+art.height).toBeLessThanOrEqual(row.y+row.height+.1);
   expect(await cache.evaluate(el=>el.scrollWidth<=el.clientWidth)).toBe(true);
 }
 await cache.scrollIntoViewIfNeeded();await shot(page,"Elite expedition cache.png");
 const rp=(await saved(page)).research;
 await cache.getByRole("button",{name:"Claim cache reward"}).click();
 await expect(cache).toContainText("Claimed");
 expect((await saved(page)).research).toBe(rp+2000);
 await page.getByRole("button",{name:"Done",exact:true}).click();
 await expect.poll(async()=> (await saved(page)).idleSummary.acknowledged).toBe(true);
});
test("pre-Champion and non-eligible routes keep standard expedition behavior",async({page})=>{
 await seed(page,{champion:false});
 await openIdle(page,"Sky Pillar","Hoenn");
 await expect(page.getByText("Elite and Master expeditions unlock after becoming Sinnoh Champion and completing the Elite Expeditions research project.")).toBeVisible();
 await expect(page.getByRole("region",{name:"Expedition tier"})).toHaveCount(0);
 await expect(page.locator(".ix-hero")).toContainText("1 ticket");
});

test("Champion must fund the project; real Research card grants unlock and tier collapse is remembered across visits and relaunch",async({page})=>{
 await seed(page,{funded:false});
 await openIdle(page,"Sky Pillar","Hoenn");
 await expect(page.getByText("Fund Elite Expeditions at Oak’s Lab (10,000 RP) to unlock Elite and Master.")).toBeVisible();
 await expect(page.getByRole("region",{name:"Expedition tier"})).toHaveCount(0);
 await shot(page,"Elite expedition research locked.png");
 await page.getByRole("button",{name:"Close expedition summary"}).click();
 await nav(page).getByRole("button",{name:/^Home/}).click();
 await page.getByRole("button",{name:"Open research",exact:true}).click();
 await page.getByRole("searchbox",{name:"Search projects"}).fill("Elite Expeditions");
 const row=page.locator(".progress-project-detail").filter({hasText:"Elite Expeditions"});
 await expect(row).toBeVisible();
 await row.locator("summary").click();
 const card=row.locator(".lab-project");
 await expect(card).toContainText("10,000 RP");
 await card.scrollIntoViewIfNeeded();
 await shot(page,"Elite Expeditions research project.png");
 await card.getByRole("button",{name:"Contribute all available points to Elite Expeditions"}).click();
 await expect.poll(async()=> (await saved(page)).oak.projects.eliteexpeditions).toBe(10000);
 await nav(page).getByRole("button",{name:/^Home/}).click();
 await openIdle(page,"Sky Pillar","Hoenn");
 const toggle=page.getByRole("button",{name:"Expedition tier",exact:true});
 await expect(toggle).toHaveAttribute("aria-expanded","true");
 await toggle.click();await expect(toggle).toHaveAttribute("aria-expanded","false");
 await expect(page.getByRole("button",{name:/^Master/})).not.toBeVisible();
 await expect(page.locator(".game-notice")).toHaveCount(0,{timeout:20000});
 await shot(page,"Elite expedition tier collapsed.png");
 await page.getByRole("button",{name:"Close expedition summary"}).click();
 // Reopening the same planner and relaunching must preserve collapse.
 await page.getByRole("button",{name:"Idle Sky Pillar",exact:true}).click();
 await expect(toggle).toHaveAttribute("aria-expanded","false");
 await page.reload();await openIdle(page,"Sky Pillar","Hoenn");
 await expect(toggle).toHaveAttribute("aria-expanded","false");
 await toggle.click();await expect(toggle).toHaveAttribute("aria-expanded","true");
 await expect(page.getByRole("button",{name:/^Master/})).toBeVisible();
 await toggle.click();await expect(toggle).toHaveAttribute("aria-expanded","false");
 await page.evaluate(key=>{
  const data=JSON.parse(localStorage.getItem(key));
  data.player.trainerId="elite-revision-second-trainer";
  localStorage.setItem(key,JSON.stringify(data));
  localStorage.setItem("rivals.finale.v1:"+data.player.trainerId+":"+(data.player.grandChampionAt||0),"1");
  localStorage.setItem("rivals.finale.sinnoh.v1:"+data.player.trainerId,"1");
 },GUEST_KEY);
 await page.reload();await openIdle(page,"Sky Pillar","Hoenn");
 await expect(toggle).toHaveAttribute("aria-expanded","true");
});
