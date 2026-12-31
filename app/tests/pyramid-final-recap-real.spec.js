import {test,expect} from "@playwright/test";
import {battleRoomFixture} from "../server/test-support/battle-room-fixture.js";
import {startPyramid,pyramidAction,pyramidBattleSetup,settlePyramidBattle,applyPyramidConditions} from "../shared/battle-pyramid.js";
import {Battle} from "@pkmn/sim";
import {useBasePP} from "../shared/battle.js";
import {writeFileSync} from "node:fs";
const qa=process.env.SWITCH_QA;
const photo=async(page,key)=>{if(qa)await page.screenshot({path:qa+"/"+key+".png",scale:"css"});};
const controls=page=>page.locator(".battle-controls");
const fight=page=>controls(page).getByRole("button",{name:"Fight",exact:true});
const moveGrid=page=>controls(page).locator(".battle-move");
const selector=page=>controls(page).locator(".switch-row");
function seed(p,forced){p.regionChampions=["kanto","johto","hoenn","sinnoh"];p.regionsOpen=["johto","hoenn","sinnoh"];p.trainerBattles={trainers:{},rival:{done:["champion","champion-johto","champion-hoenn","champion-sinnoh"]}};p.tower={bp:0,symbols:{},run:null};p.tickets=2;
 const r=startPyramid(p,{collectionSpecies:["Charmander","Squirtle","Bulbasaur"],rewardDraft:1,expeditionVersion:1,lootVersion:1},31,Date.now());
 const act=(action,extra={})=>pyramidAction(p,{id:r.id,revision:r.revision,action,expeditionVersion:1,...extra});
 if(forced){
  // Settle fifteen earlier floors through the real engine; force only the
  // final defeat and seed one representative earned move for receipt coverage.
  for(let floor=1;floor<=15;floor++){
   if(r.phase==="boon")act("boon",{boonId:r.boonOffers[0].id});
   const n=r.nodes.find(n=>["wild","trainer","elite","guardian","champion"].includes(n.kind))||r.nodes[0];
   const setup=pyramidBattleSetup(p,r,n.id);
   if(setup){
    const b=new Battle({formatid:"gen4customgame",seed:[1,2,3,4]});
    b.setPlayer("p1",{name:p.name,team:setup.playerTeam});b.setPlayer("p2",{name:"CPU",team:setup.opponentTeam});useBasePP(b);applyPyramidConditions(b,r);
    for(const m of b.p2.pokemon){m.fainted=true;m.hp=0;}b.win("p1");settlePyramidBattle(p,{battle:b});b.destroy();
    if(r.reward.catch)act("skipCatch");
    if(r.reward.draftOffers?.length)act("skipDraft");
    for(const o of [...(r.reward.evolutionMoveOffers||[])])act("skipEvolutionMove",{offerId:o.id,targetId:o.targetId});
    if(r.reward.relicOffers?.length)act("skipRelic");
   }
   act("descend");
  }
  const m=r.mastery.find(m=>m.species==="Squirtle");m.memoriesUnlocked=["bite"];m.damage=333;m.knockouts=7;
  for(const m of r.team){m.hp=1;m.moves=[m.moves.find(x=>["growl","tailwhip"].includes(x.id))||m.moves[0]];}
 }else act("boon",{boonId:r.boonOffers[0].id});
}
async function setup(page,f,{pyramid=true,forced=false,speed=1,reduced=false}={}){
 const profile=await f.ok("me",undefined,0);let initial;
 if(pyramid){const r=profile.tower.pyramid.run,n=r.nodes.find(n=>["wild","trainer","elite","guardian","champion"].includes(n.kind));initial=(await f.ok("pyramid/action",{id:r.id,revision:r.revision,action:"choose",expeditionVersion:1,nodeId:n.id},0)).battle;}
 else initial=(await f.ok("tower/start",{ids:profile.party.slice(0,3).map(m=>m.id),format:"singles"},0)).battle;
 const calls=[];await page.clock.setFixedTime(new Date("2026-12-12T16:00:00Z"));await page.emulateMedia({colorScheme:"dark",reducedMotion:reduced?"reduce":"no-preference"});
 await page.route("**/api/**",async route=>{const req=route.request(),u=new URL(req.url()),body=req.method()==="GET"?undefined:req.postDataJSON();const r=await f.call(u.pathname.slice(5)+u.search,body,undefined,req.headers().authorization?.replace(/^Bearer /,""));if(u.pathname==="/api/move")calls.push({body,battle:r.data?.battle,status:r.status});if(r.data?.seasonView)r.data.seasonView.announcement=null;if(u.pathname==="/api/frontier/seasons/status"&&r.data)r.data.announcement=null;return route.fulfill(r.status===204?{status:204}:{status:r.status,json:r.data});});
 await page.addInitScript(({token,id,speed})=>{Object.assign(localStorage,{"rivals.token":token,"rivals.token.server":"","rivals.palette":"rivals","rivals.appearance":"dark","rivals.whats-changed.v1":"999.9.9","rivals.refreshed-motion.v1":"0","rivals.game-preferences.v1":JSON.stringify({battleSpeed:speed,textSpeed:"instant",muteByDefault:true,visualStyle:"gen3"}),"rivals.tipsSeen.v1":JSON.stringify(["pokemon","research","journal","quests","friends","battle","battle-shortcut","oak-lab","trainers","idle"])});localStorage.setItem("rivals.welcome.v1:"+id,"1");window.__rivalsTrace=[];},{token:f.tokens[0],id:profile.trainerId||profile.name,speed});
 await page.addLocatorHandler(page.getByRole("button",{name:"Got it",exact:true}),b=>b.click());await page.addLocatorHandler(page.locator(".region-unlock-backdrop:not(.grand-champion-backdrop)"),pop=>pop.getByRole("button",{name:"Later",exact:true}).click());await page.addLocatorHandler(page.getByRole("dialog").filter({has:page.getByRole("heading",{name:/Champion of Hoenn|Champion of Sinnoh|Grand Champion|Season/})}).getByRole("button",{name:"Continue",exact:true}),b=>b.click(),{noWaitAfter:true});
 await page.addLocatorHandler(page.getByRole("dialog",{name:"Delibird Special Delivery"}).getByRole("button",{name:"Later",exact:true}),b=>b.click());await page.goto("/",{waitUntil:"domcontentloaded"});await page.getByRole("navigation",{name:"Main navigation"}).getByRole("button",{name:/^Battles/}).click();await expect(moveGrid(page).first()).toBeEnabled({timeout:30000});return {initial,calls};
}
test("Actual Pyramid battle defeat shows compact recap without BP, followed by canonical expedition receipt",async({page})=>{
 test.setTimeout(120000); const cleanup=[];
 try{
 const f=await battleRoomFixture(fn=>cleanup.push(fn),{seedPlayer(p){seed(p,true);}});
 const {initial,calls}=await setup(page,f,{pyramid:true,forced:true,speed:3,reduced:true});
 let b=initial;
 for(let i=0;i<40&&!b.ended;i++){
  if(b.request?.forceSwitch?.[0]){
   const target=b.party.findIndex(m=>m.hp>0&&!m.active);await selector(page).nth(target).click();
  }else{
   const move=moveGrid(page).first();await expect(move).toBeEnabled({timeout:20000});await move.click();
  }
  await expect.poll(()=>calls.length,{timeout:15000}).toBe(i+1);b=calls.at(-1).battle;
 }
 expect(b.ended).toBe(true);expect(b.tower.result.lost).toBe(true);
 const result=page.getByRole("region",{name:"Pyramid battle result"});await expect(result.getByRole("heading",{name:"Expedition ended"})).toBeVisible({timeout:30000});
 await expect(result).toContainText("Defeated on Floor 16");await expect(result).not.toContainText(/BP secured|BP forfeited/i);
 await expect(result.getByRole("region",{name:"Final expedition team"}).locator("article")).toHaveCount(3);await expect(result.getByRole("heading",{name:"Final expedition team"})).toHaveCSS("text-align","center");await expect(result.getByRole("region",{name:"Final expedition team"}).locator(".pyramid-final-fainted")).toHaveCount(3);await expect(result.locator(".pyramid-receipt-stats")).toHaveCount(0);
 const last=(await f.ok("me",undefined,0)).tower.pyramid.lastRun;expect(last.endedFloor).toBe(16);expect(last.finalTeam.every(m=>m.hp===0)).toBe(true);
 await expect(result.locator(".pyramid-final-depth strong")).toHaveText("15/30");
 expect(await result.evaluate(e=>{const p=e.closest(".battle-controls");return p.getBoundingClientRect().height-e.getBoundingClientRect().height})).toBeLessThan(40);
 await page.screenshot({path:"../qa/final-defeat-battle.png",scale:"css",animations:"disabled"});
 await page.setViewportSize({width:320,height:568});
 await result.getByRole("button",{name:"View expedition recap"}).scrollIntoViewIfNeeded();await expect(result.getByRole("button",{name:"View expedition recap"})).toBeInViewport();
 await page.setViewportSize({width:393,height:852});
 await result.getByRole("button",{name:"View expedition recap"}).click();
 const receipt=page.getByRole("region",{name:"Pyramid expedition result"});await expect(receipt.getByRole("heading",{name:"Expedition ended"})).toBeVisible();
 await expect(receipt.getByRole("region",{name:"Final expedition team"})).toHaveCount(0);await expect(receipt.locator(".pyramid-receipt-stats")).toHaveCount(1);
 const bp=receipt.getByLabel("Run BP and main BP wallet"),lost=bp.getByLabel("Unbanked BP forfeited");
 await expect(lost).toContainText("Unbanked BP lost");expect(last.forfeitedBP).toBeGreaterThan(0);await expect(lost).toContainText("−"+last.forfeitedBP+" BP");
 const relics=receipt.getByRole("region",{name:"New relic drops unlocked"});await expect(relics.locator("[data-relic-unlock-crown]")).toHaveCount(1);
 expect(await relics.locator("h3").evaluate(e=>{const icon=e.querySelector("svg"),range=document.createRange();range.selectNodeContents(e.lastChild);return range.getBoundingClientRect().left-icon.getBoundingClientRect().right;})).toBeLessThan(12);
 const mastery=receipt.getByLabel("Mastery progress");
 await expect(mastery.getByLabel("Mastery MVP")).toHaveCount(1);
 await expect(mastery).toContainText("Floor 15");await expect(mastery).toContainText("Move · Bite");await expect(mastery).not.toContainText(/expedition|Elite win|Champion win|Act I/);
 for(const size of [{width:393,height:852},{width:320,height:568}]) {
  await page.setViewportSize(size);
  const hero=receipt.locator(".pyramid-final-hero");
  await hero.scrollIntoViewIfNeeded();
  expect(await hero.locator(".pyramid-final-upper").evaluate(e=>getComputedStyle(e).textAlign)).toBe("center");
  await expect(hero.locator(".pyramid-final-depth strong")).toHaveText("15/30");
  const typography=await hero.locator(".pyramid-final-depth strong").evaluate(e=>({count:getComputedStyle(e).fontSize,total:getComputedStyle(e.firstElementChild).fontSize,countColor:getComputedStyle(e).color,totalColor:getComputedStyle(e.firstElementChild).color,label:parseFloat(getComputedStyle(e.nextElementSibling).fontSize)}));
  expect(typography.count).toBe(typography.total);expect(typography.countColor).not.toBe(typography.totalColor);expect(typography.label).toBeGreaterThanOrEqual(14);
  const depth=hero.locator(".pyramid-final-depth");expect(await depth.evaluate(e=>{const a=e.getBoundingClientRect(),b=e.firstElementChild.getBoundingClientRect();return Math.abs((a.left+a.right-b.left-b.right)/2)})).toBeLessThan(2);
  const acts=hero.locator(".pyramid-journey-tier");await expect(acts).toHaveCount(3);
  expect(await acts.evaluateAll(els=>els.map(e=>[e.dataset.act,e.querySelectorAll("i.done").length]))).toEqual([["1",10],["2",5],["3",0]]);
  expect(await acts.evaluateAll(els=>els.every((el,i)=>!i||(el.getBoundingClientRect().left>els[i-1].getBoundingClientRect().right-1&&Math.abs(el.getBoundingClientRect().top-els[i-1].getBoundingClientRect().top)<1)))).toBe(true);
  expect(await lost.evaluate(e=>{const label=e.querySelector("small").getBoundingClientRect(),value=e.querySelector("strong").getBoundingClientRect();return Math.abs((label.left+label.right-value.left-value.right)/2)})).toBeLessThan(2);
  await page.screenshot({path:"../qa/final-defeat-receipt-"+size.width+".png",scale:"css",animations:"disabled"});
  await mastery.evaluate(e=>e.scrollIntoView({block:"center"}));await page.waitForTimeout(150);await page.screenshot({path:"../qa/final-defeat-settlement-"+size.width+".png",scale:"css",animations:"disabled"});
  expect(await receipt.evaluate(e=>e.scrollWidth<=e.clientWidth+1)).toBe(true);
 }
 await receipt.getByRole("button",{name:"Return to Frontier"}).click();await expect(page.getByRole("region",{name:"Battle Pyramid",exact:true})).toBeVisible();
 }finally{for(const fn of cleanup.reverse())await fn();}
});
