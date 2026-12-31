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
test("Collection-first hub highlights builds, retains team order and quick-edits loadout; original team picker unchanged",async({page})=>{
 const cleanup=[];try{
 const f=await battleRoomFixture(fn=>cleanup.push(fn),{seedPlayer(p,i){
 seed(p);
 p.tower.pyramid={collection:{Geodude:{nickname:"Rock Solid Guardian",runs:10,bestFloor:15,damage:1500},Gible:{nickname:"The Swift Sand Shark"},Bulbasaur:{nickname:"Leaf"}}};
 const r=startPyramid(p,{collectionSpecies:["Geodude","Gible","Bulbasaur"],rewardDraft:1},10,Date.now());act(p,r,"boon",{boonId:r.boonOffers[0].id});act(p,r,"abandon");
 }});
 const profile=await ui(page,f,{hubOnly:true});const hub=hubOf(page),rows=hub.locator(".pyramid-featured-team-grid>button"),collectionAction=hub.getByRole("button",{name:"Pyramid Collection",exact:true});
 await expect(hub).toBeVisible();await expect(collectionAction).toBeVisible();await expect(collectionAction).not.toContainText("Manage builds");await expect(collectionAction.locator(".pyramid-collection-action-count")).toContainText(String(profile.tower.pyramid.collection.length));await expect(hub.getByLabel("Last used team")).toBeVisible();await expect(rows).toHaveCount(3);
 expect(await rows.evaluateAll(els=>els.map(el=>el.getAttribute("aria-label")))).toEqual(["Inspect Geodude","Inspect Gible","Inspect Bulbasaur"]);
 await expect(rows.first()).toContainText("Lead");await expect(rows.nth(1)).toContainText("#2");await expect(rows.first()).toContainText("Rock Solid Guardian");await expect(rows.nth(1)).toContainText("The Swift Sand Shark");
 for(const size of [{width:393,height:852},{width:320,height:568},{width:852,height:393}]){
 await page.setViewportSize(size);await bounds(hub);await bounds(rows.first());await bounds(collectionAction);
 const journal=hub.getByRole("button",{name:/Relic Journal/});await bounds(journal);const aligned=await journal.evaluate(el=>{const label=el.querySelector("strong").getBoundingClientRect(),count=el.querySelector("small").getBoundingClientRect(),chevron=el.querySelector("svg:last-child").getBoundingClientRect();return {delta:Math.abs((label.top+label.bottom)-(count.top+count.bottom))/2,labelRight:label.right,countLeft:count.left,countRight:count.right,chevronLeft:chevron.left,layout:getComputedStyle(el).display}});await photo(page,"hub-aligned-"+size.width);console.log("journal geometry",size,aligned);expect(aligned.delta).toBeLessThan(2);expect(aligned.labelRight).toBeLessThanOrEqual(aligned.countLeft);expect(aligned.countRight).toBeLessThanOrEqual(aligned.chevronLeft);
 const collectionBox=await collectionAction.boundingBox(),teamBox=await rows.first().boundingBox(),footerBox=await hub.getByRole("button",{name:"Select Team",exact:true}).boundingBox();
 expect(collectionBox.y+collectionBox.height).toBeLessThanOrEqual(footerBox.y+1);expect(collectionBox.height).toBeGreaterThanOrEqual(44);
 const children=await collectionAction.evaluate(el=>{const outer=el.getBoundingClientRect();return [...el.querySelectorAll(".pyramid-collection-action-copy>*,.pyramid-collection-action-count>*,.pyramid-collection-action-icon")].map(n=>{const b=n.getBoundingClientRect();return b.top>=outer.top&&b.bottom<=outer.bottom&&b.left>=outer.left&&b.right<=outer.right})});
 expect(children.every(Boolean)).toBeTruthy();
 if(size.width<640)expect(collectionBox.y).toBeLessThan(teamBox.y);else expect(collectionBox.x).toBeLessThan(teamBox.x);
 const geometry=await rows.evaluateAll(els=>els.map(el=>{const r=el.getBoundingClientRect(),sprite=el.querySelector(".sprite").getBoundingClientRect(),name=el.querySelector(".pyramid-featured-identity").getBoundingClientRect(),rank=el.querySelector(".pyramid-featured-rank").getBoundingClientRect();return {x:r.x,y:r.y,h:r.height,w:r.width,sprite:sprite.right,name:name.left,nameRight:name.right,rank:rank.left};}));
 for(const [i,g] of geometry.entries()){expect(g.w).toBeGreaterThan(g.h*2);expect(g.h).toBeGreaterThanOrEqual(44);expect(g.sprite).toBeLessThanOrEqual(g.name);expect(g.nameRight).toBeLessThanOrEqual(g.rank);if(i)expect(g.y).toBeGreaterThan(geometry[i-1].y);}
 await photo(page,"last-used-team-"+size.width);
 }
 await page.setViewportSize({width:393,height:852});await rows.first().click();const quick=page.getByRole("dialog",{name:"Geodude Pyramid mastery"});await expect(quick.getByRole("tab",{name:"Loadout",exact:true})).toHaveAttribute("aria-selected","true");await expect(quick.getByRole("region",{name:"Starting moveset"})).toBeVisible();await photo(page,"quick-build-loadout");await quick.getByRole("button",{name:/Close.*mastery/i}).click();
 await collectionAction.click();const collection=page.getByRole("dialog",{name:"Browse Pyramid Collection"});await expect(collection).toBeVisible();await photo(page,"collection-priority");
 const search=collection.getByRole("searchbox",{name:"Search Pyramid collection"}),type=collection.getByLabel("Filter Pyramid collection by type"),rank=collection.getByLabel("Filter Pyramid collection by rank"),cards=collection.locator(".pyramid-collection-mon");
 await expect(search).toBeVisible();await expect(type).toBeVisible();await expect(rank).toBeVisible();
 await search.fill("sand shark");await expect(cards).toHaveCount(1);await expect(cards.first()).toContainText("The Swift Sand Shark");
 await type.selectOption("Rock");await expect(cards).toHaveCount(0);await expect(collection.getByText("No unlocked Pokémon match.")).toBeVisible();
 await collection.getByRole("button",{name:"Reset filters"}).click();await expect(cards).toHaveCount(profile.tower.pyramid.collection.length);
 await type.selectOption("Rock");await expect(cards).toHaveCount(1);await expect(cards.first()).toContainText("Rock Solid Guardian");
 const geodude=profile.tower.pyramid.collection.find(r=>r.species==="Geodude");await rank.selectOption(String(geodude.rank));await expect(cards).toHaveCount(1);await photo(page,"collection-filtered");
 await collection.getByRole("button",{name:"Reset filters"}).click();
 await collection.getByRole("button",{name:"Inspect Charmander",exact:true}).click();const details=page.getByRole("dialog",{name:"Charmander Pyramid mastery"});await expect(details.getByRole("tab",{name:"Mastery",exact:true})).toHaveAttribute("aria-selected","true");await details.getByRole("button",{name:"Edit loadout"}).click();
 const moveset=details.getByRole("region",{name:"Starting moveset"});await moveset.getByRole("button",{name:"Reorder",exact:true}).click();await moveset.getByRole("button",{name:"Move Growl up",exact:true}).click();await moveset.getByRole("button",{name:"Finish order",exact:true}).click();
 await expect.poll(async()=>(await f.ok("me",undefined,0)).tower.pyramid.collection.find(x=>x.species==="Charmander").startingLoadout).toEqual(["growl","scratch"]);
 await details.getByRole("button",{name:"Done",exact:true}).click();await collection.getByRole("button",{name:"Done",exact:true}).click();
 await expect(collectionAction).toBeVisible();await hub.getByRole("button",{name:/Relic Journal/}).click();await expect(page.getByRole("dialog",{name:"Relic Journal"})).toBeVisible();await page.getByRole("button",{name:"Close relic journal"}).click();await expect(collectionAction).toBeVisible();
 await clickPyramidHubAction(page);await expect(page.locator(".pyramid-direct-team")).toBeVisible();await photo(page,"team-picker-unchanged");
 }finally{for(const fn of cleanup.reverse())await fn()}
});
test("Real battle draft: reward receipt displays selected actual run Pokémon sprite, survives reload with original receipt",async({page})=>{
 test.setTimeout(120000);const cleanup=[];try{
 const f=await battleRoomFixture(fn=>cleanup.push(fn),{seedPlayer(p){stage(p,18,0);}});
 const before=await ui(page,f),r=before.tower.pyramid.run;
 const {result}=await combat(page,f,nextNodeOf(r));
 const run=await runOf(f),draft=draftRegion(page),chosen=run.reward.draftOffers.find(o=>o.kind==="held")||run.reward.draftOffers.find(o=>o.kind==="growth");expect(chosen).toBeTruthy();
 await result.getByRole("button",{name:"Continue",exact:true}).click();await expect(draft.locator(".pyramid-draft-offer").filter({hasText:chosen.label})).not.toContainText("Equip one run Pokémon");await photo(page,"reward-effects-before");await draft.getByRole("button",{name:"Choose "+chosen.label}).click();
 if(chosen.item==="blackbelt")await expect(draft.locator(".pyramid-draft-selected")).toContainText("1.2× power");await photo(page,"reward-effects-target");
 const row=chosen.targets[0],id=typeof row==="string"?row:row.id,mon=run.team.find(m=>m.id===id);
 await draft.getByRole("region",{name:"Choose target for "+chosen.label}).getByRole("button",{name:new RegExp("^"+(chosen.kind==="held"?"Equip ":"Train ")+mon.species)}).click();
 const claimed=await runOf(f);expect(claimed.reward.draftClaimed.targetId).toBe(id);expect(claimed.reward.draftClaimed.id).toBe(chosen.id);
 const log=page.getByLabel("Expedition log",{exact:true});await expect(page.locator(".pyramid-draft-claimed").filter({hasText:"Floor Reward"})).toHaveCount(0);await page.setViewportSize({width:393,height:852});await page.locator(".pyramid-hero").scrollIntoViewIfNeeded();await photo(page,"reward-no-inline-card");await log.locator(":scope > summary").click();const receipt=log.locator(".pyramid-log-row[data-log-kind=reward]"),target=receipt;
 await expect(receipt).toBeVisible();await expect(target).toContainText(claimed.reward.draftClaimed.targetName);await expect(target.getByRole("img",{name:mon.species,exact:true})).toBeVisible();
 if(chosen.kind==="held")await expect(receipt.locator(".item-icon")).toBeVisible();
 if(process.env.PYRAMID_QA){await page.setViewportSize({width:393,height:1100});await log.evaluate(el=>el.scrollIntoView({block:"center"}));await log.screenshot({path:process.env.PYRAMID_QA+"/expedition-log-open.png",scale:"css",animations:"disabled"});}
 for(const size of [{width:393,height:852},{width:320,height:568}]){await page.setViewportSize(size);await receipt.scrollIntoViewIfNeeded();await bounds(receipt);await bounds(target);await photo(page,"reward-received-"+size.width);}
 await page.reload({waitUntil:"domcontentloaded"});if(!await log.isVisible())await openPyramid(page);await log.locator(":scope > summary").click();
 await expect(target.getByRole("img",{name:mon.species,exact:true})).toBeVisible();expect((await runOf(f)).reward.draftClaimed).toEqual(claimed.reward.draftClaimed);
 }finally{for(const fn of cleanup.reverse())await fn()}
});

