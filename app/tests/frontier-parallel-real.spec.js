import {test,expect} from "@playwright/test";
import {startTowerRun} from "../shared/battle-tower.js";
import {startPyramid} from "../shared/battle-pyramid.js";
import {startFactoryRun,startHallRun} from "../shared/frontier-facilities.js";
import {battleRoomFixture} from "../server/test-support/battle-room-fixture.js";
const qa=process.env.FRONTIER_PARALLEL_QA;
const photo=async(page,name)=>{await page.waitForTimeout(180);if(qa)await page.screenshot({path:qa+"/"+name+".png",scale:"css",animations:"disabled"});};
function seed(p,i){
 p.regionChampions=["kanto","johto","hoenn","sinnoh"];p.regionsOpen=["johto","hoenn","sinnoh"];
 p.trainerBattles={rival:{done:["champion","champion-johto","champion-hoenn","champion-sinnoh"]}};
 p.avatar=["red","leaf","brendan","red","red"][i];
 p.tower={bp:27,best:[28,42,57,14,300][i],symbols:{},run:null,
   doubles:{best:[19,14,35,19,300][i]},pyramid:{best:[18,20,23,13,30][i],run:null,symbols:{}},
   factory:{best:[21,14,14,7,300][i],doubles:{best:i===0?3:0}},
   castle:{best:0,doubles:{best:0}},arcade:{best:[4,1,16,0,300][i]},hall:{best:[2,10,4,20,300][i]}};
 if(i===2)p.tower.ordinaryBest=42; // tied with Rival even though the lifetime career best is larger
}
async function enter(page,f,index=0,{failFirst=false}={}){
 const profile=await f.ok("me",undefined,index);let failed=false;
 await page.clock.setFixedTime(new Date("2026-12-12T16:00:00Z"));await page.emulateMedia({colorScheme:"dark",reducedMotion:"reduce"});
 await page.route("**/api/**",async route=>{
   const req=route.request(),url=new URL(req.url());
   if(failFirst&&!failed&&url.pathname==="/api/frontier/friend-rankings"){failed=true;return route.fulfill({status:503,json:{error:"Temporary ranking test outage"}});}
   const r=await f.call(url.pathname.slice(5)+url.search,req.method()==="GET"?undefined:req.postDataJSON(),undefined,req.headers().authorization?.replace(/^Bearer /,""));
   if(r.data?.seasonView)r.data.seasonView.announcement=null;
   if(url.pathname==="/api/frontier/seasons/status"&&r.data)r.data.announcement=null;
   return route.fulfill(r.status===204?{status:204}:{status:r.status,json:r.data});
 });
 await page.addInitScript(({token,id})=>{
   Object.assign(localStorage,{"rivals.token":token,"rivals.token.server":"","rivals.palette":"rivals","rivals.appearance":"dark","rivals.whats-changed.v1":"999.9.9","rivals.refreshed-motion.v1":"0","rivals.game-preferences.v1":JSON.stringify({battleSpeed:3,textSpeed:"instant",muteByDefault:true,visualStyle:"gen3"}),"rivals.tipsSeen.v1":JSON.stringify(["pokemon","research","journal","quests","friends","battle","battle-shortcut","oak-lab","trainers","idle"])});
   localStorage.setItem("rivals.welcome.v1:"+id,"1");
 },{token:f.tokens[index],id:profile.trainerId||profile.name});
 await page.addLocatorHandler(page.getByRole("button",{name:"Got it",exact:true}),b=>b.click());
 await page.addLocatorHandler(page.getByRole("dialog",{name:"Delibird Special Delivery"}).getByRole("button",{name:"Later",exact:true}),b=>b.click());
 await page.addLocatorHandler(page.getByRole("dialog").filter({has:page.getByRole("heading",{name:/Champion of Hoenn|Champion of Sinnoh|Grand Champion|Season/})}).getByRole("button",{name:"Continue",exact:true}),b=>b.click(),{noWaitAfter:true});
 await page.goto("/",{waitUntil:"domcontentloaded"});
 await page.getByRole("navigation",{name:"Main navigation"}).getByRole("button",{name:/^Battles/}).click();
 await page.getByRole("button",{name:"Explore the Frontier"}).click();
 const tile=page.getByRole("button",{name:/Friend Rankings All-time Frontier records/});
 await expect(tile).toBeVisible();
 return {tile};
}



