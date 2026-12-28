import {test,expect} from "@playwright/test";
import {battleRoomFixture} from "../server/test-support/battle-room-fixture.js";
import {forcedSeed} from "../server/test-support/slaking-forced-fixture.js";
test.describe.configure({mode:"parallel"});
for(const style of ["gen4"])for(const reverse of [false,true])test(`friend Doubles two fainted partners, ${style}, ${reverse?"Slaking second":"Slaking first"}`,async({page},info)=>{
 test.setTimeout(45000);
 const clean=[];try{
  const {ok,call,names,tokens}=await battleRoomFixture(fn=>clean.push(fn),{seedPlayer:forcedSeed});
  const room=await ok("battle-rooms",{format:"doubles"},0,201),path="battle-rooms/"+room.id;
  await ok(path+"/join",{seat:1},1);
  for(let i=0;i<2;i++)await ok(path+"/ready",{team:Array.from({length:4},(_,j)=>names[i]+"-"+j),source:"collection"},i);
  await ok(`rooms/${room.id}/move`,{choice:"move 1, move 1"},0);
  await ok(`rooms/${room.id}/move`,{choice:"move 1, move 1"},1);
  const view=async()=>(await ok("rooms",undefined,0)).find(r=>r.id===room.id).battle;
  expect((await view()).request.forceSwitch).toEqual([true,true]);
  const p=await ok("me",undefined,0);
  const pageErrors=[],submitted=[];
  page.on("pageerror",e=>pageErrors.push(e.message));
  await page.route("**/api/**",async route=>{
    const req=route.request(),url=new URL(req.url());
    const res=await call(url.pathname.slice(5)+url.search,req.method()==="GET"?undefined:req.postDataJSON(),undefined,req.headers().authorization?.replace(/^Bearer /,""));
    if(res.data?.seasonView) res.data.seasonView.announcement=null; if(url.pathname==="/api/frontier/seasons/status"&&res.data)res.data.announcement=null;
    if(url.pathname.endsWith("/move")){submitted.push({choice:req.postDataJSON().choice,status:res.status});}
    return route.fulfill(res.status===204?{status:204}:{status:res.status,json:res.data});
  });
  await page.addInitScript(({style,token,id})=>{
    Object.assign(localStorage,{"rivals.token":token,"rivals.token.server":"","rivals.palette":"rivals","rivals.whats-changed.v1":"999.9.9","rivals.refreshed-motion.v1":"1","rivals.game-preferences.v1":JSON.stringify({battleSpeed:3,textSpeed:"instant",visualStyle:style,muteByDefault:true}),"rivals.tipsSeen.v1":JSON.stringify(["pokemon","research","journal","quests","friends","battle","battle-shortcut"])});
    localStorage.setItem(`rivals.welcome.v1:${id}`,"1");
  },{style,token:tokens[0],id:p.trainerId});
  // Retain the browser's Navigation Timing API to distinguish reload from cold start.
  await page.addLocatorHandler(page.getByRole("dialog",{name:"Delibird Special Delivery"}),d=>d.getByRole("button",{name:"Later"}).click());
  await page.emulateMedia({colorScheme:"dark",reducedMotion:"reduce"});
  await page.addLocatorHandler(page.getByRole("dialog",{name:"Season countdown"}),async d=>await d.getByRole("button",{name:"Continue"}).click());
  await page.addLocatorHandler(page.getByRole("button",{name:"Got it",exact:true}),b=>b.click());
  await page.goto("/");
  await expect(page.locator(".opening-animation")).toHaveCount(0);
  await page.getByRole("navigation",{name:"Main navigation"}).getByRole("button",{name:/^Battles/}).click({timeout:12000});
  const entry=page.getByRole("button",{name:/^(Enter battle|Resume battle)$/i});
  if(await entry.isVisible())await entry.click();
  await expect(page.getByRole("heading",{name:"Choose your next partner.",exact:true})).toBeVisible({timeout:18000});
  await page.reload();
  await expect(page.getByRole("heading",{name:"Choose your next partner.",exact:true})).toBeVisible({timeout:18000});
  expect(submitted).toHaveLength(0);
  await page.screenshot({path:info.outputPath("forced-reload.png"),scale:"css"});
  await page.emulateMedia({reducedMotion:"no-preference"});
  const first=reverse?"Snorlax":"Slaking",second=reverse?"Slaking":"Snorlax";
  const row=name=>page.locator(".switch-row").filter({hasText:name});
  await expect(row(first)).toBeEnabled();
  // Two distinct replacement taps land before React commits the first.
  await page.evaluate(({first,second})=>{
   const rows=[...document.querySelectorAll(".switch-row")];
   const a=rows.find(r=>r.textContent.includes(first)), b=rows.find(r=>r.textContent.includes(second));
   a.click();a.click();b.click();b.click();
  },{first,second});
  await expect.poll(()=>submitted.length,{timeout:6000}).toBe(1);
  expect(submitted[0]).toEqual({choice:reverse?"switch 4, switch 3":"switch 3, switch 4",status:200});
  await expect.poll(async()=> (await view()).selfActive.map(m=>m?.species),{timeout:10000}).toEqual([first,second]);
  await expect(page.locator(".battle-tabs").getByRole("button",{name:"Fight",exact:true})).toBeEnabled({timeout:20000});
  await expect(page.locator(".crash-screen")).toHaveCount(0);
  expect(submitted.length).toBe(1);
  expect(pageErrors).toEqual([]);
  expect(await page.evaluate(()=>localStorage.getItem("rivals.lastError"))).toBeNull();
  await page.screenshot({path:info.outputPath("both-active.png")});
 }finally{await page.unrouteAll({behavior:"ignoreErrors"});await page.close();for(const stop of clean.reverse())await stop();}
});
