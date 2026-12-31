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
function stage(p,seedId=10,balls=0,practice=false,modern=false){
 seed(p,["Mewtwo","Machop","Gible"]);if(practice){p.tower.pyramid={dailyEntry:{day:gameDay()}};}
 const r=startPyramid(p,{collectionSpecies:["Charmander","Squirtle","Bulbasaur"],rewardDraft:1,...(modern?{expeditionVersion:1}:{})},seedId,Date.now());
 pyramidAction(p,{id:r.id,revision:r.revision,action:"boon",...(modern?{expeditionVersion:1}:{}),boonId:r.boonOffers.find(b=>!["calming","prospector"].includes(b.id)).id});
 r.supplies.ball=balls;
 return r;
}
const act=(p,r,action,extra={})=>pyramidAction(p,{id:r.id,revision:r.revision,action,...(r.expeditionVersion===1?{expeditionVersion:1}:{}),...extra});
function win(p,r,kind){
 const n=r.nodes.find(n=>n.kind===kind),setup=pyramidBattleSetup(p,r,n.id);
 const b=new Battle({formatid:"gen4customgame",seed:[1,2,3,4]});b.setPlayer("p1",{name:p.name,team:setup.playerTeam});b.setPlayer("p2",{name:"Pyramid CPU",team:setup.opponentTeam});useBasePP(b);applyPyramidConditions(b,r);for(const m of b.p2.pokemon){m.hp=0;m.fainted=true;}b.win("p1");settlePyramidBattle(p,{battle:b});b.destroy();
}
async function ui(page,f,{fixedTime=new Date("2026-12-12T16:00:00Z"),transform,movingClock=false}={}){
 const profile=await f.ok("me",undefined,0);if(movingClock)await page.addInitScript(time=>{const NativeDate=Date,offset=time-NativeDate.now();class MovingDate extends NativeDate{constructor(...args){super(...(args.length?args:[NativeDate.now()+offset]));}static now(){return NativeDate.now()+offset;}}window.Date=MovingDate;},fixedTime.valueOf());else await page.clock.setFixedTime(fixedTime);await page.emulateMedia({colorScheme:"dark",reducedMotion:"reduce"});
 await page.route("**/api/**",async route=>{const req=route.request(),u=new URL(req.url());const r=await f.call(u.pathname.slice(5)+u.search,req.method()==="GET"?undefined:req.postDataJSON(),undefined,req.headers().authorization?.replace(/^Bearer /,""));if(r.data?.seasonView)r.data.seasonView.announcement=null;if(u.pathname==="/api/frontier/seasons/status"&&r.data)r.data.announcement=null;if(transform)transform(u,r);return route.fulfill(r.status===204?{status:204}:{status:r.status,json:r.data});});
 await page.addInitScript(({token,id})=>{Object.assign(localStorage,{"rivals.token":token,"rivals.token.server":"","rivals.palette":"rivals","rivals.appearance":"dark","rivals.whats-changed.v1":"999.9.9","rivals.refreshed-motion.v1":"0","rivals.game-preferences.v1":JSON.stringify({battleSpeed:3,textSpeed:"instant",muteByDefault:true,visualStyle:"gen3"}),"rivals.tipsSeen.v1":JSON.stringify(["pokemon","research","journal","quests","friends","battle","battle-shortcut","oak-lab","trainers","idle"])});localStorage.setItem("rivals.welcome.v1:"+id,"1");},{token:f.tokens[0],id:profile.trainerId||profile.name});
 await page.addLocatorHandler(page.getByRole("button",{name:"Got it",exact:true}),b=>b.click());
 await page.addLocatorHandler(page.getByRole("dialog").filter({has:page.getByRole("heading",{name:/Champion of Hoenn|Champion of Sinnoh|Grand Champion|Season/})}).getByRole("button",{name:"Continue",exact:true}),b=>b.click(),{noWaitAfter:true});
 await page.goto("/",{waitUntil:"domcontentloaded"});await openPyramid(page);
 return profile;
}
async function openPyramid(page){await page.getByRole("navigation",{name:"Main navigation"}).getByRole("button",{name:/^Battles/}).click();await page.getByRole("button",{name:"Explore the Frontier"}).click();await page.getByRole("region",{name:"Battle Pyramid",exact:true}).getByRole("button").click();await clickPyramidHubAction(page);}

