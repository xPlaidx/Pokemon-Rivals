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
const act=(p,r,action,extra={})=>pyramidAction(p,{id:r.id,revision:r.revision,action,...(r.expeditionVersion?{expeditionVersion:r.expeditionVersion}:{}),...extra});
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

for(const choice of ["train","teach","heal","skip"])test("actual Pyramid Day Care "+choice+" route and one-service receipt",async({page})=>{
 const cleanup=[];test.setTimeout(90000);
 try{
  const f=await battleRoomFixture(fn=>cleanup.push(fn),{seedPlayer(p,i){
   if(i!==0)return;seed(p);
   const r=startPyramid(p,{collectionSpecies:["Charmander","Squirtle","Bulbasaur"],rewardDraft:1},13,Date.now());
   act(p,r,"boon",{boonId:r.boonOffers[0].id});r.expeditionVersion=1;r.reserve=choice==="heal"?[]:[r.team.pop()];
   if(r.reserve.length)r.team.push({...structuredClone(r.reserve[0]),id:"qa-daycare-active",species:"Pidgey",name:"Pidgey",masterySpecies:"Pidgey"});
   r.floor=6;r.actFloor=6;
   if(r.reserve.length){r.reserve[0].level=10;}
   r.team[0].level=10;r.team[0].hp=1;r.team[0].moves=[{id:"scratch",pp:2,maxpp:35},{id:"growl",pp:1,maxpp:40},{id:"ember",pp:0,maxpp:25},{id:"smokescreen",pp:5,maxpp:20}];
   const base=r.map.nodes.find(v=>v.floor===6);
   const node={...base,kind:"daycare",label:"Day Care",description:"Train a reserve, learn a move, or restore one Pokémon"};
   r.map.nodes=r.map.nodes.map(v=>v.id===node.id?node:v);r.nodes=[node];r.map.current=[node.id];
  }});
  const profile=await ui(page,f),r=profile.tower.pyramid.run,map=page.getByRole("region",{name:"Choose your next room"});
  await expect(page.locator(".pyramid-hero + .pyramid-reward-strip")).toHaveCount(1);await expect(page.locator(".pyramid-reward-strip")).toHaveCount(1);
  await map.getByRole("button",{name:"Full Act map"}).click();
  await expect(page.getByRole("dialog",{name:"Act I map"}).getByRole("img",{name:/Day Care/})).toBeVisible();
  await page.getByRole("button",{name:"Close full Act map"}).click();
  await map.locator(`button[data-node-id="${r.nodes[0].id}"]`).click();await expect(map.getByRole("button",{name:"Enter Day Care"})).toBeVisible();await photo(page,"daycare-route-"+choice);
  await map.getByRole("button",{name:"Enter Day Care"}).click();
  const panel=page.getByRole("region",{name:"Day Care services"});await expect(panel).toBeVisible();
  const award=(await f.ok("me",undefined,0)).tower.pyramid.run.reward.floorAward;
  expect(award.bpEarned).toBe(3);expect(award.bpSecured).toBeGreaterThan(0);
  await expect(page.getByRole("region",{name:"Day Care",exact:true})).not.toContainText(/\bBP\b/);
  expect(await page.locator(".pyramid-daycare-priority").evaluate(el=>Boolean(el.compareDocumentPosition(document.querySelector(".pyramid-connected-map[data-advance-mode=true]")) & Node.DOCUMENT_POSITION_FOLLOWING))).toBe(true);
  await expect(page.locator(".pyramid-daycare-priority")).toHaveCount(1);
  await expect(page.locator(".pyramid-reward-strip")).toContainText("+3 BP");
  await expect(page.locator(".pyramid-secured-bp")).toContainText(award.bankedBP+" BP");
  await expect(page.locator(".pyramid-hero + .pyramid-reward-strip")).toHaveCount(1);
  await expect(page.locator(".pyramid-reward-strip small")).toHaveText(["Earned","At risk","Secured","Next checkpoint"]);
  await expect(page.getByRole("button",{name:/Ascend to Floor 7 · Skip choices/})).toBeVisible();
  await expect(page.locator(".pyramid-progress-note")).toHaveCount(0);
  await expect(page.getByText(/optional reward types? left\./)).toHaveCount(0);
  await page.setViewportSize({width:393,height:852});await photo(page,"daycare-no-bp-"+choice);
  if(choice==="skip"){
   await panel.getByRole("button",{name:"Skip service"}).click();
   const result=page.getByRole("region",{name:"Day Care result"});await expect(result).toContainText("Day Care · Skipped");
   await expect(result.locator("details")).not.toHaveAttribute("open","");
   await expect(panel).toHaveCount(0);
   await expect(page.getByRole("button",{name:"Ascend to Floor 7",exact:true})).toBeEnabled();
   expect((await f.ok("me",undefined,0)).tower.pyramid.run.reward.daycare.skipped).toBe(true);
   await photo(page,"daycare-skipped");
   await page.reload();if(!await result.isVisible()&&!await page.locator(".pyramid-page").isVisible())await openPyramid(page);
   await expect(result).toBeVisible();await expect(result.locator("details")).not.toHaveAttribute("open","");
   return;
  }
  if(choice==="train"){
   await panel.getByRole("button",{name:/^Train.*reserve/i}).click();
   await panel.getByRole("button",{name:/Bulbasaur/}).click();
   await expect(panel.getByRole("button",{name:"Train Bulbasaur"})).toBeEnabled();
  }else if(choice==="teach"){
   await panel.getByRole("button",{name:/^Teach.*Learn one legal move/}).click();
   await panel.getByRole("button",{name:/Charmander/}).click();
   const lessons=panel.getByRole("group",{name:"Choose move lesson"}),lesson=lessons.getByRole("button",{name:/^Choose /}).first();
   const chosenName=(await lesson.getAttribute("aria-label")).slice(7);
   await expect(lesson.locator(".move-cat")).toBeVisible();await expect(lesson.locator(".move-card-type")).toBeVisible();
   await expect(lesson.locator(".move-stats")).toContainText(/Pwr.*Acc.*PP/);
   await lessons.getByRole("button",{name:"About "+chosenName}).click();
   const details=page.getByRole("dialog",{name:chosenName+" details"});
   await expect(details).toBeVisible();await details.getByRole("button",{name:"Close move details"}).click();
   await expect(lesson).toHaveAttribute("aria-pressed","false");
   await lesson.click();await expect(lesson).toHaveAttribute("aria-pressed","true");
   await expect(panel.locator(".btn.primary")).toBeDisabled();
   const replacements=panel.getByRole("group",{name:"Choose move to replace"}),growl=replacements.getByRole("button",{name:"Replace Growl"});
   await expect(replacements.getByRole("button",{name:/^Replace /})).toHaveCount(4);
   await expect(growl.locator(".move-stats")).toContainText("1/40");
   await growl.click({delay:650});const oldInfo=page.getByRole("dialog",{name:"Growl details"});
   await expect(oldInfo).toBeVisible();await expect(oldInfo).toContainText("1 / 40");await oldInfo.getByRole("button",{name:"Close move details"}).click();
   await expect(growl).toHaveAttribute("aria-pressed","false");await expect(panel.locator(".btn.primary")).toBeDisabled();
   await growl.click();await expect(growl).toHaveAttribute("aria-pressed","true");
   await expect(panel.locator(".btn.primary")).toBeEnabled();
  }else{
   await expect(panel.getByRole("button",{name:/^Train.*No eligible reserve/i})).toBeDisabled();
   await panel.getByRole("button",{name:/^Rest.*Restore 40% HP/}).click();
   await panel.getByRole("button",{name:/Charmander/}).click();
   await expect(panel.getByRole("button",{name:"Restore Charmander"})).toBeEnabled();
  }
  const serviceRows=panel.getByRole("group",{name:"Day Care service"}).getByRole("button");
  await expect(serviceRows).toHaveCount(3);
  await expect(panel.locator(".pyramid-daycare-service[aria-pressed=true]")).toHaveCount(1);
  await expect(panel.locator(".pyramid-daycare-target[aria-pressed=true]")).toHaveCount(1);
  for(const viewport of [{width:393,height:852},{width:320,height:700},{width:852,height:393}]){
   await page.setViewportSize(viewport);
   const serviceBoxes=await Promise.all((await serviceRows.all()).map(v=>v.boundingBox()));
   expect(serviceBoxes.every(b=>b.height>=44&&b.x>=0&&b.x+b.width<=viewport.width)).toBe(true);
   expect(Math.max(...serviceBoxes.map(b=>b.width))-Math.min(...serviceBoxes.map(b=>b.width))).toBeLessThan(1);
   expect(serviceBoxes[1].y).toBeGreaterThan(serviceBoxes[0].y+serviceBoxes[0].height-1);
   expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
   if(choice==="teach"){
    const cards=panel.locator(".pyramid-daycare-move-card"),info=panel.locator(".pyramid-daycare-move-info");
    expect(await cards.count()).toBeGreaterThanOrEqual(5);
    const dimensions=await info.evaluateAll(els=>els.map(el=>({w:el.getBoundingClientRect().width,h:el.getBoundingClientRect().height})));
    expect(dimensions.every(d=>d.w>=44&&d.h>=44)).toBe(true);
    expect(await cards.evaluateAll(els=>els.every(el=>el.scrollWidth<=el.clientWidth+1))).toBe(true);
    if(process.env.PYRAMID_QA)for(const name of ["Choose move lesson","Choose move to replace"]){
      const list=panel.getByRole("group",{name});
      await list.evaluate(el=>el.scrollIntoView({block:"center",inline:"nearest"}));await page.waitForTimeout(180);
      await list.screenshot({path:process.env.PYRAMID_QA+"/daycare-"+(name.includes("lesson")?"lesson-cards":"replace-cards")+"-"+viewport.width+".png",scale:"css",animations:"disabled"});
    }
   }
   await panel.scrollIntoViewIfNeeded();
   if(process.env.PYRAMID_QA){await photo(page,"daycare-"+choice+"-"+viewport.width);await panel.screenshot({path:process.env.PYRAMID_QA+"/daycare-card-"+choice+"-"+viewport.width+".png",scale:"css",animations:"disabled"});}
  }
  await page.setViewportSize({width:393,height:852});
  const action=panel.locator(".btn.primary");await action.click();
  const result=page.getByRole("region",{name:"Day Care result"});await expect(result).toContainText("Service completed");
  const after=(await f.ok("me",undefined,0)).tower.pyramid.run;
  expect(after.reward.daycare.claimed.kind).toBe(choice);
  await expect(panel).toHaveCount(0);
  const details=result.locator("details");await expect(details).not.toHaveAttribute("open","");
  expect((await result.boundingBox()).height).toBeLessThan(75);
  expect(await result.evaluate(el=>Boolean(document.querySelector(".pyramid-connected-map[data-advance-mode=true]").compareDocumentPosition(el) & Node.DOCUMENT_POSITION_FOLLOWING))).toBe(true);
  await expect(page.locator(".pyramid-connected-map[data-advance-mode=true]")).toBeVisible();
  await result.scrollIntoViewIfNeeded();await photo(page,"daycare-receipt-"+choice);
  await details.locator("summary").click();await expect(details).toHaveAttribute("open","");await expect(details.locator(".pyramid-room-pills")).toBeVisible();await details.locator("summary").click();await expect(details).not.toHaveAttribute("open","");
  await page.reload();if(!await result.isVisible()&&!await page.locator(".pyramid-page").isVisible())await openPyramid(page);
  await expect(result).toBeVisible();await expect(result.locator("details")).not.toHaveAttribute("open","");expect((await f.ok("me",undefined,0)).tower.pyramid.run.reward.daycare.claimed).toEqual(after.reward.daycare.claimed);
 }finally{for(const fn of cleanup.reverse())await fn();}
});
