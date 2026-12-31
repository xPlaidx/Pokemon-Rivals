import {auditPyramidSpacing} from "./support/pyramid-spacing-audit.js";
import {hubOf,clickPyramidHubAction} from "./support/pyramid-hub.js";
import {catalog} from "../shared/game-data.js";
import {test,expect} from "@playwright/test";
import {Battle} from "@pkmn/sim";
import {gameDay} from "../shared/reset-clock.js";
import {useBasePP} from "../shared/battle.js";
import {battleRoomFixture} from "../server/test-support/battle-room-fixture.js";
import {startPyramid,pyramidAction,pyramidBattleSetup,settlePyramidBattle,applyPyramidConditions,PYRAMID_START_SUPPLIES,PYRAMID_RELICS} from "../shared/battle-pyramid.js";
const originalPhoto=async(page,key)=>{await page.waitForTimeout(250);return process.env.PYRAMID_QA&&page.screenshot({path:process.env.PYRAMID_QA+"/"+key+".png",scale:"css",animations:"disabled"});};
const photo=async(page,key)=>{await auditPyramidSpacing(page,key);return originalPhoto(page,key);};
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
async function ui(page,f,{fixedTime=new Date("2026-12-12T16:00:00Z"),transform,movingClock=false,modernMap=false}={}){
 const profile=await f.ok("me",undefined,0);if(movingClock)await page.addInitScript(time=>{const NativeDate=Date,offset=time-NativeDate.now();class MovingDate extends NativeDate{constructor(...args){super(...(args.length?args:[NativeDate.now()+offset]));}static now(){return NativeDate.now()+offset;}}window.Date=MovingDate;},fixedTime.valueOf());else await page.clock.setFixedTime(fixedTime);await page.emulateMedia({colorScheme:"dark",reducedMotion:"reduce"});
 await page.route("**/api/**",async route=>{const req=route.request(),u=new URL(req.url());const r=await f.call(u.pathname.slice(5)+u.search,req.method()==="GET"?undefined:req.postDataJSON(),undefined,req.headers().authorization?.replace(/^Bearer /,""));if(r.data?.seasonView)r.data.seasonView.announcement=null;if(!modernMap){if(r.data?.pyramidNextFloorVersion)delete r.data.pyramidNextFloorVersion;if(r.data?.player?.pyramidNextFloorVersion)delete r.data.player.pyramidNextFloorVersion;}if(u.pathname==="/api/frontier/seasons/status"&&r.data)r.data.announcement=null;if(transform)transform(u,r);return route.fulfill(r.status===204?{status:204}:{status:r.status,json:r.data});});
 await page.addInitScript(({token,id})=>{Object.assign(localStorage,{"rivals.token":token,"rivals.token.server":"","rivals.palette":"rivals","rivals.appearance":"dark","rivals.whats-changed.v1":"999.9.9","rivals.refreshed-motion.v1":"0","rivals.game-preferences.v1":JSON.stringify({battleSpeed:3,textSpeed:"instant",muteByDefault:true,visualStyle:"gen3"}),"rivals.tipsSeen.v1":JSON.stringify(["pokemon","research","journal","quests","friends","battle","battle-shortcut","oak-lab","trainers","idle"])});localStorage.setItem("rivals.welcome.v1:"+id,"1");},{token:f.tokens[0],id:profile.trainerId||profile.name});
 await page.addLocatorHandler(page.getByRole("button",{name:"Got it",exact:true}),b=>b.click());
 await page.addLocatorHandler(page.getByRole("dialog").filter({has:page.getByRole("heading",{name:/Champion of Hoenn|Champion of Sinnoh|Grand Champion|Season/})}).getByRole("button",{name:"Continue",exact:true}),b=>b.click(),{noWaitAfter:true});
 await page.goto("/",{waitUntil:"domcontentloaded"});await openPyramid(page);
 return profile;
}
async function openPyramid(page){await page.getByRole("navigation",{name:"Main navigation"}).getByRole("button",{name:/^Battles/}).click();await page.getByRole("button",{name:"Explore the Frontier"}).click();await page.getByRole("region",{name:"Battle Pyramid",exact:true}).getByRole("button").click();await clickPyramidHubAction(page);}

