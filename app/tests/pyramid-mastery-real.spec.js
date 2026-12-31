import {auditPyramidSpacing} from "./support/pyramid-spacing-audit.js";
import {hubOf,clickPyramidHubAction} from "./support/pyramid-hub.js";
import {test,expect} from "@playwright/test";
import {battleRoomFixture} from "../server/test-support/battle-room-fixture.js";
import {gameDay} from "../shared/reset-clock.js";
import {catalog,speciesData} from "../shared/game-data.js";
import {Battle} from "@pkmn/sim";
import {useBasePP} from "../shared/battle.js";
import {startPyramid,pyramidAction,pyramidBattleSetup,settlePyramidBattle,applyPyramidConditions,PYRAMID_RELICS,PYRAMID_STARTER_KITS,PYRAMID_COLLECTION_START_SUPPLIES,earliestPyramidSpecies,pyramidContributionRanks} from "../shared/battle-pyramid.js";

const originalPhoto=async(page,key)=>{await page.waitForTimeout(250);if(process.env.PYRAMID_QA)await page.screenshot({path:process.env.PYRAMID_QA+"/"+key+".png",scale:"css",animations:"disabled"});};
const photo=async(page,key)=>{await auditPyramidSpacing(page,key);return originalPhoto(page,key);};
const defaults=["Charmander","Squirtle","Bulbasaur"];
const masteryRow=(species,runs=0,damage=0,bestFloor=0)=>{
 const rank=[5,15,30].filter(x=>runs>=x).length+[250,1000,3000].filter(x=>damage>=x).length+[5,10,20,30].filter(x=>bestFloor>=x).length;
 return {species,runs,damage,bestFloor,rank,iv:11+2*rank};
};
function seed(p,expanded=false){
 p.regionChampions=["kanto","johto","hoenn","sinnoh"];p.regionsOpen=["johto","hoenn","sinnoh"];p.trainerBattles={trainers:{},rival:{done:["champion","champion-johto","champion-hoenn","champion-sinnoh"]}};p.tower={bp:0,symbols:{},run:null};p.tickets=1;
 if(expanded){
  p.tower.pyramid={collection:{"Charmander":masteryRow("Charmander",8,1250,12),"Squirtle":masteryRow("Squirtle",0,0,0),"Bulbasaur":masteryRow("Bulbasaur",2,280,5),...Object.fromEntries(["Pichu","Gastly","Machop","Mew","Mewtwo","Eevee","Pidgey","Geodude","Abra"].map(n=>[n,masteryRow(n)]))}};
 }
}
async function ui(page,f,{transform,onStartRequest,beforeEnter,movingClock=false}={}){
 const profile=await f.ok("me",undefined,0);if(movingClock)await page.addInitScript(time=>{const NativeDate=Date,offset=time-NativeDate.now();class MovingDate extends NativeDate{constructor(...args){super(...(args.length?args:[NativeDate.now()+offset]));}static now(){return NativeDate.now()+offset;}}window.Date=MovingDate;},Date.parse("2026-12-12T16:00:00Z"));else await page.clock.setFixedTime(new Date("2026-12-12T16:00:00Z"));await page.emulateMedia({colorScheme:"dark",reducedMotion:"reduce"});
 await page.route("**/api/**",async route=>{const req=route.request(),u=new URL(req.url());
   if(u.pathname==="/api/pyramid/start")onStartRequest?.(req.postDataJSON());
   const r=await f.call(u.pathname.slice(5)+u.search,req.method()==="GET"?undefined:req.postDataJSON(),undefined,req.headers().authorization?.replace(/^Bearer /,""));
   if(r.data?.seasonView)r.data.seasonView.announcement=null;if(u.pathname==="/api/frontier/seasons/status"&&r.data)r.data.announcement=null;
   if(transform)transform(u,r);
   return route.fulfill(r.status===204?{status:204}:{status:r.status,json:r.data});});
 await page.addInitScript(({token,id})=>{Object.assign(localStorage,{"rivals.token":token,"rivals.token.server":"","rivals.palette":"rivals","rivals.appearance":"dark","rivals.whats-changed.v1":"999.9.9","rivals.refreshed-motion.v1":"0","rivals.game-preferences.v1":JSON.stringify({battleSpeed:3,textSpeed:"instant",muteByDefault:true,visualStyle:"gen3"}),"rivals.tipsSeen.v1":JSON.stringify(["pokemon","research","journal","quests","friends","battle","battle-shortcut","oak-lab","trainers","idle"])});localStorage.setItem("rivals.welcome.v1:"+id,"1");},{token:f.tokens[0],id:profile.trainerId||profile.name});
 await page.addLocatorHandler(page.getByRole("button",{name:"Got it",exact:true}),b=>b.click());
 await page.addLocatorHandler(page.getByRole("dialog").filter({has:page.getByRole("heading",{name:/Champion of Hoenn|Champion of Sinnoh|Grand Champion|Season/})}).getByRole("button",{name:"Continue",exact:true}),b=>b.click(),{noWaitAfter:true});
 await page.goto("/",{waitUntil:"domcontentloaded"});
 await page.getByRole("navigation",{name:"Main navigation"}).getByRole("button",{name:/^Battles/}).click();await page.getByRole("button",{name:"Explore the Frontier"}).click();
 const tile=page.getByRole("region",{name:"Battle Pyramid",exact:true});await tile.scrollIntoViewIfNeeded();await photo(page,"mastery-facility");await tile.getByRole("button").click();
 if(profile.tower.pyramid.run){
  await expect(page.locator(".pyramid-page").or(page.locator(".battle-canvas")).first()).toBeVisible();
  return profile;
 }
 await expect(hubOf(page)).toBeVisible();await photo(page,profile.tower.pyramid.run?"pyramid-hub-active":(profile.tower.pyramid.collection?.length||0)>3?"pyramid-hub-expanded":"pyramid-hub-default");await beforeEnter?.();if(await hubOf(page).getByRole("button",{name:"Update needed",exact:true}).count()===0)await clickPyramidHubAction(page);
 return profile;
}
const pickerOf=page=>page.getByRole("dialog",{name:"Enter the Battle Pyramid"});
test("Default starter trio is selected in order and posts only separate Pyramid species",async({page})=>{
 const cleanup=[];try{
 const f=await battleRoomFixture(fn=>cleanup.push(fn),{seedPlayer(p){seed(p);}});let payload;
 await ui(page,f,{onStartRequest:body=>payload=body,beforeEnter:async()=>{
   const dashboard=hubOf(page);await expect(dashboard.getByRole("button",{name:"Select Team",exact:true})).toBeVisible();await expect(pickerOf(page)).toHaveCount(0);await expect(dashboard.getByLabel("Starter team").locator("button")).toHaveCount(3);
   await expect(dashboard.getByRole("button",{name:"Open Pyramid collection"})).toHaveCount(0);
   const hub=hubOf(page),profile=await f.ok("me",undefined,0),date=new Intl.DateTimeFormat("en-US",{month:"short",day:"numeric",year:"numeric",timeZone:"UTC"}).format(new Date(profile.tower.pyramid.dailyEntry.day+"T12:00:00Z"));
   await expect(hub.getByRole("heading",{name:date,exact:true})).toBeVisible();await expect(hub.getByText("Best floor",{exact:true})).toHaveCount(0);await expect(hub.getByText("One BP run per day",{exact:true})).toHaveCount(0);await expect(hub.getByRole("region",{name:"Last climb"})).toHaveCount(0);
   await expect(hub.getByLabel("Free starter supplies")).toContainText("2 Poké Balls");await expect(hub.getByLabel("Free starter supplies")).toHaveClass(/panel/);
   await expect(hub.getByRole("button",{name:/Relic Journal/})).toContainText("0/"+PYRAMID_RELICS.length);await photo(page,"dated-climb-hub");
   await page.setViewportSize({width:320,height:568});await expect(hub.getByRole("button",{name:"Select Team"})).toBeInViewport();await photo(page,"popup-narrow");await page.setViewportSize({width:852,height:393});await expect(hub.getByRole("button",{name:"Select Team"})).toBeInViewport();await photo(page,"popup-landscape");await page.setViewportSize({width:393,height:852});
   await hub.getByRole("button",{name:/Relic Journal/}).click();const kitDialog=page.getByRole("dialog",{name:"Relic Journal"});await expect(hub).toHaveCount(0);await expect(kitDialog.locator("[data-discovered=false]")).toHaveCount(PYRAMID_RELICS.length);
   const unlock=kitDialog.getByRole("region",{name:"Relic drop unlocks"});await expect(unlock).toContainText("38/56");await expect(unlock.locator(".pyramid-relic-milestone")).toHaveCount(4);await unlock.getByText("Reach Floor 3 in 3 climbs",{exact:true}).click();await expect(unlock).toContainText("Relay Pin");await originalPhoto(page,"relic-milestones-393");
   for(const [width,height] of [[320,568],[852,393]]){
    await page.setViewportSize({width,height});await unlock.scrollIntoViewIfNeeded();
    expect(await unlock.evaluate(el=>el.scrollWidth<=el.clientWidth+1&&[...el.querySelectorAll("summary,.pyramid-relic-milestone-rewards")].every(x=>x.scrollWidth<=x.clientWidth+1))).toBe(true);
    await expect(kitDialog.getByRole("button",{name:"Done"})).toBeInViewport();
    await originalPhoto(page,"relic-milestones-"+width);
   }
   await page.setViewportSize({width:393,height:852});await unlock.getByText("Reach Floor 3 in 3 climbs",{exact:true}).click();await kitDialog.getByRole("tab",{name:"Starter kit"}).click();await expect(kitDialog).toContainText("Tier 1 · Current starter kit");await expect(kitDialog.locator("[data-unlocked=false]")).toHaveCount(3);await expect(kitDialog).toContainText("Defeat the Act I Champion");await expect(kitDialog).toContainText("Unlock 10 Pyramid families");await photo(page,"starter-kits-locked");await kitDialog.getByRole("button",{name:"Done"}).click();
   await hub.getByRole("button",{name:"How to climb the Pyramid"}).click();const manual=page.getByRole("dialog",{name:"How to climb the Pyramid"});await expect(manual).toContainText("One BP run per day");await manual.getByRole("button",{name:"Close climb guide"}).click();
   await hub.getByRole("button",{name:"Select Team",exact:true}).click();const guide=page.getByRole("dialog",{name:"How to climb the Pyramid"});await expect(guide).toContainText("Your first climb");await expect(guide.getByRole("button",{name:"Choose team"})).toBeVisible();await expect(pickerOf(page)).toHaveCount(0);expect(payload).toBeUndefined();expect((await f.ok("me",undefined,0)).tower.pyramid.dailyEntry.eligible).toBe(true);await photo(page,"first-climb-guide");await page.setViewportSize({width:320,height:568});await expect(guide.getByRole("button",{name:"Choose team"})).toBeInViewport();await photo(page,"first-climb-guide-narrow");await page.setViewportSize({width:852,height:393});await expect(guide.getByRole("button",{name:"Choose team"})).toBeInViewport();await photo(page,"first-climb-guide-landscape");await page.setViewportSize({width:393,height:852});await guide.getByRole("button",{name:"Close climb guide"}).click();

 }});
 const picker=pickerOf(page);await expect(picker.getByRole("button",{name:"Open Pyramid relic journal"})).toHaveCount(0);await expect(picker.getByRole("region",{name:"Your Pyramid team"})).toContainText("3/3 selected");await expect(picker.getByRole("region",{name:"Your Pyramid team"})).toContainText("leads");
 await expect(picker.getByRole("button",{name:"Start Climb"})).toBeEnabled();await expect(hubOf(page)).toHaveCount(0);await expect(picker.getByLabel("Free starter supplies")).toHaveCount(0);
 await expect(picker.getByText("Competitive",{exact:true})).toHaveCount(0);await expect(picker.getByRole("region",{name:"Pyramid collection"}).locator(".pyramid-collection-mon")).toHaveCount(3);const grid=picker.locator(".pyramid-roster-grid");expect(await grid.evaluate(el=>getComputedStyle(el).gridTemplateColumns.trim().split(/\s+/).length)).toBe(2);const boxes=await grid.locator(".pyramid-collection-mon").evaluateAll(els=>els.map(el=>el.getBoundingClientRect().width));expect(Math.max(...boxes)-Math.min(...boxes)).toBeLessThan(1);
 const pills=grid.locator(".pyramid-card-types .type");await expect(pills).toHaveCount(4);await expect(grid.locator(".pyramid-card-types .type.fire")).toHaveText("Fire");await expect(grid.locator(".pyramid-card-types .type.water")).toHaveText("Water");await expect(grid.locator(".pyramid-card-types .type.grass")).toHaveText("Grass");await expect(grid.locator(".pyramid-card-types .type.poison")).toHaveText("Poison");const colors=await pills.evaluateAll(els=>els.map(el=>getComputedStyle(el).backgroundColor));expect(new Set(colors).size).toBeGreaterThan(1);const rankHeights=await grid.locator(".pyramid-collection-rank").evaluateAll(els=>els.map(el=>el.getBoundingClientRect().height));expect(Math.max(...rankHeights)).toBeLessThan(41);
 await photo(page,"starter-trio-default");
 await page.setViewportSize({width:320,height:568});await expect(picker.getByRole("button",{name:"Start Climb"})).toBeInViewport();await photo(page,"starter-trio-narrow");
 await page.setViewportSize({width:852,height:393});await expect(picker.getByRole("button",{name:"Start Climb"})).toBeInViewport();await photo(page,"starter-trio-landscape");await page.setViewportSize({width:393,height:852});
 await picker.getByRole("button",{name:"Remove Charmander from Pyramid team"}).click();await expect(picker.getByRole("button",{name:"Start Climb"})).toBeDisabled();await picker.getByRole("button",{name:"Select Charmander from Pyramid team"}).click();
 await picker.getByRole("button",{name:"Start Climb"}).click();await expect(page.getByRole("region",{name:"Choose your boon"})).toBeVisible();const p=await f.ok("me",undefined,0);expect(payload).toEqual({collectionSpecies:["Squirtle","Bulbasaur","Charmander"],rewardDraft:1,startingLoadoutVersion:1,expeditionVersion:1});expect(p.tower.pyramid.run.team.map(m=>m.masterySpecies)).toEqual(["Squirtle","Bulbasaur","Charmander"]);expect(p.tower.pyramid.run.collectionVersion).toBe(1);expect(p.tickets).toBe(0);expect(p.tower.pyramid.run.supplies).toEqual(PYRAMID_COLLECTION_START_SUPPLIES);expect(p.tower.pyramid.run.team.every(m=>m.level===5&&Object.values(m.ivs).every(v=>v===11)&&!m.sourceId)).toBe(true);
 }finally{for(const fn of cleanup.reverse())await fn()}
});
test("Expanded Pyramid collection is searchable, shows permanent mastery, and enforces ranked legendary limit",async({page})=>{
 const cleanup=[];try{
 const f=await battleRoomFixture(fn=>cleanup.push(fn),{seedPlayer(p){seed(p,true);}});
 await ui(page,f);
 const picker=pickerOf(page),collection=picker.getByRole("region",{name:"Pyramid collection"});await expect(collection.locator(".pyramid-collection-mon")).toHaveCount(12);
 await collection.scrollIntoViewIfNeeded();await photo(page,"expanded-collection");
 await picker.getByRole("button",{name:"View Charmander mastery, Rank 5, 21 IVs"}).click();
 const detail=page.getByRole("dialog",{name:"Charmander Pyramid mastery"});
 await expect(detail).toContainText("Rank 5 / 10");await expect(detail).toContainText("21/31");await expect(detail).toContainText("Starting IVs");await expect(detail).toContainText("8 / 15");await expect(detail).toContainText("1,250 / 3,000");await expect(detail).toContainText("12 / 20");await photo(page,"mastery-progress");
 await page.setViewportSize({width:320,height:568});await detail.getByRole("button",{name:"Done"}).scrollIntoViewIfNeeded();await photo(page,"mastery-narrow");await page.setViewportSize({width:852,height:393});await photo(page,"mastery-landscape");await page.setViewportSize({width:393,height:852});await detail.getByRole("button",{name:"Done"}).click();
 await picker.getByRole("button",{name:"Remove Charmander from selected team"}).click();await picker.getByRole("button",{name:"Remove Squirtle from selected team"}).click();await collection.getByLabel("Search Pyramid collection").fill("Mew");await expect(collection.locator(".pyramid-collection-mon")).toHaveCount(2);
 await collection.getByRole("button",{name:"Select Mew from Pyramid team",exact:true}).click();await collection.getByRole("button",{name:"Select Mewtwo from Pyramid team",exact:true}).click();
 await expect(picker.getByRole("button",{name:"Start Climb"})).toBeDisabled();await expect(picker).toContainText("at most one legendary");await photo(page,"mastery-ranked-limit");
 }finally{for(const fn of cleanup.reverse())await fn()}
});
test("Older server refuses new roster starts but keeps a readable update prompt",async({page})=>{
 const cleanup=[];try{
 const f=await battleRoomFixture(fn=>cleanup.push(fn),{seedPlayer(p){seed(p);}});
 await ui(page,f,{transform:(u,r)=>{const e=r.data?.tower?.pyramid||r.data?.player?.tower?.pyramid;if(e){delete e.collectionVersion;delete e.collection;}}});
 const hub=hubOf(page);await expect(hub).toContainText("Update needed");await expect(hub.getByRole("button",{name:"Update needed",exact:true})).toBeDisabled();await photo(page,"mastery-update-needed");
 }finally{for(const fn of cleanup.reverse())await fn()}
});


