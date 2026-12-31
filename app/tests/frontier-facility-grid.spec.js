import {test,expect} from "@playwright/test";
import {startTowerRun} from "../shared/battle-tower.js";
import {startPyramid} from "../shared/battle-pyramid.js";
import {startFactoryRun,startHallRun} from "../shared/frontier-facilities.js";
import {battleRoomFixture} from "../server/test-support/battle-room-fixture.js";
const qa=process.env.FRONTIER_GRID_QA;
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


test("approved compact Frontier: six aligned tiles, centered status pills and unchanged entry",async({page})=>{
 const cleanup=[];try{
 const f=await battleRoomFixture(fn=>cleanup.push(fn),{seedPlayer:seed});
 const {tile}=await enter(page,f);
 const cards=page.locator(".frontier-location-card"),order=["tower","pyramid","factory","hall","castle","arcade"];
 await expect(cards).toHaveCount(6);
 expect(await cards.evaluateAll(nodes=>nodes.map(el=>el.dataset.facility))).toEqual(order);
 for(const viewport of [{width:393,height:852},{width:320,height:568},{width:852,height:393}]){
  await page.setViewportSize(viewport);
  await page.locator(".frontier-facilities>.subpage-heading").evaluate(el=>el.scrollIntoView({block:"start"}));
  const geometry=await cards.evaluateAll(nodes=>nodes.map(el=>{
   const box=el.getBoundingClientRect(),pill=el.querySelector(".frontier-facility-cost").getBoundingClientRect(),heading=el.querySelector(".frontier-facility-heading").getBoundingClientRect(),primary=el.querySelector("[data-primary=true]").getBoundingClientRect(),chev=el.querySelector(".frontier-facility-chevron").getBoundingClientRect();
   return {x:box.x,y:box.y,w:box.width,h:box.height,centerDelta:Math.abs((pill.left+pill.right)-(box.left+box.right))/2,clearance:chev.left-pill.right,metricWidth:primary.width,innerWidth:heading.width,scroll:el.scrollWidth-el.clientWidth};
  }));
  console.log(JSON.stringify({viewport,geometry}));
  for(const g of geometry){expect(g.centerDelta).toBeLessThan(1);expect(g.clearance).toBeGreaterThanOrEqual(0);expect(g.scroll).toBeLessThanOrEqual(1);expect(Math.abs(g.metricWidth-g.innerWidth)).toBeLessThan(1);}
  for(let i=0;i<6;i+=2){expect(Math.abs(geometry[i].y-geometry[i+1].y)).toBeLessThan(1);expect(Math.abs(geometry[i].w-geometry[i+1].w)).toBeLessThan(1);expect(Math.abs(geometry[i].h-geometry[i+1].h)).toBeLessThan(1);expect(geometry[i+1].x-geometry[i].x-geometry[i].w).toBeGreaterThanOrEqual(9);}
  for(let i=2;i<6;i+=2){expect(geometry[i].y-geometry[i-2].y-geometry[i-2].h).toBeGreaterThanOrEqual(9);}
  for(let i=1;i<6;i++)expect(Math.abs(geometry[i].h-geometry[0].h)).toBeLessThan(2);
  await photo(page,"frontier-two-column-"+viewport.width);
 }
 await page.setViewportSize({width:393,height:852});
 await expect(page.locator('[data-facility="pyramid"] .frontier-facility-cost')).toHaveText(/1 Ticket|Free/);
 const before=await f.ok("me",undefined,0);
 for(const [facility,display] of [["tower","Battle Tower"],["factory","Battle Factory"],["hall","Battle Hall"],["castle","Battle Castle"],["arcade","Battle Arcade"]]){
  await page.locator('[data-facility="'+facility+'"] .frontier-location-open').click();
  const guide=page.getByRole("dialog",{name:"How to play "+display});await expect(guide).toBeVisible();
  await guide.getByRole("button",{name:"Continue",exact:true}).click();
  const setup=page.getByRole("dialog",{name:facility==="factory"?"Choose your rental format":"Enter the "+display});
  await expect(setup).toBeVisible();await setup.getByRole("button",{name:"Close",exact:true}).click();
 }
 await page.locator('[data-facility="pyramid"] .frontier-location-open').click();
 const hub=page.getByRole("dialog",{name:"Battle Pyramid hub"});await expect(hub).toBeVisible();await hub.getByRole("button",{name:"Back to Battle Frontier"}).click();
 await tile.click();await expect(page.getByRole("heading",{name:"Friend Rankings",exact:true})).toBeVisible();await page.getByRole("button",{name:"Back to Battle Frontier"}).click();
 const after=await f.ok("me",undefined,0);
 expect(after.tickets).toBe(before.tickets);expect(after.tower.bp).toBe(before.tower.bp);
 for(const facility of order)expect(facility==="tower"?after.tower.run:after.tower[facility]?.run).toBeFalsy();
 // Real Castle run: collapse to compact paired tiles, expand prep at full width.
 const ids=after.party.slice(0,3).map(m=>m.id);const reply=await f.call("castle/start",{ids,format:"singles"},0);
 expect(reply.status).toBe(200);
 // Fetch the updated server profile by ordinary navigation.
 await page.reload({waitUntil:"domcontentloaded"});
 await page.getByRole("navigation",{name:"Main navigation"}).getByRole("button",{name:/^Battles/}).click();
 await page.getByRole("button",{name:"Explore the Frontier"}).click();
 const castle=page.locator('[data-facility="castle"]');const dialog=page.getByRole("dialog",{name:"Battle Castle run"});
 const prep=dialog.locator(".frontier-expansion-prep");
 await expect(prep).toBeVisible();await expect(castle).toHaveAttribute("data-expanded-details","false");
 await expect(dialog.getByRole("button",{name:"Retire from Castle"})).toBeVisible();await expect(dialog.getByRole("button",{name:"How to play Battle Castle"})).toBeVisible();
 await photo(page,"frontier-active-castle");
 await dialog.getByRole("button",{name:"Close",exact:true}).click();
 await expect(prep).toHaveCount(0);
 const active=await castle.boundingBox(),arcade=await page.locator('[data-facility="arcade"]').boundingBox();expect(Math.abs(active.y-arcade.y)).toBeLessThan(1);
 await castle.getByRole("button",{name:"Manage Battle Castle run"}).click();
 await page.getByRole("dialog",{name:"Battle Castle run"}).getByRole("button",{name:"How to play Battle Castle"}).click();await page.getByRole("dialog",{name:"How to play Battle Castle"}).getByRole("button",{name:"Done"}).click();
 await page.getByRole("dialog",{name:"Battle Castle run"}).getByRole("button",{name:"Close",exact:true}).click();
 await castle.locator(".frontier-location-open").click();await expect(prep).toBeVisible();
 await dialog.getByRole("button",{name:"Close",exact:true}).click();
 const saved=await f.ok("me",undefined,0);expect(saved.tower.castle.run).toBeTruthy();
 }finally{for(const fn of cleanup.reverse())await fn()}
});

