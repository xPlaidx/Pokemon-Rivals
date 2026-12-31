import {auditPyramidSpacing} from "./support/pyramid-spacing-audit.js";
import {hubOf,clickPyramidHubAction} from "./support/pyramid-hub.js";
import {test,expect} from "@playwright/test";
import {Battle} from "@pkmn/sim";
import {gameDay} from "../shared/reset-clock.js";
import {useBasePP} from "../shared/battle.js";
import {battleRoomFixture} from "../server/test-support/battle-room-fixture.js";
import {startPyramid,pyramidAction,pyramidBattleSetup,pyramidNextFloorNodes,settlePyramidBattle,applyPyramidConditions,PYRAMID_START_SUPPLIES,PYRAMID_RELICS} from "../shared/battle-pyramid.js";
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
async function ui(page,f,{fixedTime=new Date("2026-12-12T16:00:00Z"),transform,movingClock=false}={}){
 const profile=await f.ok("me",undefined,0);if(movingClock)await page.addInitScript(time=>{const NativeDate=Date,offset=time-NativeDate.now();class MovingDate extends NativeDate{constructor(...args){super(...(args.length?args:[NativeDate.now()+offset]));}static now(){return NativeDate.now()+offset;}}window.Date=MovingDate;},fixedTime.valueOf());else await page.clock.setFixedTime(fixedTime);await page.emulateMedia({colorScheme:"dark",reducedMotion:"reduce"});
 await page.route("**/api/**",async route=>{const req=route.request(),u=new URL(req.url());const r=await f.call(u.pathname.slice(5)+u.search,req.method()==="GET"?undefined:req.postDataJSON(),undefined,req.headers().authorization?.replace(/^Bearer /,""));if(r.data?.seasonView)r.data.seasonView.announcement=null;if(u.pathname==="/api/frontier/seasons/status"&&r.data)r.data.announcement=null;if(transform)transform(u,r);return route.fulfill(r.status===204?{status:204}:{status:r.status,json:r.data});});
 await page.addInitScript(({token,id})=>{Object.assign(localStorage,{"rivals.token":token,"rivals.token.server":"","rivals.palette":"rivals","rivals.appearance":"dark","rivals.whats-changed.v1":"999.9.9","rivals.refreshed-motion.v1":"0","rivals.game-preferences.v1":JSON.stringify({battleSpeed:3,textSpeed:"instant",muteByDefault:true,visualStyle:"gen3"}),"rivals.tipsSeen.v1":JSON.stringify(["pokemon","research","journal","quests","friends","battle","battle-shortcut","oak-lab","trainers","idle"])});localStorage.setItem("rivals.welcome.v1:"+id,"1");},{token:f.tokens[0],id:profile.trainerId||profile.name});
 await page.addLocatorHandler(page.getByRole("dialog",{name:"Delibird Special Delivery"}).getByRole("button",{name:"Later",exact:true}),b=>b.click(),{noWaitAfter:true});
 await page.addLocatorHandler(page.getByRole("button",{name:"Got it",exact:true}),b=>b.click());
 await page.addLocatorHandler(page.getByRole("dialog").filter({has:page.getByRole("heading",{name:/Champion of Hoenn|Champion of Sinnoh|Grand Champion|Season/})}).getByRole("button",{name:"Continue",exact:true}),b=>b.click(),{noWaitAfter:true});
 await page.goto("/",{waitUntil:"domcontentloaded"});await openPyramid(page);
 return profile;
}
async function openPyramid(page){await page.getByRole("navigation",{name:"Main navigation"}).getByRole("button",{name:/^Battles/}).click();await page.getByRole("button",{name:"Explore the Frontier"}).click();await page.getByRole("region",{name:"Battle Pyramid",exact:true}).getByRole("button").click();await clickPyramidHubAction(page);}