const act=(p,r,action,extra={})=>pyramidAction(p,{id:r.id,revision:r.revision,action,...extra});
function captureFixture(p){
 seed(p);
 for(let seedId=1;seedId<=200;seedId++){
  const q=structuredClone(p),r=startPyramid(q,{collectionSpecies:defaults,rewardDraft:1},seedId,Date.now());
  act(q,r,"boon",{boonId:r.boonOffers[0].id});const wild=r.nodes.find(n=>n.kind==="wild");if(!wild)continue;
  r.supplies.ball=5;const setup=pyramidBattleSetup(q,r,wild.id);
  const battle=new Battle({formatid:"gen4customgame",seed:[1,2,3,4]});
  battle.setPlayer("p1",{name:q.name,team:setup.playerTeam});battle.setPlayer("p2",{name:"CPU",team:setup.opponentTeam});useBasePP(battle);applyPyramidConditions(battle,r);
  for(const m of battle.p2.pokemon){m.hp=0;m.fainted=true;}battle.win("p1");settlePyramidBattle(q,{battle});battle.destroy();
  if(!r.reward.catch)continue;const pre=structuredClone(q);
  while(r.reward.catch)act(q,r,"catch");
  if(r.reward.recruit&&r.reward.collectionUnlock?.new){Object.assign(p,pre);return;}
 }
 throw Error("No deterministic capture found");
}
test("Successful real API capture unlocks the base starter even when keeping current team, and persists in future picker",async({page})=>{
 test.setTimeout(120000);const cleanup=[];try{
 const f=await battleRoomFixture(fn=>cleanup.push(fn),{seedPlayer:p=>captureFixture(p)});
 const before=await ui(page,f,{movingClock:true});const saved=page.getByRole("region",{name:"Saved battle summary"});await expect(saved).toBeVisible();
 let run=before.tower.pyramid.run,throws=0;while(run.reward.catch&&throws++<5){const throwButton=saved.getByRole("button",{name:/^Throw (Poké Ball|again)$/});await throwButton.click();await expect.poll(async()=>{const p=await f.ok("me",undefined,0);return p.tower.pyramid.run.supplies.ball;}).toBe(5-throws);run=(await f.ok("me",undefined,0)).tower.pyramid.run;}
 expect(run.reward.collectionUnlock.new).toBe(true);const species=run.reward.collectionUnlock.species,notice=saved.getByLabel("Permanent Pyramid collection unlock");
 await expect(notice).toContainText(species+" unlocked permanently");await expect(notice).not.toContainText("even if you keep your current team");await photo(page,"capture-permanent-unlock");
 await saved.getByRole("button",{name:"Keep current team"}).click();await expect(notice).toBeVisible();await expect(saved).toContainText("Current expedition team unchanged.");await photo(page,"capture-kept-team");
 await saved.getByRole("button",{name:"Continue",exact:true}).click();await page.getByRole("button",{name:"Skip this reward"}).click();
 await page.getByRole("button",{name:"End run",exact:true}).click();await page.getByRole("dialog",{name:"Confirm extraction"}).getByRole("button",{name:/Extract|End run/}).click();
 const result=page.getByRole("region",{name:"Pyramid expedition result"});await expect(result).toContainText("Charmander");await photo(page,"mastery-run-recap");
 const final=await f.ok("me",undefined,0);expect(final.tower.pyramid.collection.find(r=>r.species===species)).toMatchObject({rank:0,iv:11});expect(final.items).toEqual(before.items);expect(final.party.map(m=>({id:m.id,species:m.species,level:m.level}))).toEqual(before.party.map(m=>({id:m.id,species:m.species,level:m.level})));
 await result.getByRole("button",{name:"Return to Frontier"}).click();await page.getByRole("region",{name:"Battle Pyramid",exact:true}).getByRole("button").click();const hub=hubOf(page);await expect(hub.getByRole("region",{name:"Last climb"})).toBeVisible();await expect(hub.getByRole("region",{name:"Last climb"})).toContainText("cleared");await photo(page,"dated-climb-returning");await clickPyramidHubAction(page);const picker=pickerOf(page);const collection=picker.getByRole("region",{name:"Pyramid collection"});await expect(collection.locator(".pyramid-collection-mon")).toHaveCount(4);await collection.getByLabel("Search Pyramid collection").fill(species);await expect(collection.getByRole("button",{name:new RegExp("Select "+species)})).toBeVisible();await photo(page,"capture-unlocked-next-picker");
 }finally{for(const fn of cleanup.reverse())await fn()}
});

