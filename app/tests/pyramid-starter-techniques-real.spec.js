import {hubOf,clickPyramidHubAction} from "./support/pyramid-hub.js";
import {test,expect} from "@playwright/test";
import {battleRoomFixture} from "../server/test-support/battle-room-fixture.js";
import {gameDay} from "../shared/reset-clock.js";
import {catalog,speciesData} from "../shared/game-data.js";
import {Battle} from "@pkmn/sim";
import {useBasePP} from "../shared/battle.js";
import {startPyramid,pyramidAction,pyramidBattleSetup,settlePyramidBattle,applyPyramidConditions,PYRAMID_RELICS,PYRAMID_STARTER_KITS,PYRAMID_COLLECTION_START_SUPPLIES,earliestPyramidSpecies,pyramidContributionRanks} from "../shared/battle-pyramid.js";

const originalPhoto=async(page,key)=>{await page.waitForTimeout(250);if(process.env.PYRAMID_QA)await page.screenshot({path:process.env.PYRAMID_QA+"/"+key+".png",scale:"css",animations:"disabled"});};
const photo=originalPhoto;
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
   // Deliberately exercise the old server capability fallback in this legacy test.
   const pyramid=r.data?.player?.tower?.pyramid||r.data?.tower?.pyramid;if(pyramid){delete pyramid.startingLoadoutVersion;for(const row of pyramid.collection||[]){delete row.startingLoadoutVersion;delete row.startingLoadout;delete row.legacyStartingLoadout;}}
   if(transform)transform(u,r);
   return route.fulfill(r.status===204?{status:204}:{status:r.status,json:r.data});});
 await page.addInitScript(({token,id})=>{Object.assign(localStorage,{"rivals.token":token,"rivals.token.server":"","rivals.palette":"rivals","rivals.appearance":"dark","rivals.whats-changed.v1":"999.9.9","rivals.refreshed-motion.v1":"0","rivals.game-preferences.v1":JSON.stringify({battleSpeed:3,textSpeed:"instant",muteByDefault:true,visualStyle:"gen3"}),"rivals.tipsSeen.v1":JSON.stringify(["pokemon","research","journal","quests","friends","battle","battle-shortcut","oak-lab","trainers","idle"])});localStorage.setItem("rivals.welcome.v1:"+id,"1");},{token:f.tokens[0],id:profile.trainerId||profile.name});
 await page.addLocatorHandler(page.getByRole("dialog",{name:"Delibird Special Delivery"}).getByRole("button",{name:"Later",exact:true}),b=>b.click(),{noWaitAfter:true});
 await page.addLocatorHandler(page.getByRole("button",{name:"Got it",exact:true}),b=>b.click());
 await page.addLocatorHandler(page.getByRole("dialog").filter({has:page.getByRole("heading",{name:/Champion of Hoenn|Champion of Sinnoh|Grand Champion|Season/})}).getByRole("button",{name:"Continue",exact:true}),b=>b.click(),{noWaitAfter:true});
 await page.goto("/",{waitUntil:"domcontentloaded"});
 await page.getByRole("navigation",{name:"Main navigation"}).getByRole("button",{name:/^Battles/}).click();await page.getByRole("button",{name:"Explore the Frontier"}).click();
 const tile=page.getByRole("region",{name:"Battle Pyramid",exact:true});await tile.scrollIntoViewIfNeeded();await photo(page,"mastery-facility");await tile.getByRole("button").click();await expect(hubOf(page)).toBeVisible();await photo(page,profile.tower.pyramid.run?"pyramid-hub-active":(profile.tower.pyramid.collection?.length||0)>3?"pyramid-hub-expanded":"pyramid-hub-default");await beforeEnter?.();if(await hubOf(page).getByRole("button",{name:"Update needed",exact:true}).count()===0)await clickPyramidHubAction(page);
 return profile;
}
const pickerOf=page=>page.getByRole("dialog",{name:"Enter the Battle Pyramid"});

