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

for(const [id,heading,labels] of [
 ["chanseyAid","Chansey's aid",["HP restored","Status cured"]],
 ["sableyeStash","Sableye's stash",["Run money","HP lost"]],
 ["delibirdDelivery","Delibird delivery",["Great Ball","Super Potion"]]
])test("New Mystery event "+heading+" renders authoritative receipt and survives reload",async({page})=>{
 const cleanup=[];test.setTimeout(90000);
 try{
  const f=await battleRoomFixture(fn=>cleanup.push(fn),{seedPlayer(p,i){
   if(i!==0)return;seed(p);
   for(let n=1;n<=300;n++){
    const trial=structuredClone(p),r=startPyramid(trial,{collectionSpecies:["Charmander","Squirtle","Bulbasaur"],rewardDraft:1},n,Date.now());
    act(trial,r,"boon",{boonId:r.boonOffers[0].id});
    r.floor=5;r.actFloor=5;r.team[0].hp=1;r.team[0].status="par";r.team[1].hp=1;r.supplies.greatBall=0;r.supplies.superpotion=0;
    const base=r.map.nodes.find(v=>v.floor===5&&v.kind==="event")||r.map.nodes.find(v=>v.floor===5);
    const node={...base,kind:"event",label:"Mystery event",description:"An unexpected discovery, helpful encounter or hazard"};
    r.map.nodes=r.map.nodes.map(v=>v.id===node.id?node:v);r.nodes=[node];r.map.current=[node.id];
    const candidate=structuredClone(trial);pyramidBattleSetup(candidate,candidate.tower.pyramid.run,node.id);
    if(candidate.tower.pyramid.run.reward.roomReceipt.eventId===id){Object.assign(p,trial);return;}
   }
   throw Error("No seeded event "+id);
  }});
  const profile=await ui(page,f),r=profile.tower.pyramid.run;
  const map=page.getByRole("region",{name:"Choose your next room"});await map.locator(`button[data-node-id="${r.nodes[0].id}"]`).click();await map.getByRole("button",{name:/^Enter /}).click();
  const area=page.getByRole("region",{name:"Floor rewards",exact:true});await expect(area.getByRole("heading",{name:heading})).toBeVisible();
  for(const label of labels)await expect(area.locator(".pyramid-room-pill").filter({hasText:label})).toBeVisible();
  const after=await f.ok("me",undefined,0),receipt=after.tower.pyramid.run.reward.roomReceipt;
  expect(receipt.eventId).toBe(id);expect(after.money).toBe(profile.money);
  expect(after.tower.pyramid.run.reward.floorAward.bpEarned).toBe(3);
  await expect(area).not.toContainText(/\bBP\b/);
  await expect(page.locator(".pyramid-reward-strip")).toContainText("+3 BP");
  const relicPopup=page.getByRole("dialog",{name:"Relic reward"});if(after.tower.pyramid.run.reward.relicOffers?.length){await expect(relicPopup).toBeVisible();await relicPopup.getByRole("button",{name:"Skip this relic"}).click();await expect(relicPopup).toHaveCount(0);}
  for(const width of [320,393,852]){
   await page.setViewportSize({width,height:852});
   const geometry=await area.evaluate(n=>{const h=n.querySelector("header"),heading=n.querySelector(".pyramid-room-heading"),p=h.querySelector("p"),pill=h.querySelector(".pyramid-room-cleared");return {headerWidth:h.getBoundingClientRect().width,descriptionWidth:p.getBoundingClientRect().width,descriptionTop:p.getBoundingClientRect().top,headingBottom:heading.getBoundingClientRect().bottom,pillRight:pill?.getBoundingClientRect().right,headerRight:h.getBoundingClientRect().right};});
   expect(Math.abs(geometry.headerWidth-geometry.descriptionWidth)).toBeLessThan(1);
   expect(geometry.descriptionTop-geometry.headingBottom).toBeGreaterThanOrEqual(5);
   expect(geometry.pillRight).toBeLessThanOrEqual(geometry.headerRight+1);
  }
  await page.setViewportSize({width:393,height:852});
  await area.scrollIntoViewIfNeeded();await photo(page,"mystery-"+id);
  expect(await area.evaluate(el=>Boolean(el.compareDocumentPosition(document.querySelector(".pyramid-connected-map"))&Node.DOCUMENT_POSITION_FOLLOWING))).toBe(true);
  await page.locator(".pyramid-hero").scrollIntoViewIfNeeded();await photo(page,"mystery-priority-"+id);
  const done=page.getByRole("region",{name:"Growth rewards",exact:true}).getByRole("button",{name:"Done",exact:true});await done.click();await expect(area).toHaveCount(0);
  const reopen=page.getByRole("button",{name:heading+" View result"});await expect(reopen).toBeVisible();expect(await map.evaluate(el=>Boolean(el.compareDocumentPosition(document.querySelector(".pyramid-shop-reopen"))&Node.DOCUMENT_POSITION_FOLLOWING))).toBe(true);
  await page.locator(".pyramid-hero").scrollIntoViewIfNeeded();await photo(page,"mystery-map-priority-"+id);
  await reopen.click();await expect(area).toBeVisible();expect((await f.ok("me",undefined,0)).tower.pyramid.run.reward.roomReceipt).toEqual(receipt);

  await page.reload();if(!await area.isVisible()&&!await page.locator(".pyramid-page").isVisible())await openPyramid(page);
  await expect(area.getByRole("heading",{name:heading})).toBeVisible();
  expect((await f.ok("me",undefined,0)).tower.pyramid.run.reward.roomReceipt).toEqual(receipt);
 }finally{for(const fn of cleanup.reverse())await fn();}
});