function seedFull(p){
 seed(p,true);
 Object.assign(p.tower.pyramid.collection.Charmander,{natures:["Hardy","Adamant","Jolly"],memories:{ember:5,smokescreen:2},eliteWins:8,championWins:2,knockouts:74,supportMoves:13,acts:[1,2],fullClears:0});
 Object.assign(p.tower.pyramid.collection.Machop,{abilitySlots:[0,1],natures:["Hardy","Jolly"]});
 p.tower.pyramid.relicJournal=Object.fromEntries(PYRAMID_RELICS.slice(0,2).map((r,i)=>[r.id,i+2]));
}
test("Full mastery records, discovered relic journal and legal starter loadout reach the actual start API",async({page})=>{
 const cleanup=[];try{
 const f=await battleRoomFixture(fn=>cleanup.push(fn),{seedPlayer:p=>seedFull(p)});let payload;
 const before=await ui(page,f,{onStartRequest:b=>payload=b,beforeEnter:async()=>{
   const library=hubOf(page).getByRole("button",{name:/Relic Journal/});await expect(library).toContainText("2/"+PYRAMID_RELICS.length);await library.click();const journal=page.getByRole("dialog",{name:"Relic Journal"});await journal.getByRole("tab",{name:"Relics",exact:true}).scrollIntoViewIfNeeded();await photo(page,"hub-relic-journal-entry");
   await expect(journal.getByRole("tab",{name:"Relics",exact:true})).toBeVisible();await expect(journal).toContainText("2 / "+PYRAMID_RELICS.length);await expect(journal.locator("[data-discovered=false]")).toHaveCount(PYRAMID_RELICS.length-2);await expect(journal.locator("[data-discovered=true]")).toHaveCount(2);await expect(journal.locator(".pyramid-rarity-card").nth(0)).toHaveAttribute("data-discovered","true");await expect(journal.locator(".pyramid-rarity-card").nth(1)).toHaveAttribute("data-discovered","true");await expect(journal).toContainText(PYRAMID_RELICS[0].label);await expect(journal).toContainText("Discovered ×2");await expect(journal.getByRole("searchbox")).toHaveCount(0);await expect(journal.getByRole("combobox")).toHaveCount(0);await expect(journal.getByRole("tablist",{name:"Relic discoveries"})).toHaveCount(0);await photo(page,"relic-discovery-journal");await journal.locator(".pyramid-rarity-card").last().scrollIntoViewIfNeeded();await expect(journal.locator(".pyramid-rarity-card").last()).toBeInViewport();await expect(journal.getByRole("button",{name:"Done"})).toBeInViewport();await photo(page,"relic-journal-undiscovered");await journal.getByRole("button",{name:"Done"}).click();const hub=hubOf(page);await hub.getByRole("button",{name:"Inspect Charmander"}).click();const mastery=page.getByRole("dialog",{name:"Charmander Pyramid mastery"});await mastery.getByRole("tab",{name:"Loadout"}).click();await mastery.getByLabel("Starting nature").selectOption("Adamant");await mastery.getByLabel("Remembered move").selectOption("ember");await photo(page,"hub-configure-starter");await mastery.getByRole("button",{name:"Done"}).click();await expect(hub.getByLabel("Starter team")).toContainText("✦");
 }}),picker=pickerOf(page),collection=picker.getByRole("region",{name:"Pyramid collection"});
 await expect(hubOf(page)).toHaveCount(0);await expect(picker.getByLabel("Free starter supplies")).toHaveCount(0);await expect(picker.getByRole("button",{name:"Open Pyramid relic journal"})).toHaveCount(0);
 await collection.getByRole("button",{name:/View Charmander mastery/}).click();
 let detail=page.getByRole("dialog",{name:"Charmander Pyramid mastery"});await expect(detail.locator(".pyramid-dialog-heading h2")).toHaveText("Pyramid Mastery");await detail.getByRole("tab",{name:"Records"}).click();const records=detail.getByLabel("Family expedition records");
 await expect(records).toContainText("Elite wins");await expect(records).toContainText("74");await expect(records.locator(".pyramid-act-badges [data-earned=true]")).toHaveCount(2);await records.scrollIntoViewIfNeeded();await photo(page,"mastery-family-records");
 await detail.getByRole("tab",{name:"Loadout"}).click();await expect(detail.getByLabel("Starting nature").locator("option")).toHaveCount(3);
 await expect(detail.getByLabel("Starting nature")).toHaveValue("Adamant");await expect(detail).toContainText("↑ Attack");await expect(detail).toContainText("↓ Sp. Attack");
 await expect(detail.getByLabel("Remembered move").locator("option")).toHaveCount(2);await expect(detail.getByLabel("Remembered move")).toHaveValue("ember");await expect(detail).toContainText("2 / 5 battles");await expect(detail).toContainText("Offered later · Lv. 7 + Floor 1");await detail.getByLabel("Remembered move").scrollIntoViewIfNeeded();await photo(page,"mastery-starter-loadout");await detail.getByText(/Offered later · Lv/).evaluate(el=>el.scrollIntoView({block:"center"}));await photo(page,"mastery-memory-gate");
 await page.setViewportSize({width:320,height:568});await detail.getByLabel("Remembered move").scrollIntoViewIfNeeded();await photo(page,"mastery-loadout-narrow");await page.setViewportSize({width:852,height:393});await photo(page,"mastery-loadout-landscape");await page.setViewportSize({width:393,height:852});await detail.getByRole("button",{name:"Done"}).click();
 await picker.getByRole("button",{name:"Remove Bulbasaur from selected team"}).click();await collection.getByLabel("Search Pyramid collection").fill("Machop");await collection.getByRole("button",{name:"Select Machop from Pyramid team"}).click();await collection.getByRole("button",{name:/View Machop mastery/}).click();
 detail=page.getByRole("dialog",{name:"Machop Pyramid mastery"});await detail.getByRole("tab",{name:"Loadout"}).click();await expect(detail.getByLabel("Starting ability").locator("option")).toHaveCount(2);await detail.getByLabel("Starting ability").selectOption("1");await detail.getByRole("button",{name:"Done"}).click();
 await picker.getByRole("button",{name:"Start Climb"}).click();await expect(page.getByRole("region",{name:"Choose your boon"})).toBeVisible();const after=await f.ok("me",undefined,0),run=after.tower.pyramid.run;
 expect(payload).toEqual({collectionSpecies:["Charmander","Squirtle","Machop"],rewardDraft:1,startingLoadoutVersion:1,expeditionVersion:1,starterChoices:{Charmander:{nature:"Adamant",memoryMove:"ember"},Machop:{abilitySlot:1}}});
 expect(run.team[0]).toMatchObject({nature:"Adamant",memoryMove:"ember",masterySpecies:"Charmander",level:5});expect(run.team[0].moves.some(m=>m.id==="ember")).toBe(false);expect(run.team[2].abilitySlot).toBe(1);expect(run.relics).toHaveLength(0);expect(after.items).toEqual(before.items);expect(run.starterKit).toBe("tier2");expect(run.supplies.greatBall).toBe(2);
 }finally{for(const fn of cleanup.reverse())await fn()}
});
function settleWin(p,r,node){
 const setup=pyramidBattleSetup(p,r,node.id),b=new Battle({formatid:"gen4customgame",seed:[1,2,3,4]});
 b.setPlayer("p1",{name:p.name,team:setup.playerTeam});b.setPlayer("p2",{name:"CPU",team:setup.opponentTeam});useBasePP(b);applyPyramidConditions(b,r);
 for(const m of b.p2.pokemon){m.hp=0;m.fainted=true;}b.win("p1");settlePyramidBattle(p,{battle:b});b.destroy();
}
function memoryFixture(p,full){
 seedFull(p);const r=startPyramid(p,{collectionSpecies:defaults,rewardDraft:1,starterChoices:{Charmander:{memoryMove:"ember"}}},11,Date.now());act(p,r,"boon",{boonId:r.boonOffers[0].id});r.supplies.ball=0;
 const node=r.nodes.find(n=>["wild","trainer","elite"].includes(n.kind));settleWin(p,r,node);
 if(full){
  const starter=r.team.find(m=>m.species==="Charmander");
  starter.moves=["scratch","growl","smokescreen","rage"].map(id=>({id,pp:catalog.moves[id].pp,maxpp:catalog.moves[id].pp}));
 }
 if(!r.reward.memoryOffers?.some(o=>o.move==="ember"))throw Error("Fixture did not unlock Ember");
}
for(const full of [false,true])test((full?"Full moveset":"Open slot")+" Remembered move becomes an optional real growth choice after the draft, not an entry move",async({page})=>{
 const cleanup=[];try{
 const f=await battleRoomFixture(fn=>cleanup.push(fn),{seedPlayer:p=>memoryFixture(p,full)});const p=await ui(page,f),r=p.tower.pyramid.run,offer=r.reward.memoryOffers.find(o=>o.move==="ember"),mon=r.team.find(m=>m.id===offer.id);expect(mon.moves.some(m=>m.id==="ember")).toBe(false);
 const saved=page.getByRole("region",{name:"Saved battle summary"});await expect(saved).not.toContainText("Remembered move ready");if(r.reward.catch)await saved.getByRole("button",{name:"Leave wild Pokémon"}).click();await saved.getByRole("button",{name:"Continue",exact:true}).click();await page.getByRole("button",{name:"Skip this reward"}).click();
 const memories=page.getByRole("region",{name:"Remembered move offers"});await expect(memories).toBeVisible();await expect(page.getByRole("button",{name:/Ascend to Floor 2 · Skip choices/})).toBeEnabled();await memories.getByRole("button",{name:/Ember/}).click();await photo(page,"memory-learn-offer");
 if(full)await expect(memories.locator(".move-card-surface")).toHaveCount(5);
 if(mon.moves.length<4)await memories.getByRole("button",{name:"Learn remembered move"}).click();else await memories.getByRole("button",{name:/^Replace /}).first().click();
 await expect(memories).toHaveCount(0);const after=(await f.ok("me",undefined,0)).tower.pyramid.run,m=after.team.find(m=>m.id===mon.id);expect(m.memoryLearned).toBe(true);expect(m.moves.some(m=>m.id==="ember")).toBe(true);
 }finally{for(const fn of cleanup.reverse())await fn()}
});

