import {hubOf,clickPyramidHubAction} from "./support/pyramid-hub.js";
import {test,expect} from "@playwright/test";
import {Battle} from "@pkmn/sim";
import {catalog} from "../shared/game-data.js";
import {PYRAMID_BOON_ART} from "../shared/pyramid-boons.js";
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

test("expanded real Act boons use stable semantic glyphs and chosen boon persists",async({page})=>{
 const cleanup=[];
 const f=await battleRoomFixture(fn=>cleanup.push(fn),{seedPlayer(p){seed(p);
  startPyramid(p,{collectionSpecies:["Charmander","Squirtle","Bulbasaur"],rewardDraft:1,expeditionVersion:1},18,Date.now());
 }});
 try{
  const profile=await ui(page,f,{hubOnly:true}),r=profile.tower.pyramid.run;
  expect(r.boonDeckVersion).toBe(1);expect(r.boonOffers).toHaveLength(3);
  const dialog=page.getByRole("region",{name:"Choose your boon"}),cards=dialog.locator(".pyramid-boon-choice");
  await expect(dialog).toBeVisible();await expect(cards).toHaveCount(3);
  for(const [i,boon] of r.boonOffers.entries()){
   await expect(cards.nth(i)).toContainText(boon.label);
   await expect(cards.nth(i).locator(".pyramid-boon-glyph")).toHaveAttribute("data-boon-glyph",PYRAMID_BOON_ART[boon.id][0]);
   await expect(cards.nth(i).locator(".pyramid-boon-glyph")).toHaveAttribute("data-boon-tone",PYRAMID_BOON_ART[boon.id][1]);
  }
  const tones=await cards.locator(".pyramid-boon-glyph").evaluateAll(els=>els.map(el=>getComputedStyle(el).color));expect(new Set(tones).size).toBeGreaterThan(1);
  for(const size of [{width:393,height:852},{width:320,height:568},{width:852,height:393}]){
   await page.setViewportSize(size);await cards.first().scrollIntoViewIfNeeded();
   for(const c of await cards.all()){const box=await c.boundingBox();expect(box.x).toBeGreaterThanOrEqual(0);expect(box.x+box.width).toBeLessThanOrEqual(size.width+1);}
   await expect(dialog.getByRole("button",{name:"Select one boon"})).toBeDisabled();await photo(page,"boon-choices-"+size.width);
  }
  await page.setViewportSize({width:393,height:852});
  const chosen=r.boonOffers[0];
  await cards.first().click();await dialog.getByRole("button",{name:"Choose "+chosen.label}).click();
  await expect(page.getByRole("region",{name:"Choose your next room"})).toBeVisible();
  const saved=(await f.ok("pyramid?expeditionVersion=1",undefined,0)).player.tower.pyramid.run;
  expect(saved.boons[0].id).toBe(chosen.id);
  await page.getByLabel("Expedition details").locator("summary").first().click();
  await page.locator(".pyramid-active-boons summary").click();
  const active=page.locator(".pyramid-active-boons article");await expect(active).toContainText(chosen.label);
  await expect(active.locator(".pyramid-boon-glyph")).toHaveAttribute("data-boon-glyph",PYRAMID_BOON_ART[chosen.id][0]);
  await active.scrollIntoViewIfNeeded();await photo(page,"boon-active-393");
 }finally{for(const fn of cleanup.reverse())await fn();}
});
