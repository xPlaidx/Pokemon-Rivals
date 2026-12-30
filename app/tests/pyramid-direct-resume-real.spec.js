import {auditPyramidSpacing} from "./support/pyramid-spacing-audit.js";
import {hubOf,clickPyramidHubAction} from "./support/pyramid-hub.js";
import {test,expect} from "@playwright/test";
import {Battle} from "@pkmn/sim";
import {gameDay} from "../shared/reset-clock.js";
import {useBasePP} from "../shared/battle.js";
import {battleRoomFixture} from "../server/test-support/battle-room-fixture.js";
import {startPyramid,pyramidAction,pyramidBattleSetup,settlePyramidBattle,applyPyramidConditions,PYRAMID_START_SUPPLIES} from "../shared/battle-pyramid.js";
const originalPhoto=async(page,key)=>{await page.waitForTimeout(250);return process.env.PYRAMID_QA&&page.screenshot({path:process.env.PYRAMID_QA+"/"+key+".png",scale:"css",animations:"disabled"});};
const photo=async(page,key)=>{await auditPyramidSpacing(page,key);return originalPhoto(page,key);};
function seed(p,species=["Charizard","Garchomp","Machamp"]){
 p.regionChampions=["kanto","johto","hoenn","sinnoh"];p.regionsOpen=["johto","hoenn","sinnoh"];p.trainerBattles={trainers:{},rival:{done:["champion","champion-johto","champion-hoenn","champion-sinnoh"]}};p.tower={bp:0,symbols:{},run:null};p.tickets=7;
 for(const [i,s] of species.entries())Object.assign(p.party[i],{species:s,level:70,nature:"Modest",ivs:{hp:31,atk:31,def:31,spa:31,spd:31,spe:31},moveIds:[s==="Mewtwo"?"confusion":"tackle"],heldItem:"leftovers",abilitySlot:0});
}
function stage(p,seedId=10,balls=0,practice=false){
 seed(p,["Mewtwo","Machop","Gible"]);if(practice){p.tower.pyramid={dailyEntry:{day:gameDay()}};}
 const r=startPyramid(p,{ids:p.party.slice(0,3).map(m=>m.id),rewardDraft:1},seedId,Date.now());
 pyramidAction(p,{id:r.id,revision:r.revision,action:"boon",boonId:r.boonOffers.find(b=>!["calming","prospector"].includes(b.id)).id});
 r.supplies.ball=balls;
 return r;
}
const act=(p,r,action,extra={})=>pyramidAction(p,{id:r.id,revision:r.revision,action,...extra});
function win(p,r,kind){
 const n=r.nodes.find(n=>n.kind===kind),setup=pyramidBattleSetup(p,r,n.id);
 const b=new Battle({formatid:"gen4customgame",seed:[1,2,3,4]});b.setPlayer("p1",{name:p.name,team:setup.playerTeam});b.setPlayer("p2",{name:"Pyramid CPU",team:setup.opponentTeam});useBasePP(b);applyPyramidConditions(b,r);for(const m of b.p2.pokemon){m.hp=0;m.fainted=true;}b.win("p1");settlePyramidBattle(p,{battle:b});b.destroy();
}
async function ui(page,f,{fixedTime=new Date("2026-12-12T16:00:00Z"),transform,movingClock=false,calls=[],activeBattle=false}={}){
 const profile=await f.ok("me",undefined,0);if(movingClock)await page.addInitScript(time=>{const NativeDate=Date,offset=time-NativeDate.now();class MovingDate extends NativeDate{constructor(...args){super(...(args.length?args:[NativeDate.now()+offset]));}static now(){return NativeDate.now()+offset;}}window.Date=MovingDate;},fixedTime.valueOf());else await page.clock.setFixedTime(fixedTime);await page.emulateMedia({colorScheme:"dark",reducedMotion:"reduce"});
 await page.route("**/api/**",async route=>{const req=route.request(),u=new URL(req.url());if(u.pathname.startsWith("/api/pyramid"))calls.push([req.method(),u.pathname]);const r=await f.call(u.pathname.slice(5)+u.search,req.method()==="GET"?undefined:req.postDataJSON(),undefined,req.headers().authorization?.replace(/^Bearer /,""));if(r.data?.seasonView)r.data.seasonView.announcement=null;if(u.pathname==="/api/frontier/seasons/status"&&r.data)r.data.announcement=null;if(transform)transform(u,r);return route.fulfill(r.status===204?{status:204}:{status:r.status,json:r.data});});
 await page.addInitScript(({token,id})=>{Object.assign(localStorage,{"rivals.token":token,"rivals.token.server":"","rivals.palette":"rivals","rivals.appearance":"dark","rivals.whats-changed.v1":"999.9.9","rivals.refreshed-motion.v1":"0","rivals.game-preferences.v1":JSON.stringify({battleSpeed:3,textSpeed:"instant",muteByDefault:true,visualStyle:"gen3"}),"rivals.tipsSeen.v1":JSON.stringify(["pokemon","research","journal","quests","friends","battle","battle-shortcut","oak-lab","trainers","idle"])});localStorage.setItem("rivals.welcome.v1:"+id,"1");},{token:f.tokens[0],id:profile.trainerId||profile.name});
 await page.addLocatorHandler(page.getByRole("button",{name:"Got it",exact:true}),b=>b.click());
 await page.addLocatorHandler(page.getByRole("dialog").filter({has:page.getByRole("heading",{name:/Champion of Hoenn|Champion of Sinnoh|Grand Champion|Season/})}).getByRole("button",{name:"Continue",exact:true}),b=>b.click(),{noWaitAfter:true});
 await page.addInitScript(()=>{window.__hubMounts=0;new MutationObserver(()=>{if(document.querySelector(".pyramid-hub-popup"))window.__hubMounts++}).observe(document,{subtree:true,childList:true});});
 await page.goto("/",{waitUntil:"domcontentloaded"});if(activeBattle){await page.getByRole("navigation",{name:"Main navigation"}).getByRole("button",{name:/^Battles/}).click();}else await frontier(page);
 return profile;
}
async function frontier(page){await page.getByRole("navigation",{name:"Main navigation"}).getByRole("button",{name:/^Battles/}).click();await page.getByRole("button",{name:"Explore the Frontier"}).click();}
const tileOf=page=>page.getByRole("region",{name:"Battle Pyramid",exact:true});