function traitCheckpointFixture(p){
 seed(p,true);
 const r=startPyramid(p,{collectionSpecies:["Charmander","Squirtle","Machop"],rewardDraft:1},21,Date.now());
 act(p,r,"boon",{boonId:r.boonOffers[0].id});r.supplies.ball=0;
 const clear=()=>{
  const room=r.nodes.find(n=>["wild","trainer","elite","guardian","champion"].includes(n.kind))||r.nodes[0];
  if(["wild","trainer","elite","guardian","champion"].includes(room.kind))settleWin(p,r,room);else act(p,r,"choose",{nodeId:room.id});
  if(r.reward.catch||r.reward.recruit)act(p,r,"skipCatch");
  if(r.reward.draftOffers?.length)act(p,r,"skipDraft");
 };
 clear();
 const mon=r.team.find(m=>m.masterySpecies==="Charmander"),machop=r.team.find(m=>m.masterySpecies==="Machop");
 r.supplies.natureMint=1;r.supplies.abilityPill=1;
 act(p,r,"item",{item:"natureMint",targetId:mon.id,nature:"Adamant"});
 const alternate=machop.abilityOptions.find(a=>a!==machop.ability);
 act(p,r,"item",{item:"abilityPill",targetId:machop.id,ability:alternate});
 if(p.tower.pyramid.collection.Charmander.natures?.includes("Adamant"))throw Error("Trait unlocked before checkpoint");
 act(p,r,"descend");clear();act(p,r,"descend");
 const room=r.nodes.find(n=>["wild","trainer","elite","guardian","champion"].includes(n.kind))||r.nodes[0];
 if(["wild","trainer","elite","guardian","champion"].includes(room.kind))settleWin(p,r,room);else act(p,r,"choose",{nodeId:room.id});
 if(!r.reward.masteryUnlocks?.some(u=>u.kind==="nature"&&u.value==="Adamant")||!r.reward.masteryUnlocks?.some(u=>u.kind==="ability"))throw Error("Missing checkpoint trait unlocks");
}
test("Checkpoint-earned nature and ability unlocks are visibly permanent and offered in future starter loadouts",async({page})=>{
 const cleanup=[];try{
 const f=await battleRoomFixture(fn=>cleanup.push(fn),{seedPlayer:p=>traitCheckpointFixture(p)});
 const before=await ui(page,f),run=before.tower.pyramid.run;
 const unlocks=page.getByRole("region",{name:"Permanent mastery unlocks"});await expect(unlocks).toContainText("Adamant nature");const ability=run.reward.masteryUnlocks.find(u=>u.kind==="ability");await expect(unlocks).toContainText(ability.label+" ability");await unlocks.scrollIntoViewIfNeeded();await photo(page,"checkpoint-trait-unlocks");
 const summary=page.getByRole("region",{name:"Saved battle summary"});if(await summary.isVisible()) {if(run.reward.catch)await summary.getByRole("button",{name:"Leave wild Pokémon"}).click();if(run.reward.draftOffers?.length||run.reward.draftPending){await summary.getByRole("button",{name:"Continue",exact:true}).click();await page.getByRole("button",{name:"Skip this reward"}).click();}else await summary.getByRole("button",{name:"Continue to Pyramid"}).click();}
 await page.getByRole("button",{name:"End run",exact:true}).click();await page.getByRole("dialog",{name:"Confirm extraction"}).getByRole("button",{name:/Extract|End run/}).click();
 const after=await f.ok("me",undefined,0);expect(after.tower.pyramid.collection.find(m=>m.species==="Charmander").natures).toContain("Adamant");expect(after.tower.pyramid.collection.find(m=>m.species==="Machop").abilities.some(a=>a.name===ability.label&&a.available)).toBe(true);
 await page.getByRole("button",{name:"Return to Frontier"}).click();await page.getByRole("region",{name:"Battle Pyramid",exact:true}).getByRole("button").click();await clickPyramidHubAction(page);
 const picker=pickerOf(page),collection=picker.getByRole("region",{name:"Pyramid collection"});
 await collection.getByRole("button",{name:/View Charmander mastery/}).click();const detail=page.getByRole("dialog",{name:"Charmander Pyramid mastery"});await detail.getByRole("tab",{name:"Loadout"}).click();await expect(detail.getByLabel("Starting nature").locator("option")).toHaveText(["Hardy","Adamant"]);await photo(page,"checkpoint-unlocked-nature-next-run");
 }finally{for(const fn of cleanup.reverse())await fn()}
});

