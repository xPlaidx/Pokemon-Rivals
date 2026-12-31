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
test("expedition six roster: saved route automatically benches fallen active; choice of healthy reserve is required",async({page})=>{
 const cleanup=[];
 const f=await battleRoomFixture(fn=>cleanup.push(fn),{seedPlayer(p){
 seed(p);
 const r=startPyramid(p,{collectionSpecies:["Charmander","Squirtle","Bulbasaur"],rewardDraft:1,expeditionVersion:1},18,Date.now());
 pyramidAction(p,{id:r.id,revision:r.revision,expeditionVersion:1,action:"boon",boonId:r.boonOffers[0].id});
 for(const species of ["Pidgey","Rattata","Caterpie"])r.reserve.push({...structuredClone(r.team[0]),species,name:species,id:"qa-"+species,masterySpecies:species});
 r.team[0].hp=0;
 }});
 try{
 await page.setViewportSize({width:393,height:852});await ui(page,f,{hubOnly:true});
 const editor=page.getByRole("button",{name:"Edit lineup",exact:true});await expect(editor).toHaveCount(1);await expect(page.locator(".pyramid-lineup-strip")).toHaveCount(0);
 const map=page.getByRole("region",{name:"Choose your next room"});await expect(map).toBeVisible();
 const routeBox=await map.boundingBox(),choiceBox=await page.getByLabel("Choose active reserves").boundingBox();expect(routeBox.y).toBeGreaterThanOrEqual(choiceBox.y+choiceBox.height);
 await map.scrollIntoViewIfNeeded();await photo(page,"route-no-duplicate-393");
 const combatNodes=page.locator(".pyramid-graph-node").filter({hasText:/Wild|Trainer|Elite|Champion/});
 if(await combatNodes.count()){const candidate=combatNodes.first();if(await candidate.isEnabled()){await candidate.click();await expect(map.getByRole("button",{name:/^Enter /})).toBeDisabled();await expect(map.getByText("Complete your active lineup before entering battle.")).toBeVisible();}}
 const team=page.getByRole("region",{name:"Expedition team"});
 await expect(team.locator(".pyramid-reserve-grid").getByText("Pidgey",{exact:true})).toBeVisible();
 await expect(team.locator(".pyramid-reserve-grid").getByText("Charmander",{exact:true})).toBeVisible();
 await expect(team.locator(".pyramid-reserve-grid").getByText("Fainted",{exact:true})).toBeVisible();
 await team.scrollIntoViewIfNeeded();await photo(page,"expedition-auto-reserves-393");
 await editor.scrollIntoViewIfNeeded();await expect(editor).toBeVisible();
 await editor.click();
 const dialog=page.getByRole("dialog",{name:"Edit expedition lineup"});await expect(dialog).toBeVisible();
 await expect(dialog.getByRole("button",{name:"Charmander, reserve"})).toBeDisabled();
 for(const size of [{width:393,height:852},{width:320,height:568},{width:852,height:393}]){
 await page.setViewportSize(size);
 await expect(dialog.getByRole("button",{name:/Save lineup/})).toBeVisible();
 const box=await dialog.boundingBox();expect(box.x).toBeGreaterThanOrEqual(0);expect(box.x+box.width).toBeLessThanOrEqual(size.width+1);expect(box.y+box.height).toBeLessThanOrEqual(size.height+1);
 await photo(page,"expedition-lineup-"+size.width);
 }
 await page.setViewportSize({width:393,height:852});await dialog.getByRole("button",{name:"Rattata, reserve"}).click();
 await dialog.getByRole("button",{name:"Save lineup · 3/3"}).click();await expect(dialog).not.toBeVisible();
 const profile=await f.ok("me",undefined,0);expect(profile.tower.pyramid.run.team.map(m=>m.species)).toEqual(["Squirtle","Bulbasaur","Rattata"]);
 await expect(page.getByRole("heading",{name:"Reserve · 3"})).toBeVisible();await expect(page.getByRole("button",{name:"Edit lineup",exact:true})).toHaveCount(1);
 await page.getByRole("region",{name:"Expedition team"}).scrollIntoViewIfNeeded();
 await photo(page,"expedition-roster-393");
 }finally{for(const fn of cleanup.reverse())await fn();}
});
test("new capture is full health, compare actual stats and moves before adding to reserve",async({page})=>{
 const cleanup=[];let captured;
 try {
 const f=await battleRoomFixture(fn=>cleanup.push(fn),{seedPlayer(p,i){
 if(i!==0)return;seed(p);
 for(let seedId=1;seedId<=120;seedId++){
 const q=structuredClone(p),r=startPyramid(q,{collectionSpecies:["Charmander","Squirtle","Bulbasaur"],rewardDraft:1,expeditionVersion:1},seedId,Date.now());
 const action=(a,extra={})=>pyramidAction(q,{id:r.id,revision:r.revision,expeditionVersion:1,action:a,...extra});
 action("boon",{boonId:r.boonOffers[0].id});
 if(!r.nodes.some(n=>n.kind==="wild"))continue;
 win(q,r,"wild");
 while(r.reward.catch&&!r.reward.recruit)action("catch");
 const m=r.reward.recruit;if(!m||r.team.some(x=>x.masterySpecies===m.masterySpecies))continue;
 captured=m;Object.assign(p,q);return;
 }throw Error("No synthetic catch seed");
 }});
 await ui(page,f,{hubOnly:true});
 const panel=page.getByRole("region",{name:"Caught wild Pokémon"});
 await expect(panel).toBeVisible();await expect(panel).toContainText("Full HP & PP");await expect(panel).toContainText("unlocked permanently");await expect(panel).not.toContainText("Available in future climbs");await panel.scrollIntoViewIfNeeded();await expect(panel.getByRole("button",{name:"Compare",exact:true})).toBeEnabled();await photo(page,"expedition-caught-393");if(process.env.PYRAMID_QA)await panel.screenshot({path:process.env.PYRAMID_QA+"/caught-clean-card.png",scale:"css",animations:"disabled"});
 await panel.getByRole("button",{name:"Compare",exact:true}).click();
 const dialog=page.getByRole("dialog",{name:"Compare recruit"});await expect(dialog).toBeVisible();await expect(dialog).toContainText(captured.name);await expect(dialog).toContainText("Current HP");await expect(dialog).toContainText(captured.hp+"/"+captured.maxhp);
 await dialog.getByRole("group",{name:"Choose expedition Pokémon to compare"}).getByRole("button",{name:/Squirtle/}).click();
 await expect(dialog).toContainText("Squirtle");await expect(dialog).toContainText("Total PP");
 for(const size of [{width:393,height:852},{width:320,height:568},{width:852,height:393}]){
  await page.setViewportSize(size);const box=await dialog.boundingBox();expect(box.x).toBeGreaterThanOrEqual(0);expect(box.x+box.width).toBeLessThanOrEqual(size.width+1);
  expect(await dialog.evaluate(el=>el.scrollWidth<=el.clientWidth+1)).toBe(true);
  const scroll=dialog.locator(".pyramid-recruit-compare-scroll"),footer=dialog.getByRole("button",{name:"Done",exact:true});
  const contentBox=await scroll.boundingBox(),footerBox=await footer.boundingBox();
  expect(contentBox.y+contentBox.height).toBeLessThanOrEqual(footerBox.y-1);
  await scroll.evaluate(el=>el.scrollTop=el.scrollHeight);expect(await scroll.evaluate(el=>el.scrollTop+el.clientHeight>=el.scrollHeight-2)).toBe(true);
  await scroll.evaluate(el=>el.scrollTop=0);
  await photo(page,"expedition-recruit-compare-"+size.width);
 }
 await page.setViewportSize({width:393,height:852});await dialog.getByRole("button",{name:"Close comparison"}).click();await expect(dialog).not.toBeVisible();
 await expect(panel.getByRole("button",{name:"Collection only",exact:true})).toBeVisible();await expect(panel.getByText("Expedition roster · 3/6",{exact:true})).toBeVisible();await expect(panel.getByRole("button",{name:"Add to expedition",exact:true})).toHaveCount(0);await panel.getByRole("button",{name:"Add to reserves",exact:true}).click();await expect(panel).not.toBeVisible();
 const r=(await f.ok("me",undefined,0)).tower.pyramid.run;expect(r.team).toHaveLength(3);expect(r.reserve).toHaveLength(1);expect(r.reserve[0].id).toBe(captured.id);
 }finally{for(const fn of cleanup.reverse())await fn();}
});

