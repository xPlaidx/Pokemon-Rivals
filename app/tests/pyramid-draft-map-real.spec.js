import {auditPyramidSpacing} from "./support/pyramid-spacing-audit.js";
import {hubOf,clickPyramidHubAction} from "./support/pyramid-hub.js";
import {test,expect} from "@playwright/test";
import {Battle} from "@pkmn/sim";
import {gameDay} from "../shared/reset-clock.js";
import {useBasePP} from "../shared/battle.js";
import {battleRoomFixture} from "../server/test-support/battle-room-fixture.js";
import {startPyramid,pyramidAction,pyramidBattleSetup,settlePyramidBattle,applyPyramidConditions,PYRAMID_START_SUPPLIES} from "../shared/battle-pyramid.js";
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
test("Connected Act path: actual map and floor reward draft; one choice, real next paths determined by selected node",async({page})=>{
 test.setTimeout(180000);
 const cleanup=[];try{
 const f=await battleRoomFixture(fn=>cleanup.push(fn),{seedPlayer(p){stage(p,18,0);}});
 const before=await ui(page,f),r=before.tower.pyramid.run;
 expect(r.rewardDraft).toBe(1);expect(r.map.nodes.filter(n=>n.floor===10)).toHaveLength(1);
 const map=page.getByRole("region",{name:"Choose your next room"});
 await expect(map).toBeVisible();await expect(map.locator("button.pyramid-graph-node")).toHaveCount(r.nodes.length);
 expect(await map.locator(".pyramid-graph-lines path").count()).toBeGreaterThan(0);
 await expect(page.getByRole("region",{name:"Floor 1 of 30"})).not.toContainText("Room 1");
 await photo(page,"map-floor1-portrait");
 await map.getByRole("button",{name:"Full Act map"}).click();const full=page.getByRole("dialog",{name:"Act I map",exact:true});
 await expect(full).toBeVisible();await expect(full.locator(".pyramid-graph-row")).toHaveCount(10);await expect(full.locator(".pyramid-graph-node[role=img]")).toHaveCount(r.map.nodes.length);
 await expect(full.locator("[data-node-id]").last()).toHaveAttribute("aria-label",/Champion/);
 await full.locator("[data-node-id]").last().scrollIntoViewIfNeeded();await photo(page,"map-act-champion");
 await full.getByRole("button",{name:"Done",exact:true}).click();await expect(full).toHaveCount(0);
 expect((await runOf(f)).revision).toBe(r.revision);
 await page.setViewportSize({width:852,height:393});await map.scrollIntoViewIfNeeded();await photo(page,"map-landscape");await page.setViewportSize({width:393,height:852});
 const chosen=nextNodeOf(r);expect(r.nodes.some(n=>n.id!==chosen.id&&JSON.stringify(n.nextIds)!==JSON.stringify(chosen.nextIds))).toBe(true);
 const {result,b}=await combat(page,f,chosen);await expect(result).toContainText("Floor 1 complete");await expect(result).not.toContainText("Room 1");
 const after=await runOf(f),offers=after.reward.draftOffers;expect(offers.length).toBe(3);
 const draft=draftRegion(page);await expect(draft).toHaveCount(0);await expect(result.getByRole("button",{name:/Throw/})).toHaveCount(0);await photo(page,"battle-summary-before-popup");await result.getByRole("button",{name:"Continue",exact:true}).click();await expect(draft.locator(".pyramid-draft-offer")).toHaveCount(3);
 await draft.scrollIntoViewIfNeeded();await photo(page,"battle-draft-three");
 // The ranked-legal roster changes the deterministic offer pool. Verify an actual offered
 // targeted reward instead of assuming the old triple-legend fixture's growth offer.
 const chosenReward=offers.find(o=>o.kind==="growth")||offers.find(o=>o.kind==="held");expect(chosenReward).toBeTruthy();
 await draft.getByRole("button",{name:"Choose "+chosenReward.label}).click();
 const target=draft.getByRole("region",{name:"Choose target for "+chosenReward.label});await expect(target).toBeVisible();
 if(chosenReward.kind==="growth"){
   const eligible=chosenReward.targets[0],mon=after.team.find(m=>m.id===eligible.id);
   await expect(target).toContainText("→ "+eligible.levelAfter);await photo(page,"draft-target-growth");
   await target.getByRole("button",{name:new RegExp("^Train "+mon.species)}).click();
   const claimed=await runOf(f);expect(claimed.team.find(m=>m.id===eligible.id).level).toBe(eligible.levelAfter);expect(claimed.reward.draftClaimed.xpGained).toBe(eligible.xp);
 }else{
   const id=chosenReward.targets[0],mon=after.team.find(m=>m.id===id);
   await target.getByRole("button",{name:new RegExp("^Equip "+mon.species)}).click();
   expect((await runOf(f)).team.find(m=>m.id===id).item).toBe(chosenReward.item);
 }
 await expect(draft).toHaveCount(0);
 const claimed=await runOf(f);expect(claimed.reward.draftClaimed.id).toBe(chosenReward.id);expect(claimed.reward.draftOffers).toEqual([]);expect(claimed.reward.draftPending).toBeFalsy();expect(claimed.reward.catch).toBeNull();
 await expect(page.getByRole("button",{name:"Ascend to Floor 2"})).toBeEnabled();await expect(result).toHaveCount(0);await photo(page,"draft-growth-chosen");
 await page.getByRole("button",{name:"Ascend to Floor 2"}).click();await expect(map).toBeVisible();const next=await runOf(f);expect(next.floor).toBe(2);expect(next.map.visited).toEqual([chosen.id]);expect(new Set(next.map.current)).toEqual(new Set(chosen.nextIds));
 expect(await map.locator("button.pyramid-graph-node").evaluateAll(els=>els.map(el=>el.dataset.nodeId).sort())).toEqual([...chosen.nextIds].sort());await expect(map.locator(`[data-node-id="${chosen.id}"]`)).toHaveAttribute("data-status","completed");
 await expect(map.locator(".pyramid-graph-row[data-floor-state=past]")).toHaveCount(1);await expect(map.locator(".pyramid-graph-row[data-floor-state=current]")).toContainText("Now");
 await expect(map.locator(".pyramid-graph-row[data-floor-state=next]")).toContainText("Next");
 const chosenNext=next.nodes[0];await map.locator('button[data-node-id="'+chosenNext.id+'"]').click();await expect(map.locator("[data-next=true]")).toHaveCount(chosenNext.nextIds.length);await expect(map.getByText("Next floor from here",{exact:true})).toHaveCount(0);await expect(map.locator(".pyramid-path-destinations")).toHaveCount(0);await expect(map.getByRole("button",{name:/^Enter /})).toBeEnabled();
 const distinct=await map.locator(".pyramid-graph-node[data-past=true], .pyramid-graph-node[data-selected=true], .pyramid-graph-node[data-next=true]").evaluateAll(nodes=>nodes.map(n=>({past:n.dataset.past,selected:n.dataset.selected,next:n.dataset.next,opacity:getComputedStyle(n).opacity,border:getComputedStyle(n).borderTopStyle})));
 expect(distinct.some(n=>n.past==="true"&&+n.opacity<0.8)).toBe(true);expect(distinct.some(n=>n.selected==="true"&&n.border==="solid")).toBe(true);expect(distinct.some(n=>n.next==="true"&&n.border==="dashed")).toBe(true);
 await photo(page,"map-floor2-connected");
 await map.getByRole("button",{name:"Full Act map"}).click();await expect(full).toBeVisible();await expect(full.locator(".pyramid-graph-node[data-selected=true]")).toHaveCount(1);
 await photo(page,"map-full-act-portrait");await page.setViewportSize({width:852,height:393});await expect(full.getByRole("button",{name:"Done"})).toBeInViewport();await photo(page,"map-full-act-landscape");
 await full.getByRole("button",{name:"Close full Act map"}).click();await expect(full).toHaveCount(0);await page.setViewportSize({width:393,height:852});
 expect((await runOf(f)).revision).toBe(next.revision);await expect(map.locator('button[data-node-id="'+chosenNext.id+'"]')).toHaveAttribute("aria-pressed","true");
 await map.getByRole("button",{name:"Full Act map"}).click();await expect(full).toBeVisible();await page.keyboard.press("Escape");await expect(full).toHaveCount(0);await expect(map.getByRole("button",{name:"Full Act map"})).toBeFocused();
 const enter=map.getByRole("button",{name:/^Enter /});
 const nav=page.getByRole("navigation",{name:"Main navigation"});
 let bounds=await enter.boundingBox(),navBounds=await nav.boundingBox();
 expect(bounds.y+bounds.height).toBeLessThanOrEqual(navBounds.y+1);
 await page.setViewportSize({width:320,height:568});
 await enter.scrollIntoViewIfNeeded();
 const hit=await enter.evaluate(el=>{const r=el.getBoundingClientRect(),x=r.x+r.width/2,y=r.y+r.height/2;return el.contains(document.elementFromPoint(x,y))});
 expect(hit).toBe(true);await photo(page,"map-320-enter-visible");
 const safe=next.nodes.find(n=>n.kind==="recovery");expect(safe).toBeTruthy();await map.locator(`button[data-node-id="${safe.id}"]`).click();await map.getByRole("button",{name:/^Enter /}).click();
 const floorAward=page.getByLabel("Floor rewards",{exact:true});await expect(floorAward).toContainText("Floor 2 complete");await expect(floorAward).not.toContainText(/\bBP\b/);await expect(page.locator(".pyramid-reward-strip")).toContainText("+2 BP");expect((await runOf(f)).reward.floorAward.bpEarned).toBe(2);await expect(draftRegion(page)).toHaveCount(0);await photo(page,"safe-floor-recovery");
 expect(await floorAward.evaluate(el=>Boolean(el.compareDocumentPosition(document.querySelector(".pyramid-connected-map,.pyramid-progress-actions"))&Node.DOCUMENT_POSITION_FOLLOWING))).toBe(true);
 const recoverySnapshot=(await runOf(f)).reward.roomReceipt;await page.getByRole("region",{name:"Growth rewards",exact:true}).getByRole("button",{name:"Done",exact:true}).click();await expect(floorAward).toHaveCount(0);
 const reopen=page.getByRole("button",{name:recoverySnapshot.title+" View result"});await expect(reopen).toBeVisible();await reopen.click();await expect(floorAward).toBeVisible();expect((await runOf(f)).reward.roomReceipt).toEqual(recoverySnapshot);

 await page.getByRole("button",{name:"Ascend to Floor 3"}).click();const third=await runOf(f);expect(third.floor).toBe(3);expect(new Set(third.map.current)).toEqual(new Set(safe.nextIds));expect((await f.ok("me",undefined,0)).items).toEqual(before.items);
 }finally{for(const fn of cleanup.reverse())await fn()}
});
test("Zero-ball victory has no capture; ball reward is for future encounters and reload retains the three choices",async({page})=>{
 test.setTimeout(180000);const cleanup=[];try{
 const f=await battleRoomFixture(fn=>cleanup.push(fn),{seedPlayer(p){stage(p,40,0);}});
 const p=await ui(page,f),start=p.tower.pyramid.run;const {result}=await combat(page,f,nextNodeOf(start));const before=await runOf(f);
 expect(before.supplies.ball).toBe(0);expect(before.reward.catch).toBeNull();await expect(result.getByRole("button",{name:/Throw/})).toHaveCount(0);
 const ball=before.reward.draftOffers.find(o=>o.kind==="supply"&&o.item==="ball");expect(ball).toBeTruthy();
 await result.getByRole("button",{name:"Continue",exact:true}).click();await photo(page,"draft-ball-choice");
 await page.reload();await expect(page.locator(".opening-animation")).toHaveCount(0,{timeout:15000});
 if(!(await page.getByRole("region",{name:"Saved battle summary"}).isVisible()))await openPyramid(page);
 const saved=page.getByRole("region",{name:"Saved battle summary"});await expect(saved).toBeVisible();expect((await runOf(f)).reward.draftOffers).toEqual(before.reward.draftOffers);
 await saved.getByRole("button",{name:"Continue",exact:true}).click();const picker=page.getByRole("dialog",{name:"Encounter reward"});
 await picker.getByRole("button",{name:"Take "+ball.label}).click();await expect(picker).toHaveCount(0);
 const selected=await runOf(f);expect(selected.supplies.ball).toBe(ball.quantity);expect(selected.reward.draftClaimed.id).toBe(ball.id);expect(selected.reward.catch).toBeNull();await expect(page.getByRole("button",{name:"Ascend to Floor 2"})).toBeEnabled();
 }finally{for(const fn of cleanup.reverse())await fn()}
});
test("Catch happens on the actual battle summary before a separate reward popup; reload retains encounter",async({page})=>{
 test.setTimeout(180000);const cleanup=[];try{
 const f=await battleRoomFixture(fn=>cleanup.push(fn),{seedPlayer(p){stage(p,40,4);}});
 const p=await ui(page,f,{movingClock:true}),start=p.tower.pyramid.run;const {result}=await combat(page,f,nextNodeOf(start));const before=await runOf(f);
 expect(before.reward.catch).toBeTruthy();expect(before.reward.draftPending).toBe(true);expect(before.reward.draftOffers).toHaveLength(0);
 await expect(result.getByRole("button",{name:"Throw Poké Ball"})).toBeEnabled();await expect(page.getByRole("dialog",{name:"Saved battle summary"})).toHaveCount(0);await expect(result.getByRole("button",{name:"Continue",exact:true})).toBeDisabled();await expect(draftRegion(page)).toHaveCount(0);await result.scrollIntoViewIfNeeded();expect(await result.evaluate(el=>getComputedStyle(el).borderTopWidth)).toBe("0px");expect(await result.evaluate(el=>getComputedStyle(el).boxShadow)).toBe("none");expect(await result.evaluate(el=>getComputedStyle(el.closest(".battle-controls")).boxShadow)).toBe("none");await expect(result.locator(".panel")).toHaveCount(0);expect(await result.locator(".pyramid-recruit-result").evaluate(el=>({border:getComputedStyle(el).borderTopWidth,shadow:getComputedStyle(el).boxShadow}))).toEqual({border:"1px",shadow:"none"});const align=await result.locator(".pyramid-recruit-result").evaluate(el=>{const a=[...el.querySelectorAll(".pyramid-recruit-odds>span")].map(x=>x.getBoundingClientRect());const b=[...el.querySelectorAll(".pyramid-recruit-actions>button")].map(x=>x.getBoundingClientRect());const pill=getComputedStyle(el.querySelector(".pyramid-ball-count"));return {centerDiff:a.map((r,i)=>Math.abs(r.x+r.width/2-b[i].x-b[i].width/2)),pillBorder:pill.borderTopWidth,pillRadius:pill.borderRadius}});expect(align.centerDiff.every(d=>d<1)).toBe(true);expect(align.pillBorder).toBe("1px");expect(align.pillRadius).toBe("999px");await expect(result.getByText("BP eligible",{exact:true})).toHaveCount(0);await expect(result.getByRole("region",{name:"Pokémon growth"})).toBeVisible();await expect(result.getByText("Resolve the wild encounter, then choose your reward.")).toHaveCount(0);await photo(page,"battle-summary-catch-first");
 await page.reload();await expect(page.locator(".opening-animation")).toHaveCount(0,{timeout:15000});if(!(await page.getByRole("region",{name:"Saved battle summary"}).isVisible()))await openPyramid(page);
 const saved=page.getByRole("region",{name:"Saved battle summary"});await expect(saved.getByRole("button",{name:"Throw Poké Ball"})).toBeEnabled();await expect(page.getByRole("dialog",{name:"Saved battle summary"})).toHaveCount(0);await photo(page,"saved-summary-inline-catch");
 await saved.getByRole("button",{name:"Throw Poké Ball"}).click();await expect.poll(async()=>(await runOf(f)).supplies.ball).toBe(3);
 const r=await runOf(f);if(r.reward.catch)await saved.getByRole("button",{name:"Leave wild Pokémon"}).click();else if(r.reward.recruit)await saved.getByRole("button",{name:"Keep current team"}).click();
 await expect(saved.getByRole("button",{name:"Continue",exact:true})).toBeEnabled();const after=await runOf(f);expect(after.reward.draftOffers).toHaveLength(3);
 await saved.getByRole("button",{name:"Continue",exact:true}).click();await expect(draftRegion(page)).toBeVisible();const rewardPopup=page.getByRole("dialog",{name:"Encounter reward"});await expect(rewardPopup.getByRole("heading",{name:"Floor 1",exact:true})).toBeVisible();await expect(rewardPopup.getByRole("heading",{name:"Choose One Reward",exact:true})).toBeVisible();await expect(rewardPopup.getByRole("button",{name:"Close reward picker"})).toHaveCount(0);await expect(rewardPopup).not.toContainText("left behind");expect(await draftRegion(page).evaluate(el=>getComputedStyle(el).borderTopWidth)).toBe("0px");await photo(page,"draft-after-catch");
 await draftRegion(page).getByRole("button",{name:"Skip this reward"}).click();await expect(page.getByRole("button",{name:"Ascend to Floor 2"})).toBeEnabled();
 }finally{for(const fn of cleanup.reverse())await fn()}
});
test("Explicit skip: saved backend-generated draft can be skipped without capture or reroll",async({page})=>{
 const cleanup=[];try{
 const f=await battleRoomFixture(fn=>cleanup.push(fn),{seedPlayer(p){const r=stage(p,2,0);win(p,r,"wild");}});
 await ui(page,f);
 const summary=page.getByRole("region",{name:"Saved battle summary"});await summary.getByRole("button",{name:"Continue",exact:true}).click();const saved=page.getByRole("dialog",{name:"Encounter reward"});await expect(saved).toBeVisible();
 await saved.getByRole("button",{name:"Skip this reward"}).click();await expect(saved).toHaveCount(0);
 let r=await runOf(f);expect(r.reward.draftSkipped).toBe(true);expect(r.reward.draftOffers).toHaveLength(0);expect(r.reward.catch).toBeNull();
 await expect(page.getByRole("button",{name:"Ascend to Floor 2"})).toBeEnabled();
 }finally{for(const fn of cleanup.reverse())await fn()}
});