test("Large collection stays independently scrollable, supports type/search and replacing a full team's lead",async({page})=>{
 const cleanup=[];try{
 const f=await battleRoomFixture(fn=>cleanup.push(fn),{seedPlayer(p){
  seed(p);const bases=Object.values(catalog.pokemon).map(v=>v.name).filter(n=>earliestPyramidSpecies(n)===n);
  p.tower.pyramid={collection:Object.fromEntries([...new Set([...defaults,...bases.slice(0,100)])].map(n=>[n,masteryRow(n)]))};
 }});
 const before=await ui(page,f,{beforeEnter:async()=>{const hub=hubOf(page);await expect(hub.getByLabel("Starter team").locator("button")).toHaveCount(3);await expect(hub.getByRole("heading",{name:"Collection",exact:true})).toHaveCount(0);await expect(hub.getByRole("button",{name:"Pyramid Collection",exact:true})).toContainText("unlocked");await expect(hub.getByRole("region",{name:"Pyramid collection"})).toHaveCount(0);await photo(page,"hub-large-collection");const header=hub.locator(".pyramid-dialog-heading");const clearance=await header.evaluate(el=>el.getBoundingClientRect().bottom-Math.max(...[...el.querySelectorAll("button")].map(b=>b.getBoundingClientRect().bottom)));expect(clearance).toBeGreaterThanOrEqual(8);
 await hub.getByRole("button",{name:"Pyramid Collection",exact:true}).click();const browse=page.getByRole("dialog",{name:"Browse Pyramid Collection"}),browseGrid=browse.getByRole("region",{name:"Pyramid collection"});await expect(hub).toHaveCount(0);await expect(browseGrid.locator(".pyramid-collection-mon")).toHaveCount((await f.ok("me",undefined,0)).tower.pyramid.collection.length);await expect(browse.getByRole("button",{name:"Start Climb"})).toHaveCount(0);await expect(browseGrid.locator("[data-selected=true]")).toHaveCount(0);await photo(page,"pyramid-collection-browse");await browseGrid.getByLabel("Search Pyramid collection").fill("Charmander");await expect(browseGrid.locator(".pyramid-collection-mon")).toHaveCount(1);await browseGrid.getByRole("button",{name:"Inspect Charmander"}).click();const detail=page.getByRole("dialog",{name:"Charmander Pyramid mastery"});await expect(detail).toBeVisible();await detail.getByRole("button",{name:"Done"}).click();await browseGrid.getByLabel("Search Pyramid collection").fill("");await page.setViewportSize({width:320,height:568});await expect(browse.getByRole("button",{name:"Done"})).toBeInViewport();await photo(page,"collection-browse-narrow");await page.setViewportSize({width:852,height:393});await expect(browse.getByRole("button",{name:"Done"})).toBeInViewport();await photo(page,"collection-browse-landscape");await page.setViewportSize({width:393,height:852});await browse.getByRole("button",{name:"Done"}).click();await expect(hub).toBeVisible();}}),picker=pickerOf(page),collection=picker.getByRole("region",{name:"Pyramid collection"}),scroll=collection.getByLabel("Scrollable Pyramid roster"),footer=picker.getByRole("button",{name:"Start Climb"});
 expect(before.tower.pyramid.collection.length).toBeGreaterThan(90);await expect(collection.locator(".pyramid-collection-mon")).toHaveCount(before.tower.pyramid.collection.length);
 const header=picker.locator(".pyramid-dialog-heading"),initialHeader=await header.boundingBox(),initialFooter=await footer.boundingBox();
 const grid=collection.locator(".pyramid-roster-grid");const cols=async()=>grid.evaluate(el=>getComputedStyle(el).gridTemplateColumns.trim().split(/\s+/).length);expect(await cols()).toBe(2);const dims=await scroll.evaluate(el=>({height:el.clientHeight,scroll:el.scrollHeight}));expect(dims.scroll).toBeGreaterThan(dims.height*4);
 await photo(page,"large-collection-portrait");await scroll.evaluate(el=>{el.scrollTop=el.scrollHeight});await expect.poll(async()=>scroll.evaluate(el=>el.scrollTop)).toBeGreaterThan(500);
 expect((await header.boundingBox()).y).toBe(initialHeader.y);expect((await footer.boundingBox()).y).toBe(initialFooter.y);await photo(page,"large-collection-scrolled");
 const other=before.tower.pyramid.collection.find(r=>!defaults.includes(r.species)&&speciesData(r.species)?.types?.length&&!/Legendary/i.test(r.species));
 const type=speciesData(other.species).types[0];
 await collection.getByLabel("Filter Pyramid collection by type").selectOption(type);
 expect(await collection.locator(".pyramid-collection-mon").count()).toBeLessThan(before.tower.pyramid.collection.length);
 await collection.getByLabel("Search Pyramid collection").fill(other.species);
 const select=collection.getByRole("button",{name:"Select "+other.species+" from Pyramid team",exact:true});await expect(select).toBeEnabled();await select.click();
 const replace=page.getByRole("dialog",{name:"Replace Pyramid team member"});await expect(replace).toContainText("Lead");await photo(page,"large-collection-replace-lead");await replace.getByRole("button",{name:/Replace Charmander/}).click();
 await expect(picker.getByRole("region",{name:"Your Pyramid team"}).getByRole("button",{name:"Move "+other.species+", Lead"})).toContainText("Lead");
 await collection.getByLabel("Search Pyramid collection").fill("");await collection.getByLabel("Filter Pyramid collection by type").selectOption("");
 await page.setViewportSize({width:320,height:568});await expect(footer).toBeInViewport();await expect(header).toBeInViewport();expect(await scroll.evaluate(el=>el.clientHeight)).toBeGreaterThanOrEqual(110);expect(await cols()).toBe(2);await photo(page,"large-collection-narrow");
 await page.setViewportSize({width:852,height:393});await expect(footer).toBeInViewport();await expect(header).toBeInViewport();expect(await scroll.evaluate(el=>el.clientHeight)).toBeGreaterThanOrEqual(100);expect(await cols()).toBe(2);await photo(page,"large-collection-landscape");
 }finally{for(const fn of cleanup.reverse())await fn()}
});
test("Practice entry header is red; support and damage qualify once per shared mastery tier",async({page})=>{
 const cleanup=[];try{
 const f=await battleRoomFixture(fn=>cleanup.push(fn),{seedPlayer(p){seed(p);p.tower.pyramid={dailyEntry:{day:gameDay()},collection:{Charmander:{species:"Charmander",runs:0,damage:1200,supportMoves:65,bestFloor:0}}};}});
 const before=await ui(page,f);const picker=pickerOf(page),status=picker.getByRole("region",{name:"Repeat climb entry"});
 await expect(status).toContainText("Free");await expect(status).not.toContainText("Practice");await expect(status.locator("[data-eligible=false]")).toBeVisible();
 expect(await status.locator("[data-eligible=false]").evaluate(el=>getComputedStyle(el).color)).toBe("rgb(255, 156, 156)");
 await expect(picker.getByRole("button",{name:"Start Climb"})).toBeEnabled();await photo(page,"practice-red-header");
 const row=before.tower.pyramid.collection.find(r=>r.species==="Charmander");expect(pyramidContributionRanks(row)).toEqual([true,true,false]);expect(row.rank).toBe(2);expect(row.iv).toBe(15);
 await picker.getByRole("button",{name:/View Charmander mastery/}).click();const detail=page.getByRole("dialog",{name:"Charmander Pyramid mastery"});
 await expect(detail).toContainText("Rank 2 / 10");await expect(detail).toContainText("15/31");await expect(detail.getByLabel("Next mastery rank")).toContainText("Use 150 support actions");
 const contributions=detail.getByLabel("Combat contribution");await expect(contributions).toContainText("2/3 tiers");await expect(contributions).toContainText("1,200 / 3,000");await expect(contributions).toContainText("65 / 150");await expect(contributions.locator("[data-earned=true]")).toHaveCount(2);await photo(page,"mastery-contribution-or");
 }finally{for(const fn of cleanup.reverse())await fn()}
});