function setup(p,seedId,floor,kind){
 seed(p);p.tower.pyramid={best:30,relicQualifiedClimbs:3,symbols:{}};
 const r=startPyramid(p,{collectionSpecies:["Charmander","Squirtle","Bulbasaur"],rewardDraft:1,expeditionVersion:1,lootVersion:1},seedId,Date.now());
 const apply=(action,extra={})=>act(p,r,action,{expeditionVersion:1,...extra});
 apply("boon",{boonId:r.boonOffers[0].id});r.boons=[];r.floor=floor;r.act=Math.ceil(floor/10);r.actFloor=(floor-1)%10+1;r.money=10000;
 const n={id:floor+"-1-lane-0",kind,floor,room:1,column:0,nextIds:[]};r.nodes=[n];r.map.current=[n.id];return {r,n,apply};
}
const read=f=>f.ok("me",undefined,0).then(p=>p.tower.pyramid.run);
test("Actual new Supply Shop: premium stock, exact effect, held item stash purchase and paid services",async({page})=>{
 const cleanup=[];try{
 const f=await battleRoomFixture(fn=>cleanup.push(fn),{seedPlayer(p,i){if(i!==0)return;for(let id=1;id<80;id++){const {r,n}=setup(p,id,23,"supply");pyramidBattleSetup(p,r,n.id);const rows=r.reward.shop.items;if(rows.some(x=>x.kind==="held")&&rows.some(x=>x.id==="ultraBall")&&rows.some(x=>x.kind==="training")&&rows.some(x=>x.kind==="tutor")&&rows.some(x=>["hyperpotion","maxpotion","superpotion"].includes(x.id)))return;p.tower.pyramid.run=null;}throw Error("failed to seed shop");}});
 const profile=await ui(page,f,{modernMap:true}),r=profile.tower.pyramid.run,shop=page.getByRole("region",{name:"Supply Shop",exact:true});await expect(shop).toBeVisible();
 const premium=r.reward.shop.items.find(x=>["hyperpotion","maxpotion","superpotion"].includes(x.id)),held=r.reward.shop.items.find(x=>x.kind==="held");
 await shop.getByRole("button",{name:"Select "+premium.label}).click();await expect(shop.getByRole("region",{name:"Buy "+premium.label})).toContainText(/Restores|Fully restores/);
 
 await shop.getByRole("button",{name:"Select "+held.label}).click();const panel=shop.getByRole("region",{name:"Buy "+held.label});
 await expect(panel).toContainText("held-item stash");const buy=panel.getByRole("button",{name:/^Buy 1/});await expect(buy).toBeEnabled();await panel.scrollIntoViewIfNeeded();await originalPhoto(page,"premium-held-shop");
 expect(await panel.evaluate(el=>el.scrollWidth<=el.clientWidth+1)).toBe(true);
 await buy.click();await expect.poll(async()=>(await read(f)).heldStash?.[held.id]).toBe(1);expect((await read(f)).money).toBe(r.money-held.price);
 await shop.getByRole("button",{name:"Select Ultra Ball"}).click();await shop.getByRole("region",{name:"Buy Ultra Ball"}).scrollIntoViewIfNeeded();await originalPhoto(page,"premium-ball-shop");
 const train=r.reward.shop.items.find(x=>x.kind==="training"),tutor=r.reward.shop.items.find(x=>x.kind==="tutor");
 await shop.getByRole("button",{name:"Select "+train.label}).click();const trainPanel=shop.getByRole("region",{name:"Buy "+train.label});await trainPanel.getByRole("button",{name:/Charmander/}).click();await trainPanel.scrollIntoViewIfNeeded();await originalPhoto(page,"paid-training");
 const expected=train.targets.find(t=>t.id===r.team[0].id).levelAfter;await trainPanel.getByRole("button",{name:/^Buy 1/}).click();await expect.poll(async()=>(await read(f)).team[0].level).toBe(expected);
 await shop.getByRole("button",{name:"Select "+tutor.label}).click();const tutorPanel=shop.getByRole("region",{name:"Buy "+tutor.label});await tutorPanel.getByRole("button",{name:/Squirtle/}).click();await tutorPanel.locator(".pyramid-daycare-moves").scrollIntoViewIfNeeded();await originalPhoto(page,"paid-move-tutor");
 const chosen=tutor.targets.find(t=>t.id===r.team[1].id).moves[0];await tutorPanel.getByRole("button",{name:"Choose "+catalog.moves[chosen].name,exact:true}).click();await tutorPanel.getByRole("button",{name:/^Buy 1/}).click();await expect.poll(async()=>(await read(f)).team[1].moves.some(x=>x.id===chosen)).toBe(true);
 
 }finally{for(const fn of cleanup.reverse())await fn();}
});
test("Actual new floor draft and tactical relic presentation",async({page})=>{
 const cleanup=[];try{
 const oldIds=new Set(PYRAMID_RELICS.slice(0,44).map(x=>x.id));const f=await battleRoomFixture(fn=>cleanup.push(fn),{seedPlayer(p,i){if(i!==0)return;for(let id=1;id<160;id++){const {r}=setup(p,id,8,"elite");for(const mon of r.team){mon.hp=1;mon.moves[0].pp=1;mon.status="par";}win(p,r,"elite");if(r.reward.draftOffers.some(o=>["teamHeal","teamPP","cleanse","mend","bundle"].includes(o.kind))&&r.reward.relicOffers.some(o=>!oldIds.has(o.id)))return;p.tower.pyramid.run=null;}throw Error("failed to seed draft");}});
 const p=await ui(page,f,{modernMap:true}),r=p.tower.pyramid.run;
 const saved=page.getByRole("region",{name:"Saved battle summary"});await expect(saved).toBeVisible();await saved.getByRole("button",{name:"Continue",exact:true}).click();
 const draft=page.getByRole("region",{name:"Choose one encounter reward"}),offer=r.reward.draftOffers.find(o=>["teamHeal","teamPP","cleanse","mend","bundle"].includes(o.kind));await expect(draft).toBeVisible();await expect(draft).toContainText(offer.label);await originalPhoto(page,"new-strategic-floor-reward");
 if(offer.targets){await draft.getByRole("button",{name:"Choose "+offer.label}).click();await draft.locator(".pyramid-draft-target-row").first().click();}else await draft.getByRole("button",{name:"Take "+offer.label}).click();
 await expect.poll(async()=>(await read(f)).reward.draftClaimed?.id).toBe(offer.id);
 const relics=page.getByRole("region",{name:"Choose a Pyramid Relic"});await expect(relics).toBeVisible();const newRelic=r.reward.relicOffers.find(o=>!oldIds.has(o.id));await expect(relics).toContainText(newRelic.label);await originalPhoto(page,"new-tactical-relic-offer");await relics.getByRole("button").filter({hasText:newRelic.label}).first().click();await relics.getByRole("button",{name:"Take "+newRelic.label}).click();await expect.poll(async()=>(await read(f)).relics.some(o=>o.id===newRelic.id)).toBe(true);
 }finally{for(const fn of cleanup.reverse())await fn();}
});
