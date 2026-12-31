import {hubOf,clickPyramidHubAction} from "./support/pyramid-hub.js";
import {test,expect} from "@playwright/test";
import {Battle} from "@pkmn/sim";
import {catalog} from "../shared/game-data.js";
import {gameDay} from "../shared/reset-clock.js";
import {useBasePP} from "../shared/battle.js";
import {battleRoomFixture} from "../server/test-support/battle-room-fixture.js";
import {startPyramid,pyramidAction,pyramidBattleSetup,settlePyramidBattle,applyPyramidConditions,PYRAMID_START_SUPPLIES} from "../shared/battle-pyramid.js";
const originalPhoto=async(page,key)=>{await page.waitForTimeout(250);return process.env.PYRAMID_QA&&page.screenshot({path:process.env.PYRAMID_QA+"/"+key+".png",scale:"css",animations:"disabled"});};
const photo=originalPhoto;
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
test("horizontal roster stays readable and item/lead controls independent",async({page})=>{
 const cleanup=[];
 const f=await battleRoomFixture(fn=>cleanup.push(fn),{seedPlayer(p){seed(p);
 const r=startPyramid(p,{collectionSpecies:["Charmander","Squirtle","Bulbasaur"],rewardDraft:1,expeditionVersion:1},18,Date.now());
 pyramidAction(p,{id:r.id,revision:r.revision,expeditionVersion:1,action:"boon",boonId:r.boonOffers[0].id});
 const raw=structuredClone(r.team[0]);
 for(const species of ["Pidgey","Rattata","Caterpie"])r.reserve.push({...structuredClone(raw),species,name:species,id:"qa-"+species,masterySpecies:species});
 r.team[0].hp=8;r.team[0].item="leftovers";r.team[1].hp=12;r.team[1].status="psn";r.reserve[0].hp=0;
 r.reserve[1].name="Swift Sand Fox";r.reserve[2].hp=10;
 }});
 try{
 await page.setViewportSize({width:393,height:852});await ui(page,f,{hubOnly:true});
 const team=page.getByRole("region",{name:"Expedition team"});
 await expect(team.locator(".pyramid-horizontal-member")).toHaveCount(6);
 const edit=team.getByRole("button",{name:"Edit lineup",exact:true});
 await expect(edit).toHaveCount(1);await expect(team.locator(".pyramid-active-roster-heading").getByRole("button",{name:"Edit lineup"})).toBeVisible();
 await expect(team.locator(".pyramid-reserve-heading").getByRole("button")).toHaveCount(0);
 await edit.click();await expect(page.getByRole("dialog",{name:"Edit expedition lineup"})).toBeVisible();
 await page.getByRole("button",{name:"Close lineup"}).click();
 
 await team.getByRole("button",{name:"Set Squirtle as lead"}).click();
 await expect(team.getByRole("button",{name:"Squirtle is lead"})).toBeVisible();
 await team.getByRole("button",{name:"Select Pidgey for items"}).click();
 await expect(team.getByRole("button",{name:/View Pidgey.*details/})).toBeVisible();
 await expect(team.getByRole("button",{name:"Squirtle is lead"})).toBeVisible();
 await team.getByRole("button",{name:/View Pidgey.*details/}).click();await expect(page.getByRole("button",{name:"Close Pokémon details"})).toBeVisible();await page.getByRole("button",{name:"Close Pokémon details"}).click();
 await team.getByRole("button",{name:"Select Charmander for items"}).click();
 for(const size of [{width:393,height:852},{width:320,height:568},{width:852,height:393}]){
  await page.setViewportSize(size);await team.scrollIntoViewIfNeeded();
  const header=await team.locator(".pyramid-active-roster-heading").boundingBox(),btn=await edit.boundingBox(),title=await team.locator(".pyramid-active-roster-title").boundingBox();
  expect(btn.height).toBeGreaterThanOrEqual(44);expect(title.x+title.width+7).toBeLessThanOrEqual(btn.x);expect(btn.x+btn.width).toBeLessThanOrEqual(header.x+header.width+1);
  await expect(edit).toBeEnabled();
 
  const geometry=await team.locator(".pyramid-horizontal-member").evaluateAll(els=>els.map(e=>{const box=e.getBoundingClientRect(),mon=e.querySelector(".pyramid-team-mon").getBoundingClientRect(),lead=e.querySelector(".pyramid-lead-select")?.getBoundingClientRect(),hp=e.querySelector(".pyramid-team-hp").getBoundingClientRect(),pp=e.querySelector(".pyramid-team-pp").getBoundingClientRect();return {x:box.x,y:box.y,w:box.width,h:box.height,monRight:mon.right,leadLeft:lead?.left,leadRight:lead?.right,hpLeft:hp.left,ppLeft:pp.left,ppRight:pp.right,monHeight:mon.height}}));
  for(const [i,g] of geometry.entries()){
   expect(g.x).toBeGreaterThanOrEqual(0);expect(g.x+g.w).toBeLessThanOrEqual(size.width+1);expect(g.w).toBeGreaterThan(g.h*2);expect(g.monHeight).toBeGreaterThanOrEqual(44);expect(g.ppRight).toBeLessThanOrEqual(g.monRight+1);
   if(g.leadLeft!==undefined){expect(g.monRight+4).toBeLessThanOrEqual(g.leadLeft);expect(g.leadRight).toBeLessThan(g.x+g.w);}
   if(i)expect(g.y).toBeGreaterThanOrEqual(geometry[i-1].y+geometry[i-1].h+5);
  }
  await team.screenshot({path:process.env.PYRAMID_QA+"/edit-top-roster-card-"+size.width+".png",animations:"disabled"});
  await team.evaluate(el=>{el.scrollIntoView({block:"start"});for(let p=el.parentElement;p;p=p.parentElement){if(/auto|scroll/.test(getComputedStyle(p).overflowY)&&p.scrollHeight>p.clientHeight){p.scrollTop=Math.max(0,p.scrollTop-62);return;}}window.scrollBy(0,-62);});await photo(page,"edit-top-roster-"+size.width);
 }
 }finally{for(const fn of cleanup.reverse())await fn();}
});
