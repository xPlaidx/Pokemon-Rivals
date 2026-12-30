import {auditPyramidSpacing} from "./support/pyramid-spacing-audit.js";
import {hubOf,clickPyramidHubAction} from "./support/pyramid-hub.js";
import {test,expect} from "@playwright/test";
import {Battle} from "@pkmn/sim";
import {battleRoomFixture} from "../server/test-support/battle-room-fixture.js";
import {useBasePP} from "../shared/battle.js";
import {startPyramid,pyramidBattleSetup,pyramidAction,applyPyramidConditions,settlePyramidBattle} from "../shared/battle-pyramid.js";
const now=Date.UTC(2026,11,12,16);
const originalShot=(page,label)=>process.env.PYRAMID_QA&&page.screenshot({path:`${process.env.PYRAMID_QA}/${label}.png`,scale:"css",animations:"disabled"});
const shot=async(page,key)=>{await auditPyramidSpacing(page,key);return originalShot(page,key);};
const action=(p,r,action,extra={})=>pyramidAction(p,{id:r.id,revision:r.revision,action,...extra},now);
function win(p,r,kind){
 const node=r.nodes.find(n=>n.kind===kind),selected=pyramidBattleSetup(p,r,node.id,undefined,now);
 const b=new Battle({formatid:"gen4customgame",seed:[2,3,4,5]});b.setPlayer("p1",{name:p.name,team:selected.playerTeam});b.setPlayer("p2",{name:"Pyramid CPU",team:selected.opponentTeam});useBasePP(b);applyPyramidConditions(b,r);
 for(const m of b.p2.pokemon){m.hp=0;m.fainted=true;}b.win("p1");settlePyramidBattle(p,{battle:b},now);b.destroy();
}
const chooseBoon=(p,r)=>{if(r.phase==="boon")action(p,r,"boon",{boonId:r.boonOffers[0].id});};
function clear(p,r){chooseBoon(p,r);win(p,r,"trainer");action(p,r,"descend");pyramidBattleSetup(p,r,r.nodes.find(n=>["supply","event","recovery"].includes(n.kind)).id,undefined,now);action(p,r,"descend");win(p,r,r.floor%10===0?"champion":"guardian");action(p,r,"descend");}
async function init(page,f,p){
 await page.clock.setFixedTime(new Date(now));await page.emulateMedia({colorScheme:"dark",reducedMotion:"reduce"});await page.setViewportSize({width:393,height:852});
 await page.route("**/api/**",async route=>{const req=route.request(),url=new URL(req.url()),r=await f.call(url.pathname.slice(5)+url.search,req.method()==="GET"?undefined:req.postDataJSON(),undefined,req.headers().authorization?.replace(/^Bearer /,""));if(r.data?.seasonView)r.data.seasonView.announcement=null;return route.fulfill(r.status===204?{status:204}:{status:r.status,json:r.data});});
 await page.addInitScript(({token,id})=>{Object.assign(localStorage,{"rivals.token":token,"rivals.token.server":"","rivals.palette":"rivals","rivals.appearance":"dark","rivals.whats-changed.v1":"999.9.9","rivals.refreshed-motion.v1":"0","rivals.game-preferences.v1":JSON.stringify({battleSpeed:3,textSpeed:"instant",muteByDefault:true}),"rivals.tipsSeen.v1":JSON.stringify(["pokemon","research","journal","quests","friends","battle","oak-lab"])});localStorage.setItem("rivals.welcome.v1:"+id,"1");},{token:f.tokens[0],id:p.trainerId||p.name});
 await page.addLocatorHandler(page.getByRole("button",{name:"Got it",exact:true}),b=>b.click());await page.addLocatorHandler(page.getByRole("dialog").filter({has:page.getByRole("heading",{name:/Champion of Hoenn|Champion of Sinnoh|Grand Champion|Season/})}).getByRole("button",{name:"Continue",exact:true}),b=>b.click(),{noWaitAfter:true});
 await page.goto("/",{waitUntil:"domcontentloaded"});await page.getByRole("navigation",{name:"Main navigation"}).getByRole("button",{name:/^Battles/}).click();await page.getByRole("button",{name:"Explore the Frontier"}).click();await page.getByRole("region",{name:"Battle Pyramid",exact:true}).getByRole("button").click();await clickPyramidHubAction(page);
}
function fixtureSeed(mode){return (p,i)=>{
 if(i!==0)return;
 p.regionChampions=["kanto","johto","hoenn","sinnoh"];p.regionsOpen=["johto","hoenn","sinnoh"];p.trainerBattles={trainers:{},rival:{done:["champion","champion-johto","champion-hoenn","champion-sinnoh"]}};p.tower={bp:0,best:0,symbols:{silver:true},run:null};p.money=950000;p.tickets=7;
 Object.assign(p.party[0],{species:"Machamp",nature:"Adamant",abilitySlot:0,level:70,moveIds:["earthquake"],heldItem:"leftovers",ivs:{hp:31,atk:31,def:31,spa:31,spd:31,spe:31}});
 Object.assign(p.party[1],{species:"Garchomp",nature:"Adamant",abilitySlot:0,level:70,moveIds:["earthquake"],heldItem:"leftovers"});Object.assign(p.party[2],{species:"Rotom",nature:"Timid",abilitySlot:0,level:70,moveIds:["thunderbolt"],heldItem:"leftovers"});
 const r=startPyramid(p,{ids:p.party.slice(0,3).map(m=>m.id)},mode==="relicShop"?5:13,now);if(mode==="relicShop")action(p,r,"boon",{boonId:r.boonOffers.find(b=>!["merchant","prospector"].includes(b.id)).id});
 const depth=typeof mode==="number"?mode:mode==="champion"?10:mode==="reward"?10:mode==="relicShop"?3:2;
 for(let j=1;j<depth;j++)clear(p,r);
 if(typeof mode==="number")return;
 chooseBoon(p,r);win(p,r,"trainer");action(p,r,"descend");
 if(mode==="shop"||mode==="relicShop"){expect(r.nodes.some(n=>n.kind==="supply")).toBe(true);return;}
 pyramidBattleSetup(p,r,r.nodes.find(n=>["supply","event","recovery"].includes(n.kind)).id,undefined,now);action(p,r,"descend");
 if(mode==="reward")win(p,r,"champion");
};}
for(const [floor,act] of [[1,1],[11,2],[21,3]])test(`Act ${act} real API distinct three boons, compact ten-floor track and persistence`,async({page})=>{
 test.setTimeout(90000);const cleanup=[];
 try{const f=await battleRoomFixture(fn=>cleanup.push(fn),{seedPlayer:fixtureSeed(floor)}),p=await f.ok("me",undefined,0),before=p.tower.pyramid.run;
 expect(before.floor).toBe(floor);expect(before.act).toBe(act);expect(before.boonOffers).toHaveLength(3);await init(page,f,p);
 const hero=page.getByRole("region",{name:"Floor "+floor+" of 30"});await expect(hero).toBeVisible();await expect(hero.locator(".pyramid-floor-track i")).toHaveCount(10);await expect(hero.locator(".pyramid-floor-track i").first()).toHaveText(String(floor));await expect(hero.locator(".pyramid-floor-track i").last()).toHaveText(String(floor+9));
 const boon=page.getByRole("region",{name:"Choose your boon"});await expect(boon.locator(".pyramid-boon-choice")).toHaveCount(3);await expect(boon.getByRole("button",{name:"Select one boon"})).toBeDisabled();await expect(page.locator(".pyramid-continue")).toHaveCount(0);
 await shot(page,"act-"+act+"-boons");
 await boon.locator(".pyramid-boon-choice").first().click();await boon.getByRole("button",{name:/^Choose /}).click();await expect(page.getByRole("region",{name:"Choose your next room"})).toBeVisible();
 const after=(await f.ok("me",undefined,0)).tower.pyramid.run;expect(after.boons).toHaveLength(act);expect(after.boons.at(-1).id).toBe(before.boonOffers[0].id);expect(after.boonOffers).toHaveLength(0);
 await page.getByLabel("Expedition details").locator("summary").first().click();await page.locator(".pyramid-active-boons summary").click();await expect(page.locator(".pyramid-active-boons")).toContainText(after.boons.at(-1).label);await shot(page,"act-"+act+"-active");
 }finally{for(const fn of cleanup.reverse())await fn();}
});
test("Champion node starts existing cinematic and real cartridge battle",async({page})=>{
 const cleanup=[];test.setTimeout(90000);
 try{const f=await battleRoomFixture(fn=>cleanup.push(fn),{seedPlayer:fixtureSeed("champion")}),p=await f.ok("me",undefined,0);await init(page,f,p);
 const route=page.getByRole("region",{name:"Choose your next room"});await expect(route).toContainText("Act I Champion");await shot(page,"champion-route");
 await route.getByRole("button",{name:/Act I Champion/}).click();const intro=page.locator(".battle-intro-presentation[data-intro=champion]");await expect(intro).toBeVisible({timeout:15000});await shot(page,"champion-intro");
 await expect(page.locator(".battle-controls .battle-move").first()).toBeEnabled({timeout:30000});await shot(page,"champion-battle");
 const b=await f.ok("battle",undefined,0);expect(b.trainer.pyramidChampion).toBe(true);expect(b.tower.battle).toBe(10);expect(b.tower.champion).toBe(true);
 }finally{for(const fn of cleanup.reverse())await fn();}
});
test("Champion reward Continue sits directly below Floor card, confirms skipped rewards and enters next Act",async({page})=>{
 const cleanup=[];test.setTimeout(90000);
 try{const f=await battleRoomFixture(fn=>cleanup.push(fn),{seedPlayer:fixtureSeed("reward")}),p=await f.ok("me",undefined,0);expect(p.tower.pyramid.run.champions).toEqual([1]);await init(page,f,p);
 const hero=page.getByRole("region",{name:"Floor 10 of 30"}),progress=page.getByRole("region",{name:"Expedition progression"});
 await expect(progress.getByRole("button",{name:"Continue to Act II"})).toBeVisible();
 const [h,a]=await Promise.all([hero.boundingBox(),progress.boundingBox()]);expect(a.y-(h.y+h.height)).toBeGreaterThanOrEqual(0);expect(a.y-(h.y+h.height)).toBeLessThan(22);expect(a.y+a.height).toBeLessThan(680);
 await shot(page,"champion-reward-continue");
 const relicOffer=page.getByRole("region",{name:"Choose a Pyramid Relic"});await expect(relicOffer.locator(".pyramid-relic-choice")).toHaveCount(2);
 await relicOffer.scrollIntoViewIfNeeded();await shot(page,"relic-choice");
 const firstName=p.tower.pyramid.run.reward.relicOffers[0].label;
 await relicOffer.locator(".pyramid-relic-choice").first().click();await relicOffer.getByRole("button",{name:"Take "+firstName}).click();
 await page.getByLabel("Expedition details").locator("summary").first().click();const strip=page.getByRole("region",{name:"Active Pyramid Relics"});await expect(strip).toBeVisible();await page.removeLocatorHandler(page.getByRole("button",{name:"Got it",exact:true}));await strip.getByRole("button",{name:"Inspect "+firstName}).click();const relicDialog=page.getByRole("dialog",{name:firstName});await expect(relicDialog).toContainText(p.tower.pyramid.run.reward.relicOffers[0].description);await shot(page,"relic-inspect");await relicDialog.getByRole("button",{name:"Got it"}).click();await shot(page,"relic-active");
 await progress.getByRole("button",{name:"Continue to Act II"}).click();
 if(await page.getByRole("dialog",{name:"Continue without rewards?"}).isVisible()){await shot(page,"skip-confirmation");await page.getByRole("button",{name:"Stay here"}).click();await expect(progress).toBeVisible();await progress.getByRole("button",{name:"Continue to Act II"}).click();await page.getByRole("button",{name:"Continue anyway"}).click();}
 await expect(page.getByRole("region",{name:"Choose your boon"})).toBeVisible();const r=(await f.ok("me",undefined,0)).tower.pyramid.run;expect(r.floor).toBe(11);expect(r.act).toBe(2);expect(r.champions).toEqual([1]);expect(r.relics.some(x=>x.label===firstName)).toBe(true);await expect(page.getByRole("button",{name:"Extract",exact:true})).toBeVisible();
 }finally{for(const fn of cleanup.reverse())await fn();}
});
test("Shop Continue visible immediately beneath Floor card and stays reachable while scrolling",async({page})=>{
 const cleanup=[];test.setTimeout(90000);
 try{const f=await battleRoomFixture(fn=>cleanup.push(fn),{seedPlayer:fixtureSeed("shop")}),p=await f.ok("me",undefined,0);await init(page,f,p);
 await page.getByRole("region",{name:"Choose your next room"}).getByRole("button",{name:/Supply Shop/}).click();
 const hero=page.getByRole("region",{name:"Floor 2 of 30"}),progress=page.getByRole("region",{name:"Expedition progression"});
 await expect(progress.getByRole("button",{name:"Continue to Room 3"})).toBeInViewport();
 const [h,a]=await Promise.all([hero.boundingBox(),progress.boundingBox()]);expect(a.y-(h.y+h.height)).toBeLessThan(22);await shot(page,"shop-continue");
 await page.getByRole("region",{name:"Supply Shop",exact:true}).getByRole("button").last().scrollIntoViewIfNeeded();await expect(progress.getByRole("button",{name:"Continue to Room 3"})).toBeInViewport();
 }finally{for(const fn of cleanup.reverse())await fn();}
});

