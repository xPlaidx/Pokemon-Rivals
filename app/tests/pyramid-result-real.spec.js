import {auditPyramidSpacing} from "./support/pyramid-spacing-audit.js";
import {hubOf,clickPyramidHubAction} from "./support/pyramid-hub.js";
import {test,expect} from "@playwright/test";
import {Battle} from "@pkmn/sim";
import {useBasePP} from "../shared/battle.js";
import {battleRoomFixture} from "../server/test-support/battle-room-fixture.js";
import {startPyramid,pyramidAction,pyramidBattleSetup,settlePyramidBattle,applyPyramidConditions,PYRAMID_START_SUPPLIES,PYRAMID_COLLECTION_START_SUPPLIES} from "../shared/battle-pyramid.js";
const originalPhoto=(page,key)=>process.env.PYRAMID_QA&&page.screenshot({path:process.env.PYRAMID_QA+"/"+key+".png",scale:"css",animations:"disabled"});
const photo=async(page,key)=>{await auditPyramidSpacing(page,key);return originalPhoto(page,key);};
function seed(p,species=["Charizard","Garchomp","Machamp"]){
 p.regionChampions=["kanto","johto","hoenn","sinnoh"];p.regionsOpen=["johto","hoenn","sinnoh"];p.trainerBattles={trainers:{},rival:{done:["champion","champion-johto","champion-hoenn","champion-sinnoh"]}};p.tower={bp:0,symbols:{},run:null};p.tickets=7;
 for(const [i,s] of species.entries())Object.assign(p.party[i],{species:s,level:70,nature:"Modest",ivs:{hp:31,atk:31,def:31,spa:31,spd:31,spe:31},moveIds:[s==="Mewtwo"?"confusion":"tackle"],heldItem:"leftovers",abilitySlot:0});
}
function stage(p,seedId=10,balls=0){
 seed(p,["Mewtwo","Arceus","Rayquaza"]);
 const r=startPyramid(p,{ids:p.party.slice(0,3).map(m=>m.id)},seedId,Date.now());
 pyramidAction(p,{id:r.id,revision:r.revision,action:"boon",boonId:r.boonOffers.find(b=>!["calming","prospector"].includes(b.id)).id});
 r.supplies.ball=balls;
 return r;
}
const act=(p,r,action,extra={})=>pyramidAction(p,{id:r.id,revision:r.revision,action,...extra});
function win(p,r,kind){
 const n=r.nodes.find(n=>n.kind===kind),setup=pyramidBattleSetup(p,r,n.id);
 const b=new Battle({formatid:"gen4customgame",seed:[1,2,3,4]});b.setPlayer("p1",{name:p.name,team:setup.playerTeam});b.setPlayer("p2",{name:"Pyramid CPU",team:setup.opponentTeam});useBasePP(b);applyPyramidConditions(b,r);for(const m of b.p2.pokemon){m.hp=0;m.fainted=true;}b.win("p1");settlePyramidBattle(p,{battle:b});b.destroy();
}
async function ui(page,f){
 const profile=await f.ok("me",undefined,0);await page.clock.setFixedTime(new Date("2026-12-12T16:00:00Z"));await page.emulateMedia({colorScheme:"dark",reducedMotion:"reduce"});
 await page.route("**/api/**",async route=>{const req=route.request(),u=new URL(req.url());const r=await f.call(u.pathname.slice(5)+u.search,req.method()==="GET"?undefined:req.postDataJSON(),undefined,req.headers().authorization?.replace(/^Bearer /,""));if(r.data?.seasonView)r.data.seasonView.announcement=null;if(u.pathname==="/api/frontier/seasons/status"&&r.data)r.data.announcement=null;return route.fulfill(r.status===204?{status:204}:{status:r.status,json:r.data});});
 await page.addInitScript(({token,id})=>{Object.assign(localStorage,{"rivals.token":token,"rivals.token.server":"","rivals.palette":"rivals","rivals.appearance":"dark","rivals.whats-changed.v1":"999.9.9","rivals.refreshed-motion.v1":"0","rivals.game-preferences.v1":JSON.stringify({battleSpeed:3,textSpeed:"instant",muteByDefault:true,visualStyle:"gen3"}),"rivals.tipsSeen.v1":JSON.stringify(["pokemon","research","journal","quests","friends","battle","battle-shortcut","oak-lab","trainers","idle"])});localStorage.setItem("rivals.welcome.v1:"+id,"1");},{token:f.tokens[0],id:profile.trainerId||profile.name});
 await page.addLocatorHandler(page.getByRole("button",{name:"Got it",exact:true}),b=>b.click());
 await page.addLocatorHandler(page.getByRole("dialog").filter({has:page.getByRole("heading",{name:/Champion of Hoenn|Champion of Sinnoh|Grand Champion|Season/})}).getByRole("button",{name:"Continue",exact:true}),b=>b.click(),{noWaitAfter:true});
 await page.goto("/",{waitUntil:"domcontentloaded"});await openPyramid(page);
 return profile;
}
async function openPyramid(page){await page.getByRole("navigation",{name:"Main navigation"}).getByRole("button",{name:/^Battles/}).click();await page.getByRole("button",{name:"Explore the Frontier"}).click();await page.getByRole("region",{name:"Battle Pyramid",exact:true}).getByRole("button").click();await clickPyramidHubAction(page);}
async function combat(page,f,kind){
 await page.getByRole("region",{name:"Choose your next room"}).getByRole("button",{name:kind==="guardian"?/Floor Guardian/:/Wild chamber/}).click();
 const read=()=>f.ok("battle",undefined,0);
 let b=await read(),turns=0;
 while(!b.ended&&turns++<35){
   if(b.request.forceSwitch?.[0]){
     await page.locator(".battle-controls .battle-switch-list button:not([disabled])").first().click();
   }else{
     let preferred=page.locator(".battle-controls .battle-move").filter({hasText:/Confusion|Seismic Toss|Twister/}).first();
     if(!await preferred.count())preferred=page.locator(".battle-controls .battle-move").first();
     await expect(preferred).toBeEnabled({timeout:30000});await preferred.click();
   }
   const before=b.tower.revision;await expect.poll(async()=>{b=await read();return b?.ended||b?.tower.revision>before},{timeout:15000}).toBeTruthy();
 }
 expect(b.ended).toBe(true);expect(b.tower.result.won).toBe(true);
 const result=page.getByRole("region",{name:"Pyramid battle result"});await expect(result).toBeVisible({timeout:30000});
 return {result,b};
}
test("Separate Pyramid starters, free starter pouch and accessible controls ignore owned Pokémon and builds",async({page})=>{
 const cleanup=[];try{
 const f=await battleRoomFixture(fn=>cleanup.push(fn),{seedPlayer(p){seed(p);p.builds=[{id:"flame",pokemonId:p.party[0].id,name:"Solar Flame",item:"leftovers",moves:["tackle"]}]}});
 const before=await ui(page,f),picker=page.getByRole("dialog",{name:"Enter the Battle Pyramid"});
 const collection=picker.getByRole("region",{name:"Pyramid collection"});await expect(collection.locator(".pyramid-collection-mon")).toHaveCount(3);await expect(collection).toContainText("Charmander");
 await expect(picker.getByRole("region",{name:"Your Pyramid team"})).toContainText("3/3 selected");
 await expect(picker.getByText("Competitive",{exact:true})).toHaveCount(0);await expect(picker).not.toContainText("Solar Flame");
 await expect(hubOf(page)).toHaveCount(0);
 await photo(page,"starter-picker-collection");
 await page.setViewportSize({width:320,height:568});await expect(picker.getByRole("button",{name:"Start Climb"})).toBeInViewport();await photo(page,"starter-picker-320");await page.setViewportSize({width:393,height:852});
 await picker.getByRole("button",{name:"Start Climb"}).click();

 const boon=page.getByRole("region",{name:"Choose your boon"});await expect(boon).toBeVisible();
 const bag=page.getByRole("region",{name:"Pyramid run-only supplies"});await expect(bag).toContainText("free starter pack");await expect(bag.locator(".pyramid-supply-grid[aria-label='Supplies'] > *")).toHaveCount(4);
 const r=(await f.ok("me",undefined,0)).tower.pyramid.run;expect(r.supplies).toEqual(PYRAMID_COLLECTION_START_SUPPLIES);expect(r.team.every(m=>!m.sourceId&&!m.sourceBuildName)).toBe(true);expect(r.team.map(m=>m.level)).toEqual([5,5,5]);
 await boon.locator(".pyramid-boon-choice").first().click();await boon.getByRole("button",{name:/^Choose /}).click();
 await expect(page.getByRole("region",{name:"Expedition team"})).toContainText("Charmander");
 for(const loc of [bag.getByRole("button",{name:"Use Potion",exact:true}),page.getByRole("button",{name:"Set Squirtle as lead"}),page.getByRole("button",{name:"Save & pause"}),page.getByRole("button",{name:"Abandon run"})])expect((await loc.boundingBox()).height).toBeGreaterThanOrEqual(44);
 await expect(bag.getByRole("button",{name:/Use /})).toHaveCount(3);await expect(bag.getByRole("button",{name:"Open bag"})).toHaveCount(0);await expect(bag).not.toContainText("×0");
 await bag.scrollIntoViewIfNeeded();await photo(page,"run-bag-open");
 expect((await f.ok("me",undefined,0)).items).toEqual(before.items);
 }finally{for(const fn of cleanup.reverse())await fn()}
});
for(const [label,balls] of [["zero",0],["recruit",4]])test(`Actual wild battle receipt and capture continuity: ${label}`,async({page})=>{
 test.setTimeout(180000);
 const cleanup=[];try{
 const f=await battleRoomFixture(fn=>cleanup.push(fn),{seedPlayer(p){stage(p,10,balls);}});
 const before=await ui(page,f);
 const {result,b}=await combat(page,f,"wild");
 const read=async()=>(await f.ok("me",undefined,0)).tower.pyramid.run;
 let r=await read();const summary=r.reward.summary;
 expect(summary).toEqual(b.tower.result.summary);await expect(result).toContainText("Battle complete");await expect(result).toContainText("₽"+summary.moneyEarned);await expect(result.getByRole("region",{name:"Pokémon growth"})).toContainText("Lv. 5");
 if(!r.supplies.ball){
  await expect(result.getByRole("button",{name:/Throw/})).toHaveCount(0);await expect(result.getByRole("button",{name:"Leave wild Pokémon"})).toHaveCount(0);await expect(result.getByRole("button",{name:"Continue to Pyramid"})).toBeEnabled();
  await photo(page,"battle-result-zero");
 }else{
  await expect(result.getByRole("button",{name:"Throw Poké Ball"})).toBeEnabled();await expect(result.getByRole("button",{name:"Continue to Pyramid"})).toBeDisabled();
  await photo(page,"battle-result-catch");
  for(const [width,height] of [[320,568],[852,393]]){
    await page.setViewportSize({width,height});const throwButton=result.getByRole("button",{name:"Throw Poké Ball"});await throwButton.scrollIntoViewIfNeeded();expect((await throwButton.boundingBox()).height).toBeGreaterThanOrEqual(44);expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);await photo(page,"battle-catch-"+width);
  }
  await page.setViewportSize({width:393,height:852});
  await result.getByRole("button",{name:"Throw Poké Ball"}).click();await expect(result.getByRole("button",{name:"Throw again"})).toBeEnabled();await expect(result).toContainText("Broke free!");
  r=await read();expect(r.reward.catch.attempts).toBe(1);expect(r.reward.summary).toEqual(summary);
  await photo(page,"battle-result-retry");
  // Cold reload after the first failed throw; no duplicate battle, same
  // persistent capture state and original immutable reward summary.
  await page.reload();await expect(page.locator(".opening-animation")).toHaveCount(0,{timeout:15000});
  if(!(await page.getByRole("region",{name:"Saved battle summary"}).isVisible()))await openPyramid(page);
  const restored=page.getByRole("region",{name:"Saved battle summary"});await expect(restored).toBeVisible();await expect(restored.getByRole("button",{name:"Throw again"})).toBeEnabled();await photo(page,"battle-result-reload");
  await restored.getByRole("button",{name:"Throw again"}).click();await expect(restored.getByRole("region",{name:"Caught wild Pokémon"})).toBeVisible();await photo(page,"battle-result-recruit");
  await restored.getByRole("button",{name:/Replace Rayquaza/}).click();await expect(restored.getByRole("button",{name:"Continue to Pyramid"})).toBeEnabled();
  await restored.getByRole("button",{name:"Continue to Pyramid"}).click();await expect(restored).toHaveCount(0);
 }
 if(await result.isVisible())await result.getByRole("button",{name:"Continue to Pyramid"}).click();
 await expect(page.locator(".pyramid-page")).toBeVisible();await expect(page.locator(".pyramid-page .pyramid-recruit-result")).toHaveCount(0);await expect(page.getByRole("button",{name:"Continue to Room 2"})).toBeEnabled();
 await photo(page,"growth-after-"+label);expect((await read()).reward.summary).toEqual(summary);expect((await f.ok("me",undefined,0)).items).toEqual(before.items);
 }finally{for(const fn of cleanup.reverse())await fn()}
});
test("Guardian result shows actual aggregate floor gains from two or three combat rooms",async({page})=>{
 test.setTimeout(180000);
 const cleanup=[];try{
 const f=await battleRoomFixture(fn=>cleanup.push(fn),{seedPlayer(p){
  const r=stage(p,13,0);const first=r.nodes.find(n=>n.kind==="trainer")||r.nodes.find(n=>n.kind==="wild");win(p,r,first.kind);act(p,r,"descend");const safe=r.nodes.find(n=>["supply","recovery","event"].includes(n.kind));if(safe)pyramidBattleSetup(p,r,safe.id);else win(p,r,r.nodes[0].kind);act(p,r,"descend");
 }});
 await ui(page,f);const {result,b}=await combat(page,f,"guardian");const tally=b.tower.result.summary.floorTotals;expect(tally.battles).toBeGreaterThanOrEqual(2);await expect(result).toContainText("Floor 1 complete");await expect(result).toContainText("+"+tally.bpEarned+" BP");await expect(result).toContainText(tally.battles+" battles");await expect(result).toContainText("Floor growth");
 await photo(page,"floor-complete");await result.getByRole("button",{name:"Continue to Pyramid"}).click();await expect(page.getByRole("button",{name:"Ascend to Floor 2"})).toBeEnabled();
 }finally{for(const fn of cleanup.reverse())await fn()}
});
