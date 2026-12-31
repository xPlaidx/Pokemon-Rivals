import {test,expect} from "@playwright/test";
import {battleRoomFixture} from "../server/test-support/battle-room-fixture.js";
import {typeMs,holdMs} from "../shared/battle-pacing.js";
import {writeFileSync} from "node:fs";

const pacing={battleSpeed:1.25,textSpeed:"normal"};
const saved={battleSpeed:3,textSpeed:"instant",visualStyle:"gen3",muteByDefault:true};
async function enter(page,f,i,reduced){
 const profile=await f.ok("me",undefined,i);
 await page.emulateMedia({reducedMotion:reduced?"reduce":"no-preference",colorScheme:"dark"});
 await page.clock.setFixedTime(new Date("2026-12-12T16:00:00Z"));
 await page.route("**/api/**",async route=>{
  const req=route.request(),url=new URL(req.url());
  const result=await f.call(url.pathname.slice(5)+url.search,req.method()==="GET"?undefined:req.postDataJSON(),undefined,req.headers().authorization?.replace(/^Bearer /,""));
  if(result.data?.seasonView)result.data.seasonView.announcement=null;
  if(url.pathname==="/api/frontier/seasons/status"&&result.data)result.data.announcement=null;
  await route.fulfill(result.status===204?{status:204}:{status:result.status,json:result.data});
 });
 await page.addInitScript(({token,id,saved})=>{
   Object.assign(localStorage,{"rivals.token":token,"rivals.token.server":"","rivals.whats-changed.v1":"999.9.9","rivals.appearance":"dark","rivals.refreshed-motion.v1":"0","rivals.game-preferences.v1":JSON.stringify(saved),"rivals.tipsSeen.v1":JSON.stringify(["pokemon","research","journal","quests","friends","battle","battle-shortcut"])});
   localStorage.setItem("rivals.welcome.v1:"+id,"1");window.__rivalsTrace=[];
 },{token:f.tokens[i],id:profile.trainerId||profile.name,saved});
 await page.addLocatorHandler(page.getByRole("button",{name:"Got it",exact:true}),b=>b.click());
 await page.addLocatorHandler(page.locator(".region-unlock-backdrop"),d=>d.getByRole("button",{name:"Later",exact:true}).click());
 await page.addLocatorHandler(page.getByRole("dialog",{name:"Delibird Special Delivery"}).getByRole("button",{name:"Later",exact:true}),b=>b.click(),{noWaitAfter:true});
 await page.goto("/");
 await page.getByRole("navigation",{name:"Main navigation"}).getByRole("button",{name:/^Battles/}).click();
}

