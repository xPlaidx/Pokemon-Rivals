import { test, expect } from "@playwright/test";
import { setup } from "../server/test-support/hoenn-journey.js";
import { GUEST_KEY } from "../src/guest.js";
import { BADGES } from "../shared/trainer-progress.js";
import { battleRoomFixture } from "../server/test-support/battle-room-fixture.js";

const seed=(p,i)=>{
 p.badges=BADGES.map(b=>b.id);p.regionChampions=["kanto","johto","hoenn","sinnoh"];p.regionsOpen=["johto","hoenn","sinnoh"];
 p.trainerBattles={trainers:{},rival:{done:["champion","champion-johto","champion-hoenn","champion-sinnoh"]}};
 p.tower={bp:14,symbols:{},run:null};p.tickets=9;
 // Two fixture friends, not any real account.
 if(i===0)p.friends=["LobbyRival","LobbyPartner"];
 if(i===3)p.friends=p.friends.filter(n=>n!=="LobbyHost");
};
async function open(page,f,index=0){
 const me=await f.ok("me",undefined,index);
 await page.emulateMedia({colorScheme:"dark",reducedMotion:"reduce"});
 await page.route("**/api/**",async route=>{
  const req=route.request(),u=new URL(req.url()),result=await f.call(u.pathname.slice(5)+u.search,req.method()==="GET"?undefined:req.postDataJSON(),undefined,req.headers().authorization?.replace(/^Bearer /,""));
  if(result.data?.seasonView)result.data.seasonView.announcement=null;
  if(u.pathname==="/api/frontier/seasons/status"&&result.data)result.data.announcement=null;
  // Only cosmetic fixture records, retain authorized test names and real message/room data.
  if(u.pathname==="/api/friends"&&result.status===200&&result.data?.friends){
   for(const [idx,friend] of result.data.friends.entries())Object.assign(friend,{avatar:idx===0?"leaf":"red",online:idx===0,lastSeen:Date.now()-25*60e3,record:idx===0?{wins:5,losses:2}:{wins:8,losses:6},tradeWishlist:idx===0?["skorupi"]:["eevee","dratini"]});
   result.data.tradeWishlist=["riolu","gible"];
  }
  return route.fulfill(result.status===204?{status:204}:{status:result.status,json:result.data});
 });
 await page.addInitScript(({token,id})=>{
 Object.assign(localStorage,{"rivals.token":token,"rivals.token.server":"","rivals.palette":"rivals","rivals.appearance":"dark","rivals.whats-changed.v1":"999.9.9","rivals.refreshed-motion.v1":"0","rivals.game-preferences.v1":JSON.stringify({battleSpeed:3,textSpeed:"instant",muteByDefault:true}),"rivals.tipsSeen.v1":JSON.stringify(["pokemon","research","journal","quests","friends","battle","battle-shortcut","oak-lab","trainers","idle"])});
 localStorage.setItem("rivals.welcome.v1:"+id,"1");
 },{token:f.tokens[index],id:me.trainerId||me.name});
 await page.addLocatorHandler(page.getByRole("button",{name:"Got it",exact:true}),b=>b.click());
 await page.addLocatorHandler(page.getByRole("dialog").filter({has:page.getByRole("heading",{name:/Champion of Hoenn|Champion of Sinnoh|Grand Champion|Season/})}).getByRole("button",{name:"Continue",exact:true}),b=>b.click(),{noWaitAfter:true});
 await page.goto("/");
 const nav=page.getByRole("navigation",{name:"Main navigation"});
 await nav.getByRole("button",{name:/^Battles/}).click();
 return nav;
}
async function groupedGeometry(page){
 return page.evaluate(()=>{
  const selectors=[".battle-bp-wallet",".battle-venue-frontier",".battle-venue-tournament",".battle-venue-teams",".friends-panel",".friend-battle-panel"];
  const cards=selectors.map(s=>document.querySelector(s));
  const radius=cards.map(c=>getComputedStyle(c).borderTopLeftRadius);
  const a=cards[1].getBoundingClientRect(),b=cards[2].getBoundingClientRect();
  const roomRadii=[...document.querySelectorAll(".battle-room-formats>.btn")].map(c=>getComputedStyle(c).borderTopLeftRadius);
  const titleFits=[...document.querySelectorAll(".battle-venue-title")].every(t=>t.scrollWidth<=t.clientWidth+1);
  const noOverflow=document.documentElement.scrollWidth<=innerWidth+1;
  return {radius,roomRadii,sameRow:Math.abs(a.top-b.top)<1&&Math.abs(a.width-b.width)<1&&a.right<=b.left,titleFits,noOverflow};
 });
}
test("real b631 Battles hub: approved design, all route actions, shared inbox and geometry",async({page})=>{
 const cleanup=[];
 try{
  const f=await battleRoomFixture(fn=>cleanup.push(fn),{seedPlayer:seed});
  await f.ok("messages/send",{name:f.names[0],text:"Ready to battle?",clientId:"venue-direct"},1);
  const group=(await f.ok("groups/create",{name:"Weekend trainers",members:[f.names[0],f.names[2]],clientId:"venue-group"},1)).group;
  await f.ok("groups/send",{group:group.id,text:"Meet at the Frontier",clientId:"venue-group-message"},1);
  const nav=await open(page,f);
  const errors=[];page.on("pageerror",e=>errors.push(e.message));
  const chosen=await page.getByRole("button",{name:"Battle LobbyRival",exact:true});
  await expect(chosen).toBeVisible();
  await expect(nav.getByRole("button")).toHaveCount(5);
  await expect(nav.getByRole("button",{name:/^Battles.*2 unread messages/})).toBeVisible();
  await expect(page.getByRole("button",{name:"Messages and groups, 2 unread"})).toBeVisible();
  await expect(page.getByRole("button",{name:"Message LobbyRival",exact:true})).toHaveCount(0);
  await expect(page.locator(".battle-venue-card")).toHaveCount(3);
  await expect(page.locator(".friend-battle-panel").getByRole("region",{name:"Battle Rooms"})).toBeVisible();
  await expect(page.locator(".friend-battle-panel").getByRole("region",{name:"Battle Stats"})).toBeVisible();
  await expect(page.locator(".battle-bp-wallet .frontier-symbol")).toHaveCount(0);
  const headers=await page.evaluate(()=>{
 const friend=document.querySelector(".friends-heading-label"),rooms=document.querySelector(".battle-rooms h2");
 const outerFriend=friend.closest(".friends-panel"),outerRooms=rooms.closest(".friend-battle-panel");
 const textBounds=(node)=>{const range=document.createRange();range.selectNodeContents(node);return range.getBoundingClientRect();};
 const a=textBounds(friend),b=textBounds([...rooms.childNodes].find(n=>n.nodeType===Node.TEXT_NODE));
 const af=outerFriend.getBoundingClientRect(),br=outerRooms.getBoundingClientRect();
 const inner=rooms.parentElement,style=getComputedStyle(inner);
 return {a:[a.left-af.left,a.top-af.top],b:[b.left-br.left,b.top-br.top],size:[getComputedStyle(friend).fontSize,getComputedStyle(rooms).fontSize],weight:[getComputedStyle(friend).fontWeight,getComputedStyle(rooms).fontWeight],background:style.backgroundImage,border:style.borderTopWidth,panel:inner.classList.contains("panel")};
 });
 expect(Math.abs(headers.a[0]-headers.b[0])).toBeLessThan(1);
 expect(Math.abs(headers.a[1]-headers.b[1])).toBeLessThan(1);
 expect(headers.size[0]).toBe(headers.size[1]);expect(headers.weight[0]).toBe(headers.weight[1]);expect(headers.background).toBe("none");expect(headers.border).toBe("0px");expect(headers.panel).toBe(false);
 const roomSpacing=await page.locator(".battle-room-formats>.btn").first().evaluate(el=>{const title=el.querySelector(".battle-room-format-copy>strong"),subtitle=el.querySelector(".battle-room-format-copy>small"),a=title.getBoundingClientRect(),b=subtitle.getBoundingClientRect();return {gap:b.top-a.bottom,height:el.getBoundingClientRect().height};});
 expect(roomSpacing.gap).toBeLessThanOrEqual(2);
 expect(roomSpacing.height).toBeGreaterThanOrEqual(44);
 const geometry=await groupedGeometry(page);
  expect(new Set(geometry.radius)).toEqual(new Set(["24px"]));
  expect(new Set(geometry.roomRadii)).toEqual(new Set(["14px"]));
  expect(geometry.sameRow&&geometry.noOverflow&&geometry.titleFits).toBe(true);
  expect(await page.locator(".battle-venue-title").first().evaluate(el=>getComputedStyle(el).animationName)).toBe("none");
  await page.emulateMedia({reducedMotion:"no-preference"});
  await page.waitForTimeout(500);
  expect(await page.locator(".battle-venue-title").first().evaluate(el=>getComputedStyle(el).animationName)).toBe("title-shimmer");
  await page.screenshot({path:"../qa/battles-final-393.png",animations:"allow",scale:"css"});
  await page.emulateMedia({reducedMotion:"reduce"});
  await page.evaluate(()=>window.scrollTo({top:Math.max(0,document.documentElement.scrollHeight-innerHeight-40),behavior:"instant"}));
  await page.screenshot({path:"../qa/battles-final-compact-headings-393.png",animations:"disabled",scale:"css"});
  // Friend action opens actual setup and trade chooser, not a placeholder or send.
  await chosen.click();
  await expect(page.getByRole("dialog",{name:"Battle LobbyRival"})).toBeVisible();
  await page.getByRole("dialog",{name:"Battle LobbyRival"}).getByRole("button",{name:"Close",exact:true}).first().click();
  await page.getByRole("button",{name:"Trade with LobbyRival",exact:true}).click();
  await expect(page.getByRole("heading",{name:"Choose Pokémon",exact:true})).toBeVisible();
  await expect(page.getByText("Trade with LobbyRival",{exact:true})).toBeVisible();
  await nav.getByRole("button",{name:/^Battles/}).click();
  await page.getByRole("button",{name:"Messages and groups, 2 unread"}).click();
  const inbox=page.getByRole("dialog",{name:"Messages",exact:true});
  await expect(inbox.getByRole("button",{name:/Open conversation with Weekend trainers/})).toBeVisible();
  await inbox.getByRole("button",{name:/Open conversation with Weekend trainers/}).click();
  await expect(inbox.getByText("Meet at the Frontier",{exact:true})).toBeVisible();
  await inbox.getByRole("button",{name:"Back to conversations"}).click();
  await inbox.getByRole("button",{name:/Open conversation with LobbyRival/}).click();
  await expect(inbox.getByText("Ready to battle?",{exact:true})).toBeVisible();
  await inbox.getByRole("button",{name:"Back to conversations"}).click();
  await inbox.getByRole("button",{name:"Back",exact:true}).click();
  await expect.poll(async()=>(await f.ok("alerts",undefined,0)).messages?.length||0).toBe(0);
  await expect.poll(async()=>(await f.ok("alerts",undefined,0)).groupMessages?.length||0).toBe(0);
  // Venue and shop paths, each returns via existing navigation.
  await page.getByRole("button",{name:"BP Shop",exact:true}).click();
  await expect(page.getByRole("dialog",{name:"Battle Points shop"})).toBeVisible();
  await page.getByRole("dialog",{name:"Battle Points shop"}).getByRole("button",{name:/Close/}).click();
  await page.getByRole("button",{name:"Explore the Frontier"}).click();
  await expect(page.getByRole("heading",{name:"Battle Frontier",exact:true})).toBeVisible();
  await expect(page.getByRole("button",{name:/Frontier Passport/})).toBeVisible();
  await nav.getByRole("button",{name:/^Battles/}).click();
  await page.getByRole("button",{name:"View tournaments"}).click();
  await expect(page.getByRole("heading",{name:"World Tournament",exact:true})).toBeVisible();
  await nav.getByRole("button",{name:/^Battles/}).click();
  await page.getByRole("button",{name:"Competitive Teams",exact:true}).click();
  await expect(page.getByRole("heading",{name:"Competitive Teams",exact:true})).toBeVisible();
  await expect(page.getByRole("button",{name:"Teams",exact:true})).toBeVisible();
  await expect(page.getByRole("button",{name:"Builds",exact:true})).toBeVisible();
  await nav.getByRole("button",{name:/^Battles/}).click();
  await page.getByRole("button",{name:"Singles",exact:true}).click();
  await expect(page.getByRole("button",{name:/Open Singles room/})).toBeVisible();
  await nav.getByRole("button",{name:/^Expeditions/}).click();
  await expect(page.getByRole("search",{name:"All regions"})).toBeVisible();
  await nav.getByRole("button",{name:/^Battles/}).click();
  for(const [width,height] of [[320,568],[852,393],[393,852]]){
    await page.setViewportSize({width,height});
    await page.evaluate(()=>window.scrollTo({top:0,behavior:"instant"}));
    await page.waitForTimeout(400);
    const g=await groupedGeometry(page);
    expect(g.sameRow&&g.noOverflow&&g.titleFits).toBe(true);
    expect(new Set(g.radius)).toEqual(new Set(["24px"]));
    await page.screenshot({path:`../qa/battles-final-layout-${width}.png`,animations:"disabled",scale:"css"});
    await page.evaluate(()=>window.scrollTo({top:document.documentElement.scrollHeight,behavior:"instant"}));
    await page.waitForTimeout(200);
    await page.screenshot({path:`../qa/battles-final-compact-headings-${width}-lower.png`,animations:"disabled",scale:"css"});
  }
  expect(errors).toEqual([]);
 }finally{for(const fn of cleanup.reverse())await fn();}
});

