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
async function ui(page,f,{transform,onStartRequest,beforeEnter,movingClock=false,hubOnly=false}={}){
 const profile=await f.ok("me",undefined,0);if(movingClock)await page.addInitScript(time=>{const NativeDate=Date,offset=time-NativeDate.now();class MovingDate extends NativeDate{constructor(...args){super(...(args.length?args:[NativeDate.now()+offset]));}static now(){return NativeDate.now()+offset;}}window.Date=MovingDate;},Date.parse("2026-12-12T16:00:00Z"));else await page.clock.setFixedTime(new Date("2026-12-12T16:00:00Z"));await page.emulateMedia({colorScheme:"dark",reducedMotion:"reduce"});
 await page.route("**/api/**",async route=>{const req=route.request(),u=new URL(req.url());
   if(u.pathname==="/api/pyramid/start")onStartRequest?.(req.postDataJSON());
   const r=await f.call(u.pathname.slice(5)+u.search,req.method()==="GET"?undefined:req.postDataJSON(),undefined,req.headers().authorization?.replace(/^Bearer /,""));
   if(r.data?.seasonView)r.data.seasonView.announcement=null;if(u.pathname==="/api/frontier/seasons/status"&&r.data)r.data.announcement=null;
   if(transform)transform(u,r);
   return route.fulfill(r.status===204?{status:204}:{status:r.status,json:r.data});});
 await page.addInitScript(({token,id})=>{Object.assign(localStorage,{"rivals.token":token,"rivals.token.server":"","rivals.palette":"rivals","rivals.appearance":"dark","rivals.whats-changed.v1":"999.9.9","rivals.refreshed-motion.v1":"0","rivals.game-preferences.v1":JSON.stringify({battleSpeed:3,textSpeed:"instant",muteByDefault:true,visualStyle:"gen3"}),"rivals.tipsSeen.v1":JSON.stringify(["pokemon","research","journal","quests","friends","battle","battle-shortcut","oak-lab","trainers","idle"])});localStorage.setItem("rivals.welcome.v1:"+id,"1");},{token:f.tokens[0],id:profile.trainerId||profile.name});
 await page.addLocatorHandler(page.getByRole("dialog",{name:"Delibird Special Delivery"}).getByRole("button",{name:"Later",exact:true}),b=>b.click(),{noWaitAfter:true});
 await page.addLocatorHandler(page.getByRole("button",{name:"Got it",exact:true}),b=>b.click());
 await page.addLocatorHandler(page.getByRole("dialog").filter({has:page.getByRole("heading",{name:/Champion of Hoenn|Champion of Sinnoh|Grand Champion|Season/})}).getByRole("button",{name:"Continue",exact:true}),b=>b.click(),{noWaitAfter:true});
 await page.goto("/",{waitUntil:"domcontentloaded"});
 await page.getByRole("navigation",{name:"Main navigation"}).getByRole("button",{name:/^Battles/}).click();await page.getByRole("button",{name:"Explore the Frontier"}).click();
 const tile=page.getByRole("region",{name:"Battle Pyramid",exact:true});await tile.scrollIntoViewIfNeeded();await photo(page,"mastery-facility");await tile.getByRole("button").click();await expect(hubOf(page)).toBeVisible();await photo(page,profile.tower.pyramid.run?"pyramid-hub-active":(profile.tower.pyramid.collection?.length||0)>3?"pyramid-hub-expanded":"pyramid-hub-default");await beforeEnter?.();if(!hubOnly&&await hubOf(page).getByRole("button",{name:"Update needed",exact:true}).count()===0)await clickPyramidHubAction(page);
 return profile;
}
const pickerOf=page=>page.getByRole("dialog",{name:"Enter the Battle Pyramid"});

const mastery=(page,species)=>page.getByRole("dialog",{name:species+" Pyramid mastery"});
async function inspect(page,species){await pickerOf(page).getByRole("button",{name:new RegExp("^View "+species+" mastery")}).click();return mastery(page,species);}

