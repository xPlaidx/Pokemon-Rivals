import {test,expect} from "@playwright/test";
import {battleRoomFixture} from "../server/test-support/battle-room-fixture.js";
const qa=process.env.INVITE_QA;
const photo=(page,name)=>qa&&page.screenshot({path:qa+"/"+name+".png",scale:"css",animations:"disabled"});
async function ui(page,f,i=0,{offline=null,more=false}={}){
 const profile=await f.ok("me",undefined,i);
 await page.clock.setFixedTime(new Date("2026-12-12T16:00:00Z"));
 await page.emulateMedia({colorScheme:"dark",reducedMotion:"reduce"});
 await page.route("**/api/**",async route=>{
  const req=route.request(),u=new URL(req.url());
  const r=await f.call(u.pathname.slice(5)+u.search,req.method()==="GET"?undefined:req.postDataJSON(),i);
  // Test presentation with an offline synthetic friend: the real fixture
  // registers everyone just now, so its server marks each one Online.
  if(u.pathname==="/api/friends"&&Array.isArray(r.data?.friends)){
    if(offline)r.data.friends=r.data.friends.map(friend=>friend.name===offline?{...friend,online:false}:friend);
    if(more)r.data.friends.push(...["Autumn","River","Cedar","Lake"].map((name,i)=>({name,online:i%2===0,avatar:"red"})));
  }
  if(r.data?.seasonView)r.data.seasonView.announcement=null;
  if(u.pathname==="/api/frontier/seasons/status"&&r.data)r.data.announcement=null;
  return route.fulfill(r.status===204?{status:204}:{status:r.status,json:r.data});
 });
 await page.addInitScript(({token,id})=>{
  localStorage.setItem("rivals.token",token);localStorage.setItem("rivals.token.server","");
  localStorage.setItem("rivals.palette","rivals");localStorage.setItem("rivals.appearance","dark");
  localStorage.setItem("rivals.whats-changed.v1","999.9.9");
  localStorage.setItem("rivals.tipsSeen.v1",JSON.stringify(["pokemon","research","journal","quests","friends"]));
  localStorage.setItem("rivals.welcome.v1:"+id,"1");
 },{token:f.tokens[i],id:profile.trainerId||profile.name});
 await page.addLocatorHandler(page.getByRole("button",{name:"Got it",exact:true}),b=>b.click());
 await page.goto("/");
 await page.getByRole("navigation",{name:"Main navigation"}).getByRole("button",{name:/^Battles/}).click();
 return page.getByRole("region",{name:"Battle Rooms",exact:true});
}
const roster=(f,i)=>Array.from({length:6},(_,j)=>f.names[i]+"-"+j);
const fixture=cleanup=>battleRoomFixture(fn=>cleanup.push(fn),{seedPlayer(p,i){p.avatar=["red","brendan","leaf","dawn","lucas"][i];}});
test("Host seats and invitation sheet in Singles",async({page})=>{
 const cleanup=[];try{
 const f=await fixture(cleanup);
 await f.ok("me",undefined,1);
 const room=await f.ok("battle-rooms",{format:"singles",teamPreview:true,roster:roster(f,0)},0,201);
 const h=await ui(page,f,0,{offline:"LobbyFourth"});
 const lobby=h.getByRole("region",{name:"LobbyHost’s room"}),invite=lobby.getByRole("button",{name:"Invite friend",exact:true});
 await invite.scrollIntoViewIfNeeded();await expect(invite).toBeEnabled();await lobby.evaluate(el=>el.scrollIntoView({block:"center",behavior:"instant"}));
 await page.waitForTimeout(350);await photo(page,"lobby-after");
 await invite.click();
 const sheet=page.getByRole("dialog",{name:"Invite a friend"});
 await expect(sheet).toBeVisible();await expect(sheet).toContainText("Singles · Opponent seat");
 const before=await f.ok("battle-rooms?teamPreview=1&fullTeamRooms=1",undefined,0);expect(before[0].seats[1].canInvite).toBe(true);
 await expect(sheet.getByRole("button",{name:"Invite LobbyRival"})).toBeEnabled();
 await expect(sheet.locator(".room-invite-row").last()).toContainText("LobbyFourth");
 await expect(sheet.locator(".room-invite-row").last()).toContainText("Offline");
 const online=sheet.locator(".room-invite-row").filter({hasText:"LobbyRival"});await expect(online).toContainText("Online");
 await online.getByText("LobbyRival",{exact:true}).click();expect((await f.ok("battle-rooms?teamPreview=1&fullTeamRooms=1",undefined,0))[0].seats[1].canInvite).toBe(true);
 for(const [width,height] of [[393,852],[320,568],[852,393]]){
  await page.setViewportSize({width,height});await page.waitForTimeout(250);
  const r=await sheet.boundingBox();expect(r.x).toBeGreaterThanOrEqual(0);expect(r.y).toBeGreaterThanOrEqual(0);expect(r.x+r.width).toBeLessThanOrEqual(width+1);expect(r.y+r.height).toBeLessThanOrEqual(height+1);
  for(const b of await sheet.getByRole("button",{name:/^Invite /}).all()){const r=await b.boundingBox();expect(r.height).toBeGreaterThanOrEqual(44);}
  await photo(page,"invite-"+width);
 }
 await page.setViewportSize({width:393,height:852});await sheet.getByRole("button",{name:"Close invite sheet"}).click();
 await expect(sheet).toHaveCount(0);await expect(invite).toBeVisible();await invite.click();
 await sheet.getByRole("button",{name:"Invite LobbyRival"}).click();await expect(sheet).toHaveCount(0);
 await expect(lobby.getByText("Invite sent",{exact:true})).toBeVisible();await expect(lobby.getByRole("button",{name:"Cancel invite"})).toBeVisible();
 expect((await f.ok("battle-rooms?teamPreview=1&fullTeamRooms=1",undefined,0))[0].seats[1].invitedName).toBe("LobbyRival");
 await page.waitForTimeout(350);await photo(page,"invite-sent");
 await lobby.getByRole("button",{name:"Cancel invite"}).click();await expect(invite).toBeEnabled();
 expect((await f.ok("battle-rooms?teamPreview=1&fullTeamRooms=1",undefined,0))[0].seats[1].canInvite).toBe(true);
 }finally{for(const fn of cleanup.reverse())await fn()}
});
for(const format of ["doubles","singles6","doubles6","ffa","quads"]){
 test(`Invitations preserve seat semantics: ${format}`,async({page})=>{
 const cleanup=[];try{
 const f=await fixture(cleanup);
 const multi=["ffa","quads"].includes(format);
 const room=await f.ok("battle-rooms",{format,teamPreview:true,fullTeamRooms:true,roster:roster(f,0)},0,201);
 if(multi)await f.ok("battle-rooms/"+room.id+"/invite",{seat:1,name:f.names[1]},0);
 const h=await ui(page,f),lobby=h.getByRole("region",{name:"LobbyHost’s room"});
 const invite=lobby.getByRole("button",{name:"Invite friend",exact:true}).first();await invite.click();
 const sheet=page.getByRole("dialog",{name:"Invite a friend"});await expect(sheet).toBeVisible();
 if(multi){
  await expect(sheet.locator(".room-invite-row").filter({hasText:"LobbyRival"})).toContainText("Invite pending");
  await expect(sheet.getByRole("button",{name:"Invite LobbyRival"})).toHaveCount(0);
  if(format==="quads")await photo(page,"quads-pending");
 }
 await sheet.getByRole("button",{name:"Invite LobbyPartner"}).click();await expect(sheet).toHaveCount(0);
 const r=(await f.ok("battle-rooms?teamPreview=1&fullTeamRooms=1",undefined,0))[0];
 expect(r.seats[multi?2:1].invitedName).toBe("LobbyPartner");
 if(multi)expect(r.seats[1].invitedName).toBe("LobbyRival");
 }finally{for(const fn of cleanup.reverse())await fn()}
 });
}