test("guest keeps solo management and cannot enter social battle controls",async({page})=>{
 await page.route("**/api/**",r=>r.abort());
 await page.emulateMedia({reducedMotion:"reduce"});
 const {store}=setup(),data=JSON.parse(store.getItem(GUEST_KEY));
 const p=data.player;
 p.name="Guest trainer";p.starterPending=false;p.rivalPending=false;
 await page.addInitScript(({data,key})=>{
   localStorage.setItem("rivals.mode","guest");localStorage.setItem(key,JSON.stringify(data));localStorage.setItem("rivals.whats-changed.v1","999.9.9");localStorage.setItem("rivals.tipsSeen.v1",JSON.stringify(["friends","pokemon","research","journal","quests","idle"]));localStorage.setItem("rivals.welcome.v1:"+(data.player.trainerId||data.player.name),"1");
 },{data,key:GUEST_KEY});
 await page.addLocatorHandler(page.getByRole("button",{name:"Got it",exact:true}),b=>b.click());
 await page.addLocatorHandler(page.locator(".region-unlock-backdrop"),b=>b.getByRole("button",{name:"Later",exact:true}).click());
 await page.addLocatorHandler(page.getByRole("dialog",{name:/Season countdown|Season welcome|Season ending/}).getByRole("button",{name:"Continue",exact:true}),b=>b.click());
 await page.goto("/");
 const nav=page.getByRole("navigation",{name:"Main navigation"});
 await nav.getByRole("button",{name:/^Battles/}).click();
 await expect(page.getByText("Bring your rivals along.",{exact:true})).toBeVisible();
 await expect(page.getByRole("button",{name:"Use an account"})).toBeVisible();
 await expect(page.getByRole("button",{name:/Messages (and|&) groups/})).toHaveCount(0);
 await expect(page.getByRole("region",{name:"Battle Rooms"})).toHaveCount(0);
 await expect(page.getByRole("button",{name:"Competitive Teams",exact:true})).toBeVisible();
 await nav.getByRole("button",{name:/^Expeditions/}).click();
 await expect(page.getByRole("search",{name:"All regions"})).toBeVisible();
});

