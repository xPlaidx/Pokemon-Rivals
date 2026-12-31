import {test,expect} from "@playwright/test";
import {battleRoomFixture} from "../server/test-support/battle-room-fixture.js";
const qa=process.env.RIVALS_FRONTIER_RANKINGS_QA;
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
const region=page=>page.getByRole("region",{name:"Frontier Friend Rankings",exact:true});
const ranks=page=>region(page).getByRole("list",{name:"Ranked trainers",exact:true});
const scoreList=page=>ranks(page).locator(".friend-frontier-rank-score strong").allTextContents();
test("actual Frontier landing and friend rankings before Season: ties, formats, practice Pyramid, zero records, refresh and return",async({page})=>{
 const cleanup=[];try{
 const f=await battleRoomFixture(fn=>cleanup.push(fn),{seedPlayer:seed});
 await page.setViewportSize({width:393,height:852});
 const {tile}=await enter(page,f);
 await tile.scrollIntoViewIfNeeded();await photo(page,"friend-rankings-entry");
 const cards=page.locator(".frontier-location-card");
 await expect(cards).toHaveCount(6);
 await expect(cards.locator(".frontier-facility-subtitle,.pyramid-tile-collection,.pyramid-daily-timer")).toHaveCount(0);
 await expect(cards.locator(".frontier-facility-heading")).toHaveCount(6);
 await expect(cards.locator(".frontier-facility-stats")).toHaveCount(6);
 const facilities=await cards.evaluateAll(els=>els.map(e=>({name:e.dataset.facility,metrics:e.querySelector(".frontier-facility-stats").children.length,height:e.getBoundingClientRect().height})));
 expect(facilities.every(c=>c.metrics===3)).toBeTruthy();
 expect(Math.max(...facilities.map(c=>c.height))-Math.min(...facilities.map(c=>c.height))).toBeLessThan(3);
 await cards.last().scrollIntoViewIfNeeded();await photo(page,"frontier-clean-lower");
 await tile.scrollIntoViewIfNeeded();
 await expect(page.getByRole("button",{name:/SEASON 1/})).toBeVisible();
 await tile.click();const screen=region(page);
 await expect(screen.getByRole("heading",{name:"Friend Rankings"})).toBeVisible();
 await expect(screen.getByRole("combobox",{name:"Facility"})).toHaveValue("tower");
 await expect.poll(()=>scoreList(page)).toEqual(["42","42","28","14"]);
 await expect(ranks(page).locator(".friend-frontier-rank-position")).toHaveText(["1","1","3","4"]);
 await expect(ranks(page).locator("[data-self=true]")).toContainText("LobbyHost");
 await expect(ranks(page)).not.toContainText("LobbyStranger");
 await expect(screen.getByText(/All-time · Friends only/)).toBeVisible();
 await photo(page,"friend-rankings-tower-singles");
 for(const size of [{width:320,height:568},{width:852,height:393}]){
   await page.setViewportSize(size);
   const header=screen.locator(".subpage-heading"),title=header.locator("h1"),info=header.getByRole("button",{name:"About Friend Rankings"});
   const [t,b]=await Promise.all([title.boundingBox(),info.boundingBox()]);
   expect(t.x+t.width).toBeLessThanOrEqual(b.x+1);
   expect(await screen.evaluate(el=>el.scrollWidth<=el.clientWidth+1)).toBe(true);
   await photo(page,size.width===320?"friend-rankings-narrow":"friend-rankings-landscape");
 }
 await page.setViewportSize({width:393,height:852});
 await screen.getByRole("button",{name:"Doubles"}).click();
 await expect.poll(()=>scoreList(page)).toEqual(["35","19","19","14"]);
 await expect(ranks(page).locator(".friend-frontier-rank-position")).toHaveText(["1","2","2","4"]);
 await photo(page,"friend-rankings-tower-doubles");
 const facility=screen.getByRole("combobox",{name:"Facility"});
 await facility.selectOption("pyramid");await expect(screen.getByRole("button",{name:"Doubles"})).toHaveCount(0);
 await expect(screen.getByText("All climbs")).toBeVisible();
 await expect(screen.getByRole("heading",{name:"Highest floor cleared"})).toBeVisible();
 await expect.poll(()=>scoreList(page)).toEqual(["23","20","18","13"]);
 await photo(page,"friend-rankings-pyramid");
 await facility.selectOption("hall");await expect(screen.getByRole("button",{name:"Doubles"})).toHaveCount(0);
 await expect.poll(()=>scoreList(page)).toEqual(["20","10","4","2"]);
 await facility.selectOption("castle");await expect(screen.getByRole("button",{name:"Singles"})).toHaveAttribute("aria-pressed","true");
 await expect(screen.getByText("No scores yet. Win a battle to earn a place.")).toBeVisible();
 await expect(ranks(page).locator(".friend-frontier-rank-position")).toHaveText(["—","—","—","—"]);
 await photo(page,"friend-rankings-empty");
 await facility.selectOption("tower");await expect.poll(()=>scoreList(page)).toEqual(["42","42","28","14"]);
 await f.ok("friends/remove",{name:"LobbyRival"},0,204);
 await screen.getByRole("button",{name:"Refresh rankings"}).click();
 await expect.poll(()=>scoreList(page)).toEqual(["42","28","14"]);
 await expect(ranks(page)).not.toContainText("LobbyRival");
 await screen.getByRole("button",{name:"About Friend Rankings"}).click();
 await expect(screen.getByLabel("Ranking rules")).toContainText("Featured ranked Season attempts are excluded");
 await screen.getByRole("button",{name:"About Friend Rankings"}).click();
 await screen.getByRole("button",{name:"Back to Battle Frontier"}).click();
 await expect(tile).toBeVisible();await expect(region(page)).toHaveCount(0);
 await tile.click();await expect(region(page)).toBeVisible();
 // Actual edge drag should restore the previous Frontier page.
 await page.mouse.move(5,120);await page.mouse.down();await page.mouse.move(170,120,{steps:6});await page.mouse.up();
 await expect(tile).toBeVisible();await expect(region(page)).toHaveCount(0);
 }finally{for(const fn of cleanup.reverse())await fn()}
});
test("API failure is recoverable and a player without friends sees only their own rank",async({page})=>{
 const cleanup=[];try{
 const f=await battleRoomFixture(fn=>cleanup.push(fn),{seedPlayer:seed});
 const {tile}=await enter(page,f,4,{failFirst:true});
 await tile.click();
 await expect(region(page).getByRole("alert")).toContainText("Temporary ranking test outage");
 await region(page).getByRole("button",{name:"Try again"}).click();
 await expect(ranks(page).locator("li")).toHaveCount(1);
 await expect(ranks(page)).toContainText("LobbyStranger");
 await expect(region(page).getByText("Add friends to compare records.")).toBeVisible();
 }finally{for(const fn of cleanup.reverse())await fn()}
});
