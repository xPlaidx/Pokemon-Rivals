import {test,expect} from "@playwright/test";
import {Battle} from "@pkmn/sim";
import {useBasePP} from "../shared/battle.js";
import {battleRoomFixture} from "../server/test-support/battle-room-fixture.js";
import {startPyramid,pyramidAction,pyramidBattleSetup,settlePyramidBattle,applyPyramidConditions} from "../shared/battle-pyramid.js";
import {clickPyramidHubAction} from "./support/pyramid-hub.js";
import {mkdirSync} from "node:fs";
const act=(p,r,action,extra={})=>pyramidAction(p,{id:r.id,revision:r.revision,action,...extra});
function seed(p){
 p.regionChampions=["kanto","johto","hoenn","sinnoh"];p.regionsOpen=["johto","hoenn","sinnoh"];p.trainerBattles={trainers:{},rival:{done:["champion","champion-johto","champion-hoenn","champion-sinnoh"]}};
 p.tower={bp:27,symbols:{},run:null};p.tickets=7;
 const r=startPyramid(p,{collectionSpecies:["Charmander","Squirtle","Bulbasaur"],rewardDraft:1},31,Date.now());
 act(p,r,"boon",{boonId:r.boonOffers[0].id});
 for(let floor=1;floor<=3;floor++){
  const node=r.nodes.find(n=>["wild","elite","trainer"].includes(n.kind))||r.nodes[0];
  const setup=pyramidBattleSetup(p,r,node.id);
  if(setup){
   const b=new Battle({formatid:"gen4customgame",seed:[1,2,3,4]});
   b.setPlayer("p1",{name:p.name,team:setup.playerTeam});b.setPlayer("p2",{name:"Pyramid CPU",team:setup.opponentTeam});
   useBasePP(b);applyPyramidConditions(b,r);
   for(const m of b.p2.pokemon){m.hp=0;m.fainted=true;}b.win("p1");settlePyramidBattle(p,{battle:b});b.destroy();
   if(r.reward.catch)act(p,r,"skipCatch");
   if(r.reward.draftOffers?.length)act(p,r,"skipDraft");
  }
  if(floor<3)act(p,r,"descend");
 }
}
for(const reducedMotion of ["no-preference","reduce"])test(`actual Battle Pyramid extraction transfers confirmed run BP once (${reducedMotion})`,async({page})=>{
 const cleanup=[];
 try{
  const f=await battleRoomFixture(fn=>cleanup.push(fn),{seedPlayer:seed});
  const before=await f.ok("me",undefined,0),r=before.tower.pyramid.run;
  expect(r.bankedBP).toBe(6);expect(r.pendingSecuredBP).toBe(6);expect(before.tower.bp).toBe(27);
  await page.emulateMedia({colorScheme:"dark",reducedMotion});
  await page.route("**/api/**",async route=>{
   const req=route.request(),u=new URL(req.url()),result=await f.call(u.pathname.slice(5)+u.search,req.method()==="GET"?undefined:req.postDataJSON(),undefined,req.headers().authorization?.replace(/^Bearer /,""));
   if(result.data?.seasonView)result.data.seasonView.announcement=null;
   if(u.pathname==="/api/frontier/seasons/status"&&result.data)result.data.announcement=null;
   return route.fulfill(result.status===204?{status:204}:{status:result.status,json:result.data});
  });
  await page.addInitScript(({token,id})=>{
   Object.assign(localStorage,{"rivals.token":token,"rivals.token.server":"","rivals.palette":"rivals","rivals.appearance":"dark","rivals.whats-changed.v1":"999.9.9","rivals.refreshed-motion.v1":"1","rivals.game-preferences.v1":JSON.stringify({battleSpeed:3,textSpeed:"instant",muteByDefault:true}),"rivals.tipsSeen.v1":JSON.stringify(["pokemon","research","journal","quests","friends","battle","battle-shortcut","oak-lab","trainers","idle"])});
   localStorage.setItem("rivals.welcome.v1:"+id,"1");
   window.bpReads=[];window.bpFlights=0;
   new MutationObserver(()=>{
    const w=document.querySelector(".pyramid-receipt-wallet-balance > span:first-child")?.textContent;
    if(w&&window.bpReads.at(-1)!==w)window.bpReads.push(w);
    if(document.querySelector(".pyramid-receipt-wallet .receipt-transfer[data-travel]"))window.bpFlights++;
   }).observe(document,{subtree:true,childList:true,characterData:true,attributes:true});
  },{token:f.tokens[0],id:before.trainerId||before.name});
  await page.addLocatorHandler(page.getByRole("button",{name:"Got it",exact:true}),b=>b.click());
  await page.addLocatorHandler(page.getByRole("dialog").filter({has:page.getByRole("heading",{name:/Champion of Hoenn|Champion of Sinnoh|Grand Champion|Season/})}).getByRole("button",{name:"Continue",exact:true}),b=>b.click(),{noWaitAfter:true});
  await page.goto("/");
  await page.getByRole("navigation",{name:"Main navigation"}).getByRole("button",{name:/^Battles/}).click();
  await page.getByRole("button",{name:"Explore the Frontier"}).click();
  await page.getByRole("region",{name:"Battle Pyramid",exact:true}).getByRole("button").click();
  await clickPyramidHubAction(page);
  await expect(page.getByLabel("6 BP secured in this run")).toBeVisible();
  const end=page.getByRole("button",{name:"End run",exact:true});await end.click();
  const confirm=page.getByRole("dialog",{name:"Confirm extraction"});await expect(confirm).toContainText("+6 BP on extraction");
  await confirm.getByRole("button",{name:"Extract",exact:true}).click();
  const receipt=page.getByRole("region",{name:"Pyramid expedition result"});
  await expect(receipt.locator(".pyramid-receipt-transferred")).toHaveCount(0);
  await expect(receipt.locator(".pyramid-receipt-bp .sr-only")).toHaveText("6 BP transferred to main wallet");
  await expect(receipt.locator(".pyramid-receipt-bp > span:first-child > small")).toHaveText("Run BP secured");
  await expect(receipt.getByRole("status",{name:"33 BP total in main wallet"})).toBeVisible();
  await expect(receipt.locator(".pyramid-receipt-wallet-balance > span:first-child")).toHaveText("33 BP");
  expect(await page.evaluate(key=>localStorage.getItem(key),"rivals.pyramid.bp-transfer.v1:"+(before.trainerId||before.name))).toBe(String(r.id));
  const after=await f.ok("me",undefined,0);
  expect(after.tower.pyramid.run).toBeNull();expect(after.tower.bp).toBe(33);
  expect(after.tower.pyramid.lastRun.bpTransfer).toEqual({amount:6,before:27,after:33});
  const read=await page.evaluate(()=>({values:window.bpReads,flights:window.bpFlights}));
  if(reducedMotion==="no-preference"){expect(read.values).toContain("27 BP");expect(read.flights).toBeGreaterThan(0);}
  else{expect(read.values).not.toContain("27 BP");expect(read.flights).toBe(0);}
  mkdirSync("../qa",{recursive:true});await page.screenshot({path:`../qa/bp-transfer-clean-${reducedMotion}.png`,animations:"disabled",scale:"css"});
  const stale=await f.call("pyramid/action",{id:r.id,revision:r.revision,action:"extract"},0);
  expect(stale.status).toBe(400);expect((await f.ok("me",undefined,0)).tower.bp).toBe(33);
  await receipt.getByRole("button",{name:"Return to Frontier"}).click();
  await expect(page.getByRole("region",{name:"Battle Pyramid",exact:true})).toBeVisible();
  await expect(page.getByText("33 BP",{exact:true}).first()).toBeVisible();
 }finally{for(const fn of cleanup.reverse())await fn();}
});