test("New entry opts into connected mode only when capability exists; old in-progress run keeps original room layout",async({page})=>{
 const cleanup=[];try{
 const f=await battleRoomFixture(fn=>cleanup.push(fn),{seedPlayer(p){seed(p);}});
 await ui(page,f);const picker=page.getByRole("dialog",{name:"Enter the Battle Pyramid"});
 await expect(picker.getByRole("region",{name:"Your Pyramid team"})).toContainText("3/3 selected");
 await picker.getByRole("button",{name:"Start Climb"}).click();const r=await runOf(f);expect(r.rewardDraft).toBe(1);expect(r.phase).toBe("boon");expect(r.map.nodes.filter(n=>n.floor===10)).toHaveLength(1);
 const boon=page.getByRole("region",{name:"Choose your boon"});await boon.locator(".pyramid-boon-choice").first().click();await boon.getByRole("button",{name:/^Choose /}).click();
 await expect(page.locator(".pyramid-connected-map")).toBeVisible();
 }finally{for(const fn of cleanup.reverse())await fn()}
});
test("Legacy in-progress Pyramid stays three-room and keeps its existing options",async({page})=>{
 const cleanup=[];try{
 const f=await battleRoomFixture(fn=>cleanup.push(fn),{seedPlayer(p){seed(p);const r=startPyramid(p,{ids:p.party.slice(0,3).map(m=>m.id)},13,Date.now());act(p,r,"boon",{boonId:r.boonOffers[0].id});}});
 await ui(page,f);const r=await runOf(f);expect(r.rewardDraft).toBeFalsy();await expect(page.getByRole("region",{name:"Floor 1 of 30"})).toContainText("Room 1");await expect(page.locator(".pyramid-connected-map")).toHaveCount(0);await expect(page.getByRole("region",{name:"Choose your next room"}).getByRole("button",{name:/Wild chamber/})).toBeVisible();await expect(draftRegion(page)).toHaveCount(0);
 }finally{for(const fn of cleanup.reverse())await fn()}
});
for(const rewardKind of ["held","move"])test(`Backend-generated ${rewardKind} draft applies only the explicitly selected target or move`,async({page})=>{
 const cleanup=[];try{
 const f=await battleRoomFixture(fn=>cleanup.push(fn),{seedPlayer(p){const r=stage(p,5,0);const node=r.nodes.find(n=>n.kind==="wild");const setup=pyramidBattleSetup(p,r,node.id);const b=new Battle({formatid:"gen4customgame",seed:[1,2,3,4]});b.setPlayer("p1",{name:p.name,team:setup.playerTeam});b.setPlayer("p2",{name:"CPU",team:setup.opponentTeam});useBasePP(b);applyPyramidConditions(b,r);b.p1.pokemon[0].baseMoveSlots[0].pp-=2;for(const m of b.p2.pokemon){m.hp=0;m.fainted=true;}b.win("p1");settlePyramidBattle(p,{battle:b});b.destroy();}});
 const p=await ui(page,f),r=p.tower.pyramid.run,offer=r.reward.draftOffers.find(o=>o.kind===rewardKind);expect(offer).toBeTruthy();
 await page.getByRole("region",{name:"Saved battle summary"}).getByRole("button",{name:"Continue",exact:true}).click();const saved=page.getByRole("dialog",{name:"Encounter reward"}),draft=draftRegion(page);await draft.getByRole("button",{name:"Choose "+offer.label}).click();const target=saved.getByRole("region",{name:"Choose target for "+offer.label});
 if(rewardKind==="held"){
  const mon=r.team.find(m=>m.id===offer.targets[0]);await expect(target).toContainText("No held item");await photo(page,"draft-held-target");
  await target.getByRole("button",{name:new RegExp("^Equip "+mon.species)}).click();const after=await runOf(f);expect(after.team.find(m=>m.id===mon.id).item).toBe(offer.item);expect(after.reward.draftClaimed.id).toBe(offer.id);
 }else{
  const mon=r.team.find(m=>m.id===offer.targetId);await expect(target).toContainText(offer.label);await photo(page,"draft-move-preview");
  if(mon.moves.length>=4)await target.getByRole("button",{name:/^Replace /}).first().click();else await target.getByRole("button",{name:"Learn "+offer.label}).click();
  const after=await runOf(f);expect(after.team.find(m=>m.id===mon.id).moves.some(m=>m.id===offer.move)).toBe(true);expect(after.reward.draftClaimed.id).toBe(offer.id);
 }
 await expect(saved).toHaveCount(0);expect((await f.ok("me",undefined,0)).items).toEqual(p.items);
 }finally{for(const fn of cleanup.reverse())await fn()}
});
test("Elite draft and independent relic choice, no relic from ordinary wild battle",async({page})=>{
 const cleanup=[];try{
 const f=await battleRoomFixture(fn=>cleanup.push(fn),{seedPlayer(p){const r=stage(p,5,0),elite=r.map.nodes.find(n=>n.floor===2&&n.kind==="elite"),first=r.nodes.find(n=>n.nextIds.includes(elite.id));const n=r.nodes.find(x=>x.id===first.id);const setup=pyramidBattleSetup(p,r,n.id);const b=new Battle({formatid:"gen4customgame",seed:[1,2,3,4]});b.setPlayer("p1",{name:p.name,team:setup.playerTeam});b.setPlayer("p2",{name:"CPU",team:setup.opponentTeam});useBasePP(b);applyPyramidConditions(b,r);for(const m of b.p2.pokemon){m.hp=0;m.fainted=true;}b.win("p1");settlePyramidBattle(p,{battle:b});b.destroy();if(r.reward.relicOffers.length)throw Error("Ordinary node must not grant relic");act(p,r,"skipDraft");act(p,r,"descend");win(p,r,"elite");}});
 await ui(page,f,{modernMap:true});await page.getByRole("region",{name:"Saved battle summary"}).getByRole("button",{name:"Continue",exact:true}).click();const saved=page.getByRole("dialog",{name:"Encounter reward"}),r=await runOf(f);expect(r.reward.relicOffers.length).toBeGreaterThan(0);await saved.getByRole("button",{name:"Skip this reward"}).click();
 if((await runOf(f)).reward.catch)await saved.getByRole("button",{name:"Leave wild Pokémon"}).click();
 await expect(saved).toHaveCount(0);const relics=page.getByRole("region",{name:"Choose a Pyramid Relic"});await expect(relics).toBeVisible();
 const popup=page.getByRole("dialog",{name:"Relic reward"}),map=page.getByRole("region",{name:"Choose your next room"});
 await expect(popup).toBeVisible();await expect(popup.getByRole("heading",{name:"Choose One Relic"})).toBeVisible();await expect(popup).toHaveClass(/pyramid-relic-reward-picker/);await expect(popup.locator(".pyramid-relic-medallion")).toBeVisible();await expect(popup.locator(".pyramid-relic-origin")).toContainText("Elite reward");await expect(page.locator(".pyramid-reward-picker-backdrop")).toHaveCount(1);
 await expect(map).toHaveCount(0);
 for(const [width,height] of [[393,852],[320,568],[852,393]]){
  await page.setViewportSize({width,height});
  expect(await popup.evaluate(el=>el.scrollWidth<=el.clientWidth+1)).toBe(true);
  await expect(popup.getByRole("button",{name:"Skip this relic"})).toBeVisible();
  await photo(page,"elite-relic-popup-"+width);
 }
 await page.setViewportSize({width:393,height:852});await photo(page,"elite-relic-choice");
 const offer=r.reward.relicOffers[0];await relics.getByRole("button",{name:new RegExp(offer.label)}).first().click();await relics.getByRole("button",{name:"Take "+offer.label}).click();expect((await runOf(f)).relics.some(x=>x.id===offer.id&&x.source==="elite")).toBe(true);
 await expect(popup).toHaveCount(0);await expect(map).toBeVisible();
 await expect(page.getByRole("region",{name:"Relic received"})).toHaveCount(0);
 const log=page.getByLabel("Expedition log",{exact:true});await log.locator(":scope > summary").click();const entry=log.locator(".pyramid-log-row[data-log-kind=relic]").filter({hasText:offer.label});
 await expect(entry).toHaveCount(1);await entry.getByRole("button").click();const detail=entry.getByRole("region");await expect(detail).toContainText(offer.description);await expect(detail).toContainText(offer.rarity[0].toUpperCase()+offer.rarity.slice(1));await entry.evaluate(el=>el.scrollIntoView({block:"center"}));await photo(page,"relic-log-open");if(process.env.PYRAMID_QA)await entry.screenshot({path:process.env.PYRAMID_QA+"/relic-log-detail-card.png",scale:"css",animations:"disabled"});
 await entry.getByRole("button").click();await expect(detail).toHaveCount(0);
 await photo(page,"elite-relic-map-restored");

 }finally{for(const fn of cleanup.reverse())await fn()}
});