async function audit(page,info,label){
 await expect(page.locator(".battle-canvas")).toHaveAttribute("data-playback-speed","1.25");
 await expect.poll(()=>page.evaluate(()=>{
  const rows=window.__rivalsTrace;
  const start=rows.findIndex(r=>r.kind==="shown"&&/used\s+tackle/i.test(r.text));
  if(start<0)return false;
  const next=rows.findIndex((r,i)=>i>start&&r.kind==="shown"&&r.text!==rows[start].text);
  const typed=rows.findIndex((r,i)=>i>start&&r.kind==="typed"&&r.text===rows[start].text);
  return typed>start&&next>typed;
 }),{timeout:30000}).toBe(true);
 const rows=await page.evaluate(()=>window.__rivalsTrace);
 const i=rows.findIndex(r=>r.kind==="shown"&&/used\s+tackle/i.test(r.text));
 const line=rows[i],typed=rows.slice(i+1).find(r=>r.kind==="typed"&&r.text===line.text),next=rows.slice(i+1).find(r=>r.kind==="shown"&&r.text!==line.text);
 const expectedType=typeMs(line.text,pacing.textSpeed,pacing.battleSpeed),expectedHold=holdMs(line.text,pacing);
 const actual={label,text:line.text,typedMs:typed.t-line.t,dwellMs:next.t-line.t,expectedType,expectedHold,reduced:await page.evaluate(()=>matchMedia("(prefers-reduced-motion: reduce)").matches)};
 console.log(JSON.stringify(actual));writeFileSync(info.outputPath(label+"-trace.json"),JSON.stringify({actual,rows},null,2));
 expect(actual.typedMs).toBeGreaterThan(expectedType*.65);
 expect(actual.typedMs).toBeLessThan(expectedType*3);
 expect(actual.dwellMs).toBeGreaterThan(expectedHold-180);
 expect(await page.evaluate(()=>JSON.parse(localStorage.getItem("rivals.game-preferences.v1")))).toEqual(saved);
 await expect(page.getByText("Text and battle speed are set to the default for this battle.",{exact:true})).toHaveCount(0);
}
for(const [format,count,size,reduce] of [["singles",2,3,false],["doubles",2,4,true],["ffa",3,3,true],["quads",4,3,false]]) test(`Authenticated ${format}: paced actual battle narration and animations even with instant solo setting`,async({page,browser,baseURL},info)=>{
 test.setTimeout(120000);const cleanup=[];
 try{
  const f=await battleRoomFixture(fn=>cleanup.push(fn)),room=await f.ok("battle-rooms",{format},0,201),path="battle-rooms/"+room.id;
  for(let i=1;i<count;i++)await f.ok(path+"/join",{seat:i},i);
  for(let i=0;i<count;i++)await f.ok(path+"/ready",{team:Array.from({length:size},(_,j)=>f.names[i]+"-"+j),source:"collection"},i);
  await enter(page,f,0,reduce);
  const entry=page.getByRole("button",{name:"Enter battle",exact:true});if(await entry.isVisible())await entry.click();
  await expect(page.locator(".battle-canvas")).toHaveAttribute("data-ready","true",{timeout:30000});
  let watcher;
  if(count===2){
   watcher=await browser.newPage({baseURL,viewport:{width:393,height:852},isMobile:true,hasTouch:true});
   cleanup.push(()=>watcher.close());
   await enter(watcher,f,2,!reduce);
   await watcher.getByRole("button",{name:"Watch",exact:true}).click();
   await expect(watcher.getByRole("dialog",{name:"Watch friend battle"}).locator(".battle-canvas")).toHaveAttribute("data-ready","true",{timeout:30000});
  }
  await expect(page.locator(".move-grid button").first()).toBeEnabled({timeout:30000});
  await page.evaluate(()=>window.__rivalsTrace=[]);
  if(watcher)await watcher.evaluate(()=>window.__rivalsTrace=[]);
  // Submit a real timed turn to the same room from every authenticated seat.
  for(let i=0;i<count;i++){
   const view=(await f.ok("rooms",undefined,i)).find(r=>r.id===room.id).battle;
   const choice=format==="singles"?"move 1":format==="doubles"?"move 1 1, move 1 2":`move 1 ${view.foes[0].loc}`;
   await f.ok("rooms/"+room.id+"/move",{choice,choiceVersion:view.choiceVersion},i);
  }
  await audit(page,info,format);
  if(watcher)await audit(watcher,info,format+"-spectator");
 }finally{await page.unrouteAll({behavior:"wait"});await page.close();for(const fn of cleanup.reverse())await fn();}
});

test("solo remains instant with saved 3x preference outside friend battles",async({page})=>{
 test.setTimeout(65000);const cleanup=[];
 try{
 const f=await battleRoomFixture(fn=>cleanup.push(fn));
 await enter(page,f,0,false);
 const nav=page.getByRole("navigation",{name:"Main navigation"});
 await nav.getByRole("button",{name:/^Expeditions/}).click();
 await page.getByRole("button",{name:/^Kanto/}).click();
 await page.getByRole("button",{name:"Open Route 1",exact:true}).click();
 await page.getByRole("button",{name:/Explore Route 1/}).first().click();
 await expect(page.locator(".battle-canvas")).toHaveAttribute("data-playback-speed","3",{timeout:20000});
 await expect.poll(()=>page.evaluate(()=>window.__rivalsTrace.some(r=>r.kind==="typed"&&r.text.length>10))).toBe(true);
 const trace=await page.evaluate(()=>window.__rivalsTrace);const typed=trace.find(r=>r.kind==="typed"&&r.text.length>10),line=trace.find(r=>r.kind==="shown"&&r.text===typed.text);
 expect(typed.t-line.t).toBeLessThan(80);
 }finally{await page.unrouteAll({behavior:"wait"});await page.close();for(const fn of cleanup.reverse())await fn();}
});