function prepareWin(p,practice){
 const r=stage(p,18,0,practice);let kind=r.nodes.find(n=>n.kind==="wild")?"wild":r.nodes.find(n=>["trainer","elite"].includes(n.kind)).kind;
 // Real engine settlement; record realistic starter damage and KOs through
 // the public run receipt shape, not through a renderer or mocked result.
 win(p,r,kind);if(r.reward.catch)act(p,r,"skipCatch");if(r.reward.draftOffers?.length)act(p,r,"skipDraft");
 return r;
}
async function snapshot(page,key){await photo(page,key)}
for(const practice of [true,false])test(`Single contextual end control preserves ${practice?"practice mastery":"safe BP"} and renders an actual receipt`,async({page})=>{
 const cleanup=[];try{
 const f=await battleRoomFixture(fn=>cleanup.push(fn),{seedPlayer:p=>prepareWin(p,practice)});
 const before=await ui(page,f),run=before.tower.pyramid.run;
 expect(run.cleared).toBe(1);expect(run.rewardEligible).toBe(!practice);expect(run.phase).toBe("reward");
 const progress=page.getByRole("region",{name:"Expedition progression"}),end=page.getByRole("button",{name:"End run",exact:true});
 const direct=page.getByRole("region",{name:"Choose your next room"});if(await direct.count()){await expect(direct.getByRole("button").first()).toBeVisible();}else{await expect(progress.getByRole("button",{name:/Ascend to Floor 2/})).toBeVisible();await expect(progress.getByRole("button")).toHaveCount(1);}await expect(page.getByText(/HP, PP and status carry forward/)).toHaveCount(0);
 await expect(end).toHaveCount(1);await expect(page.getByRole("button",{name:"Abandon run",exact:true})).toHaveCount(0);
 const detail=page.getByLabel("Expedition details").locator("summary").first();await detail.scrollIntoViewIfNeeded();expect((await detail.boundingBox()).height).toBeLessThanOrEqual(60);expect((await detail.boundingBox()).height).toBeGreaterThanOrEqual(44);
 await end.scrollIntoViewIfNeeded();await end.evaluate(e=>{for(let p=e.parentElement;p;p=p.parentElement){if(/auto|scroll/.test(getComputedStyle(p).overflowY)&&p.scrollHeight>p.clientHeight){p.scrollTop=p.scrollHeight;return;}}window.scrollTo(0,document.scrollingElement.scrollHeight);});expect((await end.boundingBox()).height).toBeGreaterThanOrEqual(44);await snapshot(page,practice?"practice-controls":"daily-controls");
 await detail.click();await expect(page.getByText("Expedition log",{exact:true})).toBeVisible();await detail.click();
 await end.click();const dialog=page.getByRole("dialog",{name:"Confirm extraction"});await expect(dialog).toBeVisible();await expect(dialog).not.toContainText(/practice/i);await snapshot(page,practice?"practice-confirm":"daily-confirm");
 if(!practice)await expect(dialog).toContainText("+2 BP on extraction · 2 BP this run");
 await dialog.getByRole("button",{name:"Stay here"}).click();expect((await f.ok("me",undefined,0)).tower.pyramid.run.revision).toBe(run.revision);
 await end.click();await dialog.getByRole("button",{name:practice?"End run":"Extract",exact:true}).click();
 const receipt=page.getByRole("region",{name:"Pyramid expedition result"});await expect(receipt.getByRole("heading",{name:"Safe extraction"})).toBeVisible();
 const after=await f.ok("me",undefined,0),last=after.tower.pyramid.lastRun;
 expect(after.tower.pyramid.run).toBeNull();expect(last.reason).toBe("extracted");expect(last.cleared).toBe(1);
 expect(after.tower.bp-before.tower.bp).toBe(practice?0:last.bankedBP-run.bankedBP);
 await expect(receipt.getByLabel("Mastery progress")).toContainText("Charmander");await expect(receipt.getByLabel("Mastery progress")).toContainText("Squirtle");
 if(practice){await expect(receipt).not.toContainText(/practice/i);await expect(receipt).not.toContainText("No BP");await expect(receipt.getByText(/BP total/)).toHaveCount(0);}else await expect(receipt).toContainText(last.bankedBP+" BP");
 await expect(receipt.locator(".pyramid-receipt-ticks i.done")).toHaveCount(1);
 await expect(receipt.getByRole("button",{name:"Return to Frontier"})).toBeEnabled();
 await snapshot(page,practice?"practice-result":"daily-result");
 await receipt.locator("details summary").click();await expect(receipt.getByText("Money earned",{exact:true})).toBeVisible();await expect(receipt.getByText("Left behind",{exact:true})).toBeVisible();await snapshot(page,practice?"practice-expanded":"daily-expanded");
 await receipt.locator("details summary").click();
 for(const [w,h] of [[320,568],[852,393]]){await page.setViewportSize({width:w,height:h});await receipt.getByRole("button",{name:"Return to Frontier"}).scrollIntoViewIfNeeded();expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);await snapshot(page,(practice?"practice-":"daily-")+w)}
 await page.setViewportSize({width:393,height:852});
 await receipt.getByRole("button",{name:"Return to Frontier"}).click();await expect(page.getByRole("region",{name:"Battle Pyramid",exact:true})).toBeVisible();
 expect(after.items).toEqual(before.items);const stableParty=p=>p.party.map(m=>({...m,condition:{...m.condition,asOf:0}}));expect(stableParty(after)).toEqual(stableParty(before));
 }finally{for(const fn of cleanup.reverse())await fn()}
});
test("Before a floor is cleared the single bottom action confirms abandonment, not extraction",async({page})=>{
 const cleanup=[];try{
 const f=await battleRoomFixture(fn=>cleanup.push(fn),{seedPlayer:p=>stage(p,19,0,false)});
 await ui(page,f);const abandon=page.getByRole("button",{name:"Abandon run",exact:true});await expect(abandon).toHaveCount(1);await expect(page.getByRole("button",{name:"End run",exact:true})).toHaveCount(0);await abandon.click();const d=page.getByRole("dialog",{name:"Confirm abandonment"});await expect(d).toContainText("unbanked BP is forfeited");await d.getByRole("button",{name:"Stay here"}).click();await expect(abandon).toBeVisible();await abandon.click();await d.getByRole("button",{name:"Abandon expedition"}).click();const receipt=page.getByRole("region",{name:"Pyramid expedition result"});await expect(receipt).toContainText("Run abandoned");expect((await f.ok("me",undefined,0)).tower.pyramid.lastRun.reason).toBe("abandoned");await snapshot(page,"abandon-result");
 }finally{for(const fn of cleanup.reverse())await fn()}
});