test("Live Elite victory keeps battle mounted through floor reward and relic popup",async({page})=>{
 test.setTimeout(120000);const cleanup=[];
 try{
 const f=await battleRoomFixture(fn=>cleanup.push(fn),{seedPlayer(p,i){if(i!==0)return;const r=stage(p,5,0),elite=r.map.nodes.find(n=>n.floor===2&&n.kind==="elite"),first=r.nodes.find(n=>n.nextIds.includes(elite.id));
 const setup=pyramidBattleSetup(p,r,first.id);const b=new Battle({formatid:"gen4customgame",seed:[1,2,3,4]});b.setPlayer("p1",{name:p.name,team:setup.playerTeam});b.setPlayer("p2",{name:"CPU",team:setup.opponentTeam});useBasePP(b);applyPyramidConditions(b,r);for(const m of b.p2.pokemon){m.hp=0;m.fainted=true;}b.win("p1");settlePyramidBattle(p,{battle:b});b.destroy();
 if(r.reward.catch)act(p,r,"skipCatch");act(p,r,"skipDraft");act(p,r,"descend");
 r.team[0].level=25;
 }});
 const profile=await ui(page,f,{modernMap:true}),node=profile.tower.pyramid.run.nodes.find(n=>n.kind==="elite");expect(node).toBeTruthy();
 const {result}=await combat(page,f,node);await expect(result).toBeVisible();await expect(page.getByText("Battle Breakdown",{exact:true})).toHaveCount(0);
 const before=await runOf(f);expect(before.reward.relicOffers).toHaveLength(2);
 await result.getByRole("button",{name:"Continue",exact:true}).click();
 await page.getByRole("dialog",{name:"Encounter reward"}).getByRole("button",{name:"Skip this reward"}).click();
 const relic=page.getByRole("dialog",{name:"Relic reward"});await expect(relic).toBeVisible();
 await expect(result).toBeVisible();await expect(page.locator(".pyramid-reward-picker-backdrop")).toHaveCount(1);
 await photo(page,"elite-live-after-battle-popup");
 const offer=before.reward.relicOffers[0];await relic.locator(".pyramid-relic-choice").first().click();
 await relic.getByRole("button",{name:"Take "+offer.label}).click();
 await expect(relic).toHaveCount(0);await expect(result).toHaveCount(0);await expect(page.getByRole("region",{name:"Choose your next room"})).toBeVisible();
 expect((await runOf(f)).relics.filter(r=>r.id===offer.id)).toHaveLength(1);
 }finally{for(const fn of cleanup.reverse())await fn();}
});

