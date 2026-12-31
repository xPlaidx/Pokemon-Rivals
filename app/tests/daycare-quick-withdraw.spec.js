import { test, expect } from "@playwright/test";
import { battleRoomFixture } from "../server/test-support/battle-room-fixture.js";
const photo=(page,name)=>process.env.DAYCARE_QA&&page.screenshot({path:process.env.DAYCARE_QA+"/"+name+".png",scale:"css",animations:"disabled"});
test("Day Care quick X withdraws only the chosen Pokémon while retaining eggs, items, collection and replacement access", async ({page})=>{
 const cleanup=[];try{
 let f=await battleRoomFixture(fn=>cleanup.push(fn),{seedPlayer(p){
  let [lead,a,b]=p.party;
  Object.assign(a,{species:"Pidgeotto",gender:"M",level:20,heldItem:"everstone"});
  Object.assign(b,{species:"Pidgey",gender:"F",level:20});
  p.teamIds=[lead.id]; const now=Date.now(),egg={species:"Pidgey",tier:"common",nature:"Bold",madeAt:now};
  p.daycare={pairs:[{a:a.id,b:b.id,last:now,expAt:now,key:a.id+"+"+b.id,eggs:[egg],egg}]};
 }});
 const initial=await f.ok("me",undefined,0);const pair=initial.daycare.pairs[0],calls=[];
 await page.clock.setFixedTime(new Date("2026-12-12T16:00:00Z"));
 await page.emulateMedia({colorScheme:"dark",reducedMotion:"reduce"});
 await page.route("**/api/**",async route=>{
  let req=route.request(),u=new URL(req.url());if(u.pathname==="/api/daycare/withdraw")calls.push(req.postDataJSON());
  const r=await f.call(u.pathname.slice(5)+u.search,req.method()==="GET"?undefined:req.postDataJSON(),undefined,req.headers().authorization?.replace(/^Bearer /,""));
  if(r.data?.seasonView)r.data.seasonView.announcement=null;
  if(u.pathname==="/api/frontier/seasons/status"&&r.data)r.data.announcement=null;
  return route.fulfill(r.status===204?{status:204}:{status:r.status,json:r.data});
 });
 await page.addInitScript(({token,id})=>{
  localStorage.setItem("rivals.token",token);localStorage.setItem("rivals.token.server","");
  localStorage.setItem("rivals.palette","rivals");localStorage.setItem("rivals.appearance","dark");
  localStorage.setItem("rivals.whats-changed.v1","999.9.9");
  localStorage.setItem("rivals.tipsSeen.v1",JSON.stringify(["pokemon","eggs","daycare","research","journal","quests","friends"]));
  localStorage.setItem("rivals.welcome.v1:"+id,"1");
 },{token:f.tokens[0],id:initial.trainerId||initial.name});
 await page.addLocatorHandler(page.getByRole("button",{name:"Got it",exact:true}),b=>b.click());
 await page.goto("/");
 await expect(page.locator(".opening-animation")).toHaveCount(0);
 await page.getByRole("navigation",{name:"Main navigation"}).getByRole("button",{name:/^Pokémon/}).click();
 await page.getByRole("button",{name:/^Eggs/}).click();
 await page.getByRole("button",{name:/^Day Care/}).click();
 const slot=page.locator(".daycare-pair").first();
 const a=slot.getByRole("button",{name:"Remove Pidgeotto from Day Care (Slot 1)"}), b=slot.getByRole("button",{name:"Remove Pidgey from Day Care (Slot 2)"});
 await expect(a).toBeVisible();await expect(b).toBeVisible();
 await expect(slot.locator(".daycare-role")).toHaveCount(0);
 await expect(slot.getByRole("button",{name:"Replace Pidgeotto in Slot 1"})).toBeVisible();
 await expect(slot.getByRole("button",{name:"Collect egg"})).toBeVisible();
 for(const [width,height] of [[320,568],[393,852],[852,393]]){
  await page.setViewportSize({width,height});
  const rect=await a.boundingBox();expect(rect.width).toBeGreaterThanOrEqual(44);expect(rect.height).toBeGreaterThanOrEqual(44);
  expect(await a.evaluate(el=>{let r=el.getBoundingClientRect();return el.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2))})).toBe(true);
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
  await page.waitForTimeout(350);
  await expect(page.getByRole("heading",{name:"Day Care",exact:true})).toHaveCount(1);
  await photo(page,"daycare-"+width);
 }
 await page.setViewportSize({width:393,height:852});
 await a.click();
 await expect(slot.getByRole("button",{name:"Slot 1: Add Pokémon"})).toBeVisible();
 await expect(slot.getByRole("button",{name:"Remove Pidgey from Day Care (Slot 2)"})).toBeVisible();
 await expect(slot.getByRole("button",{name:"Collect egg"})).toBeVisible();
 expect(calls).toEqual([{id:pair.a}]);
 const after=await f.ok("me",undefined,0);
 expect(after.daycare.pairs[0].a).toBeNull();expect(after.daycare.pairs[0].b).toBe(pair.b);
 expect(after.daycare.pairs[0].eggs).toEqual(initial.daycare.pairs[0].eggs);
 expect(after.party.find(m=>m.id===pair.a).heldItem).toBe("everstone");
 expect(after.teamIds).toContain(pair.a);
 expect(after.party.map(m=>m.id)).toEqual(initial.party.map(m=>m.id));
 await page.waitForTimeout(350);
 await expect(page.getByRole("heading",{name:"Day Care",exact:true})).toHaveCount(1);
 await photo(page,"daycare-one-empty");
 await slot.getByRole("button",{name:"Slot 1: Add Pokémon"}).click();
 await expect(page.getByRole("heading",{name:"Choose a Pokémon",exact:true})).toBeVisible();
 }finally{for(const fn of cleanup.reverse())await fn();}
});
