import {test,expect} from "@playwright/test";
import {battleRoomFixture} from "../server/test-support/battle-room-fixture.js";
import {writeFileSync,mkdirSync} from "node:fs";
import {quadsAsDoubles} from "../src/quads-view.js";
test.describe.configure({mode:"parallel"});
for(const [format,count,size] of [["doubles",2,4],["ffa",3,3],["quads",4,3]])for(const move of ["Earthquake","Surf"])test(`live ${format}: ${move} animates once through actual battle controls`,async({page},info)=>{
 test.setTimeout(180000);
 const clean=[];
 try{
 const {ok,call,names,tokens}=await battleRoomFixture(fn=>clean.push(fn),{seedPlayer(p,i){
  const species=i===0?["Swampert","Snorlax","Shuckle","Wobbuffet","Pikachu","Eevee","Oddish"]:["Snorlax","Shuckle","Wobbuffet","Blissey","Pikachu","Eevee","Oddish"];
  p.party.forEach((c,j)=>Object.assign(c,{species:species[j],nickname:null,level:50,abilitySlot:0,heldItem:null,moveIds:species[j]==="Swampert"?["earthquake","surf"]:["splash"],ivs:{hp:31,atk:31,def:31,spa:31,spd:31,spe:31},evs:{hp:252,atk:0,def:252,spa:0,spd:4,spe:0}}));
 }});
 const room=await ok("battle-rooms",{format},0,201),path="battle-rooms/"+room.id;
 const team=i=>{let list=Array.from({length:size},(_,j)=>names[i]+"-"+j);if(format==="doubles"&&i===0)[list[1],list[2]]=[list[2],list[1]];return {team:list,source:"collection"}};
 for(let i=1;i<count;i++){await ok(path+"/join",{seat:i},i);await ok(path+"/ready",team(i),i);}
 const p=await ok("me",undefined,0),errors=[],bad=[],submitted=[];
 page.on("pageerror",e=>errors.push(e.message));
 await page.route("**/api/**",async route=>{
  const req=route.request(),url=new URL(req.url()),endpoint=url.pathname.slice(5)+url.search;
  const res=await call(endpoint,req.method()==="GET"?undefined:req.postDataJSON(),undefined,req.headers().authorization?.replace(/^Bearer /,""));
  if(res.data?.seasonView) res.data.seasonView.announcement=null; if(url.pathname==="/api/frontier/seasons/status"&&res.data)res.data.announcement=null;
  if(url.pathname===`/api/rooms/${room.id}/move`){
   submitted.push(req.postDataJSON().choice);
   if(res.status>=400)bad.push(JSON.stringify(res.data));
   // Return the actual waiting snapshot first, like a real friend choosing later.
   await route.fulfill({status:res.status,json:res.data});
   if(res.status===200)for(let i=1;i<count;i++)await ok(`rooms/${room.id}/move`,{choice:format==="doubles"?"move 1, move 1":"move 1"},i);
   return;
  }
  await route.fulfill(res.status===204?{status:204}:{status:res.status,json:res.data});
 });
 const style=info.project.name==="chromium"?"gen3":"gen4";
 await page.addInitScript(({token,id,style})=>{
  Object.assign(localStorage,{"rivals.token":token,"rivals.token.server":"","rivals.palette":"rivals",
   "rivals.whats-changed.v1":"999.9.9","rivals.refreshed-motion.v1":"1","rivals.game-preferences.v1":JSON.stringify({battleSpeed:3,textSpeed:"instant",visualStyle:style,muteByDefault:true}),"rivals.tipsSeen.v1":JSON.stringify(["pokemon","research","journal","quests","friends","battle","battle-shortcut"])});
  localStorage.setItem(`rivals.welcome.v1:${id}`,"1");window.__rivalsTrace=[];
 },{token:tokens[0],id:p.trainerId,style});
 await page.clock.setFixedTime(new Date("2026-12-08T15:00:00Z"));
 await page.emulateMedia({reducedMotion:"reduce",colorScheme:"dark"});
 await page.addLocatorHandler(page.getByRole("button",{name:"Got it",exact:true}),b=>b.click());
 await page.goto("/");
 const notice=page.getByRole("dialog",{name:"Season countdown"});if(await notice.isVisible())await notice.getByRole("button",{name:"Continue"}).click();
 await page.addLocatorHandler(notice,async d=>await d.getByRole("button",{name:"Continue"}).click());
 await page.getByRole("navigation",{name:"Main navigation"}).getByRole("button",{name:/^Battles/}).click();
 await ok(path+"/ready",team(0),0);
 const entry=page.getByRole("button",{name:"Enter battle",exact:true});
 await entry.click({timeout:16000});
 await page.emulateMedia({reducedMotion:"no-preference"});
 const pokemon=page.locator(".battle-tabs").getByRole("button",{name:"Pokémon",exact:true});
 const moves=page.locator(".move-grid");
 const waitReady=async()=>{await expect(pokemon).toBeEnabled({timeout:40000});};
 const view=async()=>(await ok("rooms",undefined,0)).find(r=>r.id===room.id).battle;
 const qa=process.env.SPREAD_QA;
 {
  await waitReady();
  const before=(await view()).turn;
  await page.evaluate(()=>window.__rivalsTrace.length=0);
  await moves.getByRole("button",{name:new RegExp(move)}).click({timeout:20000});
  if(format==="doubles")await moves.getByRole("button",{name:/Splash/}).click();
  await expect.poll(async()=> (await view()).turn,{timeout:15000}).toBeGreaterThan(before);
  await expect.poll(()=>page.evaluate(m=>window.__rivalsTrace.some(e=>e.kind==="anim"&&e.move===m),move),{timeout:30000}).toBe(true);
  await waitReady();
  const trace=await page.evaluate(()=>window.__rivalsTrace);
  const snapshot=await view();
  if(qa){mkdirSync(qa,{recursive:true});writeFileSync(qa+"/"+format+"-"+move+".json",JSON.stringify({trace,view:snapshot},null,2));}
  expect(trace.filter(e=>e.kind==="anim"&&e.move===move)).toHaveLength(1);
  expect(trace.filter(e=>e.kind==="shown"&&new RegExp("used "+move,"i").test(e.text))).toHaveLength(1);
  const hits=trace.filter(e=>e.kind==="hit");
  expect(hits.length).toBe(format==="ffa"?2:3);
  expect(trace.filter(e=>e.kind==="spread-impact"&&e.move===move)).toHaveLength(hits.length-1);
  expect(new Set(hits.map(x=>x.side+":"+x.slot)).size).toBe(hits.length);
  // Match the actual authoritative room event order, target slot and HP.
  const b=format==="quads"?quadsAsDoubles(snapshot):snapshot;
  const idx=b.events.findLastIndex(e=>e.kind==="move"&&e.move===move);
  const expected=[];
  for(const e of b.events.slice(idx+1)){
   if(["move","switch","faint"].includes(e.kind))break;
   if(e.kind==="-damage"&&!e.residual)expected.push(e);
  }
  expect(hits.map(e=>({side:e.side,slot:e.slot,to:e.to}))).toEqual(expected.map(e=>({
   side:format==="ffa"?e.target:e.target===b.side?"self":"opponent",
   slot:format==="ffa"?undefined:e.targetSlot==="b"?1:0,to:e.hpAfter
  })));
  console.log(format,move,"one attack, one narration,",hits.length,"matching per-target HP impacts");
  if(qa)await page.screenshot({path:qa+"/"+format+"-"+move+".png"});
 }
 await expect(page.locator(".battle-action-error")).toHaveCount(0);
 expect(bad).toEqual([]);
 expect(errors).toEqual([]);
 console.log(format,"submitted",submitted);
 await page.screenshot({path:info.outputPath(format+"-"+move+"-spread-after.png")});
 }finally{for(const stop of clean.reverse())await stop();}
});