test("Fixed damage and status move effects and long held-item descriptions remain readable through choice and learn",async({page})=>{
 const cleanup=[];try{
 const f=await battleRoomFixture(fn=>cleanup.push(fn),{seedPlayer(p,i){
 seed(p);p.tower.pyramid={collection:{Mewtwo:{},Charmander:{}}};
 const r=startPyramid(p,{collectionSpecies:["Mewtwo","Charmander","Squirtle"],rewardDraft:1},18);act(p,r,"boon",{boonId:r.boonOffers[0].id});r.supplies.ball=0;
 r.floor=5;r.actFloor=5;const n=r.map.nodes.find(x=>x.floor===5&&x.kind==="trainer")||r.map.nodes.find(x=>x.floor===5);n.kind="trainer";r.nodes=[n];r.map.current=[n.id];
 const mon=r.team[1];mon.level=17;mon.moves=["scratch","ember","smokescreen"].map(id=>({id,name:catalog.moves[id].name,maxpp:catalog.moves[id].pp,pp:3}));mon.learned=mon.moves.map(m=>m.id);
 win(p,r,"trainer");const target=mon.id;
 // Explicit legal synthetic draft fixture: ordinary server action still validates each move, target and replacement.
 const after=r.team.find(m=>m.id===target);
 r.reward.draftOffers=[{id:"effect-fixture-1",kind:"held",item:"focussash",targets:r.team.map(m=>m.id),label:"Focus Sash",description:"Equip one run Pokémon, replacing its current held item.",rarity:"rare"},{id:"effect-fixture-2",kind:"move",move:"dragonrage",targetId:target,label:"Dragon Rage",description:after.name+" can learn this legal move.",rarity:"uncommon"},{id:"effect-fixture-3",kind:"move",move:"growl",targetId:target,label:"Growl",description:after.name+" can learn this legal move.",rarity:"common"}];r.reward.draftPending=false;
 }});
 const before=await ui(page,f),draft=draftRegion(page);await page.getByRole("region",{name:"Pyramid battle result"}).getByRole("button",{name:"Continue",exact:true}).click();await expect(draft).toBeVisible();
 const fixed=draft.getByRole("button",{name:"Choose Dragon Rage"}),status=draft.getByRole("button",{name:"Choose Growl"}),held=draft.getByRole("button",{name:"Choose Focus Sash"});
 for(const size of [{width:393,height:852},{width:320,height:568}]){
 await page.setViewportSize(size);await expect(fixed).toContainText("40 HP");await expect(fixed).toContainText("Fixed");await expect(fixed).toContainText("100%");await expect(status).toContainText("Attack by 1");await expect(status).not.toContainText("PWR");await expect(held).toContainText("Single use");await bounds(draft);await bounds(held);await bounds(fixed);await bounds(status);await photo(page,"reward-move-effects-"+size.width);
 }
 await held.click();await expect(draft.locator(".pyramid-draft-selected")).toContainText("Single use");await expect(draft.getByText("Choose a Pokémon",{exact:true})).toBeVisible();await photo(page,"reward-held-long-selected-320");await draft.getByRole("button",{name:"Back to rewards"}).click();
 await status.click();await expect(draft.locator(".pyramid-draft-selected")).toContainText("Attack by 1");await photo(page,"reward-status-selected-320");await draft.getByRole("button",{name:"Back to rewards"}).click();
 await fixed.click();await expect(draft.locator(".pyramid-draft-selected")).toContainText("40 HP");await expect(draft.locator(".pyramid-draft-selected")).toContainText("Fixed");await photo(page,"reward-fixed-selected-320");
 await draft.getByRole("button",{name:"Learn Dragon Rage",exact:true}).click();const after=await runOf(f);expect(after.reward.draftClaimed.move).toBe("dragonrage");expect(after.team[1].moves.some(m=>m.id==="dragonrage")).toBe(true);
 }finally{for(const fn of cleanup.reverse())await fn();}
});

