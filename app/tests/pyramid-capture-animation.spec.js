import {hubOf,clickPyramidHubAction} from "./support/pyramid-hub.js";
import {test,expect} from "@playwright/test";
import {Battle} from "@pkmn/sim";
import {gameDay} from "../shared/reset-clock.js";
import {useBasePP} from "../shared/battle.js";
import {battleRoomFixture} from "../server/test-support/battle-room-fixture.js";
import {startPyramid,pyramidAction,pyramidBattleSetup,settlePyramidBattle,applyPyramidConditions,PYRAMID_START_SUPPLIES} from "../shared/battle-pyramid.js";
const photo=async(page,key)=>{await page.waitForTimeout(250);return process.env.PYRAMID_QA&&page.screenshot({path:process.env.PYRAMID_QA+"/"+key+".png",scale:"css",animations:"disabled"});};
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
async function ui(page,f,{fixedTime=new Date("2026-12-12T16:00:00Z"),transform,speed=3,reduced=false}={}){
 const profile=await f.ok("me",undefined,0);
 await page.addInitScript(time=>{const NativeDate=Date,offset=time-NativeDate.now();class MovingDate extends NativeDate{constructor(...args){super(...(args.length?args:[NativeDate.now()+offset]));}static now(){return NativeDate.now()+offset;}}window.Date=MovingDate;},fixedTime.valueOf());
 await page.emulateMedia({colorScheme:"dark",reducedMotion:reduced?"reduce":"no-preference"});
 await page.route("**/api/**",async route=>{const req=route.request(),u=new URL(req.url());const r=await f.call(u.pathname.slice(5)+u.search,req.method()==="GET"?undefined:req.postDataJSON(),undefined,req.headers().authorization?.replace(/^Bearer /,""));if(r.data?.seasonView)r.data.seasonView.announcement=null;if(u.pathname==="/api/frontier/seasons/status"&&r.data)r.data.announcement=null;if(transform)transform(u,r);return route.fulfill(r.status===204?{status:204}:{status:r.status,json:r.data});});
 await page.addInitScript(({token,id,speed})=>{Object.assign(localStorage,{"rivals.token":token,"rivals.token.server":"","rivals.palette":"rivals","rivals.appearance":"dark","rivals.whats-changed.v1":"999.9.9","rivals.refreshed-motion.v1":"0","rivals.game-preferences.v1":JSON.stringify({battleSpeed:speed,textSpeed:"instant",muteByDefault:true,visualStyle:"gen3"}),"rivals.tipsSeen.v1":JSON.stringify(["pokemon","research","journal","quests","friends","battle","battle-shortcut","oak-lab","trainers","idle"])});localStorage.setItem("rivals.welcome.v1:"+id,"1");},{token:f.tokens[0],id:profile.trainerId||profile.name,speed});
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

test("real Pyramid wild entrance does not throw an enemy ball; defeated wild remains visible then ordinary capture phases and restore",async({page})=>{
 test.setTimeout(180000);page.on("pageerror",e=>console.log("PAGEERROR",e.stack));page.on("console",m=>{if(m.type()==="error")console.log("CONSOLE",m.text());});const cleanup=[];try{
 const f=await battleRoomFixture(fn=>cleanup.push(fn),{seedPlayer(p){stage(p,40,4);}});
 const profile=await ui(page,f),start=profile.tower.pyramid.run;
 await page.evaluate(()=>{window.pyramidPhases=[];new MutationObserver(records=>{for(const r of records){const el=r.target;if(!el.matches?.(".battle-canvas"))continue;window.pyramidPhases.push([r.attributeName,r.oldValue,el.getAttribute(r.attributeName)]);}}).observe(document.body,{subtree:true,attributes:true,attributeOldValue:true,attributeFilter:["data-trainer-sendout","data-introduction","data-pyramid-recruit-visible","data-capture-phase","data-capture-rocks","data-capture-ball","data-pyramid-recruit-phase","data-pyramid-ball-visible"]});});
 const {result,b}=await combat(page,f,nextNodeOf(start));
 const arena=page.locator(".battle-canvas");
 await expect(arena).toHaveAttribute("data-pyramid-recruit-visible","true");
 const phases=await page.evaluate(()=>window.pyramidPhases);
 expect(phases.some(p=>p[0]==="data-introduction"&&(p[1]==="wild"||p[2]==="wild"))).toBeTruthy();
 expect(phases.filter(p=>p[0]==="data-trainer-sendout").some(p=>p.includes("opponent"))).toBeFalsy();
 const motion=phases.filter(p=>p[0]==="data-pyramid-recruit-phase").map(p=>p[2]);
 expect(motion).toEqual(expect.arrayContaining(["weakened","victory","available"]));
 expect(motion.indexOf("weakened")).toBeLessThan(motion.indexOf("victory"));expect(motion.indexOf("victory")).toBeLessThan(motion.indexOf("available"));
 expect(motion).not.toContain("fainted");expect(motion).not.toContain("recovering");
 const weakened=phases.findIndex(p=>p[0]==="data-pyramid-recruit-phase"&&p[2]==="weakened");expect(phases.slice(weakened).filter(p=>p[0]==="data-pyramid-recruit-visible"&&p[2]==="false")).toHaveLength(0);
 const before=await runOf(f);expect(before.reward.captureScene.opponent.species).toBe(b.opponent.species);
 await photo(page,"wild-reappeared");
 const button=result.getByRole("button",{name:"Throw Poké Ball"});
 await button.click();
 await expect(arena).toHaveAttribute("data-capture-ball","basic");
 await expect.poll(async()=>await page.evaluate(()=>window.pyramidPhases.some(p=>p[0]==="data-capture-phase"&&p.includes("rocking"))),{timeout:15000}).toBe(true);
 await photo(page,"wild-ball-shakes");
 await expect.poll(async()=>await page.evaluate(()=>window.pyramidPhases.some(p=>p[0]==="data-capture-phase"&&(p.includes("caught")||p.includes("breakout"))))).toBe(true);
 const after=await runOf(f);expect(after.supplies.ball).toBe(3);
 if(after.reward.catch){await expect(result.getByRole("button",{name:"Throw again"})).toBeEnabled();await page.reload();await expect(page.locator(".opening-animation")).toHaveCount(0,{timeout:15000});if(!(await page.getByRole("region",{name:"Saved battle summary"}).isVisible()))await openPyramid(page);
 const saved=page.getByRole("region",{name:"Saved battle summary"});await expect(saved.locator(".battle-canvas")).toHaveAttribute("data-pyramid-recruit-visible","true");await expect(saved.getByRole("button",{name:"Throw again"})).toBeEnabled();await photo(page,"wild-resume");await saved.getByRole("button",{name:"Leave wild Pokémon"}).click();await expect(saved.locator(".battle-canvas")).toHaveAttribute("data-pyramid-recruit-visible","false");}
 else{await expect(result.getByRole("button",{name:/Keep current team|Continue/}).first()).toBeEnabled();}
 expect((await runOf(f)).supplies.ball).toBe(3);expect((await f.ok("me",undefined,0)).items).toEqual(profile.items);
 }finally{for(const fn of cleanup.reverse())await fn()}
});
test("restored wild Great Ball breaks free and Ultra Ball catches after shakes; exactly one debit per request",async({page})=>{
 test.setTimeout(120000);const cleanup=[];try{
 const f=await battleRoomFixture(fn=>cleanup.push(fn),{seedPlayer(p){
  for(let i=1;i<=200;i++){
   const q=structuredClone(p),r=stage(q,i,1);if(!r.nodes.some(n=>n.kind==="wild"))continue;
   r.supplies.greatBall=2;r.supplies.ultraBall=2;win(q,r,"wild");
   const saved=structuredClone(q);act(q,r,"catch",{ball:"greatBall"});
   if(r.reward.catchOutcome!=="failed")continue;
   act(q,r,"catch",{ball:"ultraBall"});if(r.reward.catchOutcome==="caught"){Object.assign(p,saved);return;}
  }
  throw Error("No deterministic Great failure / Ultra success fixture");
 }});
 const profile=await ui(page,f),original=profile.tower.pyramid.run;
 const saved=page.getByRole("region",{name:"Saved battle summary"}),arena=saved.locator(".battle-canvas");
 await expect(arena).toHaveAttribute("data-pyramid-recruit-visible","true");await expect(arena).toHaveAttribute("data-pyramid-recruit-phase","available");
 const seen=await arena.evaluateHandle(el=>{const a=[];new MutationObserver(rs=>{for(const r of rs)a.push([r.attributeName,r.oldValue,el.getAttribute(r.attributeName)]);}).observe(el,{attributes:true,attributeOldValue:true,attributeFilter:["data-capture-phase","data-capture-rocks"]});return a;});
 await expect(saved.locator(".pyramid-ball-count")).toHaveCount(0);const ballOptions=saved.locator(".pyramid-ball-options"),great=ballOptions.getByRole("button",{name:/Great Ball ×2/});
 const basic=ballOptions.getByRole("button",{name:/Poké Ball ×1/});await expect(basic).toHaveAttribute("aria-pressed","true");await great.click();await expect(great).toHaveAttribute("aria-pressed","true");await expect(basic).toHaveAttribute("aria-pressed","false");
 const styles=await ballOptions.getByRole("button").evaluateAll(nodes=>nodes.map(n=>({selected:n.getAttribute("aria-pressed"),background:getComputedStyle(n).backgroundColor,color:getComputedStyle(n).color})));expect(styles.filter(v=>v.selected==="true")).toHaveLength(1);await expect(ballOptions).not.toContainText(/Poké Ball|Great Ball|Ultra Ball|%/);await expect(saved.locator(".pyramid-recruit-odds")).toContainText(Math.round(original.reward.catch.chances.greatBall*100)+"%");await expect(great.locator(".pyramid-ball-choice-top")).toContainText("×2");await expect(great.locator(".pyramid-ball-choice-top .item-icon")).toBeVisible();await expect(saved.getByRole("button",{name:"Throw Great Ball"})).toHaveText("Throw");expect(styles.find(v=>v.selected==="true").background).not.toBe(styles.find(v=>v.selected==="false").background);await photo(page,"great-selected");

 await saved.getByRole("button",{name:"Throw Great Ball"}).click();
 await expect(arena).toHaveAttribute("data-capture-ball","great");
 await expect.poll(()=>seen.jsonValue()).toEqual(expect.arrayContaining([expect.arrayContaining(["data-capture-phase","rocking"])]));
 await expect(saved.getByRole("button",{name:"Throw Great Ball"})).toBeEnabled();
 await expect(arena).toHaveAttribute("data-pyramid-recruit-phase","available");await expect(arena).toHaveAttribute("data-pyramid-ball-visible","false");
 let after=await runOf(f);expect(after.reward.catchOutcome).toBe("failed");expect(after.supplies.greatBall).toBe(1);expect(after.supplies.ultraBall).toBe(2);
 await expect(arena).toHaveAttribute("data-pyramid-recruit-visible","true");await photo(page,"great-breakout");
 await page.reload();await expect(page.locator(".opening-animation")).toHaveCount(0,{timeout:15000});if(!(await saved.isVisible()))await openPyramid(page);await expect(arena).toHaveAttribute("data-pyramid-recruit-visible","true");
 await saved.getByRole("button",{name:/Ultra Ball ×2/}).click();
 await saved.getByRole("button",{name:"Throw Ultra Ball"}).click();
 await expect(arena).toHaveAttribute("data-capture-ball","ultra");
 await expect(arena).toHaveAttribute("data-capture-phase","rocking");await expect(saved.getByRole("region",{name:"Caught wild Pokémon"})).toHaveCount(0);
 await photo(page,"ultra-shakes");
 await expect(arena).toHaveAttribute("data-capture-phase","caught");
 await expect(saved.getByRole("region",{name:"Caught wild Pokémon"})).toBeVisible();await photo(page,"ultra-caught");
 after=await runOf(f);expect(after.supplies.greatBall).toBe(1);expect(after.supplies.ultraBall).toBe(1);expect(after.supplies.ball).toBe(1);expect(after.reward.recruit).toBeTruthy();expect(after.reward.summary).toEqual(original.reward.summary);
 await expect(arena).toHaveAttribute("data-pyramid-recruit-visible","false");await expect(arena).toHaveAttribute("data-pyramid-ball-visible","true");await expect(arena).toHaveAttribute("data-pyramid-recruit-phase","caught");
 await saved.getByRole("button",{name:"Keep current team"}).click();
 expect((await runOf(f)).supplies.ultraBall).toBe(1);expect((await f.ok("me",undefined,0)).items).toEqual(profile.items);
 }finally{for(const fn of cleanup.reverse())await fn()}
});
test("zero-ball wild battle leaves defeated Pokémon fainted with no capture controls",async({page})=>{
 test.setTimeout(120000);const cleanup=[];try{
 const f=await battleRoomFixture(fn=>cleanup.push(fn),{seedPlayer(p){stage(p,40,0);}});
 const profile=await ui(page,f),start=profile.tower.pyramid.run;
 const {result}=await combat(page,f,nextNodeOf(start));
 const arena=page.locator(".battle-canvas");
 await expect(arena).toHaveAttribute("data-pyramid-recruit-visible","false");
 await expect(result.getByRole("button",{name:/Throw|Leave wild/})).toHaveCount(0);
 expect((await runOf(f)).reward.captureScene).toBeUndefined();
 await photo(page,"zero-ball-fainted");
 await expect(result.getByRole("button",{name:"Continue",exact:true})).toBeEnabled();
 }finally{for(const fn of cleanup.reverse())await fn()}
});

for(const [speed,reduced,width,height] of [[.5,false,393,852],[1,false,852,393],[1.5,false,320,568],[2,false,852,393],[1,true,393,852]])test(`capture settlement at ${speed}x ${reduced?"reduced motion":width+"x"+height}`,async({page})=>{
 test.setTimeout(120000);const cleanup=[];try{
 const f=await battleRoomFixture(fn=>cleanup.push(fn),{seedPlayer(p){
  for(let i=1;i<=200;i++){
   const q=structuredClone(p),r=stage(q,i,1);if(!r.nodes.some(n=>n.kind==="wild"))continue;win(q,r,"wild");
   const saved=structuredClone(q);act(q,r,"catch",{ball:"ball"});if(r.reward.catchOutcome==="caught"){Object.assign(p,saved);return;}
  }
  throw Error("No deterministic catch fixture");
 }});
 await page.setViewportSize({width,height});
 const profile=await ui(page,f,{speed,reduced}),run=profile.tower.pyramid.run;
 const saved=page.getByRole("region",{name:"Saved battle summary"}),arena=saved.locator(".battle-canvas"),button=saved.getByRole("button",{name:"Throw Poké Ball"});
 await expect(button).toBeEnabled();
 await expect(arena).toHaveAttribute("data-pyramid-recruit-phase","available");await expect(arena).toHaveAttribute("data-playback-speed",String(speed));
 const seen=await arena.evaluateHandle(el=>{const a=[];new MutationObserver(rs=>{for(const r of rs)a.push([r.attributeName,r.oldValue,el.getAttribute(r.attributeName)]);}).observe(el,{attributes:true,attributeOldValue:true,attributeFilter:["data-capture-phase","data-capture-rocks","data-pyramid-recruit-phase","data-pyramid-ball-visible"]});return a;});
 await button.click();await expect(arena).toHaveAttribute("data-capture-ball","basic");
 const caught=saved.getByRole("region",{name:"Caught wild Pokémon"});
 if(!reduced){
   await expect(arena).toHaveAttribute("data-capture-phase","rocking");await expect(caught).toHaveCount(0);
   await expect(button).toBeDisabled();
   await expect.poll(async()=>{const r=await runOf(f);return r.supplies.ball;}).toBe(0);
 }
 await expect(caught).toBeVisible({timeout:20000});
 const after=await runOf(f);
 expect(after.supplies.ball).toBe(0);expect(after.reward.catchOutcome).toBe("caught");
 expect(after.revision).toBe(run.revision+1);expect(after.reward.summary).toEqual(run.reward.summary);
 const observed=await seen.jsonValue();
 expect(observed.some(a=>a[0]==="data-pyramid-recruit-phase"&&a.includes("recovering"))).toBeFalsy();
 expect(observed.filter(a=>a[0]==="data-capture-rocks").map(a=>a[2]).filter(Boolean).length).toBe(reduced?0:3);
 await expect(arena).toHaveAttribute("data-pyramid-ball-visible","true");
 await expect(arena).toHaveAttribute("data-pyramid-recruit-visible","false");
 if(process.env.PYRAMID_QA)await photo(page,`caught-${speed}-${width}-${reduced}`);
 await saved.getByRole("button",{name:"Keep current team"}).click();expect((await runOf(f)).supplies.ball).toBe(0);
 }finally{for(const fn of cleanup.reverse())await fn()}
});
