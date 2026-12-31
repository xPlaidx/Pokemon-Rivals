import {test,expect} from "@playwright/test";
import {battleRoomFixture} from "../server/test-support/battle-room-fixture.js";
import {startPyramid,pyramidAction} from "../shared/battle-pyramid.js";
import {writeFileSync} from "node:fs";
const qa=process.env.SWITCH_QA;
const photo=async(page,key)=>{if(qa)await page.screenshot({path:qa+"/"+key+".png",scale:"css"});};
const controls=page=>page.locator(".battle-controls");
const fight=page=>controls(page).getByRole("button",{name:"Fight",exact:true});
const moveGrid=page=>controls(page).locator(".battle-move");
const selector=page=>controls(page).locator(".switch-row");
function seed(p,forced){p.regionChampions=["kanto","johto","hoenn","sinnoh"];p.regionsOpen=["johto","hoenn","sinnoh"];p.trainerBattles={trainers:{},rival:{done:["champion","champion-johto","champion-hoenn","champion-sinnoh"]}};p.tower={bp:0,symbols:{},run:null};p.tickets=2;
 const r=startPyramid(p,{collectionSpecies:["Charmander","Squirtle","Bulbasaur"],rewardDraft:1},18,Date.now());
 pyramidAction(p,{id:r.id,revision:r.revision,action:"boon",boonId:r.boonOffers[0].id});
 if(forced)r.team[0].hp=1;
}
async function setup(page,f,{pyramid=true,forced=false,speed=1,reduced=false}={}){
 const profile=await f.ok("me",undefined,0);let initial;
 if(pyramid){const r=profile.tower.pyramid.run,n=r.nodes.find(n=>n.kind==="wild")||r.nodes.find(n=>n.kind==="trainer");initial=(await f.ok("pyramid/action",{id:r.id,revision:r.revision,action:"choose",nodeId:n.id},0)).battle;}
 else initial=(await f.ok("tower/start",{ids:profile.party.slice(0,3).map(m=>m.id),format:"singles"},0)).battle;
 const calls=[];await page.clock.setFixedTime(new Date("2026-12-12T16:00:00Z"));await page.emulateMedia({colorScheme:"dark",reducedMotion:reduced?"reduce":"no-preference"});
 await page.route("**/api/**",async route=>{const req=route.request(),u=new URL(req.url()),body=req.method()==="GET"?undefined:req.postDataJSON();const r=await f.call(u.pathname.slice(5)+u.search,body,undefined,req.headers().authorization?.replace(/^Bearer /,""));if(u.pathname==="/api/move")calls.push({body,battle:r.data?.battle,status:r.status});if(r.data?.seasonView)r.data.seasonView.announcement=null;if(u.pathname==="/api/frontier/seasons/status"&&r.data)r.data.announcement=null;return route.fulfill(r.status===204?{status:204}:{status:r.status,json:r.data});});
 await page.addInitScript(({token,id,speed})=>{Object.assign(localStorage,{"rivals.token":token,"rivals.token.server":"","rivals.palette":"rivals","rivals.appearance":"dark","rivals.whats-changed.v1":"999.9.9","rivals.refreshed-motion.v1":"0","rivals.game-preferences.v1":JSON.stringify({battleSpeed:speed,textSpeed:"instant",muteByDefault:true,visualStyle:"gen3"}),"rivals.tipsSeen.v1":JSON.stringify(["pokemon","research","journal","quests","friends","battle","battle-shortcut","oak-lab","trainers","idle"])});localStorage.setItem("rivals.welcome.v1:"+id,"1");window.__rivalsTrace=[];},{token:f.tokens[0],id:profile.trainerId||profile.name,speed});
 await page.addLocatorHandler(page.getByRole("button",{name:"Got it",exact:true}),b=>b.click());await page.addLocatorHandler(page.locator(".region-unlock-backdrop:not(.grand-champion-backdrop)"),pop=>pop.getByRole("button",{name:"Later",exact:true}).click());await page.addLocatorHandler(page.getByRole("dialog").filter({has:page.getByRole("heading",{name:/Champion of Hoenn|Champion of Sinnoh|Grand Champion|Season/})}).getByRole("button",{name:"Continue",exact:true}),b=>b.click(),{noWaitAfter:true});
 await page.addLocatorHandler(page.getByRole("dialog",{name:"Delibird Special Delivery"}).getByRole("button",{name:"Later",exact:true}),b=>b.click());await page.goto("/",{waitUntil:"domcontentloaded"});await page.getByRole("navigation",{name:"Main navigation"}).getByRole("button",{name:/^Battles/}).click();await expect(moveGrid(page).first()).toBeEnabled({timeout:30000});return {initial,calls};
}
async function sample(page){await page.evaluate(()=>{window.__rivalsTrace=[];window.switchFrames=[];window.switchSampling=true;const f=()=>{if(!window.switchSampling)return;const p=document.querySelector(".battle-controls"),msg=document.querySelector(".battle-message")?.textContent||"";window.switchFrames.push({t:Math.round(performance.now()),text:msg,held:p?.inert||false,switches:p?.querySelectorAll(".switch-row").length||0,moves:[...p?.querySelectorAll(".battle-move")||[]].map(el=>({text:el.textContent,disabled:el.disabled})),activeFight:p?.querySelector(".battle-tabs .active")?.textContent||"",replacement:/Choose your next partner/.test(p?.textContent||"")});requestAnimationFrame(f)};f()});}
async function finish(page,key){const result=await page.evaluate(()=>{window.switchSampling=false;return {frames:window.switchFrames,trace:window.__rivalsTrace}});if(qa)writeFileSync(qa+"/"+key+".json",JSON.stringify(result,null,2));return result;}
function summary(data){const entry=data.trace.find(e=>e.kind==="entry"&&e.who==="self"),opp=data.trace.find(e=>e.kind==="text"&&/used/i.test(e.text)),early=data.frames.find(f=>entry&&f.t>=entry.t&&f.moves.length&&f.held),ready=data.frames.find(f=>entry&&f.t>=entry.t&&f.moves.length&&!f.held);return {entry,opp,early,ready};}
for(const mode of ["pyramid","tower"])test(mode==="pyramid"?"Pyramid voluntary switch spends turn and exposes locked Fight after actual send-out":"Ordinary Tower voluntary switch baseline remains unchanged",async({page})=>{
 test.setTimeout(90000);const clean=[];try{
 const f=await battleRoomFixture(fn=>clean.push(fn),{seedPlayer(p){if(mode==="pyramid")seed(p,false);else{p.regionChampions=["kanto","johto","hoenn","sinnoh"];p.trainerBattles={trainers:{},rival:{done:["champion"]}};p.tower={bp:0,symbols:{},run:null};p.tickets=2;}}});
 const {initial,calls}=await setup(page,f,{pyramid:mode==="pyramid"});await controls(page).getByRole("button",{name:"Pokémon",exact:true}).click();const target=initial.party[1];await expect(selector(page).nth(1)).toBeEnabled();await sample(page);await photo(page,mode+"-before-switch");await selector(page).nth(1).click();
 await expect.poll(()=>calls.length).toBe(1);const battle=calls[0].battle,events=battle.events.filter(e=>e.id>(initial.events.at(-1)?.id||-1));expect(events.some(e=>e.kind==="switch"&&e.actor==="p1")).toBe(true);expect(events.some(e=>e.kind==="move"&&e.actor==="p2")).toBe(true);
 await expect.poll(()=>page.evaluate(()=>window.__rivalsTrace.some(e=>e.kind==="entry"&&e.who==="self")),{timeout:20000}).toBe(true);await photo(page,mode+"-switch-entry");
 await expect.poll(()=>page.evaluate(()=>window.__rivalsTrace.some(e=>e.kind==="text"&&/used/i.test(e.text))),{timeout:20000}).toBe(true);await photo(page,mode+"-opponent-turn");
 await expect(moveGrid(page).first()).toBeEnabled({timeout:30000});await photo(page,mode+"-ready");const data=await finish(page,mode+"-voluntary");const result=summary(data);console.log(mode,JSON.stringify(result));expect(result.entry).toBeTruthy();expect(result.opp).toBeTruthy();expect(result.ready.t).toBeGreaterThan(result.opp.t);
 if(!process.env.SWITCH_BASELINE&&mode==="pyramid"){expect(result.early).toBeTruthy();const receipt=data.trace.find(e=>e.kind==="switch-presented");expect(receipt).toBeTruthy();expect(result.early.t).toBeGreaterThanOrEqual(receipt.t);expect(result.early.t).toBeLessThanOrEqual(result.opp.t+70);expect(result.early.moves.map(m=>m.text.toLowerCase())).toEqual(expect.arrayContaining(target.moves.map(m=>expect.stringContaining(m.name.toLowerCase()))));expect(result.early.moves.every(m=>m.disabled)).toBe(true);for(const m of target.moves)expect(result.early.moves.some(row=>row.text.includes("PP "+m.pp+"/"+m.maxpp))).toBe(true);}else if(mode==="tower")expect(result.early).toBeFalsy();
 }finally{for(const fn of clean.reverse())await fn();}
});
test("Pyramid forced replacement follows faint narration and does not grant opponent extra attack",async({page})=>{
 test.setTimeout(90000);const clean=[];try{
 const f=await battleRoomFixture(fn=>clean.push(fn),{seedPlayer(p){seed(p,true);}});const {initial,calls}=await setup(page,f,{pyramid:true,forced:true,speed:2});
 // No damage from Growl; give a live opponent the chance to knock the 1 HP lead out.
 await sample(page);for(let i=0;i<4&&!await controls(page).getByRole("heading",{name:"Choose your next partner."}).isVisible();i++){const growl=moveGrid(page).filter({hasText:/Growl/});await growl.click();await expect.poll(()=>calls.length).toBe(i+1);const r=calls.at(-1).battle;if(r.request?.forceSwitch?.[0])break;await expect(growl).toBeEnabled({timeout:30000});}
 await expect(controls(page).getByRole("heading",{name:"Choose your next partner."})).toBeVisible({timeout:30000});await photo(page,"forced-after-faint");const previous=calls.at(-1).battle,prior=await finish(page,"forced-before");const faint=prior.trace.find(e=>e.kind==="text"&&/fainted!/i.test(e.text)),prompt=prior.frames.find(f=>f.replacement);expect(faint).toBeTruthy();expect(prompt.t).toBeGreaterThan(faint.t);const callsN=calls.length;const target=previous.party.findIndex(m=>m.hp>0&&!m.active);await sample(page);await selector(page).nth(target).click();await expect.poll(()=>calls.length).toBe(callsN+1);
 const next=calls.at(-1).battle,events=next.events.filter(e=>e.id>(previous.events.at(-1)?.id||-1));expect(events.some(e=>e.kind==="switch"&&e.actor==="p1")).toBe(true);expect(events.some(e=>e.kind==="move"&&e.actor==="p2")).toBe(false);
 await expect(moveGrid(page).first()).toBeEnabled({timeout:30000});await photo(page,"forced-ready");const data=await finish(page,"forced-after");console.log("forced",JSON.stringify(summary(data)));expect(data.trace.some(e=>e.kind==="entry"&&e.who==="self")).toBe(true);expect(data.trace.some(e=>e.kind==="text"&&/used /i.test(e.text))).toBe(false);
 }finally{for(const fn of clean.reverse())await fn();}
});

