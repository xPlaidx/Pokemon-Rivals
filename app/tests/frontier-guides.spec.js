import {test,expect} from "@playwright/test";
import {pyramidSeasonFixture} from "../server/test-support/pyramid-season-fixture.js";
const names={tower:"Battle Tower",factory:"Battle Factory",hall:"Battle Hall",castle:"Battle Castle",arcade:"Battle Arcade"};
test("first facility visits require deliberate guide confirmation; cancel is free and help is reopenable per account",async({browser,baseURL})=>{
 test.setTimeout(120000);
 const clean=[];
 try{
  const s=await pyramidSeasonFixture(f=>clean.push(f));
  const ctx=await browser.newContext({baseURL,viewport:{width:393,height:852},hasTouch:true,isMobile:true,colorScheme:"dark",reducedMotion:"reduce"});clean.push(()=>ctx.close());const page=await ctx.newPage();
  await page.clock.setFixedTime(s.now);
  const requests=[];
  await page.route("**/api/**",async route=>{const r=route.request(),url=new URL(r.url());if(r.method()!=="GET")requests.push(url.pathname);const reply=await s.call(url.pathname.replace("/api/","")+url.search,r.method()==="GET"?undefined:r.postDataJSON(),undefined,r.headers().authorization?.replace(/^Bearer /,""));await route.fulfill(reply.status===204?{status:204}:{status:reply.status,json:reply.data});});
  const p=await s.ok("me",undefined,0);
  await page.addInitScript(({token,id})=>{localStorage.setItem("rivals.token",token);localStorage.setItem("rivals.token.server","");localStorage.setItem("rivals.whats-changed.v1","999.9.9");localStorage.setItem("rivals.appearance","dark");localStorage.setItem("rivals.refreshed-motion.v1","0");localStorage.setItem("rivals.welcome.v1:"+id,"1");localStorage.setItem("rivals.finale.v1:"+id+":0","1");localStorage.setItem("rivals.finale.sinnoh.v1:"+id,"1");if(!localStorage.getItem("rivals.tipsSeen.v1"))localStorage.setItem("rivals.tipsSeen.v1",JSON.stringify(["pokemon","research","journal","quests","friends","oak-lab"]));},{token:s.tokens[0],id:p.trainerId});
  await page.addLocatorHandler(page.getByRole("button",{name:"Got it",exact:true}),b=>b.click());
  await page.addLocatorHandler(page.locator(".region-unlock-backdrop:not(.grand-champion-backdrop)"),pop=>pop.getByRole("button",{name:"Later",exact:true}).click());
  await page.addLocatorHandler(page.locator(".grand-champion-backdrop").getByRole("button",{name:"Continue",exact:true}),b=>b.click(),{noWaitAfter:true});
  await page.addLocatorHandler(page.getByRole("dialog",{name:"Delibird Special Delivery"}).getByRole("button",{name:"Later",exact:true}),b=>b.click());
  await page.addLocatorHandler(page.getByRole("dialog",{name:/Season countdown|Season welcome|Season ending/}).getByRole("button",{name:"Continue",exact:true}),b=>b.click());
  const open=async()=>{await page.goto("/",{waitUntil:"domcontentloaded"});await page.getByRole("navigation",{name:"Main navigation"}).getByRole("button",{name:/^Battles/}).click();await page.getByRole("button",{name:"Explore the Frontier"}).click()};
  await open();
  const before=await s.ok("me",undefined,0);
  for(const [facility,name] of Object.entries(names)){
   const card=page.locator('[data-facility="'+facility+'"] .frontier-location-open');
   const guide=page.getByRole("dialog",{name:"How to play "+name});
   const setup=page.getByRole("dialog",{name:facility==="factory"?"Choose your rental format":"Enter the "+name});
   await card.click();await expect(guide).toBeVisible();
   await expect(guide.getByText("How to play",{exact:true})).toBeVisible();
   if(process.env.FRONTIER_GUIDE_SHOTS)await page.screenshot({path:process.env.FRONTIER_GUIDE_SHOTS+"/"+facility+".png",scale:"css",animations:"disabled"});
   for(const size of [{width:320,height:568},{width:852,height:393}]){
    await page.setViewportSize(size);await expect(guide.getByRole("button",{name:"Continue",exact:true})).toBeInViewport();
    expect(await guide.evaluate(el=>{const r=el.getBoundingClientRect();return r.left>=0&&r.right<=innerWidth+1&&r.top>=0&&r.bottom<=innerHeight+1})).toBeTruthy();
   }
   await page.setViewportSize({width:393,height:852});
   await guide.getByRole("button",{name:"Close guide"}).click();await expect(guide).toHaveCount(0);await expect(setup).toHaveCount(0);
   await card.click();await expect(guide).toBeVisible();
   await guide.getByRole("button",{name:"Continue",exact:true}).click();await expect(setup).toBeVisible();await expect(guide).toHaveCount(0);
   const help=setup.getByRole("button",{name:"How to play "+name});await help.click();await expect(guide).toBeVisible();
   await guide.getByRole("button",{name:"Done",exact:true}).click();await expect(setup).toBeVisible();await setup.getByRole("button",{name:"Close",exact:true}).click();
   await card.click();await expect(setup).toBeVisible();await expect(guide).toHaveCount(0);await setup.getByRole("button",{name:"Close",exact:true}).click();
  }
  const pyramid=page.locator('[data-facility="pyramid"] .frontier-location-open');
  await pyramid.click();
  const hub=page.getByRole("dialog",{name:"Battle Pyramid hub"});
  await hub.getByRole("button",{name:"Select Team",exact:true}).click();
  const guide=page.getByRole("dialog",{name:"How to climb the Pyramid"});
  await expect(guide).toBeVisible();
  if(process.env.FRONTIER_GUIDE_SHOTS)await page.screenshot({path:process.env.FRONTIER_GUIDE_SHOTS+"/pyramid.png",scale:"css",animations:"disabled"});
  await guide.getByRole("button",{name:"Close climb guide"}).click();await expect(hub).toBeVisible();
  await hub.getByRole("button",{name:"Select Team",exact:true}).click();await guide.getByRole("button",{name:"Choose team",exact:true}).click();
  const pick=page.getByRole("dialog",{name:"Enter the Battle Pyramid"});await expect(pick).toBeVisible();
  await pick.getByRole("button",{name:"Close",exact:true}).click();
  await expect(hub).toBeVisible();await hub.getByRole("button",{name:"Back to Battle Frontier"}).click();
  const after=await s.ok("me",undefined,0);
  expect(after.tickets).toBe(before.tickets);expect(after.tower.bp).toBe(before.tower.bp);expect(after.tower.pyramid.dailyEntry).toEqual(before.tower.pyramid.dailyEntry);
  for(const f of Object.keys(names))expect(f==="tower"?after.tower.run:after.tower[f]?.run).toBeFalsy();
  expect(requests.filter(path=>/\/(start|enter|pick|next)$/.test(path))).toEqual([]);
  // Same app browser, different account: reading one account's guides does
  // not acknowledge them for another trainer or for another facility.
  const marks=await page.evaluate(()=>JSON.parse(localStorage.getItem("rivals.tipsSeen.v1")));
  expect(marks.filter(k=>k.startsWith("frontier-how-to.v1:")).length).toBe(6);
  const other=await s.ok("me",undefined,1);
  expect(marks.some(k=>k.endsWith(":"+other.trainerId))).toBeFalsy();
  await open();
  await page.locator('[data-facility="tower"] .frontier-location-open').click();
  await expect(page.getByRole("dialog",{name:"Enter the Battle Tower"})).toBeVisible();
  expect(await page.evaluate(()=>JSON.parse(localStorage.getItem("rivals.tipsSeen.v1")).filter(k=>k.startsWith("frontier-how-to.v1:")).length)).toBe(6);
  await page.getByRole("dialog",{name:"Enter the Battle Tower"}).getByRole("button",{name:"Close",exact:true}).click();
  // Start a real Castle run via the fixture API, then resume it from the
  // app. Help remains manual and opening or dismissing it cannot retire it,
  // charge again, or start the next battle.
  const raw=s.raw(0);const ids=raw.party.slice(0,3).map(m=>m.id);
  const result=await s.call("castle/start",{ids,format:"singles"},0);
  console.log("Castle start",result.status);
  expect(result.status).toBe(200);
  await page.evaluate(()=>localStorage.setItem("rivals.tipsSeen.v1","[]"));
  await open();
  const castle=page.locator('[data-facility="castle"]');
  const help=page.getByRole("dialog",{name:"Battle Castle run"}).getByRole("button",{name:"How to play Battle Castle"});
  await expect(help).toBeVisible();
  await expect(page.getByRole("dialog",{name:"How to play Battle Castle"})).toHaveCount(0);
  const saved=await s.ok("me",undefined,0);
  await help.click();await page.getByRole("dialog",{name:"How to play Battle Castle"}).getByRole("button",{name:"Close guide"}).click();
  const resumed=await s.ok("me",undefined,0);expect(resumed.tower.castle.run).toEqual(saved.tower.castle.run);expect(resumed.tickets).toBe(saved.tickets);

 }finally{for(const f of clean.reverse())await f()}
});
