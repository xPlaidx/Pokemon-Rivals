import {test,expect} from "@playwright/test";
import {battleRoomFixture} from "../server/test-support/battle-room-fixture.js";
import {BATTLE_ROOM_FORMATS} from "../shared/battle-rooms.js";
import {FRIEND_TEAM_SIZE} from "../shared/friend-battle.js";

const out=process.env.LOCKED_ROSTER_QA;
const species=["Bulbasaur","Squirtle","Pikachu","Pidgey","Caterpie","Eevee"];
const capability={teamPreview:true,fullTeamRooms:true,rivalries:true};
const roster=(names,i)=>Array.from({length:6},(_,j)=>names[i]+"-"+j);
for(const format of ["singles","doubles","singles6","doubles6","ffa","quads"])test(`${format} post-reveal picker only has immutable roster and order`,async({browser,baseURL})=>{
 test.setTimeout(90000);
 const cleanup=[];
 try{
  const f=await battleRoomFixture(fn=>cleanup.push(fn));
  const count=BATTLE_ROOM_FORMATS[format].seats.length;
  const n=FRIEND_TEAM_SIZE[format].max;
  for(let i=0;i<count;i++){
   const p=f.names[i];
   await f.ok("builds/save",{pokemonId:p+"-5",name:"Alternate build",moves:["tackle"]},i);
   await f.ok("builds/save",{pokemonId:p+"-6",name:"Outside roster",moves:["tackle"]},i);
  }
  const lockBuilds=async i=>{
   const {builds}=await f.ok("builds/save",{pokemonId:f.names[i]+"-5",name:"Locked lead",moves:["tackle"],item:"liechiberry"},i);
   return {[f.names[i]+"-5"]:builds.find(b=>b.name==="Locked lead").id};
  };
  const hostBuild=await lockBuilds(0);
  const room=await f.ok("battle-rooms",{format,...capability,roster:roster(f.names,0),builds:hostBuild},0,201);
  const path="battle-rooms/"+room.id;
  for(let i=1;i<count;i++){
   await f.ok(path+"/join",{seat:i,...capability},i);
   await f.ok(path+"/preview",{roster:roster(f.names,i),builds:await lockBuilds(i)},i);
  }
  const open=async i=>{
   const page=await browser.newPage({baseURL,viewport:{width:i===0?393:320,height:i===0?852:650},isMobile:true,hasTouch:true,colorScheme:"dark",reducedMotion:"reduce"});
   cleanup.push(()=>page.close()); page.setDefaultTimeout(15000);
   await page.clock.setFixedTime(new Date("2026-12-12T16:00:00Z"));
   await page.route("**/api/**",async route=>{
    const r=route.request(),u=new URL(r.url());
    const result=await f.call(u.pathname.replace("/api/","")+u.search,r.method()==="GET"?undefined:r.postDataJSON(),undefined,r.headers().authorization?.replace(/^Bearer /,""));
    await route.fulfill(result.status===204?{status:204}:{status:result.status,json:result.data});
   });
   const profile=await f.ok("me",undefined,i);
   await page.addInitScript(({token,id})=>{
    localStorage.setItem("rivals.token",token);localStorage.setItem("rivals.token.server","");
    localStorage.setItem("rivals.whats-changed.v1","999.9.9");localStorage.setItem("rivals.appearance","dark");
    localStorage.setItem("rivals.refreshed-motion.v1","0");localStorage.setItem(`rivals.welcome.v1:${id}`,"1");
    localStorage.setItem("rivals.tipsSeen.v1",JSON.stringify(["pokemon","research","journal","quests","friends"]));
   },{token:f.tokens[i],id:profile.trainerId||profile.name});
   await page.addLocatorHandler(page.getByRole("button",{name:"Got it",exact:true}),b=>b.click());
   await page.addLocatorHandler(page.locator(".region-unlock-backdrop"),popup=>popup.getByRole("button",{name:"Later",exact:true}).click());
   await page.addLocatorHandler(page.getByRole("dialog",{name:"Delibird Special Delivery"}).getByRole("button",{name:"Later",exact:true}),b=>b.click());
   await page.addLocatorHandler(page.getByRole("dialog",{name:/Season countdown|Season welcome|Season ending/}).getByRole("button",{name:"Continue",exact:true}),b=>b.click());
   await page.goto("/");
   await page.getByRole("navigation",{name:"Main navigation"}).getByRole("button",{name:/^Battles/}).click();
   await page.getByRole("region",{name:"Battle Rooms"}).getByRole("button",{name:"Pick lineup"}).click();
   return page;
  };
  const lock=async(page,i)=>{
   const dialog=page.getByRole("dialog",{name:BATTLE_ROOM_FORMATS[format].label+" room"});
   await expect(dialog.getByRole("tab")).toHaveCount(0);
   const group=dialog.getByRole("group",{name:"Your revealed roster"});
   await expect(group.getByRole("button")).toHaveCount(6);
   await expect(group.getByRole("button",{name:"Eevee",exact:true})).toContainText("Locked lead");
   await expect(group.getByRole("button",{name:"Eevee",exact:true})).toContainText("Liechi Berry");
   await expect(dialog.getByText("Alternate build",{exact:true})).toHaveCount(0);
   await expect(dialog.getByText("Outside roster",{exact:true})).toHaveCount(0);
   await expect(group.getByRole("button",{name:"Oddish",exact:true})).toHaveCount(0);
   for(let j=0;j<count;j++)if(i!==j){
    const opponent=dialog.getByRole("group",{name:f.names[j]+"’s revealed roster"});
    await expect(opponent.locator(":scope > span")).toHaveCount(6);
    await expect(opponent.locator("button")).toHaveCount(0);
    await expect(opponent.getByText("Locked lead")).toHaveCount(0);
   }
   const order=i===0?[5,4,3,2,1,0].slice(0,n):[0,1,2,3,4,5].slice(0,n);
   // Re-tapping a selected card removes it, enabling a different lead and order.
   await group.getByRole("button",{name:species[order[1]],exact:true}).click();
   await group.getByRole("button",{name:species[order[1]]+", lineup slot 1",exact:true}).click();
   for(const index of order)await group.getByRole("button",{name:species[index],exact:true}).click();
   await expect(group.locator('button[aria-pressed="true"]')).toHaveCount(n);
   await expect(group.getByRole("button",{name:species[order[0]]+", lineup slot 1",exact:true})).toContainText("Lead · 1");
   if(out && i<2){await group.scrollIntoViewIfNeeded();await page.screenshot({path:`${out}/${format}-${i}.png`,animations:"disabled",scale:"css"});}
   const req=page.waitForRequest(r=>new URL(r.url()).pathname.endsWith(path+"/ready")&&r.method()==="POST");
   await dialog.getByRole("button",{name:`Lock lineup · ${n} of ${n}`}).click();
   const body=(await req).postDataJSON();
   expect(body.team).toEqual(order.map(j=>f.names[i]+"-"+j));
   expect(body.builds||{}).toEqual({});
   return body.team;
  };
  const [host,friend]=await Promise.all([open(0),open(1)]);
  const [a,b]=await Promise.all([lock(host,0),lock(friend,1)]);
  // Complete the extra trainers via the same authoritative room API so we
  // can verify the final server-side teams for each two-phone test.
  for(let i=2;i<count;i++){
   const r=(await f.ok("battle-rooms?teamPreview=1&rivalries=1&fullTeamRooms=1",undefined,i))[0];
   await f.ok(path+"/ready",{team:roster(f.names,i).slice(0,n),source:"collection",revision:r.revision},i);
  }
  await expect.poll(async()=> (await f.ok("rooms",undefined,0)).some(r=>r.started&&r.battle)).toBe(true);
  const view=async i=>(await f.ok("rooms",undefined,i)).find(r=>r.id===room.id).battle;
  expect((await view(0)).party.map(m=>m.id)).toEqual(a);
  expect((await view(1)).party.map(m=>m.id)).toEqual(b);
  expect((await view(0)).request.side.pokemon[0].item).toBe("liechiberry");
 }finally{for(const fn of cleanup.reverse())await fn();}
});
