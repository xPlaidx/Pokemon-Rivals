import {hubOf,clickPyramidHubAction} from "./support/pyramid-hub.js";
import {test,expect} from "@playwright/test";
import {battleRoomFixture} from "../server/test-support/battle-room-fixture.js";
import {startPyramid,pyramidAction} from "../shared/battle-pyramid.js";
async function ui(page,f,{hubOnly=false,fixedTime=new Date("2026-12-12T16:00:00Z"),transform,movingClock=false}={}){
 const profile=await f.ok("me",undefined,0);if(movingClock)await page.addInitScript(time=>{const NativeDate=Date,offset=time-NativeDate.now();class MovingDate extends NativeDate{constructor(...args){super(...(args.length?args:[NativeDate.now()+offset]));}static now(){return NativeDate.now()+offset;}}window.Date=MovingDate;},fixedTime.valueOf());else await page.clock.setFixedTime(fixedTime);await page.emulateMedia({colorScheme:"dark",reducedMotion:"reduce"});
 await page.route("**/api/**",async route=>{const req=route.request(),u=new URL(req.url());const r=await f.call(u.pathname.slice(5)+u.search,req.method()==="GET"?undefined:req.postDataJSON(),undefined,req.headers().authorization?.replace(/^Bearer /,""));if(r.data?.seasonView)r.data.seasonView.announcement=null;if(u.pathname==="/api/frontier/seasons/status"&&r.data)r.data.announcement=null;if(transform)transform(u,r);return route.fulfill(r.status===204?{status:204}:{status:r.status,json:r.data});});
 await page.addInitScript(({token,id})=>{Object.assign(localStorage,{"rivals.token":token,"rivals.token.server":"","rivals.palette":"rivals","rivals.appearance":"dark","rivals.whats-changed.v1":"999.9.9","rivals.refreshed-motion.v1":"0","rivals.game-preferences.v1":JSON.stringify({battleSpeed:3,textSpeed:"instant",muteByDefault:true,visualStyle:"gen3"}),"rivals.tipsSeen.v1":JSON.stringify(["pokemon","research","journal","quests","friends","battle","battle-shortcut","oak-lab","trainers","idle"])});localStorage.setItem("rivals.welcome.v1:"+id,"1");},{token:f.tokens[0],id:profile.trainerId||profile.name});
 await page.addLocatorHandler(page.getByRole("dialog",{name:"Delibird Special Delivery"}).getByRole("button",{name:"Later",exact:true}),b=>b.click(),{noWaitAfter:true});
 await page.addLocatorHandler(page.getByRole("button",{name:"Got it",exact:true}),b=>b.click());
 await page.addLocatorHandler(page.getByRole("dialog").filter({has:page.getByRole("heading",{name:/Champion of Hoenn|Champion of Sinnoh|Grand Champion|Season/})}).getByRole("button",{name:"Continue",exact:true}),b=>b.click(),{noWaitAfter:true});
 await page.goto("/",{waitUntil:"domcontentloaded"});await openPyramid(page,hubOnly);
 return profile;
}
async function openPyramid(page,hubOnly=false){await page.getByRole("navigation",{name:"Main navigation"}).getByRole("button",{name:/^Battles/}).click();await page.getByRole("button",{name:"Explore the Frontier"}).click();await page.getByRole("region",{name:"Battle Pyramid",exact:true}).getByRole("button").click();if(!hubOnly)await clickPyramidHubAction(page);}