test("Difficult starter kit tiers automatically grant better supplies and stay locked throughout a saved climb",async({page})=>{
 const cleanup=[];try{
  const f=await battleRoomFixture(fn=>cleanup.push(fn),{seedPlayer(p){seed(p,true);for(const species of ["Charmander","Squirtle","Bulbasaur","Pidgey","Abra","Machop"])p.tower.pyramid.collection[species]={species,runs:30,damage:3000,bestFloor:30};p.tower.pyramid.relicJournal=Object.fromEntries(PYRAMID_RELICS.slice(0,25).map(r=>[r.id,1]));}});
  let payload;
  await page.addInitScript(()=>{window.__kitNotices=[];window.addEventListener("rivals:notice",e=>{if(e.detail.title==="Starter kit upgraded")window.__kitNotices.push(e.detail.text);});});
  await ui(page,f,{onStartRequest:body=>payload=body,beforeEnter:async()=>{
    await expect.poll(()=>page.evaluate(()=>window.__kitNotices)).toEqual(["Tier 4 · Better supplies on your next climb."]);
    const hub=hubOf(page),button=hub.getByLabel("Free starter supplies");await expect(button).toContainText("Tier 4");await expect(button).toContainText("3 Ultra Balls");await photo(page,"starter-kit-tier4-hub");
    await hub.getByRole("button",{name:/Relic Journal/}).click();const kits=page.getByRole("dialog",{name:"Relic Journal"});await kits.getByRole("tab",{name:"Starter kit"}).click();await expect(kits.locator("[data-unlocked=true]")).toHaveCount(4);await expect(kits.locator("[data-current=true]")).toContainText("Tier 4");await expect(kits.locator("[data-current=true]" )).not.toContainText("Max Revive");await kits.locator("[data-current=true]").scrollIntoViewIfNeeded();await photo(page,"starter-kit-tier4");await kits.getByRole("button",{name:"Done"}).click();
  }});
  const picker=pickerOf(page);await expect(picker).toContainText("Tier 4 kit");await picker.getByRole("button",{name:"Start Climb",exact:true}).click();await expect(page.getByRole("region",{name:"Choose your boon"})).toBeVisible();
  const p=await f.ok("me",undefined,0);expect(payload.starterKit).toBeUndefined();expect(p.tower.pyramid.run.starterKit).toBe("tier4");expect(p.tower.pyramid.run.supplies).toEqual({...PYRAMID_STARTER_KITS[3].supplies,maxrevive:0,maxpotion:3,ultraBall:3});
  const bag=page.getByRole("region",{name:"Pyramid run-only supplies"});await expect(bag).toContainText("Tier 4");await expect(bag).not.toContainText("Max Revive");await bag.scrollIntoViewIfNeeded();await photo(page,"tier4-run-bag");await page.getByRole("button",{name:"Save & pause"}).click();await page.getByRole("region",{name:"Battle Pyramid",exact:true}).getByRole("button").click();await expect(bag).toBeVisible();await expect(hubOf(page)).toHaveCount(0);await expect(bag).toContainText("Tier 4");expect((await f.ok("me",undefined,0)).tower.pyramid.run.supplies).toEqual(p.tower.pyramid.run.supplies);expect(await page.evaluate(()=>window.__kitNotices)).toHaveLength(1);
 }finally{for(const fn of cleanup.reverse())await fn()}
});
test("Upgraded ball gets a distinct catch chance and consumes only the selected upgraded supply in the actual battle summary",async({page})=>{
 const cleanup=[];try{
 const f=await battleRoomFixture(fn=>cleanup.push(fn),{seedPlayer(p){captureFixture(p);const r=p.tower.pyramid.run;r.supplies.greatBall=2;r.starterKit="tier2";}});
 const before=await ui(page,f,{movingClock:true}),saved=page.getByRole("region",{name:"Saved battle summary"});await expect(saved).toBeVisible();await expect(page.getByRole("dialog",{name:"Saved battle summary"})).toHaveCount(0);await expect(saved.locator(".pyramid-recruit-result")).toBeVisible();
 const run=before.tower.pyramid.run;
 await saved.getByRole("button",{name:/Great Ball ×2/}).click();await expect(saved.getByRole("button",{name:"Throw Great Ball",exact:true})).toBeEnabled();await expect(saved.locator(".pyramid-recruit-odds")).toContainText(Math.round(run.reward.catch.chances.greatBall*100)+"%");await photo(page,"tier2-great-ball-odds");
 await saved.getByRole("button",{name:"Throw Great Ball",exact:true}).click();await expect.poll(async()=>(await f.ok("me",undefined,0)).tower.pyramid.run.supplies.greatBall).toBe(1);const after=(await f.ok("me",undefined,0)).tower.pyramid.run;expect(after.supplies.ball).toBe(run.supplies.ball);
 }finally{for(const fn of cleanup.reverse())await fn()}
});