test("Daily entry costs one ticket; repeat climbs have fresh maps and remain free",async({page})=>{
 const cleanup=[];try{
 const f=await battleRoomFixture(fn=>cleanup.push(fn),{seedPlayer(p){seed(p);p.tickets=1;}});
 await ui(page,f);
 const picker=page.getByRole("dialog",{name:"Enter the Battle Pyramid"});
 await expect(picker.getByRole("region",{name:"BP-eligible climb entry"})).toContainText("1 Ticket");
 await photo(page,"daily-challenge-entry");
 async function pick(label){
   await expect(picker.getByRole("region",{name:"Your Pyramid team"})).toContainText("3/3 selected");
   await picker.getByRole("button",{name:label}).click();
   await expect(page.getByRole("region",{name:"Choose your boon"})).toBeVisible();return await runOf(f);
 }
 const first=await pick("Start Climb");expect(first.rewardEligible).toBe(true);expect(first.entryDay).toBe(gameDay());expect((await f.ok("me",undefined,0)).tickets).toBe(0);
 await page.getByRole("button",{name:"Abandon run",exact:true}).click();await page.getByRole("button",{name:"Abandon expedition"}).click();
 await page.getByRole("button",{name:"Return to Frontier"}).click();
 const tile=page.getByRole("region",{name:"Battle Pyramid",exact:true});await expect(tile.locator(".frontier-facility-cost")).toHaveText("Free");await expect(tile.locator(".frontier-facility-subtitle,.pyramid-tile-collection,.pyramid-daily-timer")).toHaveCount(0);await tile.scrollIntoViewIfNeeded();await photo(page,"daily-practice-tile");await tile.getByRole("button").click();await clickPyramidHubAction(page);
 await expect(picker.getByRole("region",{name:"Repeat climb entry"})).toContainText("Free");await photo(page,"daily-practice-entry");
 const second=await pick("Start Climb");expect(second.rewardEligible).toBe(false);expect(second.map.nodes).not.toEqual(first.map.nodes);
 expect(second.boonOffers).toHaveLength(first.boonOffers.length);expect((await f.ok("me",undefined,0)).tickets).toBe(0);
 const boon=page.getByRole("region",{name:"Choose your boon"});await boon.locator(".pyramid-boon-choice").first().click();await boon.getByRole("button",{name:/^Choose /}).click();
 const hero=page.getByRole("region",{name:"Floor 1 of 30"});await expect(hero).not.toContainText("No BP");await expect(page.locator(".pyramid-page")).not.toContainText(/practice/i);await photo(page,"practice-map");
 await page.getByRole("button",{name:"Save & pause"}).click();await expect(tile.locator(".frontier-facility-cost")).toHaveText("Resume");
 await expect(tile.locator(".frontier-facility-subtitle,.pyramid-tile-collection,.pyramid-daily-timer")).toHaveCount(0);
 await tile.scrollIntoViewIfNeeded();await photo(page,"active-practice-frontier-tile");
 await tile.getByRole("button").click();await expect(page.getByRole("region",{name:"Choose your next room"})).toBeVisible();await expect(hubOf(page)).toHaveCount(0);

 }finally{for(const fn of cleanup.reverse())await fn()}
});
test("Practice actual battle summary awards no BP while preserving normal run progress and reward popup",async({page})=>{
 test.setTimeout(180000);const cleanup=[];try{
 const f=await battleRoomFixture(fn=>cleanup.push(fn),{seedPlayer(p){stage(p,18,0,true);}});
 const p=await ui(page,f),r=p.tower.pyramid.run;expect(r.rewardEligible).toBe(false);
 const {result,b}=await combat(page,f,nextNodeOf(r));await expect(result.getByLabel("No Battle Points awarded")).toHaveCount(0);await expect(result.getByText("BP eligible",{exact:true})).toHaveCount(0);await expect(result).not.toContainText(/practice/i);await expect(page.locator(".battle-tower-progress")).not.toContainText("No BP");await expect(result).not.toContainText("+2 BP");await photo(page,"practice-battle-summary");
 expect(b.tower.result.summary.bpEarned).toBe(0);await result.getByRole("button",{name:"Continue",exact:true}).click();await draftRegion(page).getByRole("button",{name:"Skip this reward"}).click();
 await expect(page.getByRole("button",{name:"Ascend to Floor 2"})).toBeEnabled();expect((await f.ok("me",undefined,0)).tower.bp).toBe(p.tower.bp);
 const spacing=await page.locator(".pyramid-page").evaluate(el=>{const h=el.querySelector(".pyramid-hero").getBoundingClientRect(),b=el.querySelector(".pyramid-continue").getBoundingClientRect(),t=el.querySelector(".pyramid-team-card").getBoundingClientRect();return {above:b.top-h.bottom,below:t.top-b.bottom}});
 expect(Math.abs(spacing.above-spacing.below)).toBeLessThanOrEqual(1);
 await originalPhoto(page,"descend-even-spacing");

 await expect(page.getByRole("button",{name:"End run",exact:true})).toBeVisible();
 }finally{for(const fn of cleanup.reverse())await fn()}
});