test("First team tap selects an item target; second opens details; use run supplies directly without changing lead",async({page})=>{
 const cleanup=[];try{
 const f=await battleRoomFixture(fn=>cleanup.push(fn),{seedPlayer(p){const r=prepareWin(p,true);r.team[0].moves[0].pp-=5;r.team[1].hp=Math.max(1,r.team[1].maxhp-8);r.supplies.potion=2;r.supplies.ether=1;}});
 const before=await ui(page,f),run=before.tower.pyramid.run,team=page.getByRole("region",{name:"Expedition team"}),bag=page.getByRole("region",{name:"Pyramid run-only supplies"});
 const squirtle=team.getByRole("button",{name:"Select Squirtle for items"});await squirtle.click();await expect(page.getByRole("dialog",{name:/Pokémon details/})).toHaveCount(0);await expect(team.getByRole("button",{name:/View Squirtle.*details/})).toHaveAttribute("aria-pressed","true");
 await expect(team.getByRole("button",{name:"Charmander is lead"})).toBeVisible();expect((await f.ok("me",undefined,0)).tower.pyramid.run.revision).toBe(run.revision);
 await expect(bag).toContainText("Use on Squirtle");const potion=bag.getByRole("button",{name:"Use Potion on Squirtle"});await expect(potion).toBeEnabled();await expect(bag.getByRole("button",{name:"Use Ether on Squirtle"})).toBeDisabled();
 await potion.scrollIntoViewIfNeeded();await snapshot(page,"selected-item-target");await potion.click();
 await expect.poll(async()=>(await f.ok("me",undefined,0)).tower.pyramid.run.supplies.potion).toBe(1);
 const healed=(await f.ok("me",undefined,0)).tower.pyramid.run;expect(healed.team[1].hp).toBe(healed.team[1].maxhp);expect(healed.team[0].hp).toBe(run.team[0].hp);await expect(potion).toBeDisabled();
 await team.getByRole("button",{name:/View Squirtle.*details/}).click();const close=page.getByRole("button",{name:"Close Pokémon details"});await expect(close).toBeVisible();await close.click();
 await expect(team.getByRole("button",{name:/View Squirtle.*details/})).toHaveAttribute("aria-pressed","true");
 await team.getByRole("button",{name:"Select Charmander for items"}).click();await expect(bag).toContainText("Use on Charmander");await expect(team.getByRole("button",{name:"Charmander is lead"})).toBeVisible();
 await bag.getByRole("button",{name:"Use Ether on Charmander"}).click();const ether=page.getByRole("dialog",{name:"Restore PP for Charmander"});const move=ether.getByRole("button",{name:new RegExp(run.team[0].moves[0].id==="scratch"?"Scratch":"Tackle","i")});await expect(move).toBeEnabled();await snapshot(page,"selected-ether-move");await move.click();
 await expect.poll(async()=>(await f.ok("me",undefined,0)).tower.pyramid.run.supplies.ether||0).toBe(0);const after=await f.ok("me",undefined,0);expect(after.tower.pyramid.run.team[0].moves[0].pp).toBe(run.team[0].moves[0].maxpp);expect(after.items).toEqual(before.items);
 }finally{for(const fn of cleanup.reverse())await fn()}
});

