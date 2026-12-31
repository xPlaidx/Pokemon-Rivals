import {test,expect} from "@playwright/test";
import {Battle} from "@pkmn/sim";
import {setup} from "../server/test-support/hoenn-journey.js";
import {GUEST_KEY,SIMULATED_KEY,createGuestClient} from "../src/guest.js";
import {battleRoomFixture} from "../server/test-support/battle-room-fixture.js";
import {forcedSeed} from "../server/test-support/slaking-forced-fixture.js";
import {writeFileSync} from "node:fs";

const nav=page=>page.getByRole("navigation",{name:"Main navigation"}).getByRole("button",{name:/^Battles/});
const controls=page=>page.locator(".battle-controls");
const replacement=page=>controls(page).getByRole("heading",{name:"Choose your next partner.",exact:true});
const ownMove=page=>controls(page).locator(".battle-move").first();
const shot=async(page,label)=>process.env.FAINT_GATE_QA&&page.screenshot({path:process.env.FAINT_GATE_QA+"/"+label+".png",scale:"css"});
async function startSampling(page) {
 await page.evaluate(()=>{
   window.__rivalsTrace=[]; window.faintFrames=[]; window.faintSampling=true;
   const sample=()=>{
     const p=document.querySelector(".battle-controls"),r=p?.getBoundingClientRect(),command=p?.querySelector(".battle-command-row"),cr=command?.getBoundingClientRect();
     const msg=document.querySelector(".battle-message [role=status]")?.textContent || document.querySelector(".battle-message")?.textContent || "";
     window.faintFrames.push({t:Math.round(performance.now()),text:msg,held:p?.inert||false,replacement:!!p?.querySelector(".switch-row") && /Choose your next partner/.test(p.textContent),shownReplacement:/Choose your next partner/.test(p?.textContent||""),tabs:!!command,box:r&&[Math.round(r.width),Math.round(r.height)],cmd:cr&&[Math.round(cr.width),Math.round(cr.height)],moves:p?.querySelectorAll(".battle-move").length||0});
     if(window.faintSampling)requestAnimationFrame(sample);
   };sample();
 });
}
async function finishSampling(page, label, expectStableCommands=true) {
 const {frames,trace}=await page.evaluate(()=>{window.faintSampling=false;return {frames:window.faintFrames,trace:window.__rivalsTrace}});
 writeFileSync(process.env.FAINT_GATE_QA+"/"+label+".json",JSON.stringify({frames,trace},null,2));
 const first=frames.find(f=>f.shownReplacement);
 const faintText=frames.find(f=>/fainted!/i.test(f.text));
 expect(first, "replacement appeared").toBeTruthy();
 expect(faintText, "faint narration was actually shown").toBeTruthy();
 expect(first.t).toBeGreaterThan(faintText.t);
 const typedFaints=trace.filter(e=>e.kind==="typed"&&/fainted!/i.test(e.text));
 expect(typedFaints.length).toBeGreaterThan(0);
 expect(first.t-Math.max(...typedFaints.map(e=>e.t))).toBeGreaterThan(100);
 expect(first.held).toBe(false);
 expect(frames.filter(f=>f.t>=faintText.t && f.t<first.t).some(f=>f.held)).toBe(true);
 expect(frames.filter(f=>f.t<first.t).some(f=>f.shownReplacement)).toBe(false);
 if(expectStableCommands){
   const held=frames.filter(f=>f.held&&f.t<first.t);
   expect(held.some(f=>f.moves>0&&f.tabs)).toBe(true);
   expect(held.filter(f=>f.tabs).every(f=>f.cmd[0]===held.find(f=>f.tabs).cmd[0]&&f.cmd[1]===held.find(f=>f.tabs).cmd[1])).toBe(true);
 }
 return {frames,trace};
}
async function prepare(page,{reduced=false,speed=1,guestSave=null,simulated=false,fixture=null,index=0,landscape=false}={}){
 if(landscape)await page.setViewportSize({width:852,height:393});
 await page.clock.setFixedTime(new Date("2026-12-12T16:00:00Z"));
 await page.emulateMedia({colorScheme:"dark",reducedMotion:reduced?"reduce":"no-preference"});
 let token,id;
 if(fixture){
   token=fixture.tokens[index];const p=await fixture.ok("me",undefined,index);id=p.trainerId||p.name;
   await page.route("**/api/**",async route=>{
     const req=route.request(),url=new URL(req.url());
     const result=await fixture.call(url.pathname.slice(5)+url.search,req.method()==="GET"?undefined:req.postDataJSON(),undefined,req.headers().authorization?.replace(/^Bearer /,""));
     if(result.data?.seasonView)result.data.seasonView.announcement=null;
     if(url.pathname==="/api/frontier/seasons/status"&&result.data)result.data.announcement=null;
     return route.fulfill(result.status===204?{status:204}:{status:result.status,json:result.data});
   });
 }else id=guestSave.player.trainerId||guestSave.player.name;
 await page.addInitScript(({guestSave,simulated,token,id,speed})=>{
   if(guestSave){localStorage.setItem("rivals.mode",simulated?"simulated":"guest"); const key=simulated?"rivals.simulated.v1":"rivals.guest.v1";if(!localStorage.getItem(key))localStorage.setItem(key,JSON.stringify(guestSave));}
   else {localStorage.setItem("rivals.token",token);localStorage.setItem("rivals.token.server","");}
   localStorage.setItem("rivals.palette","rivals");localStorage.setItem("rivals.appearance","dark");
   localStorage.setItem("rivals.whats-changed.v1","999.9.9");localStorage.setItem("rivals.refreshed-motion.v1","0");
   localStorage.setItem("rivals.game-preferences.v1",JSON.stringify({battleSpeed:speed,textSpeed:"instant",muteByDefault:true,visualStyle:"gen3"}));
   localStorage.setItem("rivals.tipsSeen.v1",JSON.stringify(["pokemon","research","journal","quests","friends","battle","battle-shortcut","oak-lab","trainers","idle"]));
   localStorage.setItem("rivals.welcome.v1:"+id,"1");
 },{guestSave,simulated,token,id,speed});
 await page.addLocatorHandler(page.getByRole("button",{name:"Got it",exact:true}),b=>b.click());
 await page.addLocatorHandler(page.locator(".region-unlock-backdrop").getByRole("button",{name:"Later",exact:true}),async button=>{await button.click({timeout:1500}).catch(()=>{});},{noWaitAfter:true});
 await page.addLocatorHandler(page.getByRole("dialog",{name:/Season countdown|Season welcome|Season ending/}).getByRole("button",{name:"Continue",exact:true}),async button=>{await button.click({timeout:1500}).catch(()=>{});},{noWaitAfter:true});
 await page.addLocatorHandler(page.getByRole("dialog",{name:"Delibird Special Delivery"}).getByRole("button",{name:"Later",exact:true}),b=>b.click());
 page.on("pageerror",e=>console.log("Page error:",e.message));
 await page.goto("/");
 await expect(page.locator(".opening-animation")).toHaveCount(0,{timeout:15000});
 await nav(page).click();
 if(fixture){
   const entry=page.getByRole("button",{name:/^(Enter battle|Resume battle)$/i});
   await expect.poll(async()=>await controls(page).isVisible()||await entry.isVisible(),{timeout:15000}).toBe(true);
   if(await entry.isVisible())await entry.click();
 }
 await expect(controls(page)).toBeVisible({timeout:20000});
}
function soloFixture(tower=false){
 const {store,client}=setup(),d=JSON.parse(store.getItem(GUEST_KEY)),p=d.player;
 Object.assign(p,{currentRegion:"kanto",regionsOpen:[],regionChampions:[],badges:[],simulated:tower,simRegionLock:tower,teamIds:p.party.slice(0,3).map(m=>m.id)});
 p.trainerBattles.rival.done=[];
 Object.assign(p.party[0],{species:"Magikarp",level:5,moveIds:["splash"],heldItem:null,abilitySlot:0,nature:"Hardy"});
 let activeClient=client,key=GUEST_KEY;
 if(tower){key=SIMULATED_KEY;p.regionChampions=["kanto"];p.trainerBattles.rival.done=["champion"];p.party.forEach(m=>m.heldItem=null);store.setItem(key,JSON.stringify(d));activeClient=createGuestClient(store,{simulated:true});activeClient.api("tower/start",{ids:p.teamIds,format:"singles"});}
 else{store.setItem(key,JSON.stringify(d));activeClient.api("expedition",{region:"route-1",method:"land"});}
 const saved=JSON.parse(store.getItem(key));
 const b=Battle.fromJSON(saved.battle.state);
 // Real engine state: one HP and a faster opponent with a guaranteed
 // damaging move. The ordinary guest/Frontier action still runs the engine.
 try{
   const me=b.p1.active[0],foe=b.p2.active[0];me.hp=1;
   const move=b.dex.moves.get("thunderbolt");
   foe.moveSlots=[{move:move.name,id:move.id,pp:15,maxpp:15,target:move.target,disabled:false,used:false}];
   foe.baseMoveSlots=foe.moveSlots.map(m=>({...m}));
   b.makeRequest("move");
   saved.battle.state=b.toJSON();
 }finally{b.destroy();}
 return saved;
}
for(const speed of [0.5,1,1.5,2,3])test(`wild KO reveals only after presentation at ${speed}x`,async({page})=>{
 test.setTimeout(55000);
 await prepare(page,{guestSave:soloFixture(),speed,reduced:speed!==1});
 await expect(ownMove(page)).toBeEnabled({timeout:15000});
 await startSampling(page);
 await ownMove(page).click();
 const label="wild-"+speed+"x";
 if(speed===1){
   await expect(controls(page)).toHaveAttribute("inert","");
   await shot(page,label+"-attack");
   await expect(page.locator(".battle-message")).toContainText(/fainted!/i,{timeout:15000});
   await shot(page,label+"-faint");
 }
 await expect(replacement(page)).toBeVisible({timeout:25000});
 await expect(controls(page)).not.toHaveAttribute("inert","");
 // Singles keep the accessible instruction but the cartridge narration is
 // the only visible prompt; no transient heading shifts the list.
 expect(await replacement(page).evaluate(el=>({w:el.getBoundingClientRect().width,h:el.getBoundingClientRect().height,clip:getComputedStyle(el).clip}))).toEqual({w:1,h:1,clip:"rect(0px, 0px, 0px, 0px)"});
 await expect(page.locator(".battle-message")).toContainText(/Choose your next\s+Pokémon/i);
 await shot(page,label+"-choice");
 await finishSampling(page,label);
 const reserve=controls(page).locator(".switch-row:not([disabled])").first();
 await expect(reserve).toBeEnabled();await reserve.click();
 await expect(ownMove(page)).toBeEnabled({timeout:20000});
 await expect(replacement(page)).toHaveCount(0);
 await shot(page,label+"-ready");
});
test("Frontier KO keeps controls through faint then opens replacement",async({page})=>{
 test.setTimeout(55000);
 await prepare(page,{guestSave:soloFixture(true),simulated:true,speed:3,reduced:true,landscape:true});
 await expect(ownMove(page)).toBeEnabled({timeout:15000});
 await startSampling(page);await ownMove(page).click();
 await expect(replacement(page)).toBeVisible({timeout:20000});
 await shot(page,"frontier-choice");await finishSampling(page,"frontier");
});
for(const format of ["singles","doubles","ffa","quads"])test(`real friend ${format} faint presentation holds the prior commands`,async({page})=>{
 test.setTimeout(95000);
 const clean=[];
 try{
  const seed=format==="singles"||format==="doubles"?forcedSeed:(p,i)=>{
   forcedSeed(p,i);
   if(i>0)Object.assign(p.party[0],{species:"Raikou",moveIds:["thunderbolt","protect"],heldItem:null,nature:"Modest",evs:{hp:0,atk:0,def:0,spa:252,spd:4,spe:252}});
  };
  const fixture=await battleRoomFixture(fn=>clean.push(fn),{seedPlayer:seed}),{ok,names}=fixture;
  const count=format==="ffa"?3:format==="quads"?4:2,teamSize=format==="doubles"?4:3;
  console.log(format,"fixture started");
  const room=await ok("battle-rooms",{format},0,201),path="battle-rooms/"+room.id;
  for(let i=1;i<count;i++)await ok(path+"/join",{seat:i},i);
  for(let i=0;i<count;i++)await ok(path+"/ready",{team:Array.from({length:teamSize},(_,j)=>names[i]+"-"+j),source:"collection"},i);
  const movePath="rooms/"+room.id+"/move",view=async i=>(await ok("rooms",undefined,i)).find(r=>r.id===room.id).battle;
  console.log(format,"room ready");
  await prepare(page,{fixture,speed:3,reduced:format==="ffa"||format==="quads",landscape:format==="doubles"});
  console.log(format,"battle screen visible");
  await expect(ownMove(page)).toBeEnabled({timeout:25000});
  console.log(format,"move ready");
  // Singles/doubles opponent locks first, so the resolved turn comes in the
  // very response to the host move. Multi format last foe chooses later,
  // exercising the friend's background polling race instead.
  const opponentChoose=async i=>{
    const b=await view(i);
    const aim=b.foes?.find(f=>f.name===names[0])?.loc;
    const choice=format==="doubles"?"move 1, move 1":format==="singles"?"move 1":aim!=null?"move 1 "+aim:"move 2";
    await ok(movePath,{choice},i);
  };
  if(count===2)await opponentChoose(1);
  await startSampling(page);
  await shot(page,"friend-"+format+"-before");
  await ownMove(page).click();
  if(format==="doubles"){
    await expect(ownMove(page)).toBeEnabled();
    await ownMove(page).click();
  }
  if(count>2){for(let i=1;i<count;i++)await opponentChoose(i);}
  await expect.poll(async()=> (await view(0)).request?.forceSwitch,{timeout:15000}).toBeTruthy();
  await expect(controls(page)).toHaveAttribute("inert","");
  await shot(page,"friend-"+format+"-attack");
  await page.waitForFunction(()=>window.faintFrames?.some(f=>/fainted!/i.test(f.text)),{},{timeout:20000});
  if(/fainted!/i.test(await page.locator(".battle-message").textContent()))await shot(page,"friend-"+format+"-faint");
  await expect(replacement(page)).toBeVisible({timeout:30000});
  await shot(page,"friend-"+format+"-choice");
  await finishSampling(page,"friend-"+format,count===2);
  await expect(controls(page).locator(".switch-row:not([disabled])").first()).toBeEnabled();
 }finally{await page.unrouteAll({behavior:"ignoreErrors"});await page.close();for(const stop of clean.reverse())await stop();}
});
