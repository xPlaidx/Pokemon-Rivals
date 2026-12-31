import {test,expect} from "@playwright/test";
import {Battle} from "@pkmn/sim";
import {battleRoomFixture} from "../server/test-support/battle-room-fixture.js";
import {startPyramid,pyramidAction,pyramidBattleSetup,settlePyramidBattle,applyPyramidConditions} from "../shared/battle-pyramid.js";
import {pyramidTrioKey} from "../shared/pyramid-ascension.js";
import {useBasePP} from "../shared/battle.js";
import {clickPyramidHubAction,hubOf} from "./support/pyramid-hub.js";
import {mkdirSync} from "node:fs";
const names=["Charmander","Squirtle","Bulbasaur"],key=pyramidTrioKey(names);
const seedBase=p=>{
 p.regionChampions=["kanto","johto","hoenn","sinnoh"];p.regionsOpen=["johto","hoenn","sinnoh"];p.trainerBattles={trainers:{},rival:{done:["champion","champion-johto","champion-hoenn","champion-sinnoh"]}};
 p.tower={bp:27,symbols:{},run:null,pyramid:{best:30,bestAct:3,champions:[1,2,3],symbols:{silver:true,gold:true},collection:{Machop:{}},ascensions:{[key]:0},lastStarterTeam:{species:names,choices:{}}}};p.tickets=7;
};
const act=(p,r,action,extra={})=>pyramidAction(p,{id:r.id,revision:r.revision,action,expeditionVersion:1,...extra});
function seedSummit(p){
 seedBase(p);
 const r=startPyramid(p,{collectionSpecies:names,rewardDraft:1,expeditionVersion:1,ascensionVersion:1,ascension:1},31,Date.now());
 for(let floor=1;floor<=30;floor++){
  if(r.phase==="boon")act(p,r,"boon",{boonId:r.boonOffers[0].id});
  const node=r.nodes.find(n=>["trainer","elite","champion","wild"].includes(n.kind))||r.nodes[0];
  const setup=pyramidBattleSetup(p,r,node.id);
  if(setup){
   const b=new Battle({formatid:"gen4customgame",seed:[1,2,3,4]});
   b.setPlayer("p1",{name:p.name,team:setup.playerTeam});b.setPlayer("p2",{name:"CPU",team:setup.opponentTeam});useBasePP(b);applyPyramidConditions(b,r);
   for(const m of b.p2.pokemon){m.fainted=true;m.hp=0;}b.win("p1");settlePyramidBattle(p,{battle:b});b.destroy();
   if(r.reward.catch)act(p,r,"skipCatch");
   if(r.reward.draftOffers?.length)act(p,r,"skipDraft");
   for(const o of [...(r.reward.evolutionMoveOffers||[])])act(p,r,"skipEvolutionMove",{offerId:o.id,targetId:o.targetId});
  }
  if(floor<30)act(p,r,"descend");
 }
}
async function open(page,f){
 const me=await f.ok("me",undefined,0);
 await page.emulateMedia({colorScheme:"dark",reducedMotion:"reduce"});
 await page.route("**/api/**",async route=>{
  const req=route.request(),u=new URL(req.url()),result=await f.call(u.pathname.slice(5)+u.search,req.method()==="GET"?undefined:req.postDataJSON(),undefined,req.headers().authorization?.replace(/^Bearer /,""));
  if(result.data?.seasonView)result.data.seasonView.announcement=null;if(u.pathname==="/api/frontier/seasons/status"&&result.data)result.data.announcement=null;
  return route.fulfill(result.status===204?{status:204}:{status:result.status,json:result.data});
 });
 await page.addInitScript(({token,id})=>{
  Object.assign(localStorage,{"rivals.token":token,"rivals.token.server":"","rivals.palette":"rivals","rivals.appearance":"dark","rivals.whats-changed.v1":"999.9.9","rivals.refreshed-motion.v1":"0","rivals.game-preferences.v1":JSON.stringify({battleSpeed:3,textSpeed:"instant",muteByDefault:true}),"rivals.tipsSeen.v1":JSON.stringify(["pokemon","research","journal","quests","friends","battle","battle-shortcut","oak-lab","trainers","idle"])});
  localStorage.setItem("rivals.welcome.v1:"+id,"1");
 },{token:f.tokens[0],id:me.trainerId||me.name});
 await page.addLocatorHandler(page.getByRole("button",{name:"Got it",exact:true}),b=>b.click());
 await page.addLocatorHandler(page.getByRole("dialog").filter({has:page.getByRole("heading",{name:/Champion of Hoenn|Champion of Sinnoh|Grand Champion|Season/})}).getByRole("button",{name:"Continue",exact:true}),b=>b.click(),{noWaitAfter:true});
 await page.goto("/");
 await page.getByRole("navigation",{name:"Main navigation"}).getByRole("button",{name:/^Battles/}).click();
 await page.getByRole("button",{name:"Explore the Frontier"}).click();
 await page.getByRole("region",{name:"Battle Pyramid",exact:true}).getByRole("button").click();
 return me;
}
const shot=async(page,name)=>{mkdirSync("../qa",{recursive:true});await page.screenshot({path:"../qa/"+name+".png",animations:"disabled",scale:"css"});};
for(const viewport of [{width:393,height:852},{width:320,height:568}])test(`actual entry ${viewport.width}: explicit ascension follows exact trio and start persists selected tier`,async({page})=>{
 const cleanup=[];try{
 const f=await battleRoomFixture(fn=>cleanup.push(fn),{seedPlayer:seedBase});
 await page.setViewportSize(viewport);await open(page,f);
 const overview=hubOf(page).getByLabel("Trio ascension progress");
 await expect(overview.getByLabel("Ascension 1 unlocked")).toHaveText("A1 · Unlocked");
 await expect(overview.locator("svg,button,select")).toHaveCount(0);
 expect(await overview.evaluate(e=>{const r=e.getBoundingClientRect(),h=e.querySelector(".pyramid-ascension-hub-heading");const first=h.firstElementChild.getBoundingClientRect(),last=h.lastElementChild.getBoundingClientRect();return Math.abs((first.left+last.right-r.left-r.right)/2)<2&&getComputedStyle(e.querySelector("small")).textAlign==="center";})).toBe(true);
 await shot(page,"ascension-hub-centered-"+viewport.width);
 await clickPyramidHubAction(page);
 const dialog=page.getByRole("dialog",{name:"Enter the Battle Pyramid"}),rank=dialog.getByRole("combobox",{name:"Select ascension"});
 const disclosure=dialog.getByRole("button",{name:"Ascension A0",exact:true});
 await expect(disclosure).toHaveAttribute("aria-expanded","false");
 await expect(rank).toBeHidden();
 const body=dialog.locator(".pyramid-entry-body");
 const geometry=await body.evaluate(e=>{const edge=e.getBoundingClientRect().right;const right=Math.max(...[...e.querySelectorAll(".pyramid-direct-slot,.pyramid-ascension-picker,.pyramid-roster-filters,.pyramid-build-card")].map(n=>n.getBoundingClientRect().right));return {gap:edge-right,scroll:e.scrollHeight>e.clientHeight};});
 expect(geometry.gap).toBeGreaterThanOrEqual(10);
 await shot(page,"ascension-collapsed-"+viewport.width);
 await disclosure.click();await expect(disclosure).toHaveAttribute("aria-expanded","true");await expect(rank).toBeVisible();
 await expect(rank).toHaveValue("0");await expect(rank.locator("option[value='1']")).not.toHaveAttribute("disabled","");await expect(rank.locator("option[value='2']")).toHaveAttribute("disabled","");
 const ascensionPanel=dialog.getByLabel("Ascension difficulty"),info=ascensionPanel.getByRole("button",{name:"Ascension and BP rules"}),rules=ascensionPanel.locator("#pyramid-ascension-rules");
 await expect(ascensionPanel.getByText("Difficulty",{exact:true})).toHaveCount(0);
 await expect(ascensionPanel.locator("summary")).toHaveCount(0);
 await expect(info).toHaveAttribute("aria-expanded","false");await expect(rules).toBeHidden();
 await shot(page,"ascension-clean-"+viewport.width);
 await info.click();await expect(rules).toBeVisible();await expect(rules).toContainText("120 daily floor BP cap");await expect(rules).toContainText("Only A0 counts");
 await shot(page,"ascension-info-"+viewport.width);
 await info.click();await expect(rules).toBeHidden();
 const layout=await ascensionPanel.locator(".pyramid-ascension-heading").evaluate(el=>{const title=el.firstElementChild.getBoundingClientRect(),select=el.querySelector("select").getBoundingClientRect(),outer=el.getBoundingClientRect();return {gap:select.left-title.right,right:outer.right-select.right};});
 expect(layout.gap).toBeGreaterThanOrEqual(0);expect(layout.right).toBeGreaterThanOrEqual(-1);
 await rank.selectOption("1");
 await expect(dialog.getByLabel("Ascension difficulty")).toContainText("Floor BP potential132 BP");
 await expect(dialog.getByLabel("Ascension difficulty")).toContainText("Summit bonus+5 BP");
 expect(await dialog.getByLabel("Scrollable Pyramid roster").evaluate(el=>el.clientHeight)).toBeGreaterThanOrEqual(110);
 await expect(dialog.getByLabel("Ascension difficulty")).toContainText("+1 level (max) · +8 EV per stat");
 await expect(dialog.getByRole("button",{name:"Start Climb"})).toBeInViewport();
 await shot(page,"ascension-picker-readable-"+viewport.width);
 const selectedDisclosure=dialog.getByRole("button",{name:"Ascension A1",exact:true});
 await selectedDisclosure.click();await expect(rank).toBeHidden();await expect(selectedDisclosure).toHaveAttribute("aria-expanded","false");await expect(dialog.getByRole("button",{name:"Start Climb"})).toBeInViewport();
 await selectedDisclosure.click();await expect(rank).toHaveValue("1");
 // Replace a member; the old trio's unlocked difficulty must not follow it.
 const machop=dialog.getByRole("button",{name:/^Select Machop/});
 await machop.click();
 const replacement=page.getByRole("dialog",{name:"Replace Pyramid team member"});
 await replacement.getByRole("button",{name:/Replace Charmander/}).click();
 await expect(rank).toHaveValue("0");await expect(rank.locator("option[value='1']")).toHaveAttribute("disabled","");
 await dialog.getByRole("button",{name:/^Select Charmander/}).click();
 await page.getByRole("dialog",{name:"Replace Pyramid team member"}).getByRole("button",{name:/Replace Machop/}).click();
 await expect(rank).toHaveValue("0");await expect(rank.locator("option[value='1']")).not.toHaveAttribute("disabled","");
 await rank.selectOption("1");
 await dialog.getByRole("button",{name:"Start Climb"}).click();
 await expect(page.locator(".pyramid-hero")).toContainText("Ascension 1");
 const actual=await f.ok("me",undefined,0);expect(actual.tower.pyramid.run.ascension).toBe(1);expect(actual.tower.pyramid.run.lootVersion).toBe(1);expect(actual.tower.pyramid.run.heldStash).toEqual({});expect(actual.tower.pyramid.run.startingFamilies.join("|")).toBe(key);
 expect(actual.tower.bp).toBe(27);
 await shot(page,"ascension-active-"+viewport.width);
 }finally{for(const fn of cleanup.reverse())await fn();}
});
test("actual summit receipt reveals A2 unlock and transfers separate eligible A1 summit bonus",async({page})=>{
 const cleanup=[];try{
 const f=await battleRoomFixture(fn=>cleanup.push(fn),{seedPlayer:seedSummit});
 const before=await open(page,f);
 const room=before.tower.pyramid.run;expect(room.cleared).toBe(30);expect(room.ascension).toBe(1);expect(room.pendingSecuredBP).toBe(120);expect(before.tower.bp).toBe(27);
 const finish=page.getByRole("button",{name:/Finish expedition/});await finish.click();
 await page.getByRole("dialog",{name:"Finish expedition?"}).getByRole("button",{name:"Finish expedition",exact:true}).click();
 const receipt=page.getByRole("region",{name:"Pyramid expedition result"});
 await expect(receipt).toContainText("ASCENSION 1");await expect(receipt).toContainText("Ascension 2 unlocked");
 await expect(receipt).toContainText("Summit bonus +5 BP");await expect(receipt.getByRole("status",{name:"152 BP total in main wallet"})).toBeVisible();
 const after=await f.ok("me",undefined,0);expect(after.tower.bp).toBe(152);expect(after.tower.pyramid.lastRun.summitBonusBP).toBe(5);expect(after.tower.pyramid.lastRun.bankedBP).toBe(120);expect(after.tower.pyramid.ascensions[key]).toBe(1);
 await shot(page,"ascension-summit");
 }finally{for(const fn of cleanup.reverse())await fn();}
});