test("Summit uses the single Finish expedition action and shows an accurate completed receipt",async({page})=>{
 test.setTimeout(90000);const cleanup=[];try{
 const f=await battleRoomFixture(fn=>cleanup.push(fn),{seedPlayer(p,i){if(i!==0){seed(p);return;}
 const r=stage(p,31,0,false,true);
 for(let floor=1;floor<=30;floor++){
   if(r.phase==="boon")act(p,r,"boon",{boonId:r.boonOffers[0].id});
   const n=r.nodes.find(n=>["wild","trainer","elite","guardian","champion"].includes(n.kind))||r.nodes[0];
   if(["wild","trainer","elite","guardian","champion"].includes(n.kind))win(p,r,n.kind);else pyramidBattleSetup(p,r,n.id);
   if(r.reward.catch)act(p,r,"skipCatch");
   if(r.reward.draftOffers?.length)act(p,r,"skipDraft");
   if(floor<30)act(p,r,"descend");
 }
 }});
 const before=await ui(page,f),r=before.tower.pyramid.run;expect(r.cleared).toBe(30);expect(r.reward.summit).toBe(true);expect(r.reward.draftOffers).toEqual([]);expect(r.reward.relicOffers).toEqual([]);expect(r.champions).toHaveLength(3);
 const progress=page.getByRole("region",{name:"Expedition progression"});await expect(progress.getByRole("button",{name:/Finish expedition/})).toBeVisible();await expect(page.getByRole("button",{name:"End run",exact:true})).toHaveCount(0);await expect(page.getByRole("button",{name:"Abandon run",exact:true})).toHaveCount(0);
 await progress.getByRole("button",{name:/Finish expedition/}).click();const d=page.getByRole("dialog",{name:"Finish expedition?"});await expect(d).toContainText("Summit conquered");await d.getByRole("button",{name:"Finish expedition",exact:true}).click();
 const receipt=page.getByRole("region",{name:"Pyramid expedition result"});await expect(receipt).toContainText("Summit conquered");await expect(receipt).toContainText("New personal best · Floor 30");await expect(receipt.getByRole("region",{name:"New relic drops unlocked"})).toContainText("Campfire Token");await expect(receipt.locator(".pyramid-receipt-ticks i.done")).toHaveCount(30);const after=await f.ok("me",undefined,0);expect(after.tower.pyramid.lastRun.reason).toBe("victory");expect(after.tower.pyramid.lastRun.champions).toHaveLength(3);await snapshot(page,"summit-result");
 }finally{for(const fn of cleanup.reverse())await fn()}
});
