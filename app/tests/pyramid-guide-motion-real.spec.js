import {test,expect} from "@playwright/test";
import {battleRoomFixture} from "../server/test-support/battle-room-fixture.js";
const hubName="Battle Pyramid hub", guideName="How to climb the Pyramid",pickerName="Enter the Battle Pyramid";
const dialog=(page,name)=>page.getByRole("dialog",{name,exact:true});
const photo=async(page,key)=>{if(process.env.GUIDE_QA)await page.screenshot({path:process.env.GUIDE_QA+"/"+key+".png",scale:"css",animations:"disabled"});};
function seed(p){p.regionChampions=["kanto","johto","hoenn","sinnoh"];p.regionsOpen=["johto","hoenn","sinnoh"];p.trainerBattles={trainers:{},rival:{done:["champion","champion-johto","champion-hoenn","champion-sinnoh"]}};p.tower={bp:0,symbols:{},run:null};p.tickets=1;}
async function install(page,f,motion){
 page.setDefaultTimeout(15000);page.on("pageerror",e=>console.log("PAGE ERROR",e.message));const me=await f.ok("me",undefined,0),requests=[];await page.clock.setFixedTime(new Date("2026-12-12T16:00:00Z"));await page.emulateMedia({colorScheme:"dark",reducedMotion:motion?"no-preference":"reduce"});
 await page.route("**/api/**",async route=>{const req=route.request(),u=new URL(req.url());if(u.pathname.startsWith("/api/pyramid"))requests.push([req.method(),u.pathname]);const r=await f.call(u.pathname.slice(5)+u.search,req.method()==="GET"?undefined:req.postDataJSON(),undefined,req.headers().authorization?.replace(/^Bearer /,""));if(r.data?.seasonView)r.data.seasonView.announcement=null;if(u.pathname==="/api/frontier/seasons/status"&&r.data)r.data.announcement=null;return route.fulfill(r.status===204?{status:204}:{status:r.status,json:r.data});});
 await page.addInitScript(({token,id,motion})=>{Object.assign(localStorage,{"rivals.token":token,"rivals.token.server":"","rivals.palette":"rivals","rivals.appearance":"dark","rivals.whats-changed.v1":"999.9.9","rivals.refreshed-motion.v1":motion?"1":"0","rivals.tipsSeen.v1":JSON.stringify(["pokemon","research","journal","quests","friends","battle","battle-shortcut","oak-lab","trainers","idle"])});localStorage.setItem("rivals.welcome.v1:"+id,"1");},{token:f.tokens[0],id:me.trainerId||me.name,motion});
 await page.addLocatorHandler(page.getByRole("button",{name:"Got it",exact:true}),b=>b.click());await page.addLocatorHandler(page.locator(".region-unlock-backdrop:not(.grand-champion-backdrop)"),pop=>pop.getByRole("button",{name:"Later",exact:true}).click());await page.addLocatorHandler(page.getByRole("dialog").filter({has:page.getByRole("heading",{name:/Champion of Hoenn|Champion of Sinnoh|Grand Champion|Season/})}).getByRole("button",{name:"Continue",exact:true}),b=>b.click(),{noWaitAfter:true});
 await page.addLocatorHandler(page.getByRole("dialog",{name:"Delibird Special Delivery"}).getByRole("button",{name:"Later",exact:true}),b=>b.click());await page.goto("/",{waitUntil:"domcontentloaded"});console.log("loaded");await page.getByRole("navigation",{name:"Main navigation"}).getByRole("button",{name:/^Battles/}).click();console.log("battles");await page.getByRole("button",{name:"Explore the Frontier"}).click();console.log("frontier");return requests;
}
async function auditTransition(page,action,expected,key){
 await page.evaluate(()=>{window.__climbTrace=[];window.__climbTracing=true;const record=()=>{if(!window.__climbTracing)return;const panels=[...document.querySelectorAll('[role=dialog][aria-modal=true]')].filter(el=>el.matches(".pyramid-hub-popup,.pyramid-climb-guide,.pyramid-collection-picker,.pyramid-browse-popup,.pyramid-journal-popup"));window.__climbTrace.push({at:performance.now(),panels:panels.map(el=>{const r=el.getBoundingClientRect(),cs=getComputedStyle(el);return {name:el.getAttribute("aria-label"),opacity:Number(cs.opacity),top:r.top,left:r.left,width:r.width,height:r.height,arrival:el.dataset.motionArrival||"",animations:el.getAnimations().filter(a=>a.playState==="running").length,background:getComputedStyle(el.parentElement).backdropFilter,scrimOpacity:Number(getComputedStyle(el.parentElement).opacity),scrimAnimations:el.parentElement.getAnimations().filter(a=>a.playState==="running").length}})});requestAnimationFrame(record)};requestAnimationFrame(record)});
 await action();await expect(dialog(page,expected)).toBeVisible();await page.waitForTimeout(350);
 const trace=await page.evaluate(()=>{window.__climbTracing=false;return window.__climbTrace});const rows=trace.filter(f=>f.panels.some(p=>p.name===expected));
 expect(rows.length).toBeGreaterThan(1);expect(Math.max(...trace.map(f=>f.panels.length))).toBe(1);const first=rows[0].panels[0],lowest=Math.min(...rows.map(f=>f.panels[0].opacity));console.log(JSON.stringify({key,first,last:rows.at(-1).panels[0],lowest,transitions:rows.slice(0,5).map(f=>[f.panels[0].opacity,f.panels[0].top,f.panels[0].height,f.panels[0].arrival])}));
 expect(lowest).toBeGreaterThanOrEqual(.89);
 expect(rows.every(f=>f.panels[0].scrimOpacity===1&&f.panels[0].scrimAnimations===0&&f.panels[0].animations<=1&&!f.panels[0].arrival)).toBe(true);
 expect(Math.max(...rows.map(f=>f.panels[0].top))-Math.min(...rows.map(f=>f.panels[0].top))).toBeLessThanOrEqual(1);
 expect(Math.max(...rows.map(f=>f.panels[0].width))-Math.min(...rows.map(f=>f.panels[0].width))).toBeLessThanOrEqual(1);
 return {first,lowest,rows};
}
for(const motion of [true,false])test("Pyramid guide live transitions and geometry · "+(motion?"motion":"reduced"),async({page})=>{
 const clean=[];try{
 const f=await battleRoomFixture(fn=>clean.push(fn),{seedPlayer:seed});const before=await f.ok("me",undefined,0);const requests=await install(page,f,motion);
 const tile=page.locator('[data-facility=pyramid] .frontier-location-open'),hub=dialog(page,hubName),guide=dialog(page,guideName),picker=dialog(page,pickerName);
 await auditTransition(page,()=>tile.click(),hubName,"tile-open-"+motion);await photo(page,"hub-"+motion);
 await auditTransition(page,()=>hub.getByRole("button",{name:"Select Team",exact:true}).click(),guideName,"first-guide-"+motion);await expect(guide).toContainText("Your first climb");await photo(page,"guide-"+motion);
 for(const size of [{width:320,height:568},{width:852,height:393},{width:393,height:852}]){
   await page.setViewportSize(size);await expect(guide.getByRole("button",{name:"Choose team"})).toBeInViewport();await expect(guide.getByRole("button",{name:"Close climb guide"})).toBeInViewport();
   const geometry=await guide.evaluate(el=>{const r=el.getBoundingClientRect(),header=el.querySelector("header").getBoundingClientRect(),scroll=el.querySelector(".pyramid-guide-scroll"),s=scroll.getBoundingClientRect(),footer=el.querySelector(".pyramid-dialog-footer").getBoundingClientRect();return {bounds:r.top>=0&&r.bottom<=innerHeight+1&&r.left>=0&&r.right<=innerWidth+1,nonOverlap:header.bottom<=s.top+1&&s.bottom<=footer.top+1,scrollHeight:scroll.scrollHeight,height:scroll.clientHeight,headerY:header.top,footerY:footer.top};});
   expect(geometry.bounds).toBe(true);expect(geometry.nonOverlap).toBe(true);await guide.locator(".pyramid-guide-scroll").evaluate(el=>{el.scrollTop=el.scrollHeight});await expect(guide.getByText("Bank BP & resume",{exact:true})).toBeInViewport();await expect(guide.getByRole("button",{name:"Choose team"})).toBeInViewport();await photo(page,"guide-"+motion+"-"+size.width+"-bottom");
   await guide.locator(".pyramid-guide-scroll").evaluate(el=>{el.scrollTop=0});await photo(page,"guide-"+motion+"-"+size.width+"-top");
 }
 await auditTransition(page,()=>guide.getByRole("button",{name:"Close climb guide"}).click(),hubName,"cancel-guide-"+motion);
 await hub.getByRole("button",{name:"Back to Battle Frontier",exact:true}).click();await expect(hub).toHaveCount(0);await expect(tile).toBeVisible();await auditTransition(page,()=>tile.click(),hubName,"reopen-hub-"+motion);
 const browse=dialog(page,"Browse Pyramid Collection"),journal=dialog(page,"Relic Journal");
 await auditTransition(page,()=>hub.getByRole("button",{name:"Pyramid Collection",exact:true}).click(),"Browse Pyramid Collection","browse-"+motion);await auditTransition(page,()=>browse.getByRole("button",{name:"Done",exact:true}).click(),hubName,"browse-done-"+motion);
 await auditTransition(page,()=>hub.getByRole("button",{name:/Relic Journal/}).click(),"Relic Journal","journal-"+motion);await auditTransition(page,()=>journal.getByRole("button",{name:"Done",exact:true}).click(),hubName,"journal-done-"+motion);
 await auditTransition(page,()=>hub.getByRole("button",{name:"Select Team",exact:true}).click(),guideName,"reopen-guide-"+motion);
 await auditTransition(page,()=>guide.getByRole("button",{name:"Choose team",exact:true}).click(),pickerName,"guide-to-picker-"+motion);await expect(guide).toHaveCount(0);await photo(page,"picker-"+motion);
 await auditTransition(page,()=>picker.getByRole("button",{name:"Close",exact:true}).click(),hubName,"picker-cancel-"+motion);
 await auditTransition(page,()=>hub.getByRole("button",{name:"How to climb the Pyramid"}).click(),guideName,"manual-guide-"+motion);await auditTransition(page,()=>guide.getByRole("button",{name:"Done",exact:true}).click(),hubName,"manual-done-"+motion);
 await auditTransition(page,()=>hub.getByRole("button",{name:"Select Team",exact:true}).click(),pickerName,"picker-reopen-"+motion);
 expect(requests.filter(r=>r[0]==="POST")).toEqual([]);expect((await f.ok("me",undefined,0)).tickets).toBe(before.tickets);
 await picker.getByRole("button",{name:/^Start/}).click();await expect(page.getByRole("region",{name:"Choose your boon"})).toBeVisible();await expect(picker).toHaveCount(0);await expect(guide).toHaveCount(0);await expect(hub).toHaveCount(0);await photo(page,"boon-"+motion);
 const after=await f.ok("me",undefined,0);expect(after.tower.pyramid.run.phase).toBe("boon");expect(after.tickets).toBe(before.tickets-1);expect(requests.filter(r=>r[0]==="POST"&&r[1]==="/api/pyramid/start")).toHaveLength(1);
 await page.getByRole("button",{name:"Save & pause"}).click();await expect(tile).toBeVisible();await tile.click();await expect(page.getByRole("region",{name:"Choose your boon"})).toBeVisible();await expect(hub).toHaveCount(0);await expect(guide).toHaveCount(0);expect((await f.ok("me",undefined,0)).tower.pyramid.run.id).toBe(after.tower.pyramid.run.id);
 }finally{for(const fn of clean.reverse())await fn();}
});