for(const state of ["route","reward","capture","battle"])test(`One-tap saved Pyramid resume: ${state}`,async({page})=>{
 const cleanup=[];try{
 const f=await battleRoomFixture(fn=>cleanup.push(fn),{seedPlayer(p,i){if(i!==0){seed(p);return;}
  const r=stage(p,18,state==="capture"?4:0,true);
  if(state==="reward"||state==="capture"){const kind=r.nodes.some(n=>n.kind==="wild")?"wild":"trainer";win(p,r,kind);if(state==="reward"){if(r.reward.catch)act(p,r,"skipCatch");if(r.reward.draftOffers.length)act(p,r,"skipDraft");}}
 }});
 let saved=await f.ok("me",undefined,0);
 if(state==="battle"){const r=saved.tower.pyramid.run,n=r.nodes.find(n=>n.kind==="wild")||r.nodes.find(n=>n.kind==="trainer");await f.ok("pyramid/action",{id:r.id,revision:r.revision,action:"choose",nodeId:n.id},0);saved=await f.ok("me",undefined,0);}
 const r=saved.tower.pyramid.run,calls=[];await ui(page,f,{calls,movingClock:true,activeBattle:state==="battle"});
 const tile=tileOf(page);if(state!=="battle"){await expect(tile.locator(".frontier-facility-cost")).toHaveText("Resume");await tile.getByRole("button").click();}
 await expect(hubOf(page)).toHaveCount(0);
 if(state==="battle")await expect(page.locator(".battle-canvas")).toBeVisible();
 else if(state==="capture")await expect(page.getByRole("region",{name:"Saved battle summary"})).toBeVisible();
 else if(state==="reward")await expect(page.getByRole("button",{name:/Descend to Floor 2/})).toBeVisible();
 else await expect(page.getByRole("region",{name:"Choose your next room"})).toBeVisible();
 expect(await page.evaluate(()=>window.__hubMounts)).toBe(0);
 if(state!=="battle")expect(calls.filter(c=>c[1]==="/api/pyramid")).toHaveLength(1);expect(calls.some(c=>c[0]==="POST")).toBe(false);
 const after=await f.ok("me",undefined,0);expect(after.tower.pyramid.run).toEqual(r);expect(after.tower.bp).toBe(saved.tower.bp);expect(after.tickets).toBe(saved.tickets);
 await photo(page,"one-tap-"+state);if(state==="route"||state==="reward"){await page.getByRole("button",{name:"Save & pause"}).click();await expect(tile).toBeVisible();await tile.getByRole("button").click();await expect(page.locator(".pyramid-page")).toBeVisible();expect(await page.evaluate(()=>window.__hubMounts)).toBe(0);}
 }finally{for(const fn of cleanup.reverse())await fn()}
});
test("New Pyramid climb still opens overview, collection and relic controls and requires explicit start",async({page})=>{
 const cleanup=[];try{
 const f=await battleRoomFixture(fn=>cleanup.push(fn),{seedPlayer(p){seed(p)}});
 const calls=[];await ui(page,f,{calls});await tileOf(page).getByRole("button").click();
 const hub=hubOf(page);await expect(hub).toBeVisible();await expect(hub.getByRole("button",{name:"Pyramid Collection"})).toBeVisible();await expect(hub.getByRole("button",{name:/Relic Journal/})).toBeVisible();
 await clickPyramidHubAction(page);await expect(page.getByRole("dialog",{name:"Enter the Battle Pyramid"})).toBeVisible();expect(calls.some(c=>c[0]==="POST")).toBe(false);expect((await f.ok("me",undefined,0)).tower.pyramid.run).toBeNull();await photo(page,"new-climb-picker");
 }finally{for(const fn of cleanup.reverse())await fn()}
});

test("A failed resume keeps the existing climb intact and can be retried without starting another",async({page})=>{
 const cleanup=[];try{
 const f=await battleRoomFixture(fn=>cleanup.push(fn),{seedPlayer(p){stage(p,18,0,true);}});
 let fail=true;const calls=[];const before=await ui(page,f,{calls,transform(u,r){if(fail&&u.pathname==="/api/pyramid"){r.status=503;r.data={error:"Temporary resume failure"};fail=false;}}});
 const tile=tileOf(page);await tile.getByRole("button").click();await expect(tile).toBeVisible();await expect(hubOf(page)).toHaveCount(0);
 await expect.poll(()=>calls.filter(c=>c[1]==="/api/pyramid").length).toBe(1);await expect(tile.getByRole("button")).toBeEnabled();
 expect((await f.ok("me",undefined,0)).tower.pyramid.run).toEqual(before.tower.pyramid.run);
 await tile.getByRole("button").click();await expect(page.getByRole("region",{name:"Choose your next room"})).toBeVisible();expect(calls.filter(c=>c[1]==="/api/pyramid").length).toBe(2);expect(calls.some(c=>c[0]==="POST")).toBe(false);expect(await page.evaluate(()=>window.__hubMounts)).toBe(0);
 }finally{for(const fn of cleanup.reverse())await fn()}
});
