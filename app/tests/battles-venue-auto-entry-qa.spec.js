import {test,expect} from "@playwright/test";
import {battleRoomFixture} from "../server/test-support/battle-room-fixture.js";
const out=process.env.AUTO_ENTRY_QA;
const capability={teamPreview:true,fullTeamRooms:true,rivalries:true};
const roster=(names,i)=>Array.from({length:6},(_,j)=>names[i]+"-"+j);
const first=["Bulbasaur","Squirtle","Pikachu"];
const nav=(page,name)=>page.getByRole("navigation",{name:"Main navigation"}).getByRole("button",{name:new RegExp("^"+name)});
const roomCard=page=>page.getByRole("region",{name:"Battle Rooms"});
const popup=page=>page.getByRole("dialog",{name:"Battle ready"});
for(const scenario of ["auto","away","later","cancel","messages","solo"])test(`Friend entry: ${scenario}`,async({browser,baseURL})=>{
 test.setTimeout(90000);
 const cleanup=[];
 try{
  const f=await battleRoomFixture(fn=>cleanup.push(fn));
  const room=await f.ok("battle-rooms",{format:"singles",...capability,roster:roster(f.names,0)},0,201);
  const path="battle-rooms/"+room.id;
  await f.ok(path+"/join",{seat:1,...capability},1);
  await f.ok(path+"/preview",{roster:roster(f.names,1)},1);
  const open=async i=>{
   const page=await browser.newPage({baseURL,viewport:{width:i===0?393:320,height:i===0?852:650},isMobile:true,hasTouch:true,colorScheme:"dark",reducedMotion:"reduce"});
   cleanup.push(()=>page.close());page.setDefaultTimeout(15000);
   await page.clock.setFixedTime(new Date("2026-12-12T16:00:00Z"));
   await page.route("**/api/**",async route=>{
    const r=route.request(),u=new URL(r.url()),p=u.pathname.replace("/api/","")+u.search;
    const result=await f.call(p,r.method()==="GET"?undefined:r.postDataJSON(),undefined,r.headers().authorization?.replace(/^Bearer /,""));
    await route.fulfill(result.status===204?{status:204}:{status:result.status,json:result.data});
   });
   const profile=await f.ok("me",undefined,i);
   await page.addInitScript(({token,id})=>{
    localStorage.setItem("rivals.token",token);localStorage.setItem("rivals.token.server","");
    localStorage.setItem("rivals.whats-changed.v1","999.9.9");localStorage.setItem("rivals.appearance","dark");
    localStorage.setItem("rivals.refreshed-motion.v1","0");localStorage.setItem(`rivals.welcome.v1:${id}`,"1");
    localStorage.setItem("rivals.tipsSeen.v1",JSON.stringify(["pokemon","research","journal","quests","friends"]));
    window.roomEntryAudit={arenaMounts:0};
    const monitor=()=>{let before=false;new MutationObserver(()=>{const now=!!document.querySelector(".battle-layout");if(now&&!before)window.roomEntryAudit.arenaMounts++;before=now;}).observe(document.documentElement,{subtree:true,childList:true});};
    document.addEventListener("DOMContentLoaded",monitor,{once:true});
   },{token:f.tokens[i],id:profile.trainerId||profile.name});
   await page.addLocatorHandler(page.getByRole("button",{name:"Got it",exact:true}),b=>b.click());
   await page.addLocatorHandler(page.locator(".region-unlock-backdrop"),p=>p.getByRole("button",{name:"Later",exact:true}).click());
   await page.addLocatorHandler(page.getByRole("dialog",{name:"Delibird Special Delivery"}).getByRole("button",{name:"Later",exact:true}),b=>b.click());
   await page.addLocatorHandler(page.getByRole("dialog",{name:/Season countdown|Season welcome|Season ending/}).getByRole("button",{name:"Continue",exact:true}),b=>b.click());
   await page.goto("/");
   await nav(page,"Battles").click();
   await expect(roomCard(page).getByRole("button",{name:"Pick lineup"})).toBeVisible();
   return page;
  };
  const [host,friend]=await Promise.all([open(0),open(1)]);
  async function lock(page){
   await roomCard(page).getByRole("button",{name:"Pick lineup"}).click();
   const d=page.getByRole("dialog",{name:"Singles room"});
   const group=d.getByRole("group",{name:"Your revealed roster"});
   for(const name of first)await group.getByRole("button",{name,exact:true}).click();
   await d.getByRole("button",{name:"Lock lineup · 3 of 3"}).click();
  }
  await lock(host);
  await expect(roomCard(host).getByRole("status")).toContainText("1/2 lineups locked");
  if (["away","later","cancel"].includes(scenario)) await nav(host,"Home").click();
  if(scenario==="messages"){
    // Open an actual messages overlay on the Battles hub.
    const button=host.getByRole("button",{name:/Messages (and|&) groups/});
    await button.click();
    await host.getByRole("button",{name:/Open conversation with LobbyRival/}).click();
    await expect(host.getByRole("dialog",{name:"Messages",exact:true})).toBeVisible();
  }
  if(scenario==="solo"){
   await nav(host,"Expeditions").click();
   await host.getByRole("button",{name:/^Kanto/}).click();
   await host.getByRole("button",{name:"Open Route 1",exact:true}).click();
   await host.getByRole("button",{name:/Explore Route 1/}).first().click();
   await expect(host.locator(".battle-layout")).toBeVisible({timeout:20000});
   await expect.poll(async()=> Boolean((await f.ok("me",undefined,0)).encounter)).toBe(true);
   const attempt=friend.waitForResponse(r=>new URL(r.url()).pathname.endsWith(path+"/ready")&&r.request().method()==="POST");
   await lock(friend);
   expect((await attempt).status()).toBe(409);
   await host.waitForTimeout(4500);
   await expect(host.locator(".battle-layout")).toBeVisible();
   await expect(host.getByRole("dialog",{name:"Battle ready"})).toHaveCount(0);
   await expect(host.getByText("Friends: Single Battle",{exact:true})).toHaveCount(0);
   expect(await host.evaluate(()=>window.roomEntryAudit.arenaMounts)).toBe(1);
   expect((await f.ok("rooms",undefined,0)).find(r=>r.id===room.id).started).toBe(false);
   return;
  }
  await lock(friend);
  await expect(friend.locator(".battle-layout")).toBeVisible({timeout:20000});
  if (scenario==="auto"){
   await expect(host.locator(".battle-layout")).toBeVisible({timeout:12000});
   await expect(popup(host)).toHaveCount(0);
   if(out)await host.screenshot({path:out+"/Auto-entered.png",scale:"css"});
  }else if(scenario==="messages"){
   await host.waitForTimeout(3000);
   await expect(host.getByRole("dialog",{name:"Messages",exact:true})).toBeVisible();
   await expect(host.locator(".battle-layout")).toHaveCount(0);
   await host.getByRole("dialog",{name:"Messages",exact:true}).getByRole("button",{name:"Back to conversations",exact:true}).click();
   await host.getByRole("dialog",{name:"Messages",exact:true}).getByRole("button",{name:"Back",exact:true}).click();
   await expect(popup(host)).toBeVisible({timeout:10000});
   await popup(host).getByRole("button",{name:"Enter battle"}).click();
   await expect(host.locator(".battle-layout")).toBeVisible({timeout:12000});
  }else{
   await expect(popup(host)).toBeVisible({timeout:12000});
   await expect(host.locator(".page-home")).toBeVisible();
   await expect(host.locator(".battle-layout")).toHaveCount(0);
   if(out&&scenario==="away")await host.screenshot({path:out+"/Battle-Ready-popup.png",scale:"css"});
   if(scenario==="cancel"){
    await f.ok("rooms/"+room.id+"/cancel",{},0);
    await expect(popup(host)).toHaveCount(0,{timeout:10000});
    await expect(host.locator(".battle-layout")).toHaveCount(0);
    return;
   }
   if(scenario==="later"){
    await popup(host).getByRole("button",{name:"Later"}).click();
    await host.waitForTimeout(4500);
    await expect(popup(host)).toHaveCount(0);
    await expect(host.locator(".page-home")).toBeVisible();
    await nav(host,"Battles").click();
    await expect(host.getByRole("button",{name:"Enter battle",exact:true})).toBeVisible();
    await host.getByRole("button",{name:"Enter battle",exact:true}).click();
   }else await popup(host).getByRole("button",{name:"Enter battle"}).click();
   await expect(host.locator(".battle-layout")).toBeVisible({timeout:12000});
  }
  await host.waitForTimeout(2300);await friend.waitForTimeout(2300);
  for(const page of [host,friend])expect(await page.evaluate(()=>window.roomEntryAudit.arenaMounts)).toBe(1);
 }finally{for(const fn of cleanup.reverse())await fn();}
});