test("At daily reset the open entry dialog refreshes eligibility once and preserves a selected team",async({page})=>{
 const cleanup=[];try{
 const f=await battleRoomFixture(fn=>cleanup.push(fn),{seedPlayer(p){seed(p);p.tower.pyramid={dailyEntry:{day:gameDay()}};p.tickets=0;}});
 const boundary=Date.parse("2026-12-13T06:00:00Z"),start=boundary-3000;let crossed=false,resetReads=0;
 // Actual /me response, with only the daily clock metadata placed around
 // a synthetic midnight so no server process or real clock is changed.
 await ui(page,f,{fixedTime:new Date(start),transform:(u,r)=>{
  const entry=r.data?.tower?.pyramid?.dailyEntry;
  if(u.pathname==="/api/me"&&entry){if(crossed){resetReads++;Object.assign(entry,{day:"2026-12-13",used:false,eligible:true,resetAt:boundary+86400000});Object.assign(r.data.tower.pyramid,{entryTickets:1,canAffordEntry:false,freeToday:false});}else Object.assign(entry,{day:"2026-12-12",used:true,eligible:false,resetAt:boundary});}
 }});
 const picker=page.getByRole("dialog",{name:"Enter the Battle Pyramid"});await expect(picker.getByRole("region",{name:"Repeat climb entry"})).toBeVisible();
 await picker.getByRole("button",{name:"Remove Squirtle from Pyramid team"}).click();await picker.getByRole("button",{name:"Remove Bulbasaur from Pyramid team"}).click();await expect(picker.getByRole("button",{name:"Remove Charmander from Pyramid team"})).toBeVisible();
 crossed=true;await page.clock.setFixedTime(new Date(boundary+1000));
 await page.evaluate(()=>window.dispatchEvent(new Event("focus")));
 await expect(picker.getByRole("region",{name:"BP-eligible climb entry"})).toBeVisible({timeout:15000});
 await expect(picker.getByRole("button",{name:"Remove Charmander from Pyramid team"})).toBeVisible();await expect(picker.getByRole("button",{name:"Start Climb"})).toBeDisabled();await photo(page,"midnight-picker-refreshed");
 await page.waitForTimeout(1000);expect(resetReads).toBe(1);
 }finally{for(const fn of cleanup.reverse())await fn()}
});
test("Optional relics may be explicitly skipped in one tap; extract warns about cap and does not imply duplicate BP",async({page})=>{
 const cleanup=[];try{
 const f=await battleRoomFixture(fn=>cleanup.push(fn),{seedPlayer(p){const r=stage(p,5,0),elite=r.map.nodes.find(n=>n.floor===2&&n.kind==="elite"),first=r.nodes.find(n=>n.nextIds.includes(elite.id));const setup=pyramidBattleSetup(p,r,first.id);const b=new Battle({formatid:"gen4customgame",seed:[1,2,3,4]});b.setPlayer("p1",{name:p.name,team:setup.playerTeam});b.setPlayer("p2",{name:"CPU",team:setup.opponentTeam});useBasePP(b);applyPyramidConditions(b,r);for(const m of b.p2.pokemon){m.hp=0;m.fainted=true;}b.win("p1");settlePyramidBattle(p,{battle:b});b.destroy();act(p,r,"skipDraft");act(p,r,"descend");win(p,r,"elite");act(p,r,"skipDraft");}});
 await ui(page,f);const progress=page.getByRole("region",{name:"Expedition progression"}),popup=page.getByRole("dialog",{name:"Relic reward"});
 await expect(popup).toBeVisible();await expect(progress.getByRole("button",{name:"Ascend to Floor 3 · Skip choices",exact:true})).toBeDisabled();
 await photo(page,"skip-choice-direct");const before=await runOf(f);expect(before.reward.relicOffers.length).toBeGreaterThan(0);
 await page.reload();await openPyramid(page);await expect(popup).toBeVisible();
 expect((await runOf(f)).reward.relicOffers).toEqual(before.reward.relicOffers);
 await popup.getByRole("button",{name:"Skip this relic"}).click();await expect(popup).toHaveCount(0);
 const skipped=await runOf(f);expect(skipped.reward.relicSkipped).toBe(true);expect(skipped.reward.relicOffers).toEqual([]);expect(skipped.relics).toEqual(before.relics);
 await progress.getByRole("button",{name:"Ascend to Floor 3",exact:true}).click();await expect(page.getByRole("region",{name:"Choose your next room"})).toBeVisible();expect((await runOf(f)).floor).toBe(3);await expect(page.getByRole("dialog",{name:"Continue without rewards?"})).toHaveCount(0);
 const extract=page.getByRole("button",{name:"End run",exact:true});await expect(extract).toBeEnabled();await extract.click();
 const confirm=page.getByRole("dialog",{name:"Confirm extraction"});await expect(confirm).toContainText("subject to the daily cap");await expect(confirm).toContainText("already secured");await photo(page,"extract-confirmation-cap");
 await confirm.getByRole("button",{name:"Extract",exact:true}).click();await expect(page.getByRole("region",{name:"Pyramid expedition result"})).toBeVisible();const result=await f.ok("me",undefined,0);expect(result.tower.pyramid.run).toBeNull();expect(result.tower.pyramid.lastRun.reason).toBe("extracted");expect(result.tower.bp).toBe(result.tower.pyramid.lastRun.bankedBP);
 }finally{for(const fn of cleanup.reverse())await fn()}
});

