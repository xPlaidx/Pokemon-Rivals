import {test,expect} from "@playwright/test";
import {pyramidSeasonFixture} from "../server/test-support/pyramid-season-fixture.js";
test.describe.configure({mode:"parallel"});
const modes={tower:"Battle Tower",factory:"Battle Factory",hall:"Battle Hall",castle:"Battle Castle",arcade:"Battle Arcade"};
const qa=process.env.FRONTIER_TRANSITION_QA;
async function setup(browser,baseURL,clean,viewport,preference="1",reducedMotion="no-preference"){
 const s=await pyramidSeasonFixture(f=>clean.push(f));
 const ctx=await browser.newContext({baseURL,viewport,hasTouch:true,isMobile:true,colorScheme:"dark",reducedMotion});clean.push(()=>ctx.close());const page=await ctx.newPage();page.setDefaultTimeout(10000);await page.clock.setFixedTime(s.now);
 const errors=[];page.on("pageerror",e=>errors.push(e.message));
 await page.route("**/api/**",async route=>{const r=route.request(),url=new URL(r.url());const reply=await s.call(url.pathname.replace("/api/","")+url.search,r.method()==="GET"?undefined:r.postDataJSON(),undefined,r.headers().authorization?.replace(/^Bearer /,""));await route.fulfill(reply.status===204?{status:204}:{status:reply.status,json:reply.data});});
 const p=await s.ok("me",undefined,0);
 await page.addInitScript(({token,id,preference})=>{localStorage.setItem("rivals.token",token);localStorage.setItem("rivals.token.server","");localStorage.setItem("rivals.whats-changed.v1","999.9.9");localStorage.setItem("rivals.appearance","dark");localStorage.setItem("rivals.refreshed-motion.v1",preference);localStorage.setItem("rivals.welcome.v1:"+id,"1");localStorage.setItem("rivals.finale.v1:"+id+":0","1");localStorage.setItem("rivals.finale.sinnoh.v1:"+id,"1");if(!localStorage.getItem("rivals.tipsSeen.v1"))localStorage.setItem("rivals.tipsSeen.v1",JSON.stringify(["pokemon","research","journal","quests","friends","oak-lab"]));},{token:s.tokens[0],id:p.trainerId,preference});
 await page.addLocatorHandler(page.getByRole("button",{name:"Got it",exact:true}),b=>b.click());
 await page.addLocatorHandler(page.locator(".region-unlock-backdrop:not(.grand-champion-backdrop)"),pop=>pop.getByRole("button",{name:"Later",exact:true}).click());
 await page.addLocatorHandler(page.locator(".grand-champion-backdrop").getByRole("button",{name:"Continue",exact:true}),b=>b.click(),{noWaitAfter:true});
 await page.addLocatorHandler(page.getByRole("dialog",{name:"Delibird Special Delivery"}).getByRole("button",{name:"Later",exact:true}),b=>b.click());
 await page.addLocatorHandler(page.getByRole("dialog",{name:/Season countdown|Season welcome|Season ending/}).getByRole("button",{name:"Continue",exact:true}),b=>b.click());
 await page.goto("/",{waitUntil:"domcontentloaded"});await page.getByRole("navigation",{name:"Main navigation"}).getByRole("button",{name:/^Battles/}).click();await page.getByRole("button",{name:"Explore the Frontier"}).click();await page.waitForTimeout(500);
 return {s,page,errors};
}
async function startSample(page){await page.evaluate(()=>{window.__guideFrames=[];window.__recordGuide=true;const frame=()=>{if(!window.__recordGuide)return;const b=[...document.querySelectorAll(".catch-summary-backdrop")].filter(e=>e.getBoundingClientRect().height>0&&getComputedStyle(e).visibility!=="hidden");const active=b.filter(e=>!e.inert);const panels=[...document.querySelectorAll('[role="dialog"][aria-modal="true"]')].filter(e=>!e.closest("[inert]")&&getComputedStyle(e).visibility!=="hidden");window.__guideFrames.push({time:performance.now(),backdrops:b.length,active:active.length,opacity:active.map(e=>Number(getComputedStyle(e).opacity)),dialogs:panels.map(e=>e.getAttribute("aria-label")),animations:panels.map(e=>e.getAnimations().length),header:document.querySelector(".frontier-facilities .subpage-heading")?.getBoundingClientRect().top});requestAnimationFrame(frame)};requestAnimationFrame(frame)});}
async function stopSample(page){return page.evaluate(()=>{window.__recordGuide=false;return window.__guideFrames;});}
async function swipe(page,x,y){const cdp=await page.context().newCDPSession(page);try{await cdp.send("Input.dispatchTouchEvent",{type:"touchStart",touchPoints:[{x,y}]});for(let i=1;i<=9;i++){await cdp.send("Input.dispatchTouchEvent",{type:"touchMove",touchPoints:[{x:x+i*18,y}]});await page.waitForTimeout(13)}await cdp.send("Input.dispatchTouchEvent",{type:"touchEnd",touchPoints:[]})}finally{await cdp.detach()}await page.waitForTimeout(600)}
function summary(frames){return {minOpacity:Math.min(...frames.flatMap(f=>f.opacity)),maxBackdrops:Math.max(...frames.map(f=>f.backdrops)),maxDialogs:Math.max(...frames.map(f=>f.dialogs.length)),maxAnimations:Math.max(...frames.flatMap(f=>f.animations)),headerRange:Math.max(...frames.map(f=>f.header??0))-Math.min(...frames.map(f=>f.header??0))}}
async function guideBounds(guide){return guide.evaluate(el=>{const r=el.getBoundingClientRect(),header=el.querySelector("header").getBoundingClientRect(),footer=el.querySelector("footer").getBoundingClientRect(),scroll=el.querySelector(".frontier-guide-scroll");return {panel:{top:r.top,bottom:r.bottom,left:r.left,right:r.right},close:el.querySelector("header button").getBoundingClientRect().height,action:el.querySelector("footer button").getBoundingClientRect().height,header:header.bottom,footer:footer.top,footerBottom:footer.bottom,scrollHeight:scroll.scrollHeight,scrollClient:scroll.clientHeight,outerOverflow:el.scrollHeight-el.clientHeight,width:innerWidth,height:innerHeight}});}
for(const viewport of [{width:320,height:568},{width:393,height:852},{width:852,height:393}]){
 test("first-visit and manual guide transitions "+viewport.width,async({browser,baseURL})=>{
  test.setTimeout(120000);const clean=[];try{
   const {s,page,errors}=await setup(browser,baseURL,clean,viewport);
   const before=await s.ok("me",undefined,0);
   for(const [facility,name] of Object.entries(modes)){
    const card=page.locator('[data-facility="'+facility+'"] .frontier-location-open'),guide=page.getByRole("dialog",{name:"How to play "+name}),picker=page.getByRole("dialog",{name:facility==="factory"?"Choose your rental format":"Enter the "+name});
    await card.click();await expect(guide).toBeVisible();await page.waitForTimeout(500);
    let bounds=await guideBounds(guide);console.log("bounds",facility,viewport.width,JSON.stringify(bounds));
    {expect(bounds.panel.top).toBeGreaterThanOrEqual(0);expect(bounds.panel.bottom).toBeLessThanOrEqual(viewport.height+1);expect(bounds.close).toBeGreaterThanOrEqual(44);expect(bounds.action).toBeGreaterThanOrEqual(44);expect(bounds.footer).toBeGreaterThan(bounds.header);expect(bounds.footerBottom).toBeLessThanOrEqual(bounds.panel.bottom+1);expect(bounds.outerOverflow).toBeLessThanOrEqual(1);}
    if(facility==="tower" && viewport.width===393){if(qa)await page.screenshot({path:qa+"/"+"after"+"-guide.png",scale:"css"});await swipe(page,4,Math.round(viewport.height/2));console.log("edge swipe",await guide.count(),await page.getByRole("heading",{name:"Battle Frontier",exact:true}).count());{await expect(guide).toBeVisible();await expect(page.getByRole("heading",{name:"Battle Frontier",exact:true})).toBeVisible();}}
    // Close is a cancellation, not a read or entry.
    await guide.getByRole("button",{name:"Close guide"}).click();await expect(guide).toHaveCount(0);await expect(picker).toHaveCount(0);
    await card.click();await expect(guide).toBeVisible();await page.waitForTimeout(500);await startSample(page);await guide.getByRole("button",{name:"Continue",exact:true}).click();await expect(picker).toBeVisible();await page.waitForTimeout(500);
    const first=summary(await stopSample(page));console.log("first handoff",facility,viewport.width,JSON.stringify(first));{expect(first.minOpacity).toBeGreaterThanOrEqual(.95);expect(first.maxDialogs).toBe(1);expect(first.maxBackdrops).toBe(1);expect(first.maxAnimations).toBeLessThanOrEqual(1);expect(first.headerRange).toBeLessThan(1);}
    const help=picker.getByRole("button",{name:"How to play "+name});
    // Keep the real draft and previous scroll when opening manual info.
    if(facility!=="factory"){
      const selectable=picker.locator(".party-slots>button:not(:disabled)").first();
      if(await selectable.count())await selectable.click();
      const scroll=picker.locator(".tower-setup-scroll");
      await scroll.evaluate(el=>{el.scrollTop=Math.min(40,el.scrollHeight-el.clientHeight)});
    }
    const draft=await picker.evaluate(el=>({selected:[...el.querySelectorAll('[aria-pressed=true],.ix-slot.on')].map(e=>e.getAttribute("aria-label")||e.textContent),scroll:el.querySelector(".tower-setup-scroll")?.scrollTop??0}));
    await startSample(page);await help.click();await expect(guide).toBeVisible();await page.waitForTimeout(450);const manual=summary(await stopSample(page));console.log("manual",facility,viewport.width,JSON.stringify(manual));{expect(manual.maxDialogs).toBe(1);expect(manual.maxBackdrops).toBe(1);expect(manual.maxAnimations).toBeLessThanOrEqual(1);expect(manual.minOpacity).toBeGreaterThanOrEqual(.95);expect(manual.headerRange).toBeLessThan(1);}
    if(qa&&facility==="tower")await page.screenshot({path:qa+"/"+"after"+"-manual-"+viewport.width+".png",scale:"css"});
    await guide.getByRole("button",{name:"Done",exact:true}).click();await expect(picker).toBeVisible();await expect(guide).toHaveCount(0);
    expect(await picker.evaluate(el=>({selected:[...el.querySelectorAll('[aria-pressed=true],.ix-slot.on')].map(e=>e.getAttribute("aria-label")||e.textContent),scroll:el.querySelector(".tower-setup-scroll")?.scrollTop??0}))).toEqual(draft);
    await picker.getByRole("button",{name:"Close",exact:true}).click();await expect(picker).toHaveCount(0);
    await card.click();await expect(picker).toBeVisible();await expect(guide).toHaveCount(0);await picker.getByRole("button",{name:"Close",exact:true}).click();
   }
   const after=await s.ok("me",undefined,0);expect(after.tickets).toBe(before.tickets);expect(after.tower.bp).toBe(before.tower.bp);expect(errors).toEqual([]);
  }finally{for(const fn of clean.reverse())await fn()}
 })
}