const runOf=f=>f.ok("me",undefined,0).then(p=>p.tower.pyramid.run);
const safe=n=>["supply","recovery","event","daycare"].includes(n.kind);
function stageCleared(p){
 for(let i=1;i<=100;i++){
  const trial=structuredClone(p);seed(trial);
  const r=startPyramid(trial,{collectionSpecies:["Charmander","Squirtle","Bulbasaur"],rewardDraft:1,expeditionVersion:1},i,Date.now());
  const a=(action,extra={})=>pyramidAction(trial,{id:r.id,revision:r.revision,expeditionVersion:1,action,...extra});
  a("boon",{boonId:r.boonOffers[0].id});r.supplies.ball=0;
  win(trial,r,r.nodes.some(n=>n.kind==="trainer")?"trainer":"wild");
  const nodes=pyramidNextFloorNodes(r);
  if(!nodes.some(safe)||!nodes.some(n=>!safe(n)))continue;
  a("skipDraft");Object.assign(p,trial);return;
 }
 throw Error("No seeded next-floor paths");
}
for(const repeat of [false,true])test("expedition hero rank above run money; no cleared label "+(repeat?"repeat":"ranked"),async({page})=>{
 const cleanup=[];try{
 const f=await battleRoomFixture(fn=>cleanup.push(fn),{seedPlayer(p,i){if(i===0){stageCleared(p);const r=p.tower.pyramid.run;r.rewardEligible=!repeat;r.money=218;r.ascensionVersion=1;r.ascension=0;}}});
 await ui(page,f);
 const hero=page.locator(".pyramid-hero"),rank=hero.locator(".pyramid-ascension-run-pill"),money=hero.locator(".pyramid-run-wallet");
 await expect(rank).toContainText("Ascension 0");await expect(money).toContainText("218");await expect(hero.getByText("Cleared",{exact:true})).toHaveCount(0);
 await expect(hero.locator(".pyramid-secured-bp")).toHaveCount(0);
 const strip=page.locator(".pyramid-hero + .pyramid-reward-strip");
 await expect(strip).toHaveCount(repeat?0:1);
 if(!repeat){await expect(strip.locator(".pyramid-secured-bp")).toContainText("0 BP");await expect(strip.locator("small")).toHaveText(["Earned","At risk","Secured","Next checkpoint"]);}
 await expect(hero.locator(".pyramid-hero-foot")).toHaveCount(0);
 for(const size of [{width:393,height:852},{width:320,height:568},{width:852,height:393}]){
 await page.setViewportSize(size);await hero.scrollIntoViewIfNeeded();
 const g=await hero.evaluate(e=>{const rect=q=>e.querySelector(q).getBoundingClientRect(),r=rect(".pyramid-ascension-run-pill"),m=rect(".pyramid-run-wallet"),floor=rect(".pyramid-hero-floor"),h=e.getBoundingClientRect();return{gap:m.top-r.bottom,right:Math.abs(m.right-r.right),width:Math.abs(m.width-r.width),leftGap:r.left-floor.right,moneyEdge:m.right<=h.right,overflow:e.scrollWidth>e.clientWidth+1};});
 expect(g.gap).toBeGreaterThanOrEqual(3);expect(g.right).toBeLessThan(1);expect(g.width).toBeLessThan(.25);expect(g.leftGap).toBeGreaterThanOrEqual(0);expect(g.moneyEdge).toBe(true);expect(g.overflow).toBe(false);
 if(!repeat){const bp=await strip.evaluate(e=>({widths:[...e.children].map(c=>c.getBoundingClientRect().width),overflow:e.scrollWidth>e.clientWidth+1||[...e.children].some(c=>c.scrollWidth>c.clientWidth+1)}));expect(Math.max(...bp.widths)-Math.min(...bp.widths)).toBeLessThan(.25);expect(bp.overflow).toBe(false);}
 await photo(page,"pyramid-hero-"+(repeat?"repeat":"ranked")+"-"+size.width);
 }
 }finally{await page.unrouteAll({behavior:"wait"});await page.close();for(const fn of cleanup.reverse())await fn();}
});
for(const openCombat of [false,true])test("cleared floor map one ascent to "+(openCombat?"battle":"safe room"),async({page})=>{
 const cleanup=[];try{
 const f=await battleRoomFixture(fn=>cleanup.push(fn),{seedPlayer(p,i){if(i===0)stageCleared(p);}});
 const p=await ui(page,f);await page.setViewportSize({width:393,height:852});
 const r=p.tower.pyramid.run,choices=pyramidNextFloorNodes(r),target=choices.find(n=>safe(n)!==openCombat);
 const map=page.getByRole("region",{name:"Choose your next room"});await expect(map).toHaveAttribute("data-advance-mode","true");
 await expect(map.getByRole("heading",{name:"Choose next floor"})).toBeVisible();
 const strip=page.locator(".pyramid-hero + .pyramid-reward-strip");
 await expect(strip.locator("small")).toHaveText(["Earned","At risk","Secured","Next checkpoint"]);
 await expect(strip).toContainText("+2 BP");await expect(page.locator(".pyramid-reward-strip .pyramid-secured-bp")).toContainText("0 BP");
 await expect(page.locator(".pyramid-hero-foot")).toHaveCount(0);
 await expect(map.locator('[data-node-id="'+r.selected.id+'"]')).toHaveAttribute("data-status","completed");
 expect(await map.locator("button.pyramid-graph-node").evaluateAll(a=>a.map(e=>e.dataset.nodeId).sort())).toEqual(choices.map(n=>n.id).sort());
 await map.locator('[data-node-id="'+target.id+'"]').click();await expect(map.locator('[data-node-id="'+target.id+'"]')).toHaveAttribute("aria-pressed","true");
 await expect(map.locator(".pyramid-path-selected")).toContainText(target.label);
 await expect(map).not.toContainText(/In bag:|potions|revives/i);
 if(target.kind==="wild")await expect(map.locator(".pyr-intel")).toContainText("No Poké Balls");
 else await expect(map.locator(".pyr-intel")).toHaveCount(0);
 await expect(map.getByRole("button",{name:"Ascend to Floor 2",exact:true})).toBeEnabled();
 expect((await runOf(f)).revision).toBe(r.revision);
 await map.getByRole("button",{name:"Full Act map"}).click();await expect(page.getByRole("dialog",{name:"Act I map"})).toBeVisible();await page.getByRole("button",{name:"Done",exact:true}).click();
 const action=map.getByRole("button",{name:"Ascend to Floor 2",exact:true});
 await action.scrollIntoViewIfNeeded();await photo(page,"next-floor-map-"+(openCombat?"combat":"safe"));
 for(const size of [{width:320,height:568},{width:852,height:393}]){
  await page.setViewportSize(size);await action.scrollIntoViewIfNeeded();
  expect(await map.evaluate(el=>el.scrollWidth<=el.clientWidth+1)).toBe(true);
  await photo(page,"next-floor-map-"+size.width+"-"+(openCombat?"combat":"safe"));
 }
 await page.setViewportSize({width:393,height:852});
 const writes=[];page.on("request",req=>{if(req.url().includes("/api/pyramid/action")&&req.method()==="POST")writes.push(req.postDataJSON());});
 await action.click();
 if(openCombat)await expect.poll(async()=>(await runOf(f)).phase).toBe("battle");
 else await expect.poll(async()=>(await runOf(f)).floor).toBe(2);
 const after=await runOf(f);
 expect(after.selected.id).toBe(target.id);expect(after.map.visited).toEqual([...r.map.visited,target.id]);expect(after.floor).toBe(2);expect(writes.map(x=>x.action)).toEqual(["ascend"]);
 if(!openCombat){expect(after.phase).toBe("reward");await expect(page.getByRole("region",{name:"Floor rewards",exact:true})).toBeVisible();}
 }finally{await page.unrouteAll({behavior:"wait"});await page.close();for(const fn of cleanup.reverse())await fn();}
});
test("new app with old backend capability still uses ordinary ascent then route",async({page})=>{
 const cleanup=[];try{
 const f=await battleRoomFixture(fn=>cleanup.push(fn),{seedPlayer(p,i){if(i===0)stageCleared(p);}});
 await ui(page,f,{transform:(_u,r)=>{if(r.data?.pyramidNextFloorVersion)delete r.data.pyramidNextFloorVersion;if(r.data?.player?.pyramidNextFloorVersion)delete r.data.player.pyramidNextFloorVersion;}});
 await expect(page.getByRole("region",{name:"Choose your next room"})).toHaveCount(0);
 await page.getByRole("button",{name:"Ascend to Floor 2",exact:true}).click();
 await expect(page.getByRole("region",{name:"Choose your next room"})).toBeVisible();
 expect((await runOf(f)).phase).toBe("route");
 }finally{await page.unrouteAll({behavior:"wait"});await page.close();for(const fn of cleanup.reverse())await fn();}
});