test("after a battle, fainted battler is benched and player chooses either healthy reserve before continuing",async({page})=>{
 const cleanup=[];
 try{
  const f=await battleRoomFixture(fn=>cleanup.push(fn),{seedPlayer(p,i){
   if(i!==0)return;seed(p);
   const r=startPyramid(p,{collectionSpecies:["Charmander","Squirtle","Bulbasaur"],rewardDraft:1,expeditionVersion:1},18,Date.now());
   pyramidAction(p,{id:r.id,revision:r.revision,expeditionVersion:1,action:"boon",boonId:r.boonOffers[0].id});
   for(const s of ["Pidgey","Rattata"])r.reserve.push({...structuredClone(r.team[0]),species:s,name:s,id:"qa-"+s,masterySpecies:s});
   const node=r.nodes.find(n=>n.kind==="trainer")||r.nodes[0];node.kind="trainer";
   const setup=pyramidBattleSetup(p,r,node.id),b=new Battle({formatid:"gen4customgame",seed:[1,2,3,4]});
   b.setPlayer("p1",{name:p.name,team:setup.playerTeam});b.setPlayer("p2",{name:"Pyramid CPU",team:setup.opponentTeam});useBasePP(b);applyPyramidConditions(b,r);
   const fallen=b.p1.pokemon.find(m=>m.set.rivalsId===r.team[0].id);fallen.hp=0;fallen.fainted=true;
   for(const m of b.p2.pokemon){m.hp=0;m.fainted=true;}b.win("p1");settlePyramidBattle(p,{battle:b});b.destroy();
  }});
  await page.setViewportSize({width:393,height:852});await ui(page,f,{hubOnly:true});
  const summary=page.getByRole("region",{name:"Pyramid battle result"}),picker=summary.getByRole("region",{name:"Choose active reserves"});
  await expect(summary.getByRole("button",{name:"Continue",exact:true})).toBeEnabled();await summary.getByRole("button",{name:"Continue",exact:true}).click();await page.getByRole("button",{name:"Skip this reward"}).click();await expect(picker).toBeVisible();await expect(summary.getByRole("button",{name:"Continue to Pyramid",exact:true})).toBeDisabled();
  const before=(await f.ok("me",undefined,0)).tower.pyramid.run;
  expect(before.team.map(m=>m.species)).toEqual(["Squirtle","Bulbasaur"]);
  expect(before.reserve.find(m=>m.species==="Charmander").hp).toBe(0);
  await expect(picker.getByRole("button",{name:"Choose Pidgey"})).toHaveAttribute("aria-pressed","false");
  await expect(picker.getByRole("button",{name:"Choose Rattata"})).toHaveAttribute("aria-pressed","false");
  await expect(picker.getByRole("button",{name:"Confirm lineup · 0/1"})).toBeDisabled();
  for(const size of [{width:393,height:852},{width:320,height:568},{width:852,height:393}]){
   await page.setViewportSize(size);await picker.scrollIntoViewIfNeeded();
   expect(await picker.evaluate(el=>el.scrollWidth<=el.clientWidth+1)).toBe(true);
   if(process.env.PYRAMID_QA)await picker.screenshot({path:process.env.PYRAMID_QA+"/choose-reserve-"+size.width+".png",scale:"css",animations:"disabled"});
  }
  await page.setViewportSize({width:393,height:852});
  await picker.getByRole("button",{name:"Choose Rattata"}).click();
  await picker.getByRole("button",{name:"Confirm lineup · 1/1"}).click();
  await expect(picker).toHaveCount(0);
  await expect(summary.getByRole("button",{name:"Continue to Pyramid",exact:true})).toBeEnabled();
  const after=(await f.ok("me",undefined,0)).tower.pyramid.run;
  expect(after.team.map(m=>m.species)).toEqual(["Squirtle","Bulbasaur","Rattata"]);
  expect(after.reserve.map(m=>m.species)).toEqual(["Pidgey","Charmander"]);
  await summary.getByRole("button",{name:"Continue to Pyramid",exact:true}).click();
  await expect(page.getByRole("button",{name:/Ascend to Floor 2/})).toBeEnabled();
  expect((await f.ok("me",undefined,0)).tower.pyramid.run.team).toEqual(after.team);
 }finally{for(const fn of cleanup.reverse())await fn();}
});