test("Unavailable server friend stays in sheet with a clear reason; another friend remains inviteable",async({page})=>{
 const cleanup=[];try{
 const f=await fixture(cleanup);
 await f.ok("battle-rooms",{format:"singles",teamPreview:true,roster:roster(f,0)},0,201);
 await f.ok("battle-rooms",{format:"singles",teamPreview:true,roster:roster(f,1)},1,201);
 const h=await ui(page,f,0,{more:true,offline:"LobbyFourth"});
 const invite=h.getByRole("button",{name:"Invite friend",exact:true}).first();await invite.click();
 const sheet=page.getByRole("dialog",{name:"Invite a friend"});const search=sheet.getByRole("searchbox",{name:"Search friends"});await expect(search).toBeVisible();
 await search.fill("LobbyRival");await expect(sheet.locator(".room-invite-row")).toHaveCount(1);
 await sheet.getByRole("button",{name:"Invite LobbyRival"}).click();
 await expect(sheet.getByRole("alert")).toContainText("That friend is already in another battle room.");
 await expect(sheet.locator(".room-invite-row")).toContainText("In another room");
 await expect(sheet.getByRole("button",{name:"Invite LobbyRival"})).toHaveCount(0);
 await search.fill("");await expect(sheet.getByRole("button",{name:"Invite LobbyPartner"})).toBeVisible();
 await photo(page,"invite-unavailable-search");
 await search.fill("LobbyPartner");await sheet.getByRole("button",{name:"Invite LobbyPartner"}).click();await expect(sheet).toHaveCount(0);
 }finally{for(const fn of cleanup.reverse())await fn()}
});