test("Daily picker limits legendary and mythical starters, without spending entry; practice allows three",async({page})=>{
 const cleanup=[];try{
 const f=await battleRoomFixture(fn=>cleanup.push(fn),{seedPlayer(p){seed(p);p.tower.pyramid={collection:Object.fromEntries(["Mewtwo","Mew","Rayquaza","Machop","Gible"].map(species=>[species,{species,runs:0,damage:0,bestFloor:0}]))};p.tickets=1;}});
 await ui(page,f);const picker=page.getByRole("dialog",{name:"Enter the Battle Pyramid"});
 const pick=async(name)=>picker.getByRole("button",{name:"Select "+name+" from Pyramid team",exact:true}).click();const clear=async()=>{const remove=picker.locator(".pyramid-selected-remove");for(let i=0;i<3&&await remove.count();i++)await remove.first().click();};await clear();
 const ranked=picker.getByRole("button",{name:"Start Climb"});
 await pick("Mewtwo");await pick("Mew");await pick("Rayquaza");
 await expect(picker.getByLabel("Legendary / mythical starters: 3/1")).toContainText("3/1");
 await expect(ranked).toBeDisabled();await photo(page,"ranked-legendary-limit");
 const rejected=await f.call("pyramid/start",{collectionSpecies:["Mewtwo","Mew","Rayquaza"],rewardDraft:1},0);expect(rejected.status).toBe(400);
 expect((await f.ok("me",undefined,0)).tower.pyramid.dailyEntry.eligible).toBe(true);
 await picker.getByRole("button",{name:"Remove Mew from selected team",exact:true}).click();await picker.getByRole("button",{name:"Remove Rayquaza from selected team",exact:true}).click();
 await pick("Machop");await pick("Gible");await expect(ranked).toBeEnabled();await photo(page,"ranked-legendary-valid");await ranked.click();
 await expect(page.getByRole("region",{name:"Choose your boon"})).toBeVisible();
 await page.getByRole("button",{name:"Abandon run",exact:true}).click();await page.getByRole("button",{name:"Abandon expedition"}).click();await page.getByRole("button",{name:"Return to Frontier"}).click();
 await page.getByRole("region",{name:"Battle Pyramid",exact:true}).getByRole("button").click();await clickPyramidHubAction(page);await clear();
 await pick("Mewtwo");await pick("Mew");await pick("Rayquaza");
 const practice=picker.getByRole("button",{name:"Start Climb"});await expect(practice).toBeEnabled();await practice.click();
 await expect(page.getByRole("region",{name:"Choose your boon"})).toBeVisible();
 expect((await runOf(f)).team.map(x=>x.species)).toEqual(["Mewtwo","Mew","Rayquaza"]);
 expect((await runOf(f)).rewardEligible).toBe(false);
 }finally{for(const fn of cleanup.reverse())await fn()}
});