for(const viewport of [{width:393,height:852},{width:320,height:700}])test(`uncleared trio status looks read-only at ${viewport.width}`,async({page})=>{
 const cleanup=[];try{
 const f=await battleRoomFixture(fn=>cleanup.push(fn),{seedPlayer:p=>{seedBase(p);p.tower.pyramid.ascensions={};p.tower.pyramid.best=15;}});
 await page.setViewportSize(viewport);await open(page,f);
 const overview=hubOf(page).getByLabel("Trio ascension progress");
 await expect(overview.getByLabel("Ascension 0 unlocked")).toHaveText("A0 · Normal");
 await expect(overview).toContainText("Reach the summit with this trio to unlock A1.");
 await expect(overview.locator("svg,button,select")).toHaveCount(0);
 expect(await overview.evaluate(e=>{const r=e.getBoundingClientRect(),h=e.querySelector(".pyramid-ascension-hub-heading");const first=h.firstElementChild.getBoundingClientRect(),last=h.lastElementChild.getBoundingClientRect();return Math.abs((first.left+last.right-r.left-r.right)/2)<2&&getComputedStyle(e.querySelector("small")).textAlign==="center";})).toBe(true);
 expect(await overview.evaluate(e=>e.scrollWidth<=e.clientWidth+1)).toBe(true);
 await shot(page,"ascension-hub-a0-centered-"+viewport.width);
 await clickPyramidHubAction(page);
 const picker=page.getByRole("combobox",{name:"Select ascension"});
 await expect(picker).toBeHidden();await page.getByRole("button",{name:"Ascension A0",exact:true}).click();
 await expect(picker).toHaveValue("0");await expect(picker.locator("option[value='1']")).toHaveAttribute("disabled","");
 }finally{for(const fn of cleanup.reverse())await fn();}
});