for(const hasRelic of [false,true])test("current relic header access "+(hasRelic?"lists exact acquired effects":"shows empty state"),async({page})=>{
 const cleanup=[];try{
 const f=await battleRoomFixture(fn=>cleanup.push(fn),{seedPlayer(p,i){if(i!==0)return;stageCleared(p);const r=p.tower.pyramid.run;if(hasRelic){r.relics=[...PYRAMID_RELICS.slice(0,3).map((v,i)=>({...v,rarity:i===0?"common":i===1?"uncommon":"rare",floor:i+1,source:"elite"}))];}}});
 const p=await ui(page,f),run=p.tower.pyramid.run;
 const button=page.getByRole("button",{name:"Current relics · "+run.relics.length,exact:true});
 await expect(button).toBeVisible();await button.click();const dialog=page.getByRole("dialog",{name:"Current Pyramid relics"});await expect(dialog).toBeVisible();
 if(hasRelic){for(const r of run.relics){await expect(dialog).toContainText(r.label);await expect(dialog).toContainText(r.description);}}else await expect(dialog).toContainText("No relics acquired yet.");
 for(const [width,height] of [[393,852],[320,568],[852,393]]){
  await page.setViewportSize({width,height});
  expect(await dialog.evaluate(el=>el.scrollWidth<=el.clientWidth+1)).toBe(true);
  expect(await page.locator(".pyramid-page-heading").evaluate(el=>el.scrollWidth<=el.clientWidth+1&&Array.from(el.children).every(c=>c.getBoundingClientRect().right<=el.getBoundingClientRect().right+1&&c.scrollWidth<=c.clientWidth+1))).toBe(true);
  if(width===393)await photo(page,hasRelic?"current-relics-open":"current-relics-empty");
 }
 await dialog.getByRole("button",{name:"Done",exact:true}).click();await expect(dialog).toHaveCount(0);await expect(button).toBeFocused();
 expect((await runOf(f)).revision).toBe(run.revision);
 }finally{await page.unrouteAll({behavior:"wait"});await page.close();for(const fn of cleanup.reverse())await fn();}
});