test("three saved runs, battle pause and exact resume, reserved team picker",async({page})=>{
 const cleanup=[];
 try{
 const f=await battleRoomFixture(fn=>cleanup.push(fn),{seedPlayer(p,i){seed(p,i);p.tickets=10;}});
 const initial=await f.ok("me",undefined,0),ids=initial.party.slice(0,3).map(m=>m.id);
 const t=await f.ok("tower/start",{ids},0);
 const paused=await f.ok("frontier/pause",{facility:"tower",frontierToken:t.battle.frontierToken},0);
 const py=await f.ok("pyramid/start",{collectionSpecies:["Charmander","Squirtle","Bulbasaur"],rewardDraft:1},0);
 await f.ok("factory/start",{},0);
 const fac=await f.ok("factory/pick",{indexes:[0,1,2]},0);
 await f.ok("frontier/pause",{facility:"factory",frontierToken:fac.battle.frontierToken},0);
 await enter(page,f);
 for(const name of ["tower","pyramid","factory"])await expect(page.locator('[data-facility="'+name+'"] .frontier-facility-cost')).toHaveText("Resume");
 await photo(page,"three-saved-runs");
 await page.locator('[data-facility="tower"] .frontier-location-open').click();
 await expect(page.locator(".battle-controls")).toBeVisible({timeout:15000});
 await expect(page.getByRole("button",{name:"Leave",exact:true})).toBeEnabled({timeout:15000});
 await page.getByRole("button",{name:"Leave",exact:true}).click();
 const dialog=page.getByRole("dialog",{name:"Leave this battle?"});
 await expect(dialog).toBeVisible();
 await photo(page,"save-pause-dialog");
 await dialog.getByRole("button",{name:"Save & pause"}).click();
 await expect(page.locator(".frontier-facilities")).toBeVisible();
 await page.locator('[data-facility="factory"] .frontier-location-open').click();
 await expect(page.locator(".battle-controls")).toBeVisible({timeout:15000});
 const current=await f.ok("battle",undefined,0);
 expect(current.tower.facility).toBe("factory");
 expect(current.turn).toBe(fac.battle.turn);
 expect(current.party).toEqual(fac.battle.party);
 await expect(page.getByRole("button",{name:"Leave",exact:true})).toBeEnabled({timeout:15000});
 await page.getByRole("button",{name:"Leave",exact:true}).click();
 await page.getByRole("dialog",{name:"Leave this battle?"}).getByRole("button",{name:"Save & pause"}).click();
 await expect(page.locator(".frontier-facilities")).toBeVisible();
 await page.locator('[data-facility="hall"] .frontier-location-open').click();
 const guide=page.getByRole("dialog",{name:"How to play Battle Hall"});
 await expect(guide).toBeVisible();await guide.getByRole("button",{name:"Continue",exact:true}).click();
 const setup=page.getByRole("dialog",{name:"Enter the Battle Hall"});
 await expect(setup).toBeVisible();
 const reserved=setup.getByRole("button",{name:/In Battle Tower/});
 await expect(reserved).toHaveCount(3);
 await reserved.first().click();
 await expect(setup.getByText("In Battle Tower",{exact:true})).toBeVisible();
 await setup.getByText("In Battle Tower",{exact:true}).scrollIntoViewIfNeeded();
 await expect(reserved.first()).toHaveAttribute("aria-pressed","false");
 await photo(page,"reserved-owned-pokemon");
 await setup.getByRole("button",{name:"Close",exact:true}).click();
 await page.locator('[data-facility="pyramid"] .frontier-location-open').click();
 await expect(page.getByRole("heading",{name:"Battle Pyramid",exact:true})).toBeVisible();
 const after=await f.ok("me",undefined,0);
 expect(after.tower.run.id).toBe(t.player.tower.run.id);expect(after.tower.factory.run.id).toBe(fac.player.tower.factory.run.id);expect(after.tower.pyramid.run.id).toBe(py.player.tower.pyramid.run.id);
 }finally{for(const fn of cleanup.reverse())await fn();}
});
