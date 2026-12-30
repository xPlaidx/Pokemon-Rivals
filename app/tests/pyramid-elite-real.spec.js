import {auditPyramidSpacing} from "./support/pyramid-spacing-audit.js";
import {hubOf,clickPyramidHubAction} from "./support/pyramid-hub.js";
import {test,expect} from "@playwright/test";
import {Battle} from "@pkmn/sim";
import {battleRoomFixture} from "../server/test-support/battle-room-fixture.js";
import {useBasePP} from "../shared/battle.js";
import {startPyramid,pyramidBattleSetup,pyramidAction,applyPyramidConditions,settlePyramidBattle} from "../shared/battle-pyramid.js";
const now=Date.UTC(2026,11,12,16);
const originalShot=(page,label)=>process.env.PYRAMID_QA&&page.screenshot({path:`${process.env.PYRAMID_QA}/${label}.png`,scale:"css",animations:"disabled"});
const shot=async(page,key)=>{await auditPyramidSpacing(page,key);return originalShot(page,key);};
const action=(p,r,action,extra={})=>pyramidAction(p,{id:r.id,revision:r.revision,action,...extra},now);
function win(p,r,kind){
 const node=r.nodes.find(n=>n.kind===kind),selected=pyramidBattleSetup(p,r,node.id,undefined,now);
 const b=new Battle({formatid:"gen4customgame",seed:[2,3,4,5]});b.setPlayer("p1",{name:p.name,team:selected.playerTeam});b.setPlayer("p2",{name:"Pyramid CPU",team:selected.opponentTeam});useBasePP(b);applyPyramidConditions(b,r);
 for(const m of b.p2.pokemon){m.hp=0;m.fainted=true;}b.win("p1");settlePyramidBattle(p,{battle:b},now);b.destroy();
}
const chooseBoon=(p,r)=>{if(r.phase==="boon")action(p,r,"boon",{boonId:r.boonOffers[0].id});};
function clear(p,r){chooseBoon(p,r);win(p,r,"trainer");action(p,r,"descend");pyramidBattleSetup(p,r,r.nodes.find(n=>["supply","event","recovery"].includes(n.kind)).id,undefined,now);action(p,r,"descend");win(p,r,r.floor%10===0?"champion":"guardian");action(p,r,"descend");}
async function init(page,f,p){
 await page.clock.setFixedTime(new Date(now));await page.emulateMedia({colorScheme:"dark",reducedMotion:"reduce"});await page.setViewportSize({width:393,height:852});
 await page.route("**/api/**",async route=>{const req=route.request(),url=new URL(req.url()),r=await f.call(url.pathname.slice(5)+url.search,req.method()==="GET"?undefined:req.postDataJSON(),undefined,req.headers().authorization?.replace(/^Bearer /,""));if(r.data?.seasonView)r.data.seasonView.announcement=null;return route.fulfill(r.status===204?{status:204}:{status:r.status,json:r.data});});
 await page.addInitScript(({token,id})=>{Object.assign(localStorage,{"rivals.token":token,"rivals.token.server":"","rivals.palette":"rivals","rivals.appearance":"dark","rivals.whats-changed.v1":"999.9.9","rivals.refreshed-motion.v1":"0","rivals.game-preferences.v1":JSON.stringify({battleSpeed:3,textSpeed:"instant",muteByDefault:true}),"rivals.tipsSeen.v1":JSON.stringify(["pokemon","research","journal","quests","friends","battle","oak-lab"])});localStorage.setItem("rivals.welcome.v1:"+id,"1");},{token:f.tokens[0],id:p.trainerId||p.name});
 await page.addLocatorHandler(page.getByRole("button",{name:"Got it",exact:true}),b=>b.click());await page.addLocatorHandler(page.getByRole("dialog").filter({has:page.getByRole("heading",{name:/Champion of Hoenn|Champion of Sinnoh|Grand Champion|Season/})}).getByRole("button",{name:"Continue",exact:true}),b=>b.click(),{noWaitAfter:true});
 await page.goto("/",{waitUntil:"domcontentloaded"});await page.getByRole("navigation",{name:"Main navigation"}).getByRole("button",{name:/^Battles/}).click();await page.getByRole("button",{name:"Explore the Frontier"}).click();await page.getByRole("region",{name:"Battle Pyramid",exact:true}).getByRole("button").click();await clickPyramidHubAction(page);
}
test("Pyramid Elite shows named regional specialty at real cinematic pace, then actual cartridge battle",async({page})=>{
 const cleanup=[];test.setTimeout(90000);
 try {
  const f=await battleRoomFixture(fn=>cleanup.push(fn),{seedPlayer:(p,i)=>{
   if(i!==0)return;
   p.regionChampions=["kanto","johto","hoenn","sinnoh"];p.regionsOpen=["johto","hoenn","sinnoh"];p.trainerBattles={trainers:{},rival:{done:["champion","champion-johto","champion-hoenn","champion-sinnoh"]}};
   const r=startPyramid(p,{collectionSpecies:["Charmander","Squirtle","Bulbasaur"],rewardDraft:1},13,now);chooseBoon(p,r);
   r.floor=3;r.actFloor=3;r.team.forEach(m=>m.level=13);
   const node={kind:"elite",id:"3-1-lane-1",floor:3,room:1,label:"Elite chamber",description:"Harder battle",column:1,nextIds:[]};
   r.nodes=[node];r.map.current=[node.id];
  }});
  const p=await f.ok("me",undefined,0);await init(page,f,p);
  await page.emulateMedia({colorScheme:"dark",reducedMotion:"no-preference"});
  await page.getByRole("region",{name:"Choose your next room"}).getByRole("button",{name:/Elite chamber/i}).click();
  const intro=page.locator(".battle-intro-presentation[data-intro=elite]");await expect(intro).toBeVisible({timeout:15000});
  const start=Date.now(),b=await f.ok("battle",undefined,0);
  expect(b.trainer.pyramidElite).toBe(true);expect(b.trainer.kind).toBeUndefined();
  await expect(intro).toContainText(b.trainer.name);await expect(intro).toContainText(b.trainer.specialty+" specialist");await expect(intro.locator("img").first()).toBeVisible();
  await originalShot(page,"named-elite-intro");
  await expect(intro).toBeHidden({timeout:10000});expect(Date.now()-start).toBeGreaterThan(2200);
  await expect(page.locator(".battle-controls .battle-move").first()).toBeEnabled({timeout:30000});
  await originalShot(page,"named-elite-battle");
  await page.locator(".battle-controls .battle-move").first().click();
  await expect.poll(async()=>{const current=await f.ok("battle",undefined,0);return current.turn>1 || await page.getByRole("heading",{name:"Choose your next partner."}).isVisible();}).toBe(true);
  // If the first action knocked out the starter, the engine correctly waits
  // for a replacement before advancing the turn. Verify the real picker.
  if(await page.getByRole("heading",{name:"Choose your next partner."}).isVisible()){
   await page.getByRole("button",{name:/Squirtle Squirtle/}).click();
  }
 }finally{for(const fn of cleanup.reverse())await fn();}
});
