import { test, expect } from "@playwright/test";
import { setup } from "../server/test-support/hoenn-journey.js";
import { GUEST_KEY } from "../src/guest.js";
import { ensureResearch, questGoals } from "../shared/research-quests.js";

const now = Date.parse("2026-12-20T15:00:00Z");
async function openHome(page,{legendReady=true,questReward=false,width=393}={}){
  await page.setViewportSize({width,height:852});
  await page.clock.setFixedTime(new Date(now));
  await page.emulateMedia({reducedMotion:"reduce",colorScheme:"dark"});
  const {store}=setup(),data=JSON.parse(store.getItem(GUEST_KEY)),p=data.player;
  p.regionChampions=[];
  const q=ensureResearch(p,now);
  for (const id of ["articuno","zapdos","mewtwo"]) {
    Object.assign(q.legends[id], {discovered:true,firstClaimed:true,progress:{visits:2,typedDefeats:5,activeClears:1,lastExpedition:null}});
  }
  q.legends.mewtwo.caughtCount=1;
  q.caughtLegends=["mewtwo",...(!legendReady?["articuno","zapdos"]:[])];
  q.legends.moltres.discovered=true;
  q.legends.moltres.firstClaimed=true; // Incomplete permit
  q.daily.picks=["catch","defeat","explore","specialist"];
  q.weekly.picks=["explore","daily","collector","idlehaul"];
  if(questReward) {
    q.daily.stats.catches=999;
    if(!questGoals(p,"daily",now).some(g=>g.id==="catch"&&g.value>=g.target)) throw new Error("test fixture missing reward");
  }
  await page.route("**/api/**",route=>route.abort());
  await page.addInitScript(({key,data})=>{
    Object.assign(localStorage,{"rivals.mode":"guest","rivals.whats-changed.v1":"999.9.9","rivals.legendChainIntroSeen":"1","rivals.tipsSeen.v1":JSON.stringify(["gym","trainers","research","quests","journal","pokemon","oak-lab"])});
    localStorage.setItem("rivals.homeLayout.v1",JSON.stringify({order:["research","journal","party","goals"],hidden:["world-events","ready","next","chain","bag","idle","eggs","friends"],added:[],sizes:{research:"half",journal:"half"}}));
    localStorage.setItem(key,JSON.stringify(data));
  },{key:GUEST_KEY,data});
  await page.addLocatorHandler(page.getByRole("button",{name:"Got it",exact:true}),b=>b.click());
  await page.goto("/");
  await expect(page.getByRole("navigation",{name:"Main navigation"})).toBeVisible();
  const card=page.locator(".home-quests-link");
  await expect(card).toBeVisible();
  return card;
}
for(const width of [393,320]){
  test(`Journal Home counts ready legendaries (${width}px)`,async({page},info)=>{
    const card=await openHome(page,{width});
    const badge=card.getByRole("status",{name:"2 legendary investigations ready to battle",exact:true});
    await expect(badge).toHaveText("2");
    await expect(badge).toBeVisible();
    const geometry=await card.evaluate(el=>{
      const b=el.querySelector(".home-journal-ready-badge").getBoundingClientRect();
      const title=el.querySelector(".home-card-label-button"),t=title.getBoundingClientRect(),chevron=title.querySelector(".home-disclosure").getBoundingClientRect();
      const r=el.getBoundingClientRect();
      return {inside:b.left>=r.left&&b.right<=r.right,notCoverArrow:b.right<=chevron.left+1,headerAligned:b.top>=t.top-6&&b.bottom<=t.bottom+6};
    });
    expect(geometry).toEqual({inside:true,notCoverArrow:true,headerAligned:true});
    if(width===393){
      await card.scrollIntoViewIfNeeded();
      await card.screenshot({path:info.outputPath("Journal-ready-card.png"),animations:"disabled",scale:"css"});
      await page.screenshot({path:info.outputPath("Journal-ready-Home.png"),animations:"disabled",scale:"css"});
    }
    await card.getByRole("button",{name:"Open the Journal",exact:true}).click();
    const tab=page.getByRole("group",{name:"Research category"}).getByRole("button",{name:/^Legendary/});
    await expect(tab).toHaveText("Legendary2");
    await tab.click();
    await expect(page.getByRole("button",{name:"Challenge Articuno · 1 ticket"})).toBeEnabled();
    await expect(page.getByRole("button",{name:"Challenge Zapdos · 1 ticket"})).toBeEnabled();
  });
}
test("Ready legendary and ordinary reward badge counts are combined once",async({page})=>{
  const card=await openHome(page,{questReward:true});
  await expect(card.getByRole("status",{name:"2 legendary investigations ready to battle, 1 quest reward ready",exact:true})).toHaveText("3");
});
test("Caught rematches never cause a new badge; ordinary reward dot survives",async({page})=>{
  const card=await openHome(page,{legendReady:false,questReward:true});
  await expect(card.locator(".home-journal-ready-badge")).toHaveCount(0);
  await expect(card.getByRole("status",{name:"1 reward ready",exact:true})).toBeVisible();
});