function seedActualRarityOffers(p,target){
 seed(p);
 for(let seedId=1;seedId<=160;seedId++){
  const q=structuredClone(p),r=startPyramid(q,{collectionSpecies:["Charmander","Squirtle","Bulbasaur"],rewardDraft:1},seedId,Date.now());
  r.supplies.ball=0;
  for(let i=0;i<8;i++){
   if(r.phase==="boon")act(q,r,"boon",{boonId:r.boonOffers[0].id});
   const node=(target==="relic"?r.nodes.find(n=>n.kind==="elite"):null)||r.nodes.find(n=>n.kind==="trainer")||r.nodes.find(n=>n.kind==="wild")||r.nodes.find(n=>n.kind==="elite")||r.nodes[0];if(!node)break;
   if(["wild","trainer","elite","champion"].includes(node.kind))win(q,r,node.kind);else pyramidBattleSetup(q,r,node.id);
   if(r.reward?.catch||r.reward?.recruit)act(q,r,"skipCatch");
   const offer=r.reward?.draftOffers||[],relics=r.reward?.relicOffers||[];
   if(target==="draft"&&offer.length===3&&new Set(offer.map(o=>o.rarity)).size===3){Object.assign(p,q);return;}
   if(target==="relic"&&relics.some(o=>o.rarity==="rare")&&relics.some(o=>o.rarity!=="rare")){
    if(offer.length)act(q,r,"skipDraft");
    Object.assign(p,q);return;
   }
   if(offer.length)act(q,r,"skipDraft");
   act(q,r,"descend");
  }
 }
 throw Error("No actual seeded mixed rarity "+target+" offers found");
}
test("Actual generated reward draft differentiates Common Uncommon Rare with explicit label and distinct color",async({page})=>{
 test.setTimeout(120000);const cleanup=[];try{
 const f=await battleRoomFixture(fn=>cleanup.push(fn),{seedPlayer(p){seedActualRarityOffers(p,"draft");}});
 const p=await ui(page,f),saved=page.getByRole("region",{name:"Saved battle summary"});await expect(saved).toBeVisible();await saved.getByRole("button",{name:"Continue",exact:true}).click();
 const draft=draftRegion(page);await expect(draft).toBeVisible();const cards=draft.locator(".pyramid-draft-offer");
 await expect(cards).toHaveCount(3);
 const expected=p.tower.pyramid.run.reward.draftOffers.map(o=>o.rarity);
 expect(new Set(expected).size).toBe(3);
 for(const key of ["common","uncommon","rare"]){const card=cards.filter({has:page.locator(".pyramid-rarity-pill[data-rarity='"+key+"']")});await expect(card).toHaveCount(1);await expect(card).toHaveAttribute("data-rarity",key);await expect(card).toContainText(key[0].toUpperCase()+key.slice(1));}
 const colors=await cards.evaluateAll(es=>es.map(e=>getComputedStyle(e.querySelector(".pyramid-rarity-pill")).color));expect(new Set(colors).size).toBe(3);
 await photo(page,"rarity-all-reward-choices");await page.setViewportSize({width:320,height:568});await expect(draft.getByRole("button",{name:"Skip this reward"})).toBeInViewport();await photo(page,"rarity-rewards-narrow");await page.setViewportSize({width:852,height:393});await photo(page,"rarity-rewards-landscape");await page.setViewportSize({width:393,height:852});
 await draft.getByRole("button",{name:"Skip this reward"}).click();expect((await runOf(f)).reward.draftSkipped).toBe(true);
 }finally{for(const fn of cleanup.reverse())await fn()}
});
test("Actual expanded relic choices display rarity and preserve the selected rarity in the real saved run",async({page})=>{
 test.setTimeout(120000);const cleanup=[];try{
 const f=await battleRoomFixture(fn=>cleanup.push(fn),{seedPlayer(p){seedActualRarityOffers(p,"relic");}});
 const p=await ui(page,f),section=page.getByRole("region",{name:"Choose a Pyramid Relic"});await expect(section).toBeVisible();
 const offers=p.tower.pyramid.run.reward.relicOffers,rare=offers.find(r=>r.rarity==="rare");expect(rare).toBeTruthy();
 for(const r of offers){const card=section.getByRole("button").filter({hasText:r.label}).first();await expect(card).toHaveAttribute("data-rarity",r.rarity);await expect(card.locator(".pyramid-rarity-pill")).toHaveText(r.rarity[0].toUpperCase()+r.rarity.slice(1));}
 await section.scrollIntoViewIfNeeded();await photo(page,"rarity-elite-relic-choices");
 await section.getByRole("button").filter({hasText:rare.label}).first().click();await section.getByRole("button",{name:"Take "+rare.label}).click();
 const run=await runOf(f);expect(run.relics.find(r=>r.id===rare.id).rarity).toBe("rare");
 }finally{for(const fn of cleanup.reverse())await fn()}
});


test("Earned EXP evolves before capture and reward draft, actual summary persists on reload",async({page})=>{
 test.setTimeout(120000);
 const cleanup=[];try{
  const f=await battleRoomFixture(fn=>cleanup.push(fn),{seedPlayer(p,i){
   if(i!==0)return;
   seed(p,["Mewtwo","Charizard","Blastoise"]);
   const r=startPyramid(p,{ids:p.party.slice(0,3).map(m=>m.id),rewardDraft:1},13,Date.now());
   pyramidAction(p,{id:r.id,revision:r.revision,action:"boon",boonId:r.boonOffers[0].id});
   r.boons=[];r.supplies.ball=0;r.floor=3;r.actFloor=3;
   r.team[1].level=15;r.team[2].level=15;
   r.team[0].level=18;r.team[0].maxhp=55;r.team[0].hp=55;
   const base=r.map.nodes.find(n=>n.floor===3&&n.kind==="wild")||r.map.nodes.find(n=>n.floor===3);
   const node={...base,kind:"wild",label:"Wild chamber",description:"Wild Pokémon"};
   r.map.nodes=r.map.nodes.map(n=>n.id===node.id?node:n);r.nodes=[node];r.map.current=[node.id];
  }});
  const p=await ui(page,f);const start=p.tower.pyramid.run;
  const {result}=await combat(page,f,start.nodes[0]);
  const evolved=result.getByRole("region",{name:"Pokémon evolved"});
  await expect(evolved).toBeVisible();await expect(evolved).toContainText("Charmander → Charmeleon");await expect(evolved).toContainText("Squirtle → Wartortle");
  await expect(evolved).toContainText("HP +");await expect(draftRegion(page)).toHaveCount(0);
  expect((await runOf(f)).team.map(m=>m.species)).toEqual(["Mewtwo","Charmeleon","Wartortle"]);
  await evolved.scrollIntoViewIfNeeded();await originalPhoto(page,"automatic-evolution-summary");
  await page.reload();if(!await page.getByRole("region",{name:"Saved battle summary"}).isVisible()) { if(!await page.locator(".pyramid-page").isVisible())await openPyramid(page); }
  const restored=page.getByRole("region",{name:"Pokémon evolved"});await expect(restored).toBeVisible({timeout:20000});await expect(restored).toContainText("Charmander → Charmeleon");
  await page.getByRole("region",{name:"Pyramid battle result"}).getByRole("button",{name:"Continue",exact:true}).click();await expect(draftRegion(page).locator(".pyramid-draft-offer")).toHaveCount(3);
 }finally{for(const fn of cleanup.reverse())await fn();}
});

test("Repeat run room receipt uses actual item pills and a short event description with no BP clutter",async({page})=>{
 test.setTimeout(120000);const cleanup=[];try{
 const f=await battleRoomFixture(fn=>cleanup.push(fn),{seedPlayer(p,i){
  if(i!==0)return;
  for(let seedId=1;seedId<100;seedId++){
   const r=stage(p,seedId,0,true);r.floor=5;r.actFloor=5;r.supplies.ball=0;r.supplies.potion=0;r.boons=[];r.relics=[];
   const base=r.map.nodes.find(n=>n.floor===5&&n.kind==="event")||r.map.nodes.find(n=>n.floor===5);
   const node={...base,kind:"event",label:"Ancient shrine",description:"Discover a random event"};
   r.map.nodes=r.map.nodes.map(n=>n.id===node.id?node:n);r.nodes=[node];r.map.current=[node.id];
   const trial=structuredClone(p),tr=trial.tower.pyramid.run;pyramidBattleSetup(trial,tr,node.id);
   if(tr.reward.roomReceipt.title==="Hidden cache")break;
  }
 }});
 const p=await ui(page,f),r=p.tower.pyramid.run;expect(r.rewardEligible).toBe(false);
 const map=page.getByRole("region",{name:"Choose your next room"});await map.locator(`button[data-node-id="${r.nodes[0].id}"]`).click();await map.getByRole("button",{name:/^Enter /}).click();
 const area=page.getByRole("region",{name:"Floor rewards",exact:true});await expect(area).toBeVisible();
 await expect(area.getByRole("heading",{name:"Hidden cache"})).toBeVisible();
 await expect(area).toContainText("An abandoned satchel holds useful supplies.");await expect(area).toContainText("Floor 5 complete");
 const pills=area.locator(".pyramid-room-pill");await expect(pills).toHaveCount(2);await expect(pills.filter({hasText:"Poké Ball"})).toContainText("×2");await expect(pills.filter({hasText:"Potion"})).toContainText("×1");
 await expect(page.locator(".pyramid-page")).not.toContainText("No BP");
 const settled=await runOf(f);expect(settled.reward.roomReceipt.supplies).toEqual([{id:"potion",quantity:1},{id:"ball",quantity:2}]);
 await area.scrollIntoViewIfNeeded();await originalPhoto(page,"event-hidden-cache");
 await page.setViewportSize({width:320,height:568});await expect(area).toBeVisible();expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);await originalPhoto(page,"event-hidden-cache-320");
 await page.setViewportSize({width:393,height:852});
 await page.reload();if(!await area.isVisible()&&!await page.locator(".pyramid-page").isVisible())await openPyramid(page);
 await expect(area).toBeVisible();await expect(pills).toHaveCount(2);expect((await runOf(f)).reward.roomReceipt).toEqual(settled.reward.roomReceipt);
 await expect(page.getByRole("button",{name:"Ascend to Floor 6"})).toBeEnabled();expect((await f.ok("me",undefined,0)).tower.bp).toBe(p.tower.bp);
 const bag=page.getByRole("region",{name:"Pyramid run-only supplies"});
 const ball=bag.locator(".pyramid-supply-grid>span").filter({hasText:"Poké Ball"});
 await expect(ball).not.toHaveAttribute("data-inapplicable","true");
 const team=page.getByRole("region",{name:"Expedition team"});
 await team.getByRole("button",{name:"Select Mewtwo for items"}).click();
 await expect(ball).toHaveAttribute("data-inapplicable","true");expect(await ball.evaluate(el=>getComputedStyle(el).opacity)).toBe("0.6");
 await expect(bag.getByRole("button",{name:"Use Poké Ball on Mewtwo"})).toHaveCount(0);
 await ball.evaluate(el=>el.scrollIntoView({block:"center"}));await originalPhoto(page,"event-ball-disabled");
 expect((await runOf(f)).supplies.ball).toBe(settled.supplies.ball);

 }finally{for(const fn of cleanup.reverse())await fn();}
});


