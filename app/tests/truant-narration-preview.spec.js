import {test,expect} from "@playwright/test";
import {battleRoomFixture} from "../server/test-support/battle-room-fixture.js";
test.describe.configure({mode:"parallel"});
for(const [format,count,size] of [["singles",2,3]])test(`live ${format}: switch Slaking in, out and back using actual battle controls`,async({page},info)=>{
 test.setTimeout(100000);
 const clean=[];
 try{
 const {ok,call,names,tokens}=await battleRoomFixture(fn=>clean.push(fn),{seedPlayer(p,i){
  const species=i===0?["Magikarp","Slaking","Wobbuffet","Shuckle","Pikachu","Eevee","Oddish"]:["Magikarp","Shuckle","Wobbuffet","Pikachu","Eevee","Oddish","Caterpie"];
  p.party.forEach((c,j)=>Object.assign(c,{species:species[j],nickname:null,level:50,abilitySlot:0,heldItem:null,moveIds:species[j]==="Slaking"?["scratch","yawn","encore","slackoff"]:["splash"],ivs:{hp:31,atk:31,def:31,spa:31,spd:31,spe:31},evs:{hp:252,atk:0,def:252,spa:0,spd:4,spe:0}}));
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
 const style="gen4";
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
 const waitReady=async()=>{await expect(pokemon).toBeEnabled({timeout:25000});};
 const view=async()=>(await ok("rooms",undefined,0)).find(r=>r.id===room.id).battle;
 const switched=async(species)=>{
  await waitReady();
  const before=(await view()).turn;
  await pokemon.click();
  const row=page.locator(".switch-row").filter({hasText:species});
  await expect(row).toBeEnabled();
  await row.click();
  if(format==="doubles")await moves.getByRole("button",{name:/Splash/}).click();
  await expect.poll(async()=> (await view()).turn,{timeout:15000}).toBeGreaterThan(before);
  await waitReady();
  expect((await view()).request.side.pokemon.some(m=>m.active&&m.details.startsWith(species))).toBe(true);
 };
 const act=async()=>{
  const before=(await view()).turn;
  await moves.getByRole("button",{name:/Slack Off/}).click({timeout:20000});
  if(format==="doubles")await moves.getByRole("button",{name:/Splash/}).click();
  await expect.poll(async()=> (await view()).turn,{timeout:15000}).toBeGreaterThan(before);
  await waitReady();
 };
 await switched("Slaking");
 await act();
 // Second attempted move is the actual Truant turn. Capture the rendered public cue.
 await moves.getByRole("button",{name:/Slack Off/}).click({timeout:20000});
 const status=page.locator(".battle-message [role=status]");
 await expect(status).toHaveText(/SLAKING is loafing\s+around!/,{timeout:20000});
 await expect.poll(()=>page.evaluate(()=>window.__rivalsTrace.some(e=>e.kind==="typed"&&/SLAKING is loafing\s+around!/.test(e.text)))).toBe(true);
 await page.screenshot({path:info.outputPath("truant-loafing.png")});
 await waitReady();
 await expect(page.locator(".battle-action-error")).toHaveCount(0);
 expect(bad).toEqual([]);
 expect(errors).toEqual([]);
 console.log(format,"submitted",submitted);
 await page.screenshot({path:info.outputPath(format+"-slaking-after.png")});
 }finally{await page.unrouteAll({behavior:"ignoreErrors"});await page.close();for(const stop of clean.reverse())await stop();}
});
