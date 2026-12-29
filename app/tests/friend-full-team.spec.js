import {test,expect} from "@playwright/test";
import {battleRoomFixture} from "../server/test-support/battle-room-fixture.js";
const out=process.env.FULL_TEAM_QA;
const species=["Bulbasaur","Squirtle","Pikachu","Pidgey","Caterpie","Eevee"];
for(const {format,label,direct} of [{format:"singles6",label:"Singles 6v6",direct:false},{format:"doubles6",label:"Doubles 6v6",direct:true},{format:"doubles",label:"Doubles",direct:false}])test(`${label}: six-Pokémon preview roster and private lead order on two phones`,async({browser,baseURL})=>{
 test.setTimeout(120000);
 const cleanup=[];
 const group=format.startsWith("doubles")?"Doubles":"Singles";
 const n=format==="doubles"?4:6;
 try{
  const fixture=await battleRoomFixture(fn=>cleanup.push(fn));
  const {builds}=await fixture.ok("builds/save",{pokemonId:"LobbyHost-5",name:"Competitive lead",moves:["tackle"],item:"liechiberry"},0);
  await fixture.ok("buildteams/save",{name:"Six Stack",slots:Array.from({length:6},(_,i)=>({pokemonId:"LobbyHost-"+i,buildId:i===5?builds[0].id:null}))},0);
  const open=async(index,viewport)=>{
    const context=await browser.newContext({baseURL,viewport,isMobile:true,hasTouch:true,colorScheme:"dark",reducedMotion:"reduce"});
    cleanup.push(()=>context.close());
    const page=await context.newPage();
    page.setDefaultTimeout(15000);
    page.on("pageerror",e=>console.log("PAGE ERROR",e.message));
    await page.clock.setFixedTime(new Date("2026-12-12T16:00:00Z"));
    await page.route("**/api/**",async route=>{
      const r=route.request(),url=new URL(r.url()),path=url.pathname.replace("/api/","")+url.search;
      const result=await fixture.call(path,r.method()==="GET"?undefined:r.postDataJSON(),undefined,r.headers().authorization?.replace(/^Bearer /,""));
      await route.fulfill(result.status===204?{status:204}:{status:result.status,json:result.data});
    });
    const profile=await fixture.ok("me",undefined,index);
    await page.addInitScript(({token,id})=>{
      localStorage.setItem("rivals.token",token);localStorage.setItem("rivals.token.server","");
      localStorage.setItem("rivals.whats-changed.v1","999.9.9");localStorage.setItem("rivals.appearance","dark");
      localStorage.setItem("rivals.refreshed-motion.v1","0");localStorage.setItem(`rivals.welcome.v1:${id}`,"1");
      localStorage.setItem("rivals.tipsSeen.v1",JSON.stringify(["pokemon","research","journal","quests","friends"]));
    },{token:fixture.tokens[index],id:profile.trainerId||profile.name});
    await page.addLocatorHandler(page.getByRole("button",{name:"Got it",exact:true}),b=>b.click());
    await page.addLocatorHandler(page.locator(".region-unlock-backdrop"),async popup=>popup.getByRole("button",{name:"Later",exact:true}).click());
    await page.addLocatorHandler(page.getByRole("dialog",{name:"Delibird Special Delivery"}).getByRole("button",{name:"Later",exact:true}),async b=>b.click());
    await page.addLocatorHandler(page.getByRole("dialog",{name:/Season countdown|Season welcome|Season ending/}).getByRole("button",{name:"Continue",exact:true}),async b=>b.click());
    await page.goto("/");
    console.log("opened",index);
    await page.getByRole("navigation",{name:"Main navigation"}).getByRole("button",{name:/^Battles/}).click();
    await expect(page.getByRole("region",{name:"Battle Rooms"}).getByRole("button",{name:group,exact:true})).toBeVisible();
    console.log("ready",index);return page;
  };
  const [host,friend]=await Promise.all([open(0,{width:393,height:852}),open(1,{width:320,height:650})]);
  const hostRooms=host.getByRole("region",{name:"Battle Rooms"}),friendRooms=friend.getByRole("region",{name:"Battle Rooms"});
  for(const f of ["Singles","Doubles","Triples","Quads"])await expect(hostRooms.getByRole("button",{name:f,exact:true})).toBeVisible();
  await expect(hostRooms.getByRole("group",{name:"Room format"}).getByRole("button")).toHaveCount(4);
  let picker;
  if(direct){
   await host.getByRole("button",{name:"Battle LobbyRival",exact:true}).click();
   picker=host.getByRole("dialog",{name:"Battle LobbyRival"});
   const formats=picker.getByRole("group",{name:"Battle style"});
   await expect(formats.getByRole("button")).toHaveCount(4);
   await formats.getByRole("button",{name:"Doubles",exact:true}).click();
   const sizes=picker.getByRole("group",{name:"Team size"});
   await expect(sizes.getByRole("button",{name:"4v4",exact:true})).toHaveAttribute("aria-pressed","true");
   expect((await formats.boundingBox()).y+(await formats.boundingBox()).height).toBeLessThanOrEqual((await sizes.boundingBox()).y);
   await sizes.getByRole("button",{name:"6v6",exact:true}).click();
   if(out){await picker.screenshot({path:`${out}/Direct Doubles choice.png`,animations:"disabled",scale:"css"});}
  }else{
   await hostRooms.getByRole("button",{name:group,exact:true}).click();
   await expect(hostRooms.getByRole("group",{name:"Team size"})).toHaveCount(0);
   const length=hostRooms.getByRole("group",{name:"Match length"});
   await expect(length.getByRole("button",{name:"Single match"})).toHaveAttribute("aria-pressed","true");
   await length.getByRole("button",{name:"Best of three"}).click();
   if(out&&n===6){await hostRooms.evaluate(el=>el.scrollIntoView({block:"center"}));await host.screenshot({path:`${out}/Room match length.png`,animations:"disabled",scale:"css"});}
   await hostRooms.getByRole("button",{name:`Open ${group} room`}).click();
   picker=host.getByRole("dialog",{name:`${group} room`});
   await expect(picker.getByRole("heading",{name:"Pick your preview roster"})).toBeVisible();
   await expect(picker.getByRole("group",{name:"Match length"})).toHaveCount(0);
   const sizes=picker.getByRole("group",{name:"Team size"});
   await expect(sizes.getByRole("button",{name:group==="Singles"?"3v3":"4v4",exact:true})).toHaveAttribute("aria-pressed","true");
   if(n===6)await sizes.getByRole("button",{name:"6v6",exact:true}).click();
   await expect(sizes.getByRole("button",{name:`${n}v${n}`,exact:true})).toHaveAttribute("aria-pressed","true");
   await expect.poll(async()=> (await fixture.ok("battle-rooms?teamPreview=1&rivalries=1&fullTeamRooms=1",undefined,0)).length).toBe(0);
   if(out&&n===6)await picker.screenshot({path:`${out}/Singles roster sizing.png`,animations:"disabled",scale:"css"});
  }
  const selectRoster=async (picker,useSaved=false)=>{
   await expect(picker.getByRole("tab",{name:"Competitive"})).toHaveAttribute("aria-selected","true");
   const info=picker.getByRole("button",{name:"Roster information"});
   await expect(info).toHaveAttribute("aria-expanded","false");
   await expect(picker.locator("#friend-roster-instructions")).toHaveCount(0);
   await info.click();
   await expect(picker.locator("#friend-roster-instructions")).toContainText("Builds, moves and held items lock");
   if(out&&useSaved&&!direct&&n===6)await picker.screenshot({path:`${out}/Roster information expanded.png`,animations:"disabled",scale:"css"});
   await info.click();
   await expect(picker.getByRole("button",{name:"Pick 6 more · 0 of 6"})).toBeDisabled();
   if(useSaved){
     await expect(picker.getByRole("button",{name:"Team Six Stack",exact:true})).toBeVisible();
     if(out&&!direct&&n===6)await picker.screenshot({path:`${out}/Competitive default picker.png`,animations:"disabled",scale:"css"});
     await picker.getByRole("button",{name:"Team Six Stack",exact:true}).click();
   }else{
     await picker.getByRole("tab",{name:"Collection"}).click();
     const party=picker.getByRole("region",{name:"Your party"});
     for(const mon of species)await party.getByRole("button",{name:new RegExp("^"+mon+", level")}).click();
   }
   await expect(picker.getByRole("button",{name:"Reveal roster · 6 of 6"})).toBeEnabled();
   await picker.getByRole("button",{name:"Reveal roster · 6 of 6"}).click();
  };
  await selectRoster(picker,true);
  await expect(hostRooms.getByRole("status")).toContainText("1/2 rosters submitted");
  await friendRooms.getByRole("button",{name:group,exact:true}).click();
  await expect(friendRooms.getByRole("group",{name:"Team size"})).toHaveCount(0);
  await expect(friendRooms).toContainText(`${n}v${n} · ` + (direct ? "Single match" : "Best of three"));
  await friendRooms.getByRole("button",{name:"Join as Opponent"}).click();
  const joinPicker=friend.getByRole("dialog",{name:`${label} room`});
  await expect(joinPicker.getByRole("group",{name:"Team size"})).toHaveCount(0);
  await selectRoster(joinPicker);
  const publicRoster=hostRooms.getByRole("group",{name:"LobbyRival’s revealed roster"});
  await expect(publicRoster.locator(":scope > span")).toHaveCount(6);
  const order=[...species].reverse().slice(0,n);
  async function lock(page,rooms,order,shot){
    await rooms.getByRole("button",{name:"Pick lineup"}).click();
    const dialog=page.getByRole("dialog",{name:`${label} room`});
    const info=dialog.getByRole("button",{name:"Roster information"});
    await expect(info).toHaveAttribute("aria-expanded","false");
    await info.click();
    await expect(dialog.locator("#friend-roster-instructions")).toContainText(n===6?"All six revealed Pokémon will battle":`Choose ${n} from your revealed roster.`);
    await info.click();
    await expect(dialog.getByRole("tab",{name:"Competitive"})).toHaveCount(0);
    await expect(dialog.getByRole("tab",{name:"Collection"})).toHaveCount(0);
    const roster=dialog.getByRole("group",{name:"Your revealed roster"});
    await expect(roster.getByRole("button")).toHaveCount(6);
    await expect(roster.getByRole("button",{name:"Oddish",exact:true})).toHaveCount(0);
    await expect(dialog.getByRole("button",{name:"Team Six Stack",exact:true})).toHaveCount(0);
    if (shot) {
      await expect(roster.getByRole("button",{name:"Eevee",exact:true})).toContainText("Competitive lead");
      await expect(roster.getByRole("button",{name:"Eevee",exact:true})).toContainText("Liechi Berry");
    }
    for(const mon of order.slice(0,n-1))await roster.getByRole("button",{name:mon,exact:true}).click();
    await expect(dialog.getByRole("button",{name:`Pick 1 more · ${n-1} of ${n}`})).toBeDisabled();
    await roster.getByRole("button",{name:order[n-1],exact:true}).click();
    await expect(dialog.getByRole("button",{name:`Lock lineup · ${n} of ${n}`})).toBeEnabled();
    await expect(roster.locator("button[aria-pressed=true]")).toHaveCount(n);
    await expect(roster.getByRole("button",{name:`${order[0]}, lineup slot 1`,exact:true})).toContainText("Lead · 1");
    await expect(roster.getByRole("button",{name:`${order[1]}, lineup slot 2`,exact:true})).toContainText(group==="Doubles"?"Lead · 2":"Slot 2");
    if(n<6)await expect(roster.locator('button[aria-pressed="false"]')).toHaveCount(6-n);
    if(shot&&out){await roster.evaluate(el=>el.scrollIntoView({block:"center"}));await page.screenshot({path:`${out}/${label} six-member lineup.png`,animations:"disabled",scale:"css"});}
    await dialog.getByRole("button",{name:`Lock lineup · ${n} of ${n}`}).click();
  }
  await lock(host,hostRooms,order,true);
  await expect(friendRooms.getByRole("status")).toContainText("1/2 lineups locked");
  await lock(friend,friendRooms,species.slice(0,n),false);
  await expect.poll(async()=> (await fixture.ok("rooms",undefined,1)).some(r=>r.started&&r.battle),{timeout:15000}).toBe(true);
  const a=(await fixture.ok("rooms",undefined,0)).find(r=>r.started),b=(await fixture.ok("rooms",undefined,1)).find(r=>r.started);
  expect(a.lobbyFormat).toBe(format);expect(a.battle.party.map(m=>m.species)).toEqual(order);expect(b.battle.party.map(m=>m.species)).toEqual(species.slice(0,n));
  expect(a.battle.selfBalls).toHaveLength(n);expect(a.battle.opponentBalls).toHaveLength(n);
  expect(a.battle.format).toBe(format.startsWith("doubles")?"doubles":"singles");
  await expect(friend.locator(".battle-layout")).toBeVisible({timeout:15000});
  // The host may wait on the Battles hub until explicitly entering the ready room.
  const hostEnter=host.getByRole("button",{name:"Enter battle",exact:true});
  await expect(host.locator(".battle-layout").or(hostEnter)).toBeVisible({timeout:15000});
  if(await hostEnter.isVisible())await hostEnter.click();
  for (const page of [host, friend]) await expect(page.locator(".battle-canvas")).toHaveAttribute("data-playback-speed","1.25",{timeout:20000});
  if(out){await friend.setViewportSize({width:393,height:852});await expect(friend.locator(".battle-intro-presentation")).toHaveCount(0,{timeout:15000});await friend.waitForTimeout(4000);await friend.screenshot({path:`${out}/${label} actual battle.png`,animations:"disabled",scale:"css"});}
 }finally{for(const fn of cleanup.reverse())await fn();}
});