for(const facility of ["tower","pyramid","factory","hall"])test("active "+facility+" remains compact and resumes or retires correctly",async({page})=>{
 const cleanup=[];try{
 const f=await battleRoomFixture(fn=>cleanup.push(fn),{seedPlayer(p,i){seed(p,i);
   if(i!==0)return;
   const ids=p.party.slice(0,3).map(m=>m.id);
   for(const m of p.party)m.heldItem=null;
   if(facility==="tower")startTowerRun(p,ids,123);
   else if(facility==="pyramid")startPyramid(p,{collectionSpecies:["Charmander","Squirtle","Bulbasaur"],rewardDraft:1},123);
   else if(facility==="factory")startFactoryRun(p,123);
   else if(facility==="hall")startHallRun(p,ids.slice(0,1),123);
 }});
 await enter(page,f);
 const cards=page.locator(".frontier-location-card"),active=page.locator('[data-facility="'+facility+'"]');
 await expect(cards).toHaveCount(6);await expect(active).toHaveAttribute("data-active","true");await expect(active.locator(".frontier-facility-cost")).toHaveText("Resume");
 for(const viewport of [{width:393,height:852},{width:320,height:568},{width:852,height:393}]){
  await page.setViewportSize(viewport);await active.scrollIntoViewIfNeeded();
  const geom=await cards.evaluateAll(es=>es.map(el=>{const r=el.getBoundingClientRect(),pill=el.querySelector(".frontier-facility-cost").getBoundingClientRect(),opts=el.querySelector(".frontier-run-options")?.getBoundingClientRect();return {w:r.width,h:r.height,scroll:el.scrollWidth-el.clientWidth,center:Math.abs((r.left+r.right-pill.left-pill.right)/2),overlap:opts?Math.max(0,opts.right-pill.left):0,active:el.dataset.active==="true",color:getComputedStyle(el.querySelector(".frontier-facility-cost")).backgroundColor,border:getComputedStyle(el).borderColor};}));
  for(const g of geom){expect(Math.abs(g.h-geom[0].h)).toBeLessThan(1);expect(Math.abs(g.w-geom[0].w)).toBeLessThan(1);expect(g.center).toBeLessThan(1);expect(g.scroll).toBeLessThanOrEqual(1);expect(g.overlap).toBeLessThan(1);}
  expect(geom.find(g=>g.active).color).not.toBe(geom.find(g=>!g.active).color);expect(geom.find(g=>g.active).border).not.toBe(geom.find(g=>!g.active).border);
  await photo(page,"frontier-active-"+facility+"-"+viewport.width);
 }
 await page.setViewportSize({width:393,height:852});
 const before=await f.ok("me",undefined,0),run=facility==="tower"?before.tower.run:before.tower[facility].run;
 if(facility==="pyramid"){await active.locator(".frontier-location-open").click();await expect(page.getByRole("region",{name:"Floor 1 of 30"})).toBeVisible();return;}
 const title="Battle "+facility[0].toUpperCase()+facility.slice(1),short=title.replace("Battle ","");
 await active.getByRole("button",{name:"Manage "+title+" run"}).click();const manage=page.getByRole("dialog",{name:title+" run"});
 await expect(manage).toBeVisible();
 await manage.getByRole("button",{name:"How to play "+title}).click();await page.getByRole("dialog",{name:"How to play "+title}).getByRole("button",{name:"Done"}).click();
 await manage.getByRole("button",{name:"Retire from "+short,exact:true}).click();const confirm=page.getByRole("dialog",{name:"Confirm retirement"});
 await expect(confirm).toBeVisible();await photo(page,"frontier-retire-confirm-"+facility);
 await confirm.getByRole("button",{name:"Cancel",exact:true}).click();
 let saved=await f.ok("me",undefined,0);expect(facility==="tower"?saved.tower.run:saved.tower[facility].run).toEqual(run);
 await manage.getByRole("button",{name:"Retire from "+short,exact:true}).click();await confirm.getByRole("button",{name:"Retire from "+short,exact:true}).click();
 await expect(confirm).toHaveCount(0);await expect(active).toHaveAttribute("data-active","false");
 saved=await f.ok("me",undefined,0);expect(facility==="tower"?saved.tower.run:saved.tower[facility].run).toBeFalsy();expect(saved.tower.bp).toBe(before.tower.bp);
 }finally{for(const fn of cleanup.reverse())await fn()}
});