const collection=page=>page.getByRole("dialog",{name:"Browse Pyramid Collection"});
const rowOf=async(f,s)=>(await f.ok("me",undefined,0)).tower.pyramid.collection.find(m=>m.species===s);
const full={bestFloor:30,runs:30,damage:3000,supportMoves:150};
const early={bestFloor:3,damage:25};
async function browse(page){await hubOf(page).getByRole("button",{name:"Pyramid Collection",exact:true}).click();await expect(collection(page)).toBeVisible();}
async function fromCollection(page,s){await collection(page).getByRole("button",{name:"Inspect "+s,exact:true}).click();return mastery(page,s);}
async function openLoadout(page,s){const d=await fromCollection(page,s);await d.getByRole("button",{name:"Edit loadout",exact:true}).click();await expect(d.getByRole("region",{name:"Starting moveset"})).toBeVisible();return d;}
async function openLibrary(d){await d.getByRole("button",{name:/^Move library/}).click();return d.getByRole("region",{name:"Base form move library"});}
async function closeLibrary(d){await d.getByRole("button",{name:"Back to starting moves"}).click();}
async function addMove(d,move){await d.getByRole("button",{name:/Add move/}).click();await d.getByRole("button",{name:"Equip "+move,exact:true}).click();}
async function reorder(d){await d.getByRole("button",{name:"Reorder",exact:true}).click();}
async function finishOrder(d){await d.getByRole("button",{name:"Finish order",exact:true}).click();}
async function saved(f,s,expected){await expect.poll(async()=>((await rowOf(f,s)).startingLoadout)).toEqual(expected);}
async function geometry(l){const g=await l.evaluate(el=>({left:el.getBoundingClientRect().left,right:el.getBoundingClientRect().right,sw:el.scrollWidth,cw:el.clientWidth,w:innerWidth}));expect(g.left).toBeGreaterThanOrEqual(0);expect(g.right).toBeLessThanOrEqual(g.w+1);expect(g.sw).toBeLessThanOrEqual(g.cw+1);}
test("Locked first-time move library exposes every goal; default reorder saves before any climb and survives reload",async({page})=>{
 const cleanup=[];try{
 const f=await battleRoomFixture(fn=>cleanup.push(fn),{seedPlayer(p){seed(p);p.tickets=4;}});
 await ui(page,f,{hubOnly:true});await browse(page);
 const d=await fromCollection(page,"Charmander"),summary=d.getByRole("region",{name:"Starting moves",exact:true});
 await expect(summary).toContainText("2/10 unlocked");await summary.scrollIntoViewIfNeeded();await photo(page,"starting-moves-first-overview");await summary.getByRole("button",{name:"Edit Scratch starting move"}).click();await expect(d.getByRole("region",{name:"Base form move library"})).toBeVisible();await closeLibrary(d);await d.getByRole("tab",{name:"Mastery"}).click();
 await d.getByRole("button",{name:"Edit loadout"}).click();const slots=d.getByRole("region",{name:"Starting moveset"}),library=d.getByRole("region",{name:"Base form move library"});
 await openLibrary(d);await expect(library.getByRole("button",{name:"Locked Ember"})).toBeDisabled();await expect(library.getByRole("button",{name:"Locked Dragon Rage"})).toBeDisabled();await expect(library).toContainText("Floor 0/3");await expect(library).toContainText("0/25 damage or 0/3 support");
 await closeLibrary(d);await reorder(d);await slots.getByRole("button",{name:"Move Growl up",exact:true}).click();await saved(f,"Charmander",["growl","scratch"]);await expect(slots.getByRole("status")).toContainText("Moveset saved");
 await finishOrder(d);expect((await f.ok("me",undefined,0)).tickets).toBe(4);expect((await f.ok("me",undefined,0)).tower.pyramid.run).toBeNull();
 for(const size of [{width:393,height:852},{width:320,height:568}]){
  await page.setViewportSize(size);await d.locator(".pyramid-start-slots").scrollIntoViewIfNeeded();await geometry(d);await geometry(d.locator(".pyramid-start-slots"));await photo(page,"starting-moves-partial-"+size.width);await openLibrary(d);await library.getByRole("button",{name:"Locked Ember"}).scrollIntoViewIfNeeded();await geometry(library);await photo(page,"starting-moves-locked-"+size.width);await closeLibrary(d);
 }
 await page.setViewportSize({width:393,height:852});await page.reload({waitUntil:"domcontentloaded"});await page.getByRole("navigation",{name:"Main navigation"}).getByRole("button",{name:/^Battles/}).click();await page.getByRole("button",{name:"Explore the Frontier"}).click();await page.getByRole("region",{name:"Battle Pyramid",exact:true}).getByRole("button").click();await browse(page);const restored=await openLoadout(page,"Charmander");await expect(restored.getByRole("button",{name:"Replace Growl in slot 1"})).toBeVisible();await expect(restored.getByRole("button",{name:"Replace Scratch in slot 2"})).toBeVisible();
 }finally{for(const fn of cleanup.reverse())await fn();}
});
test("Maxed and partial family movesets save independently, explicit replace/reorder, exact level-five battle order",async({page})=>{
 test.setTimeout(120000);const cleanup=[];try{
 const f=await battleRoomFixture(fn=>cleanup.push(fn),{seedPlayer(p){seed(p);p.tickets=4;p.tower.pyramid={collection:{Charmander:full,Squirtle:early,Bulbasaur:early,Geodude:early}};}});
 let payload;await ui(page,f,{hubOnly:true,onStartRequest:x=>payload=x});await browse(page);
 let d=await openLoadout(page,"Geodude");await addMove(d,"Rock Throw");await saved(f,"Geodude",["tackle","defensecurl","mudsport","rockthrow"]);await d.getByRole("button",{name:"Done",exact:true}).click();
 d=await openLoadout(page,"Charmander");const slots=d.getByRole("region",{name:"Starting moveset"}),library=d.getByRole("region",{name:"Base form move library"});
 await openLibrary(d);await expect(library).toContainText("10/10 unlocked");await library.getByRole("button",{name:"Equip Ember",exact:true}).click();await saved(f,"Charmander",["scratch","growl","ember"]);await addMove(d,"Flamethrower");await saved(f,"Charmander",["scratch","growl","ember","flamethrower"]);
 await slots.getByRole("button",{name:"Replace Growl in slot 2",exact:true}).click();await d.getByRole("searchbox",{name:"Search starting moves"}).fill("Dragon");await expect(library.getByRole("button",{name:"Equip Dragon Rage",exact:true})).toBeEnabled();await photo(page,"starting-moves-replace-picker");await library.getByRole("button",{name:"Equip Dragon Rage",exact:true}).click();await saved(f,"Charmander",["scratch","dragonrage","ember","flamethrower"]);
 await reorder(d);await slots.getByRole("button",{name:"Move Dragon Rage up",exact:true}).click();const chosen=["dragonrage","scratch","ember","flamethrower"];await saved(f,"Charmander",chosen);await expect(slots.getByRole("status")).toContainText("Moveset saved");await finishOrder(d);
 for(const size of [{width:393,height:852},{width:320,height:568}]){await page.setViewportSize(size);await d.locator(".pyramid-start-slots").scrollIntoViewIfNeeded();await geometry(d);await geometry(d.locator(".pyramid-start-slot-list"));await photo(page,"starting-moves-maxed-"+size.width);await openLibrary(d);await library.getByRole("button",{name:"Equipped Dragon Rage",exact:true}).scrollIntoViewIfNeeded();await photo(page,"starting-moves-maxed-library-"+size.width);await closeLibrary(d);}
 await page.setViewportSize({width:393,height:852});await d.getByRole("button",{name:"Done",exact:true}).click();
 d=await openLoadout(page,"Squirtle");await addMove(d,"Water Gun");await saved(f,"Squirtle",["tackle","tailwhip","watergun"]);await reorder(d);await d.getByRole("button",{name:"Remove Tackle",exact:true}).click();await saved(f,"Squirtle",["tailwhip","watergun"]);await finishOrder(d);await d.getByRole("button",{name:"Done",exact:true}).click();
 await collection(page).getByRole("button",{name:"Done",exact:true}).click();await clickPyramidHubAction(page);
 await pickerOf(page).getByRole("button",{name:"Start Climb"}).click();await expect(page.getByRole("region",{name:"Choose your boon"})).toBeVisible();
 expect(payload.startingLoadoutVersion).toBe(1);const p=await f.ok("me",undefined,0),r=p.tower.pyramid.run;expect(r.team[0].moves.map(m=>m.id)).toEqual(chosen);expect(r.team[1].moves.map(m=>m.id)).toEqual(["tailwhip","watergun"]);expect(r.team[0].level).toBe(5);expect((await rowOf(f,"Geodude")).startingLoadout).toEqual(["tackle","defensecurl","mudsport","rockthrow"]);
 const boon=page.getByRole("region",{name:"Choose your boon"});await boon.locator(".pyramid-boon-choice").first().click();await boon.locator(".btn.primary").click();const map=page.getByRole("region",{name:"Choose your next room"});await expect(map).toBeVisible();const route=(await f.ok("me",undefined,0)).tower.pyramid.run,node=route.nodes.find(n=>["wild","trainer","elite"].includes(n.kind));await map.locator(`button[data-node-id="${node.id}"]`).click();await map.getByRole("button",{name:/^Enter /}).click();
 const controls=page.locator(".battle-controls .battle-move");await expect(controls).toHaveCount(4);const b=await f.ok("battle?expeditionVersion=1",undefined,0);expect(b.request.active[0].moves.map(m=>m.id)).toEqual(chosen);await expect(controls.first()).toContainText("Dragon Rage");await photo(page,"starting-moves-exact-battle");
 }finally{for(const fn of cleanup.reverse())await fn();}
});