test("Rare shop Relic is a one-time run purchase with no quantity picker or bag mutation",async({page})=>{
 const cleanup=[];test.setTimeout(90000);
 try{const f=await battleRoomFixture(fn=>cleanup.push(fn),{seedPlayer:fixtureSeed("relicShop")}),p=await f.ok("me",undefined,0);await init(page,f,p);
 const route=page.getByRole("region",{name:"Choose your next room"});await route.getByRole("button",{name:/Supply Shop/}).click();
 const read=async()=>(await f.ok("me",undefined,0)).tower.pyramid.run,run=await read(),offer=run.reward.shop.items.find(x=>x.kind==="relic");expect(offer.id).toBe("relic-oakJournal");expect(offer.stock).toBe(1);
 const shop=page.getByRole("region",{name:"Supply Shop",exact:true});await shop.getByRole("button",{name:"Select "+offer.label}).click();const details=shop.getByRole("region",{name:"Buy "+offer.label});await expect(details).toContainText(offer.description);await expect(details.locator(".quantity-stepper")).toHaveCount(0);
 await shot(page,"relic-shop");await details.getByRole("button",{name:/Buy 1 /}).click();await expect.poll(async()=>(await read()).money).toBe(run.money-offer.price);const after=await read();expect(after.relics.some(r=>r.id===offer.id&&r.source==="shop")).toBe(true);expect(after.supplies).toEqual(run.supplies);await expect(details.getByRole("button",{name:/Buy 1 /})).toBeDisabled();await page.getByLabel("Expedition details").locator("summary").first().click();await expect(page.getByRole("region",{name:"Active Pyramid Relics"})).toContainText(offer.label);
 const final=await f.ok("me",undefined,0);expect(final.money).toBe(p.money);expect(final.items).toEqual(p.items);await shot(page,"relic-shop-purchased");
 }finally{for(const fn of cleanup.reverse())await fn();}
});
