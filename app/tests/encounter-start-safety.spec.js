import {test,expect} from "@playwright/test";
import {battleRoomFixture} from "../server/test-support/battle-room-fixture.js";
import {regionBadges} from "../shared/region-progress.js";
import {trainerThreshold} from "../shared/trainer-progress.js";
import {rodQuestFor} from "../shared/area-quests.js";
import path from "node:path";
const nav = page => page.getByRole("navigation",{name:"Main navigation"});
const route = {region:"sinnoh-route-226",method:"super-rod"};
function seed(p,i) {
  Object.assign(p,{currentRegion:"sinnoh",regionsOpen:["johto","hoenn","sinnoh"],regionChampions:["kanto","johto","hoenn","sinnoh"],
    badges:["kanto","johto","hoenn","sinnoh"].flatMap(r=>regionBadges(r).map(b=>b.id)),trainer:{xp:trainerThreshold(60),sources:{},areas:[],monLevels:{}},
    areaQuests:{version:2,legacyRods:["old-rod","good-rod","super-rod"],baitCatches:[],catches:[],superCatches:[],claimed:Object.fromEntries(["old-rod","good-rod","super-rod"].map(m=>[rodQuestFor(m,"sinnoh").id,true]))},
    huntTarget:"Relicanth",huntChain:{species:"Relicanth",count:10},hunt:{encounters:25,sinceShiny:25,shinies:0}});
  if(i!==2)p.party.forEach(c=>{c.cond={hp:0,maxhp:150,at:Date.now(),pp:{}}});
  if(i===1){
    p.encounter={...p.party[0],id:"saved-relicanth",species:"Relicanth",level:34,cond:undefined,area:route.region,method:route.method,shiny:false};
    p.expeditionLocation=route.region;
  }
}
async function open(page,fx,i){
  page.setDefaultTimeout(12000);
  await page.clock.setFixedTime(new Date("2026-12-15T15:00:00Z"));
  await page.emulateMedia({reducedMotion:"reduce",colorScheme:"dark"});
  const profile=await fx.ok("me",undefined,i);
  await page.addInitScript(({token,trainer,grandAt})=>{
    localStorage.setItem("rivals.token",token);
    localStorage.setItem(`rivals.finale.v1:${trainer}:${grandAt||0}`,"1");
    localStorage.setItem(`rivals.finale.sinnoh.v1:${trainer}`,"1");
    localStorage.setItem(`rivals.welcome.v1:${trainer}`,"1");
    localStorage.setItem("rivals.token.server","");
    localStorage.setItem("rivals.whats-changed.v1","999.9.9");
    localStorage.setItem("rivals.tipsSeen.v1",JSON.stringify(["pokemon","journal","quests","research","friends","trainers","gym","daycare","idle"]));
  },{token:fx.tokens[i],trainer:profile.trainerId,grandAt:profile.grandChampionAt});
  await page.route("**/api/**",async r=>{
    const req=r.request(),url=new URL(req.url()),body=req.method()==="GET"?undefined:req.postDataJSON();
    const response=await fx.call(url.pathname.slice(5)+url.search,body,i);
    // This isolated navigation test is not testing the live December countdown.
    if(response.data?.seasonView)response.data.seasonView.announcement=null;
    if(url.pathname==="/api/frontier/seasons/status"&&response.data)response.data.announcement=null;
    if(response.data?.player?.seasonView)response.data.player.seasonView.announcement=null;
    await r.fulfill(response.status===204?{status:204}:{status:response.status,json:response.data});
  });
  await page.goto("/");
  await expect(nav(page)).toBeVisible();
  await expect(page.locator(".opening-animation")).toHaveCount(0);
}
async function openRoute(page){
  await nav(page).getByRole("button",{name:/^Expeditions/}).click();
  if (!await page.getByRole("heading",{name:"Route 226",exact:true}).isVisible()) {
    await page.getByRole("searchbox",{name:"Search places or Pokémon across all regions"}).fill("Route 226");
    await page.getByRole("button",{name:/Open Route 226, Sinnoh/}).first().click();
  }
  await expect(page.getByRole("heading",{name:"Route 226",exact:true})).toBeVisible();
  await page.getByLabel("Encounter Method",{exact:true}).selectOption("super-rod");
}
test("actual app: failed Route 226 fishing shows the heal instruction; no ghost encounter",async({page})=>{
  const cleanup=[];try{
    const fx=await battleRoomFixture(fn=>cleanup.push(fn),{seedPlayer:seed});
    await open(page,fx,0);
    await openRoute(page);
    await page.getByRole("button",{name:/^Explore Route 226/}).first().click();
    await expect(page.getByText(/Your party is fainted! Heal up before exploring/)).toBeVisible();
    await page.screenshot({path:path.resolve("../qa/fainted-route226.png")});
    await expect(page.getByText("Something went wrong. Please try again.",{exact:true})).toHaveCount(0);
    await expect(page.locator(".battle-empty")).toHaveCount(0);
    assertNoGhost(await fx.ok("me",undefined,0));
    await nav(page).getByRole("button",{name:/^Pokémon/}).click();
    await page.getByRole("button",{name:"Pokémon Center",exact:true}).click();
    await page.getByRole("button",{name:/Heal party/}).click();
    await expect(page.getByText("Your party is fully healed!")).toBeVisible();
    await openRoute(page);
    await page.getByRole("button",{name:/^Explore Route 226/}).first().click();
    await expect(page.locator(".battle-canvas")).toBeVisible();
  }finally{for(const fn of cleanup.reverse())await fn();}
});
function assertNoGhost(profile){expect(profile.encounter).toBeNull();expect(profile.hunt.encounters).toBe(25);expect(profile.huntChain.count).toBe(10);}
test("actual app: heal a stranded encounter from retry then resume same Relicanth",async({page})=>{
  const cleanup=[];try{
    const fx=await battleRoomFixture(fn=>cleanup.push(fn),{seedPlayer:seed});
    await open(page,fx,1);
    await nav(page).getByRole("button",{name:/^Battles/}).click();
    await expect(page.getByText("Couldn’t restore this encounter.",{exact:true})).toBeVisible();
    await page.screenshot({path:path.resolve("../qa/stranded-encounter.png")});
    await page.getByRole("region",{name:"Resuming battle"}).getByRole("button",{name:"Pokémon Center",exact:true}).click();
    await page.getByRole("button",{name:/Heal party/}).click();
    await expect(page.getByText("Your party is fully healed!")).toBeVisible();
    await nav(page).getByRole("button",{name:/^Battles/}).click();
    await expect(page.locator(".battle-canvas")).toBeVisible();
    const saved=await fx.ok("me",undefined,1);
    expect(saved.encounter.id).toBe("saved-relicanth");
    expect(saved.huntChain.count).toBe(10);
    expect(saved.hunt.encounters).toBe(25);
  }finally{for(const fn of cleanup.reverse())await fn();}
});
test("actual app: stale client refreshes real server encounter after conflict, without starting another",async({page})=>{
  const cleanup=[];try{
    const fx=await battleRoomFixture(fn=>cleanup.push(fn),{seedPlayer:seed});
    await open(page,fx,2);
    await openRoute(page);
    // Another device began an encounter after this UI read the player.
    const started=await fx.ok("expedition",route,2);
    await page.getByRole("button",{name:/^Explore Route 226/}).first().click();
    await expect(page.getByText(/Finish your current encounter first/)).toBeVisible();
    await nav(page).getByRole("button",{name:/^Battles/}).click();
    await expect(page.locator(".battle-canvas")).toBeVisible();
    const saved=await fx.ok("me",undefined,2);
    expect(saved.encounter.id).toBe(started.player.encounter.id);
    expect(saved.hunt.encounters).toBe(26);
  }finally{for(const fn of cleanup.reverse())await fn();}
});
