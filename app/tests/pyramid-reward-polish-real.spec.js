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
 await page.route("**/api/**",async route=>{const req=route.request(),u=new URL(req.url());const r=await f.call(u.pathname.slice(5)+u.search,req.method()==="GET"?undefined:req.postDataJSON(),undefined,req.headers().authorization?.replace(/^Bearer /,""));if(r.data?.seasonView)r.data.seasonView.announcement=null;if(r.data?.pyramidNextFloorVersion)delete r.data.pyramidNextFloorVersion;if(r.data?.player?.pyramidNextFloorVersion)delete r.data.player.pyramidNextFloorVersion;if(u.pathname==="/api/frontier/seasons/status"&&r.data)r.data.announcement=null;if(transform)transform(u,r);return route.fulfill(r.status===204?{status:204}:{status:r.status,json:r.data});});
 await page.addInitScript(({token,id})=>{Object.assign(localStorage,{"rivals.token":token,"rivals.token.server":"","rivals.palette":"rivals","rivals.appearance":"dark","rivals.whats-changed.v1":"999.9.9","rivals.refreshed-motion.v1":"0","rivals.game-preferences.v1":JSON.stringify({battleSpeed:3,textSpeed:"instant",muteByDefault:true,visualStyle:"gen3"}),"rivals.tipsSeen.v1":JSON.stringify(["pokemon","research","journal","quests","friends","battle","battle-shortcut","oak-lab","trainers","idle"])});localStorage.setItem("rivals.welcome.v1:"+id,"1");},{token:f.tokens[0],id:profile.trainerId||profile.name});
 await page.addLocatorHandler(page.getByRole("dialog",{name:"Delibird Special Delivery"}).getByRole("button",{name:"Later",exact:true}),b=>b.click(),{noWaitAfter:true});
 await page.addLocatorHandler(page.getByRole("button",{name:"Got it",exact:true}),b=>b.click());
 await page.addLocatorHandler(page.getByRole("dialog").filter({has:page.getByRole("heading",{name:/Champion of Hoenn|Champion of Sinnoh|Grand Champion|Season/})}).getByRole("button",{name:"Continue",exact:true}),b=>b.click(),{noWaitAfter:true});
 await page.goto("/",{waitUntil:"domcontentloaded"});await openPyramid(page,hubOnly);
 return profile;
}
async function openPyramid(page,hubOnly=false){await page.getByRole("navigation",{name:"Main navigation"}).getByRole("button",{name:/^Battles/}).click();await page.getByRole("button",{name:"Explore the Frontier"}).click();await page.getByRole("region",{name:"Battle Pyramid",exact:true}).getByRole("button").click();if(!hubOnly)await clickPyramidHubAction(page);}
async function combat(page,f,node){
 const map=page.getByRole("region",{name:"Choose your next room"});
 const before=await runOf(f);
 await map.locator(`button[data-node-id="${node.id}"]`).click();
 expect((await runOf(f)).revision).toBe(before.revision);
 await expect(map.locator("path[data-line=selected]")).toHaveCount(node.nextIds.length);
 await map.getByRole("button",{name:/^Enter /}).click();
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

const runOf=f=>f.ok("me",undefined,0).then(p=>p.tower.pyramid.run);
const draftRegion=page=>page.getByRole("region",{name:"Choose one encounter reward"});
const nextNodeOf=r=>r.nodes.find(n=>n.kind==="wild")||r.nodes[0];

async function bounds(locator){
 const geometry=await locator.evaluate(el=>({left:el.getBoundingClientRect().left,right:el.getBoundingClientRect().right,sw:el.scrollWidth,cw:el.clientWidth,screen:innerWidth}));
 expect(geometry.left).toBeGreaterThanOrEqual(0);expect(geometry.right).toBeLessThanOrEqual(geometry.screen+1);expect(geometry.sw).toBeLessThanOrEqual(geometry.cw+1);
}

for(const full of [true,false])test((full?"Full moveset":"Empty slot")+" Rock Smash real authenticated reward: categories and rarity, concise earned mastery summary, one recipient receipt at 320/393",async({page})=>{
 test.setTimeout(120000);const cleanup=[];try{
 const f=await battleRoomFixture(fn=>cleanup.push(fn),{seedPlayer(p){
  seed(p);p.tower.pyramid={collection:{Charmander:{bestFloor:2,damage:25},Squirtle:{bestFloor:2,supportMoves:3},Bulbasaur:{bestFloor:2,damage:25}}};
  const r=startPyramid(p,{collectionSpecies:["Charmander","Squirtle","Bulbasaur"],rewardDraft:1,startingLoadoutVersion:1},18);act(p,r,"boon",{boonId:r.boonOffers[0].id});r.supplies.ball=0;
  r.floor=r.actFloor=3;const n=r.map.nodes.find(x=>x.floor===3&&x.kind==="trainer")||r.map.nodes.find(x=>x.floor===3);n.kind="trainer";r.nodes=[n];r.map.current=[n.id];
  win(p,r,"trainer");
  // Legally available Act I mentor reward, persisted exactly as a choice;
  // the actual server validates legal TM/tutor eligibility when the UI claims it.
  const target=r.team.find(m=>m.species==="Squirtle");
  if(full)target.moves=["tackle","tailwhip","bubble","withdraw"].map((id,i)=>({id,pp:catalog.moves[id].pp-[4,1,2,0][i],maxpp:catalog.moves[id].pp}));
  r.reward.draftOffers=[
   {kind:"move",id:"rocksmash-choice",move:"rocksmash",targetId:target.id,label:"Rock Smash",description:"Squirtle can learn this legal TM/tutor move.",rarity:"common"},
   {kind:"held",id:"belt-choice",item:"blackbelt",targets:r.team.map(m=>m.id),label:"Black Belt",description:"Equip one run Pokémon.",rarity:"common"},
   {kind:"supply",id:"ball-choice",item:"ball",quantity:2,label:"+2 Poké Balls",description:"Add supplies.",rarity:"uncommon"}
  ];r.reward.draftPending=false;
 }});
 const before=await ui(page,f),r=before.tower.pyramid.run,summary=page.getByRole("region",{name:"Pyramid battle result"}),unlocks=summary.getByRole("region",{name:"Permanent mastery unlocks"});await expect(unlocks).toBeVisible();
 await expect(unlocks).toContainText("Starting moves unlocked");await expect(unlocks).toContainText("Ember");await expect(unlocks).toContainText("Water Gun");await expect(unlocks).toContainText("Vine Whip");await expect(unlocks).not.toContainText("Choose one Lv. 5");
 for(const width of [393,320]){await page.setViewportSize({width,height:width===393?852:568});await unlocks.scrollIntoViewIfNeeded();await bounds(unlocks);await photo(page,"compact-unlocks-"+width);}
 await page.setViewportSize({width:393,height:852});await summary.getByRole("button",{name:"Continue",exact:true}).click();const draft=draftRegion(page),move=draft.getByRole("button",{name:"Choose Rock Smash"}),held=draft.getByRole("button",{name:"Choose Black Belt"}),supplies=draft.getByRole("button",{name:"Take +2 Poké Balls"});
 await expect(move.locator(".pyramid-rarity-title strong")).toHaveText("Squirtle: Learn Rock Smash");
 await expect(move).not.toContainText(/For Squirtle|New coverage/);
 await expect(move.locator(".pyramid-draft-kind")).toHaveText("Move");await expect(held.locator(".pyramid-draft-kind")).toHaveText("Held item");await expect(supplies.locator(".pyramid-draft-kind")).toHaveText("Supplies");
 await expect(move.locator(".pyramid-rarity-pill")).toHaveText("Common");await expect(move).toContainText("50% chance to lower");
 for(const width of [393,320]){await page.setViewportSize({width,height:width===393?852:568});await bounds(draft);await bounds(move);await bounds(held);await bounds(supplies);await photo(page,"floor-reward-choices-"+width);}
 if(full){
 await page.setViewportSize({width:393,height:852});await move.click();
 const comparison=draft.getByLabel("Move comparison");
 await expect(comparison).toContainText("50% chance to lower");
 await expect(comparison.locator(".move-card-surface")).toHaveCount(5);
 await expect(comparison).toContainText("Squirtle: Learn Rock Smash");
 for(const [width,height] of [[393,852],[852,393],[320,568]]){
  await page.setViewportSize({width,height});await bounds(comparison);await photo(page,"compare"+width);
 }
 await draft.getByText("Back to rewards").click();await move.click();
 await comparison.getByRole("button",{name:"Tail Whip"}).click();
 await comparison.getByText("Replace Tail Whip with Rock Smash").click();
 await expect(comparison).toHaveCount(0);
 }else{
 await move.click();await expect(draft.locator(".pyramid-draft-selected .pyramid-rarity-title strong")).toHaveText("Squirtle: Learn Rock Smash");await expect(draft.locator(".pyramid-draft-selected .pyramid-draft-kind")).toHaveText("Move");await expect(draft.locator(".pyramid-draft-selected .pyramid-rarity-pill")).toHaveText("Common");await photo(page,"floor-reward-selected-320");await draft.getByRole("button",{name:"Learn Rock Smash",exact:true}).click();
 }
 const claimed=await runOf(f);expect(claimed.reward.draftClaimed.targetName).toBe("Squirtle");expect(claimed.reward.draftClaimed.move).toBe("rocksmash");expect(claimed.team.find(m=>m.species==="Squirtle").moves.some(m=>m.id==="rocksmash")).toBe(true);
 const log=page.getByLabel("Expedition log",{exact:true});await expect(page.locator(".pyramid-draft-claimed").filter({hasText:"Floor Reward"})).toHaveCount(0);await log.locator(":scope > summary").click();const receipt=log.locator(".pyramid-log-row[data-log-kind=reward]"),pill=receipt;
 await expect(receipt).toBeVisible();await expect(receipt).toHaveCount(1);await expect(pill.locator(".pyramid-rarity-pill")).toHaveCount(0);await expect(pill.locator("strong")).toHaveText("Squirtle: Learned Rock Smash");await expect(pill.getByRole("img",{name:"Squirtle",exact:true})).toBeVisible();await expect(receipt).not.toContainText("50% chance");await expect(receipt.locator("xpath=ancestor::details[contains(@class, 'pyramid-log-floor')]").locator("[data-floor-glyph=true]")).toHaveCount(1);
 for(const width of [320,393]){await page.setViewportSize({width,height:width===393?852:568});await receipt.scrollIntoViewIfNeeded();await bounds(pill);await bounds(receipt);await photo(page,"floor-reward-claimed-"+width);}
 await receipt.getByRole("button").click();await expect(receipt.getByRole("region")).toContainText("50% chance");await receipt.getByRole("button").click();await expect(receipt.getByRole("region")).toHaveCount(0);
 await page.reload({waitUntil:"domcontentloaded"});if(!await log.isVisible())await openPyramid(page);await log.locator(":scope > summary").click();await expect(pill.locator("strong")).toHaveText("Squirtle: Learned Rock Smash");expect((await runOf(f)).reward.draftClaimed).toEqual(claimed.reward.draftClaimed);
 const logged=(await runOf(f)).history.find(x=>x.detail?.kind==="reward"&&x.detail.reward.id===claimed.reward.draftClaimed.id);expect(logged.detail.reward.target.species).toBe("Squirtle");
 await page.getByRole("button",{name:/Ascend to Floor/}).click();await expect(page.getByRole("region",{name:"Choose your next room"})).toBeVisible();
 expect((await runOf(f)).history.find(x=>x.detail?.kind==="reward")).toEqual(logged);
 await expect(log.locator(".pyramid-log-row[data-log-kind=reward] strong")).toHaveText("Squirtle: Learned Rock Smash");

 }finally{for(const fn of cleanup.reverse())await fn();}
});

test("Utility, recovery and money are distinct offer categories, actual restored PP receipt is accurate",async({page})=>{
 const cleanup=[];try{
 const f=await battleRoomFixture(fn=>cleanup.push(fn),{seedPlayer(p){
  seed(p);const r=startPyramid(p,{collectionSpecies:["Charmander","Squirtle","Bulbasaur"],rewardDraft:1},24);act(p,r,"boon",{boonId:r.boonOffers[0].id});r.supplies.ball=0;
  const n=r.nodes.find(x=>x.kind==="trainer")||r.nodes[0];n.kind="trainer";r.nodes=[n];r.map.current=[n.id];win(p,r,"trainer");
  const target=r.team.find(m=>m.species==="Squirtle");target.hp=Math.max(1,target.maxhp-5);target.moves[0].pp-=5;
  r.reward.draftOffers=[
   {kind:"heal",id:"heal-choice",percent:35,targets:[target.id],label:"Field recovery",description:"Restore 35% max HP to one injured Pokémon.",rarity:"common"},
   {kind:"pp",id:"pp-choice",quantity:2,targets:[target.id],label:"Move reserve",description:"Restore 2 PP to each known move on one Pokémon.",rarity:"common"},
   {kind:"money",id:"money-choice",quantity:88,label:"₽88 bonus",description:"Add bonus Pokédollars to your run-only wallet.",rarity:"uncommon"}
  ];r.reward.draftPending=false;
 }});
 await ui(page,f);const summary=page.getByRole("region",{name:"Pyramid battle result"});await summary.getByRole("button",{name:"Continue",exact:true}).click();const draft=draftRegion(page);
 await expect(draft.getByRole("button",{name:"Choose Field recovery"}).locator(".pyramid-draft-kind")).toHaveText("Recovery");
 await expect(draft.getByRole("button",{name:"Choose Move reserve"}).locator(".pyramid-draft-kind")).toHaveText("Utility");
 await expect(draft.getByRole("button",{name:"Take ₽88 bonus"}).locator(".pyramid-draft-kind")).toHaveText("Money");
 await draft.getByRole("button",{name:"Choose Move reserve"}).click();await expect(draft.locator(".pyramid-draft-selected .pyramid-draft-kind")).toHaveText("Utility");await draft.getByRole("button",{name:/^Restore Squirtle/}).click();
 const r=await runOf(f),log=page.getByLabel("Expedition log",{exact:true});await log.locator(":scope > summary").click();const receipt=log.locator(".pyramid-log-row[data-log-kind=reward]");await expect(receipt.locator("strong")).toHaveText("Squirtle: Restored "+r.reward.draftClaimed.ppRestored+" PP");expect(r.reward.draftClaimed.ppRestored).toBe(2);await expect(receipt).toHaveCount(1);
 }finally{for(const fn of cleanup.reverse())await fn();}
});