function seedAct(p,act) {
 p.regionChampions=["kanto","johto","hoenn","sinnoh"];p.regionsOpen=["johto","hoenn","sinnoh"];
 p.trainerBattles={trainers:{},rival:{done:["champion","champion-johto","champion-hoenn","champion-sinnoh"]}};
 p.tower={bp:0,symbols:{},run:null};p.tickets=7;
 const r=startPyramid(p,{collectionSpecies:["Charmander","Squirtle","Bulbasaur"],rewardDraft:1,expeditionVersion:1},18,Date.now());
 const action=(action,extra={})=>pyramidAction(p,{id:r.id,revision:r.revision,expeditionVersion:1,action,...extra});
 // Seed prior cleared act checkpoints, then use actual game advancement to
 // generate the next Act's map and boon offers. No real player data used.
 for(let previous=1;previous<act;previous++){
   action("boon",{boonId:r.boonOffers[0].id});
   r.floor=r.cleared=previous*10;r.actFloor=10;r.clearedAct=previous;r.champions=[...r.champions,previous];
   r.phase="reward";r.reward={};action("descend");
 }
}
for (const act of [1,2,3]) test(`Act ${act}: required boon above read-only map, then selectable routes`,async({page},info)=>{
 test.setTimeout(90000);const cleanup=[];
 try{
 const f=await battleRoomFixture(fn=>cleanup.push(fn),{seedPlayer(p,i){if(i===0)seedAct(p,act);}});
 const profile=await ui(page,f),run=profile.tower.pyramid.run;
 expect(run.act).toBe(act);expect(run.phase).toBe("boon");expect(run.boonOffers).toHaveLength(3);
 await page.setViewportSize({width:393,height:852});
 const boon=page.getByRole("region",{name:"Choose your boon"}),map=page.getByRole("region",{name:"Expedition route map"});
 await expect(boon).toBeVisible();await expect(map).toBeVisible();
 await expect(boon.locator(".pyramid-boon-choice")).toHaveCount(3);
 await expect(boon.getByRole("button",{name:"Select one boon"})).toBeDisabled();
 await expect(map.locator("button.pyramid-graph-node")).toHaveCount(0);
 await expect(page.getByRole("region",{name:"Choose your next room"})).toHaveCount(0);
 for(const size of [{width:393,height:852},{width:320,height:568},{width:852,height:393}]){
  await page.setViewportSize(size);
  const [a,b]=await Promise.all([boon.boundingBox(),map.boundingBox()]);
  expect(b.y).toBeGreaterThan(a.y+a.height);
  expect(b.y-a.y-a.height).toBeLessThanOrEqual(16);
  expect(b.y-a.y-a.height).toBeGreaterThanOrEqual(8);
  expect(await boon.evaluate(e=>e.scrollWidth<=e.clientWidth+1)).toBe(true);
  expect(await map.evaluate(e=>e.scrollWidth<=e.clientWidth+1)).toBe(true);
 }
 await page.setViewportSize({width:393,height:852});
 await page.screenshot({path:info.outputPath(`act-${act}-boon-first.png`),scale:"css",animations:"disabled"});
 await map.scrollIntoViewIfNeeded();
 await page.screenshot({path:info.outputPath(`act-${act}-boon-map.png`),scale:"css",animations:"disabled"});
 await map.getByRole("button",{name:"Full Act map"}).click();
 const full=page.getByRole("dialog",{name:`Act ${["I","II","III"][act-1]} map`});
 await expect(full).toBeVisible();await expect(full.locator("button.pyramid-graph-node")).toHaveCount(0);
 await full.getByRole("button",{name:"Done"}).click();
 const denied=await f.call("pyramid/action",{id:run.id,revision:run.revision,expeditionVersion:1,action:"choose",nodeId:run.map.nodes[0].id},0);
 expect(denied.status).toBe(400);
 expect((await f.ok("me",undefined,0)).tower.pyramid.run.phase).toBe("boon");
 await boon.locator(".pyramid-boon-choice").first().click();
 await boon.getByRole("button",{name:/^Choose /}).click();
 const route=page.getByRole("region",{name:"Choose your next room"});
 await expect(route).toBeVisible();await expect(route.locator("button.pyramid-graph-node").first()).toBeEnabled();
 await expect(boon).toHaveCount(0);await expect(map).toHaveCount(0);
 const after=(await f.ok("me",undefined,0)).tower.pyramid.run;
 expect(after.phase).toBe("route");expect(after.boons.at(-1).id).toBe(run.boonOffers[0].id);
 await page.screenshot({path:info.outputPath(`act-${act}-route-unlocked.png`),scale:"css",animations:"disabled"});
 }finally{await page.unrouteAll({behavior:"wait"});await page.close();for(const fn of cleanup.reverse())await fn();}
});