test("A player with no expedition ticket sees the paid daily entry and cannot accidentally consume it",async({page})=>{
 const cleanup=[];try{
 const f=await battleRoomFixture(fn=>cleanup.push(fn),{seedPlayer(p){seed(p);p.tickets=0;}});
 await ui(page,f);const picker=page.getByRole("dialog",{name:"Enter the Battle Pyramid"});
 await expect(picker.getByRole("region",{name:"BP-eligible climb entry"})).toContainText("1 Ticket");await expect(picker.getByText(/You need 1 expedition ticket/)).toBeVisible();await expect(picker.getByRole("button",{name:"Start Climb"})).toBeDisabled();
 const saved=await f.ok("me",undefined,0);expect(saved.tickets).toBe(0);expect(saved.tower.pyramid.dailyEntry.eligible).toBe(true);expect(saved.tower.pyramid.run).toBeNull();
 await originalPhoto(page,"pyramid-no-ticket");
 }finally{for(const fn of cleanup.reverse())await fn();}
});

test("Modern Act I Champion result displays guaranteed party recovery before relic popup",async({page})=>{
 const cleanup=[];try{
 const f=await battleRoomFixture(fn=>cleanup.push(fn),{seedPlayer(p,i){if(i!==0)return;seed(p);
 const r=startPyramid(p,{collectionSpecies:["Charmander","Squirtle","Bulbasaur"],rewardDraft:1,expeditionVersion:1},22,Date.now());act(p,r,"boon",{boonId:r.boonOffers[0].id,expeditionVersion:1});
 r.boons=[];r.relics=[];r.floor=10;r.act=1;r.actFloor=10;r.team[0].hp=1;r.team[0].status="par";
 for(const m of r.team)for(const move of m.moves)move.pp=1;
 const node={id:"10-1-lane-0",kind:"champion",floor:10,room:1,column:0,nextIds:[]};r.nodes=[node];r.map.current=[node.id];
 win(p,r,"champion");
 }});
 const p=await ui(page,f),run=p.tower.pyramid.run;
 expect(run.reward.championRecovery?.hpRestored).toBeGreaterThan(0);expect(run.reward.championRecovery?.ppRestored).toBeGreaterThan(0);
 const summary=page.getByRole("region",{name:"Saved battle summary"}),receipt=summary.getByRole("region",{name:"Champion recovery"});
 await expect(receipt).toContainText("Party restored");await expect(receipt).toContainText("Full HP & PP");
 await expect(summary.getByText("Battle Breakdown",{exact:true})).toHaveCount(0);
 await photo(page,"champion-party-recovery");await summary.getByRole("button",{name:"Continue",exact:true}).click();
 await page.getByRole("dialog",{name:"Encounter reward"}).getByRole("button",{name:"Skip this reward"}).click();
 await expect(page.getByRole("dialog",{name:"Relic reward"})).toBeVisible();
 await page.getByRole("button",{name:"Skip this relic"}).click();await expect(page.getByRole("dialog",{name:"Relic reward"})).toHaveCount(0);
 expect((await runOf(f)).team.every(m=>m.hp===m.maxhp&&m.moves.every(x=>x.pp===x.maxpp))).toBe(true);
 }finally{for(const fn of cleanup.reverse())await fn()}
});

for(const floor of [10,20,30])test((floor===30?"Saved b612":"Modern")+" Champion Floor "+floor+" presents three distinct relics and records one discovery",async({page})=>{
 test.setTimeout(90000);const cleanup=[];try{
 const f=await battleRoomFixture(fn=>cleanup.push(fn),{seedPlayer(p){
  seed(p);const r=startPyramid(p,{collectionSpecies:["Charmander","Squirtle","Bulbasaur"],rewardDraft:1,expeditionVersion:1},floor+13,Date.now());
  if(floor===30)delete r.refinementVersion; // preserve the old saved summit contract
  const modernAct=(action,extra={})=>act(p,r,action,{expeditionVersion:1,...extra});
  modernAct("boon",{boonId:r.boonOffers[0].id});
  r.floor=floor;r.act=Math.ceil(floor/10);r.actFloor=10;
  const node={id:floor+"-1-lane-0",kind:"champion",floor,room:1,column:0,nextIds:[]};r.nodes=[node];r.map.current=[node.id];
  win(p,r,"champion");if(r.reward.draftOffers?.length)modernAct("skipDraft");
 }});
 const p=await ui(page,f),section=page.getByRole("region",{name:"Choose a Pyramid Relic"}),offers=p.tower.pyramid.run.reward.relicOffers;
 expect(offers).toHaveLength(3);await expect(section).toBeVisible();const cards=section.locator(".pyramid-relic-choice");await expect(cards).toHaveCount(3);
 await expect(section).toContainText("Choose One Relic");if(floor===30)await expect(section).toContainText(/Discover one relic in your Journal/);
 for(const size of [{width:393,height:852},{width:320,height:568},{width:852,height:393}]){
   await page.setViewportSize(size);await section.scrollIntoViewIfNeeded();
   expect(await section.evaluate(el=>el.scrollWidth<=el.clientWidth+1)).toBe(true);
   for(const card of await cards.all())expect(await card.evaluate(el=>el.scrollWidth<=el.clientWidth+1)).toBe(true);
   await originalPhoto(page,"champion-"+floor+"-relics-"+size.width);
 }
 await page.setViewportSize({width:393,height:852});await cards.first().click();await section.getByRole("button",{name:"Take "+offers[0].label}).click();
 const run=await runOf(f);expect(run.reward.relicOffers).toHaveLength(0);expect(run.relics.find(r=>r.id===offers[0].id)).toBeTruthy();
 expect((await f.ok("me",undefined,0)).tower.pyramid.relicJournal.find(r=>r.id===offers[0].id)).toBeTruthy();
 }finally{for(const fn of cleanup.reverse())await fn()}
});