test("Compact loadout traits and move-memory disclosure preserve selected nature and ability",async({page})=>{
 const cleanup=[];try{
 const f=await battleRoomFixture(fn=>cleanup.push(fn),{seedPlayer(p){seed(p);p.tickets=4;p.tower.pyramid={collection:{Charmander:{...early,natures:["Hardy","Adamant","Jolly"],memories:{ember:5,smokescreen:2}},Squirtle:early,Bulbasaur:early,Machop:{...early,abilitySlots:[0,1],natures:["Hardy","Jolly"]}},lastStarterTeam:{species:["Charmander","Squirtle","Machop"],choices:{}}};}});
 await ui(page,f,{hubOnly:true});await browse(page);
 let d=await openLoadout(page,"Charmander"),traits=d.getByRole("region",{name:"Starting traits"});
 await traits.getByLabel("Starting nature").selectOption("Adamant");await expect(traits).toContainText("↑ Attack");await expect(traits).toContainText("↓ Sp. Attack");await traits.getByLabel("Remembered move").selectOption("ember");
 const history=d.locator(".pyramid-memory-disclosure");await expect(history).not.toHaveAttribute("open","");await history.locator("summary").click();await expect(history).toContainText("2 / 5 battles");
 await traits.scrollIntoViewIfNeeded();await photo(page,"compact-starting-traits");
 await d.getByRole("button",{name:"Done",exact:true}).click();
 d=await openLoadout(page,"Machop");await d.getByLabel("Starting ability").selectOption("1");await d.getByRole("button",{name:"Done",exact:true}).click();
 await collection(page).getByRole("button",{name:"Done",exact:true}).click();await clickPyramidHubAction(page);
 const picker=pickerOf(page);await picker.getByRole("button",{name:"Start Climb"}).click();await expect(page.getByRole("region",{name:"Choose your boon"})).toBeVisible();
 const run=(await f.ok("me",undefined,0)).tower.pyramid.run;
 expect(run.team.find(m=>m.masterySpecies==="Charmander")).toMatchObject({nature:"Adamant",memoryMove:"ember"});
 expect(run.team.find(m=>m.masterySpecies==="Machop").abilitySlot).toBe(1);
 }finally{for(const fn of cleanup.reverse())await fn();}
});
