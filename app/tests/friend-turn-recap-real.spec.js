import {test,expect} from "@playwright/test";
import {battleRoomFixture} from "../server/test-support/battle-room-fixture.js";
import {writeFileSync,mkdirSync} from "node:fs";

test.describe.configure({mode:"parallel"});
for(const [format,count,size] of [["singles",2,3],["doubles",2,4],["ffa",3,3],["quads",4,3]])test(`live ${format}: turn clock and grouped last turn recap`,async({page},info)=>{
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
 const qa=process.env.RECAP_QA;
 await waitReady();
 const clock=page.locator(".friend-turn-clock");
 await expect(clock).toContainText("Turn 1");
 if(format==="ffa"||format==="quads"){
  const timer=clock.locator("strong");
  await expect(timer).toHaveText(/^\d+:\d{2}$/,{timeout:15000});
  const start=await timer.textContent();
  await expect.poll(()=>timer.textContent(),{timeout:8000}).not.toBe(start);
 }else await expect(clock.locator("strong")).toHaveCount(0);
 await expect(page.getByText(/Friend battles use normal text|a trainer who has not chosen/)).toHaveCount(0);
 await expect(page.locator(".friend-turn-recap")).toHaveCount(0);
 await moves.getByRole("button",{name:/Earthquake/}).click();
 if(format==="doubles")await moves.getByRole("button",{name:/Splash/}).click();
 await expect.poll(async()=> (await view()).turn,{timeout:15000}).toBeGreaterThan(1);
 await waitReady();
 await expect(clock).toContainText("Turn 2");
 const recap=page.locator(".friend-turn-recap");
 await expect(recap).toBeVisible();
 await expect(recap.locator("summary svg")).toBeVisible();
 await expect(recap.locator("ul")).toBeHidden();
 await recap.locator("summary").click();
 await expect(recap.locator("ul")).toBeVisible();
 const rows=await recap.locator("li").allTextContents(),snap=await view();
 expect(rows).toEqual(snap.recap);
 expect(rows.filter(x=>x.includes("used Earthquake"))).toHaveLength(1);
 expect(rows.find(x=>x.includes("used Earthquake"))).toContain("% HP");
 expect(rows[0]).toMatch(/used Splash/);
 expect(rows.some(x=>/^It was |^A critical hit/.test(x))).toBe(false);
 expect(rows.join("")).not.toMatch(/\d+\/\d+/);
 if(qa){mkdirSync(qa,{recursive:true});writeFileSync(qa+"/"+format+".json",JSON.stringify({rows,snapshot:snap},null,2));await page.screenshot({path:qa+"/"+format+"-expanded.png"});}
 await recap.locator("summary").click();await expect(recap.locator("ul")).toBeHidden();
 for(const size of [{width:320,height:680},{width:852,height:393}]){
   await page.setViewportSize(size);
   await expect(clock).toBeVisible();
   const rect=await clock.boundingBox();expect(rect.x).toBeGreaterThanOrEqual(0);expect(rect.x+rect.width).toBeLessThanOrEqual(size.width+1);
   if(qa)await page.screenshot({path:qa+"/"+format+"-"+size.width+".png"});
 }
 await expect(page.locator(".battle-action-error")).toHaveCount(0);
 expect(bad).toEqual([]);
 expect(errors).toEqual([]);
 console.log(format,"submitted",submitted);
 await page.screenshot({path:info.outputPath(format+"-recap.png")});
 }finally{await page.close();for(const stop of clean.reverse())await stop();}
});
