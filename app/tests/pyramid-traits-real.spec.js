import {hubOf,clickPyramidHubAction} from "./support/pyramid-hub.js";
import {test,expect} from "@playwright/test";
import {Battle} from "@pkmn/sim";
import {useBasePP} from "../shared/battle.js";
import {battleRoomFixture} from "../server/test-support/battle-room-fixture.js";
import {startPyramid,pyramidAction,pyramidBattleSetup,settlePyramidBattle} from "../shared/battle-pyramid.js";
const photo=(page,key)=>process.env.PYRAMID_QA&&page.screenshot({path:`${process.env.PYRAMID_QA}/real-${key}.png`,scale:"css",animations:"disabled"});
for(const [seed,expected] of [[10,"caught"],[3,"fled"],[10,"exhausted"]])test(`Real Pyramid trait/catch API and UI: ${expected}`,async({page})=>{
 test.setTimeout(90000);
 const cleanup=[];
 try{
 const f=await battleRoomFixture(fn=>cleanup.push(fn),{seedPlayer(p,i){
  p.regionChampions=["kanto","johto","hoenn","sinnoh"];p.regionsOpen=["johto","hoenn","sinnoh"];p.trainerBattles={trainers:{},rival:{done:["champion","champion-johto","champion-hoenn","champion-sinnoh"]}};p.tower={bp:0,symbols:{silver:true},run:null};p.tickets=7;
  Object.assign(p.party[0],{species:"Machamp",nature:"Hardy",abilitySlot:0,level:70,moveIds:["earthquake"],heldItem:"leftovers",ivs:{hp:31,atk:31,def:31,spa:31,spd:31,spe:31}});
  Object.assign(p.party[1],{species:"Garchomp",nature:"Adamant",abilitySlot:0,level:70,moveIds:["earthquake"],heldItem:"leftovers"});
  Object.assign(p.party[2],{species:"Rotom",nature:"Timid",abilitySlot:0,level:70,moveIds:["thunderbolt"],heldItem:"leftovers"});
  p.pyramidVersion=1;p.items={...p.items,naturemint:7,abilitypill:7};
  const run=startPyramid(p,{ids:p.party.slice(0,3).map(m=>m.id)},seed,Date.now());
  if(run.phase==="boon"){pyramidAction(p,{id:run.id,revision:run.revision,action:"boon",boonId:run.boonOffers.find(x=>x.id!=="calming").id});}
  run.supplies.ball=expected==="exhausted"?1:4;run.supplies.natureMint=1;run.supplies.abilityPill=1;
  const selected=pyramidBattleSetup(p,run,run.nodes.find(n=>n.kind==="wild").id);
  const b=new Battle({formatid:"gen4customgame",seed:[1,2,3,4]});
  b.setPlayer("p1",{name:p.name,team:selected.playerTeam});b.setPlayer("p2",{name:"Pyramid Wild",team:selected.opponentTeam});
  useBasePP(b);b.p1.pokemon[0].baseMoveSlots[0].pp-=2;
  for(const m of b.p2.pokemon){m.hp=0;m.fainted=true;}b.win("p1");settlePyramidBattle(p,{battle:b});b.destroy();
 }});
 const original=await f.ok("me",undefined,0),before=original.tower.pyramid.run;
 expect(before.reward.catch.attempts).toBe(0);expect(before.team[0].abilityOptions.length).toBeGreaterThan(1);
 await page.clock.setFixedTime(new Date("2026-12-12T16:00:00Z"));await page.emulateMedia({colorScheme:"dark",reducedMotion:"reduce"});await page.setViewportSize({width:393,height:852});
 await page.route("**/api/**",async route=>{
  const req=route.request(),url=new URL(req.url()),r=await f.call(url.pathname.slice(5)+url.search,req.method()==="GET"?undefined:req.postDataJSON(),undefined,req.headers().authorization?.replace(/^Bearer /,""));
  if(r.data?.seasonView)r.data.seasonView.announcement=null;return route.fulfill(r.status===204?{status:204}:{status:r.status,json:r.data});
 });
 await page.addInitScript(({token,id})=>{Object.assign(localStorage,{"rivals.token":token,"rivals.token.server":"","rivals.palette":"rivals","rivals.appearance":"dark","rivals.whats-changed.v1":"999.9.9","rivals.refreshed-motion.v1":"0","rivals.tipsSeen.v1":JSON.stringify(["pokemon","research","journal","quests","friends","battle","oak-lab"])});localStorage.setItem("rivals.welcome.v1:"+id,"1");},{token:f.tokens[0],id:original.trainerId||original.name});
 await page.addLocatorHandler(page.getByRole("button",{name:"Got it",exact:true}),b=>b.click());
 await page.addLocatorHandler(page.getByRole("dialog").filter({has:page.getByRole("heading",{name:/Champion of Hoenn|Champion of Sinnoh|Grand Champion|Season/})}).getByRole("button",{name:"Continue",exact:true}),b=>b.click(),{noWaitAfter:true});
 await page.goto("/",{waitUntil:"domcontentloaded"});
 await page.getByRole("navigation",{name:"Main navigation"}).getByRole("button",{name:/^Battles/}).click();await page.getByRole("button",{name:"Explore the Frontier"}).click();await page.getByRole("region",{name:"Battle Pyramid",exact:true}).getByRole("button").click();await clickPyramidHubAction(page);
 const read=async()=>(await f.ok("me",undefined,0)).tower.pyramid.run;
 await page.locator(".pyramid-page").evaluate(el=>el.scrollIntoView({block:"start"}));
 await expect(page.locator(".pyramid-recruit-odds")).toContainText("15%");
 await page.getByRole("button",{name:"Throw Poké Ball",exact:true}).click();
 let run=await read();
 if(expected!=="exhausted"){
  await expect(page.getByRole("button",{name:"Throw again"})).toBeEnabled();expect(run.reward.catch.attempts).toBe(1);await expect(page.locator(".pyramid-recruit-odds")).toContainText("30%");if(expected==="caught")await photo(page,"04-retry");
  while(run.reward.catch){const rev=run.revision;await page.getByRole("button",{name:"Throw again"}).click();await expect.poll(async()=>(await read()).revision).toBeGreaterThan(rev);run=await read();}
 }
 await expect.poll(async()=>(await read()).reward.catchOutcome).toBe(expected);
 if(expected==="caught"){await expect(page.getByRole("region",{name:"Caught wild Pokémon"})).toBeVisible();await photo(page,"05-caught");await page.getByRole("button",{name:/Replace Gible/}).click();}
 else{await expect(page.locator(".pyramid-recruit-outcome")).toContainText(expected==="fled"?"fled":"No Poké Balls remain");await expect(page.getByRole("button",{name:/Throw.*Poké Ball/})).toHaveCount(0);await photo(page,expected);}
 await page.getByRole("button",{name:"Continue to Pyramid"}).click();
 if(expected==="caught")await expect(page.getByRole("region",{name:"Expedition team"})).toContainText("Exeggcute");
 if(expected==="caught"){
  const team=page.getByRole("region",{name:"Expedition team"});await team.getByRole("button",{name:"Select Machop for items"}).click();await team.getByRole("button",{name:/View Machop/}).click();
  const dialog=page.getByRole("dialog",{name:/Machop · Pyramid Pokémon/});await expect(dialog).toContainText(before.team[0].ability);
  const pp=before.team[0].moves[0];await expect(dialog).toContainText(pp.pp+"/"+pp.maxpp+" PP");await photo(page,"01-details");
  await dialog.getByRole("button",{name:/Choose nature:/}).click();const natureDialog=page.getByRole("dialog",{name:"Nature",exact:true});await natureDialog.getByRole("button",{name:/^Jolly/}).click();await photo(page,"02-mint");await natureDialog.getByRole("button",{name:"Use Nature Mint"}).click();await expect(dialog).toContainText("Jolly");expect((await read()).team[0].nature).toBe("Jolly");
  await dialog.getByRole("button",{name:/Choose ability:/}).click();const abilityDialog=page.getByRole("dialog",{name:"Ability",exact:true});await abilityDialog.getByRole("button",{name:new RegExp("^"+before.team[0].abilityOptions.find(a=>a!==before.team[0].ability))}).click();await photo(page,"03-pill");await abilityDialog.getByRole("button",{name:"Use Ability Pill"}).click();const after=await read();expect(after.team[0].ability).not.toBe(before.team[0].ability);expect(after.supplies.natureMint).toBe(0);expect(after.supplies.abilityPill).toBe(0);await dialog.getByRole("button",{name:"Close Pokémon details"}).click();
 }
 const final=await f.ok("me",undefined,0);
 const stableParty=party=>party.map(m=>({...m,condition:m.condition&&Object.fromEntries(Object.entries(m.condition).filter(([k])=>k!=="asOf"))}));expect(stableParty(final.party)).toEqual(stableParty(original.party));expect(final.items).toEqual(original.items);
 }finally{for(const fn of cleanup.reverse())await fn();}
});
