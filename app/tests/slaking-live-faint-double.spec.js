import {test,expect} from "@playwright/test";
import {battleRoomFixture} from "../server/test-support/battle-room-fixture.js";
import {forcedSeed} from "../server/test-support/slaking-forced-fixture.js";
test.describe.configure({mode:"parallel"});
for(const style of ["gen3","gen4"])for(const reverse of [false,true])test(`friend Doubles live double KO and new partners, ${style}, ${reverse?"Slaking second":"Slaking first"}`,async({page},info)=>{
 test.setTimeout(95000);
 const clean=[];try{
  const {ok,call,names,tokens}=await battleRoomFixture(fn=>clean.push(fn),{seedPlayer:forcedSeed});
  const room=await ok("battle-rooms",{format:"doubles"},0,201),path="battle-rooms/"+room.id;
  await ok(path+"/join",{seat:1},1);
  for(let i=0;i<2;i++)await ok(path+"/ready",{team:Array.from({length:4},(_,j)=>names[i]+"-"+j),source:"collection"},i);

  const view=async()=>(await ok("rooms",undefined,0)).find(r=>r.id===room.id).battle;
  expect((await view()).request.active.length).toEqual(2);
  const p=await ok("me",undefined,0);
  const pageErrors=[],submitted=[];
  page.on("pageerror",e=>pageErrors.push(e.message));
  await page.route("**/api/**",async route=>{
    const req=route.request(),url=new URL(req.url());
    const res=await call(url.pathname.slice(5)+url.search,req.method()==="GET"?undefined:req.postDataJSON(),undefined,req.headers().authorization?.replace(/^Bearer /,""));
    if(res.data?.seasonView) res.data.seasonView.announcement=null; if(url.pathname==="/api/frontier/seasons/status"&&res.data)res.data.announcement=null;
    if(url.pathname.endsWith("/move")){
      const action=req.postDataJSON().choice;
      submitted.push({choice:action,status:res.status});
      await route.fulfill({status:res.status,json:res.data});
      if(action==="move 1, move 1"&&res.status===200)await ok(`rooms/${room.id}/move`,{choice:"move 1, move 1"},1);
      return;
    }
    return route.fulfill(res.status===204?{status:204}:{status:res.status,json:res.data});
  });
  await page.addInitScript(({style,token,id})=>{
    Object.assign(localStorage,{"rivals.token":token,"rivals.token.server":"","rivals.palette":"rivals","rivals.whats-changed.v1":"999.9.9","rivals.refreshed-motion.v1":"1","rivals.game-preferences.v1":JSON.stringify({battleSpeed:3,textSpeed:"instant",visualStyle:style,muteByDefault:true}),"rivals.tipsSeen.v1":JSON.stringify(["pokemon","research","journal","quests","friends","battle","battle-shortcut"])});
    localStorage.setItem(`rivals.welcome.v1:${id}`,"1");
  },{style,token:tokens[0],id:p.trainerId});
  await page.clock.setFixedTime(new Date("2026-12-08T15:00:00Z"));
  await page.emulateMedia({colorScheme:"dark",reducedMotion:"reduce"});
  await page.addLocatorHandler(page.getByRole("dialog",{name:"Season countdown"}),async d=>await d.getByRole("button",{name:"Continue"}).click());
  await page.addLocatorHandler(page.getByRole("button",{name:"Got it",exact:true}),b=>b.click());
  await page.goto("/");
  await expect(page.locator(".opening-animation")).toHaveCount(0);
  await page.getByRole("navigation",{name:"Main navigation"}).getByRole("button",{name:/^Battles/}).click({timeout:12000});
  const entry=page.getByRole("button",{name:/^(Enter battle|Resume battle)$/i});
  if(await entry.isVisible())await entry.click();
  await expect(page.locator(".move-grid").getByRole("button",{name:/Splash/})).toBeEnabled({timeout:20000});
  await page.emulateMedia({reducedMotion:"no-preference"});
  await page.locator(".move-grid").getByRole("button",{name:/Splash/}).click();
  await page.locator(".move-grid").getByRole("button",{name:/Splash/}).click();
  await expect.poll(async()=> (await view()).request.forceSwitch,{timeout:10000}).toEqual([true,true]);
  await expect(page.getByRole("heading",{name:"Choose your next partner.",exact:true})).toBeVisible({timeout:25000});
  const first=reverse?"Snorlax":"Slaking",second=reverse?"Slaking":"Snorlax";
  const row=name=>page.locator(".switch-row").filter({hasText:name});
  await expect(row(first)).toBeEnabled({timeout:35000});
  await row(first).click();
  await expect(row(first)).toBeDisabled();
  await expect(row(second)).toBeEnabled({timeout:15000});
  await page.screenshot({path:info.outputPath("first-selected.png")});
  await row(second).click();
  await expect.poll(()=>submitted.length,{timeout:10000}).toBe(2);
  expect(submitted[1]).toEqual({choice:reverse?"switch 4, switch 3":"switch 3, switch 4",status:200});
  await expect.poll(async()=> (await view()).selfActive.map(m=>m?.species),{timeout:10000}).toEqual([first,second]);
  await expect(page.locator(".battle-tabs").getByRole("button",{name:"Fight",exact:true})).toBeEnabled({timeout:20000});
  await expect(page.locator(".crash-screen")).toHaveCount(0);
  expect(pageErrors).toEqual([]);
  expect(await page.evaluate(()=>localStorage.getItem("rivals.lastError"))).toBeNull();
  await page.screenshot({path:info.outputPath("both-active.png")});
 }finally{await page.unrouteAll({behavior:"ignoreErrors"});await page.close();for(const stop of clean.reverse())await stop();}
});