test("Last used team is preselected in its saved order, displayed first and persists after a different run",async({page})=>{
 const cleanup=[];try{
 const f=await battleRoomFixture(fn=>cleanup.push(fn),{seedPlayer(p){
   seedFull(p);const r=startPyramid(p,{collectionSpecies:["Machop","Charmander","Eevee"],rewardDraft:1,starterChoices:{Machop:{abilitySlot:1},Charmander:{nature:"Adamant",memoryMove:"ember"}}},10,Date.now());act(p,r,"abandon");
 }});
 const profile=await f.ok("me",undefined,0);
 await page.addInitScript(id=>localStorage.setItem("rivals.pyramid.kit-notified.v2:"+id,"2"),profile.trainerId||profile.name);
 let payload;
 const before=await ui(page,f,{onStartRequest:b=>payload=b,beforeEnter:async()=>{
  const hub=hubOf(page),team=hub.getByLabel("Last used team");await expect(team.locator("button")).toHaveCount(3);await expect(team.locator("button strong")).toHaveText(["Machop","Charmander","Eevee"]);await expect(team.locator("button").first()).toContainText("Lead");await expect(hub.locator(".pyramid-entry-bp")).toHaveText("Free");await expect(hub.getByRole("timer")).toHaveText(/^Resets in \d{2}:\d{2}:\d{2}$/);await expect(hub.getByRole("heading",{name:"Collection",exact:true})).toHaveCount(0);await expect(hub.getByRole("button",{name:"Pyramid Collection",exact:true})).toContainText("unlocked");await expect(hub.getByRole("button",{name:"Pyramid Collection",exact:true})).toBeVisible();
  await expect(hub.getByLabel("Free starter supplies")).toHaveClass(/panel/);await photo(page,"last-used-team-hub");
  await expect(hub.getByRole("region",{name:"Pyramid collection"})).toHaveCount(0);

 }});
 const picker=pickerOf(page);await expect(picker.locator(".pyramid-collection-select strong").first()).toHaveText("Machop");await expect(picker.locator(".pyramid-collection-select strong").nth(1)).toHaveText("Charmander");await expect(picker.locator(".pyramid-selected-name")).toHaveText(["Machop","Charmander","Eevee"]);await expect(picker.getByRole("button",{name:"Start Climb"})).toBeEnabled();await photo(page,"last-used-team-picker");await picker.getByRole("button",{name:"Close",exact:true}).click();await expect(hubOf(page)).toBeVisible();expect(payload).toBeUndefined();await hubOf(page).getByRole("button",{name:"Select Team"}).click();await expect(picker).toBeVisible();
 await picker.getByRole("button",{name:"Remove Eevee from selected team"}).click();await picker.getByRole("button",{name:"Select Bulbasaur from Pyramid team",exact:true}).click();
 await picker.getByRole("button",{name:"Start Climb"}).click();await expect(page.getByRole("region",{name:"Choose your boon"})).toBeVisible();
 expect(payload.collectionSpecies).toEqual(["Machop","Charmander","Bulbasaur"]);expect(payload.starterChoices).toEqual({Machop:{abilitySlot:1},Charmander:{nature:"Adamant",memoryMove:"ember"}});
 const p=await f.ok("me",undefined,0);expect(p.tower.pyramid.lastStarterTeam).toEqual({species:["Machop","Charmander","Bulbasaur"],choices:payload.starterChoices});
 await page.getByRole("button",{name:"Save & pause"}).click();await page.getByRole("region",{name:"Battle Pyramid",exact:true}).getByRole("button").click();
 await expect(page.getByLabel("Expedition team",{exact:true}).locator(".pyramid-team-mon strong")).toHaveText(["Machop","Charmander","Bulbasaur"]);await photo(page,"last-used-team-resume");
 }finally{for(const fn of cleanup.reverse())await fn()}
});