for(const [label,pref,reduced] of [["Classic","0","no-preference"],["Reduce Motion","1","reduce"]]){
 test("guide handoff respects "+label,async({browser,baseURL})=>{
  const clean=[];try{
   const {page}=await setup(browser,baseURL,clean,{width:393,height:852},pref,reduced);
   await page.locator('[data-facility="tower"] .frontier-location-open').click();
   const guide=page.getByRole("dialog",{name:"How to play Battle Tower"}),picker=page.getByRole("dialog",{name:"Enter the Battle Tower"});
   await expect(guide).toBeVisible();await page.waitForTimeout(500);
   await startSample(page);await guide.getByRole("button",{name:"Continue"}).click();await expect(picker).toBeVisible();await page.waitForTimeout(400);
   const frames=summary(await stopSample(page));expect(frames.minOpacity).toBe(1);expect(frames.maxBackdrops).toBe(1);expect(frames.maxDialogs).toBe(1);expect(frames.maxAnimations).toBeLessThanOrEqual(reduced==="reduce"?0:1);
   await picker.getByRole("button",{name:"Close",exact:true}).click();
   // Actual post-modal edge swipe can still navigate the underlying page.
   await swipe(page,4,400);
   await expect(page.getByRole("heading",{name:"Battles",exact:true})).toBeVisible();
  }finally{for(const fn of clean.reverse())await fn()}
 });
}