test("actual active trainer discovery: auth, eligibility, recent presence, inline add and narrow layout",async({page})=>{
 const cleanup=[];
 try {
  const f=await battleRoomFixture(fn=>cleanup.push(fn),{seedPlayer:seed});
  // Explicitly prepare a mutual relationship, one pending invitation, two
  // fresh registrations, one recently active and one inactive trainer.
  const {DatabaseSync}=await import("node:sqlite");
  const fresh=async(name)=>(await f.ok("auth",{name,email:name+"@example.test",password:"testing-password-123",register:true})).token;
  await fresh("Avery");await fresh("Rowan");await fresh("Cleo");await fresh("Inactive");await fresh("Pending");
  await f.ok("friends/request",{name:"Pending"},0);
  const db=new DatabaseSync(f.dataDir+"/game.sqlite");
  db.prepare("UPDATE sessions SET last_used_at=? WHERE name=?").run(Date.now()-15*60e3,"Rowan");
  db.prepare("UPDATE sessions SET last_used_at=? WHERE name=?").run(Date.now()-2*86400e3,"Inactive");
  const fourth=JSON.parse(db.prepare("SELECT data FROM users WHERE name=?").get("LobbyFourth").data);
  fourth.friends.push("LobbyHost");db.prepare("UPDATE users SET data=? WHERE name=?").run(JSON.stringify(fourth),"LobbyFourth");
  for(const [name,avatar] of [["Avery","leaf"],["Rowan","brendan"],["Cleo","may"]]){
    const p=JSON.parse(db.prepare("SELECT data FROM users WHERE name=?").get(name).data);p.avatar=avatar;db.prepare("UPDATE users SET data=? WHERE name=?").run(JSON.stringify(p),name);
  }
  db.close();
  expect((await f.call("friends/discover",undefined,undefined,"invalid")).status).toBe(401);
  const result=await f.ok("friends/discover",undefined,0);
  expect(result.trainers.map(t=>t.name)).toEqual(expect.arrayContaining(["Avery","Rowan","Cleo","LobbyStranger"]));
  expect(result.trainers.map(t=>t.name)).not.toEqual(expect.arrayContaining(["Inactive"]));
  for(const name of ["LobbyHost","LobbyRival","LobbyPartner","LobbyFourth","Inactive","Pending"])expect(result.trainers.some(t=>t.name===name)).toBe(false);
  expect(result.trainers.find(t=>t.name==="Rowan").online).toBe(false);
  expect(result.trainers.find(t=>t.name==="Avery").online).toBe(true);
  expect(result.trainers.at(-1).name).toBe("Rowan");
  for(const t of result.trainers)expect(Object.keys(t).sort()).toEqual(["avatar","name","online"]);
  await open(page,f);
  await page.getByRole("button",{name:"+ Add",exact:true}).click();
  const panel=page.getByRole("region",{name:"Add friends"});
  await expect(panel.getByRole("button",{name:"Add Avery",exact:true})).toBeVisible();
  await expect(panel.getByText("Recently active",{exact:true})).toBeVisible();
  expect(await panel.evaluate(el=>el.parentElement.previousElementSibling.classList.contains("friends-heading") && el.parentElement.firstElementChild===el)).toBe(true);
  for(const width of [393,320]){
   await page.setViewportSize({width,height:852});
   await page.locator(".friends-panel").evaluate(el=>el.scrollIntoView({block:"start"}));
   await page.evaluate(()=>window.scrollBy(0,-72));
   await page.screenshot({path:`../qa/friends-discovery-${width}.png`,animations:"disabled",scale:"css"});
   expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1)).toBe(true);
   expect(await panel.locator(".friends-discovery-row .btn").first().evaluate(el=>el.getBoundingClientRect().height)).toBeGreaterThanOrEqual(44);
  }
  await panel.getByRole("button",{name:"Add Avery",exact:true}).click();
  await expect(panel.getByRole("button",{name:"Add Avery",exact:true})).toHaveCount(0);
  await expect(page.locator('[aria-label="Requests you sent"]').getByText("Avery",{exact:true})).toBeVisible();
  expect((await f.ok("friends/discover",undefined,0)).trainers.some(t=>t.name==="Avery")).toBe(false);
  expect((await f.call("friends/request",{name:"Avery"},0)).status).toBe(409);
  await page.getByRole("button",{name:"Close",exact:true}).click();
  await expect(panel).toHaveCount(0);
 } finally {for(const fn of cleanup.reverse())await fn();}
});