const mastery=(page,species)=>page.getByRole("dialog",{name:species+" Pyramid mastery"});
async function inspect(page,species){await pickerOf(page).getByRole("button",{name:new RegExp("^View "+species+" mastery")}).click();return mastery(page,species);}
test("Fresh player sees locked starter techniques with attainable milestone, cannot start with them",async({page})=>{
 const cleanup=[];try{
 const f=await battleRoomFixture(fn=>cleanup.push(fn),{seedPlayer(p){seed(p);}});let payload;
 await ui(page,f,{onStartRequest:x=>payload=x});
 const d=await inspect(page,"Charmander"),tech=d.getByRole("region",{name:"Starter techniques"});await expect(tech).toContainText("Locked");await expect(tech).toContainText("Clear Floor 3");await expect(tech).toContainText("25 damage");await expect(tech).toContainText("3 support actions");await expect(tech).toContainText("Ember");await tech.scrollIntoViewIfNeeded();await photo(page,"starter-technique-locked");
 await d.getByRole("tab",{name:"Loadout",exact:true}).click();await expect(d.getByLabel("Starting move",{exact:true})).toHaveCount(0);await d.getByRole("button",{name:"Done",exact:true}).click();
 await pickerOf(page).getByRole("button",{name:"Start Climb"}).click();await expect(page.getByRole("region",{name:"Choose your boon"})).toBeVisible();
 expect(payload.starterChoices).toBeUndefined();const r=(await f.ok("me",undefined,0)).tower.pyramid.run;expect(r.team[0].moves.map(m=>m.id)).toEqual(["scratch","growl"]);expect(r.rewardEligible).toBe(true);
 }finally{for(const fn of cleanup.reverse())await fn()}
});
test("Earned floor/contribution milestones unlock starting attacks; actual repeat entry, persistence, first battle and 320px loadout",async({page})=>{
 const cleanup=[];try{
 const f=await battleRoomFixture(fn=>cleanup.push(fn),{seedPlayer(p){seed(p);p.tower.pyramid={collection:{Charmander:{bestFloor:3,damage:25,memories:{dragonrage:5}},Squirtle:{bestFloor:3,supportMoves:3},Bulbasaur:{bestFloor:3,damage:25}}};p.tickets=3;const r=startPyramid(p,{collectionSpecies:defaults,rewardDraft:1},9);pyramidAction(p,{id:r.id,revision:r.revision,action:"abandon"});}});
 let payload;await ui(page,f,{onStartRequest:x=>payload=x});
 const d=await inspect(page,"Charmander"),tech=d.getByRole("region",{name:"Starter techniques"});await expect(tech).toContainText("Unlocked");await expect(tech).toContainText("Ember");await tech.scrollIntoViewIfNeeded();await photo(page,"starter-technique-unlocked");
 await d.getByRole("button",{name:"Configure starting move"}).click();const selector=d.getByLabel("Starting move",{exact:true});await expect(selector).toBeVisible();await selector.selectOption("ember");await d.getByLabel("Remembered move",{exact:true}).selectOption("dragonrage");
 await d.getByRole("region",{name:"Starter techniques"}).scrollIntoViewIfNeeded();await photo(page,"starter-technique-configure");
 await page.setViewportSize({width:320,height:568});await selector.scrollIntoViewIfNeeded();const box=await d.evaluate(el=>({sw:el.scrollWidth,cw:el.clientWidth,right:el.getBoundingClientRect().right}));expect(box.sw).toBeLessThanOrEqual(box.cw+1);expect(box.right).toBeLessThanOrEqual(321);await photo(page,"starter-technique-320");await page.setViewportSize({width:393,height:852});await d.getByRole("button",{name:"Done",exact:true}).click();
 for(const [s,m] of [["Squirtle","watergun"],["Bulbasaur","vinewhip"]]){const detail=await inspect(page,s);await detail.getByRole("button",{name:"Configure starting move"}).click();await detail.getByLabel("Starting move",{exact:true}).selectOption(m);if(s==="Squirtle")await photo(page,"starter-technique-watergun");await detail.getByRole("button",{name:"Done",exact:true}).click();}
 await pickerOf(page).getByRole("button",{name:"Start Climb"}).click();await expect(page.getByRole("region",{name:"Choose your boon"})).toBeVisible();
 expect(payload.starterChoices).toEqual({Charmander:{starterMove:"ember",memoryMove:"dragonrage"},Squirtle:{starterMove:"watergun"},Bulbasaur:{starterMove:"vinewhip"}});
 let p=await f.ok("me",undefined,0),r=p.tower.pyramid.run;expect(r.rewardEligible).toBe(false);expect(r.team.every(m=>m.level===5&&m.moves.some(x=>x.id===payload.starterChoices[m.species].starterMove))).toBe(true);expect(r.team[0].moves.some(x=>x.id==="dragonrage")).toBe(false);expect(p.tower.pyramid.lastStarterTeam.choices).toEqual(payload.starterChoices);
 const boon=page.getByRole("region",{name:"Choose your boon"});await boon.locator(".pyramid-boon-choice").first().click();await boon.locator(".btn.primary").click();
 const map=page.getByRole("region",{name:"Choose your next room"});await expect(map).toBeVisible();r=(await f.ok("me",undefined,0)).tower.pyramid.run;const node=r.nodes.find(n=>["wild","trainer","elite"].includes(n.kind));expect(node).toBeTruthy();await map.locator(`button[data-node-id="${node.id}"]`).click();await map.getByRole("button",{name:/^Enter /}).click();
 await expect(page.locator(".battle-controls .battle-move").filter({hasText:"Ember"})).toBeEnabled({timeout:30000});await photo(page,"starter-technique-ember-battle");
 await page.locator(".battle-controls .battle-move").filter({hasText:"Ember"}).click();await expect.poll(async()=>{const b=await f.ok("battle",undefined,0);return b?.log?.length||b?.tower?.revision||0;}).toBeGreaterThan(0);
 }finally{for(const fn of cleanup.reverse())await fn()}
});