test("starter-only collection always shows search and filters, with stable footer",async({page})=>{
 const cleanup=[];try{
 const f=await battleRoomFixture(fn=>cleanup.push(fn),{seedPlayer(p){seed(p);}});
 const profile=await ui(page,f,{hubOnly:true});const hub=hubOf(page);
 await hub.getByRole("button",{name:"Pyramid Collection",exact:true}).click();
 const collection=page.getByRole("dialog",{name:"Browse Pyramid Collection"}),search=collection.getByRole("searchbox",{name:"Search Pyramid collection"}),type=collection.getByLabel("Filter Pyramid collection by type"),rank=collection.getByLabel("Filter Pyramid collection by rank"),cards=collection.locator(".pyramid-collection-mon");
 await expect(cards).toHaveCount(3);await expect(rank).toBeVisible();await expect(type).toBeVisible();
 for(const size of [{width:393,height:852},{width:320,height:568},{width:852,height:393}]){
  await page.setViewportSize(size);await expect(search).toBeInViewport();await expect(type).toBeInViewport();await expect(rank).toBeInViewport();await expect(collection.getByRole("button",{name:"Done",exact:true})).toBeInViewport();await bounds(collection);await bounds(search);
  await photo(page,"starter-collection-"+size.width);
 }
 await page.setViewportSize({width:393,height:852});
 await search.fill("BuLb");await expect(cards).toHaveCount(1);await expect(cards.first()).toContainText("Bulbasaur");
 await type.selectOption("Fire");await expect(cards).toHaveCount(0);await expect(collection.getByText("No unlocked Pokémon match.")).toBeVisible();
 await collection.getByRole("button",{name:"Reset filters"}).click();await expect(cards).toHaveCount(3);
 await collection.getByRole("button",{name:"Done",exact:true}).click();
 await clickPyramidHubAction(page);
 await expect(page.locator(".pyramid-direct-team")).toBeVisible();await expect(page.getByLabel("Filter Pyramid collection by rank")).toHaveCount(0);
 }finally{for(const fn of cleanup.reverse())await fn()}
});