test("Pyramid voluntary switch into KO shows known moves inert and only reveals replacement after faint",async({page})=>{
 test.setTimeout(90000);const clean=[];try{
 const f=await battleRoomFixture(fn=>clean.push(fn),{seedPlayer(p){seed(p,false);p.tower.pyramid.run.team[1].hp=1;}});
 const {initial,calls}=await setup(page,f,{pyramid:true,speed:2});await controls(page).getByRole("button",{name:"Pokémon",exact:true}).click();await sample(page);await selector(page).nth(1).click();await expect.poll(()=>calls.length).toBe(1);
 const after=calls[0].battle;expect(after.request?.forceSwitch?.[0]).toBe(true);await expect(controls(page).getByRole("heading",{name:"Choose your next partner."})).toBeVisible({timeout:30000});const data=await finish(page,"switch-into-ko");const receipt=data.trace.find(e=>e.kind==="switch-presented"),faint=data.trace.find(e=>e.kind==="text"&&/fainted!/i.test(e.text)),faintTyped=data.trace.find(e=>e.kind==="typed"&&/fainted!/i.test(e.text)),first=data.frames.find(f=>f.replacement),preview=data.frames.find(f=>receipt&&f.t>=receipt.t&&f.held&&f.moves.length);
 expect(receipt&&faint&&faintTyped&&first&&preview).toBeTruthy();expect(preview.t).toBeLessThan(faint.t);expect(preview.moves.every(m=>m.disabled)).toBe(true);expect(first.t).toBeGreaterThan(faintTyped.t);expect(data.frames.filter(f=>f.t>=receipt.t&&f.t<first.t).every(f=>!f.replacement&&f.held)).toBe(true);expect(calls.length).toBe(1);await photo(page,"switch-ko-replacement");console.log("switch into KO",JSON.stringify({receipt,preview,faintTyped,first}));
 }finally{for(const fn of clean.reverse())await fn();}
});
