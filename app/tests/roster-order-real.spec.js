import {clickPyramidHubAction} from "./support/pyramid-hub.js";
import {test,expect} from "@playwright/test";
import {battleRoomFixture} from "../server/test-support/battle-room-fixture.js";
const photo=async(page,key)=>{if(process.env.ROSTER_QA){await page.waitForTimeout(200);await page.screenshot({path:process.env.ROSTER_QA+"/"+key+".png",scale:"css",animations:"disabled"});}};
const seed=p=>{p.regionChampions=["kanto","johto","hoenn","sinnoh"];p.regionsOpen=["johto","hoenn","sinnoh"];p.trainerBattles={trainers:{},rival:{done:["champion","champion-johto","champion-hoenn","champion-sinnoh"]}};p.tower={bp:0,symbols:{},run:null};};
async function ui(page,f){
 const profile=await f.ok("me",undefined,0);
 await page.clock.setFixedTime(new Date("2026-12-12T16:00:00Z"));await page.emulateMedia({colorScheme:"dark",reducedMotion:"reduce"});
 await page.route("**/api/**",async route=>{const r=route.request(),u=new URL(r.url());const result=await f.call(u.pathname.slice(5)+u.search,r.method()==="GET"?undefined:r.postDataJSON(),undefined,r.headers().authorization?.replace(/^Bearer /,""));if(result.data?.seasonView)result.data.seasonView.announcement=null;if(u.pathname==="/api/frontier/seasons/status"&&result.data)result.data.announcement=null;await route.fulfill(result.status===204?{status:204}:{status:result.status,json:result.data});});
 await page.addInitScript(({token,id})=>{Object.assign(localStorage,{"rivals.token":token,"rivals.token.server":"","rivals.palette":"rivals","rivals.appearance":"dark","rivals.whats-changed.v1":"999.9.9","rivals.refreshed-motion.v1":"0","rivals.tipsSeen.v1":JSON.stringify(["pokemon","research","journal","quests","friends","battle","battle-shortcut","oak-lab","trainers","idle"])});localStorage.setItem("rivals.welcome.v1:"+id,"1");},{token:f.tokens[0],id:profile.trainerId||profile.name});
 await page.addLocatorHandler(page.getByRole("button",{name:"Got it",exact:true}),b=>b.click());
 await page.addLocatorHandler(page.getByRole("dialog").filter({has:page.getByRole("heading",{name:/Champion of Hoenn|Champion of Sinnoh|Grand Champion|Season/})}).getByRole("button",{name:"Continue",exact:true}),b=>b.click(),{noWaitAfter:true});
 await page.goto("/",{waitUntil:"domcontentloaded"});await page.getByRole("navigation",{name:"Main navigation"}).getByRole("button",{name:/^Battles/}).click();return profile;
}
const modal=page=>page.getByRole("dialog",{name:"Reorder team",exact:true});
const order=async m=>m.locator(".roster-order-copy strong").allTextContents();
const swap=async(m,i,j)=>{await m.locator(".roster-order-slot").nth(i).click();await m.locator(".roster-order-slot").nth(j).click();};
async function touchDrag(page,m,i,j){
 const a=await m.locator(".roster-order-grip").nth(i).boundingBox(),b=await m.locator(".roster-order-slot").nth(j).boundingBox();
 const x=a.x+a.width/2,y=a.y+a.height/2,tx=b.x+b.width/2,ty=b.y+b.height/2;
 const c=await page.context().newCDPSession(page);try{await c.send("Input.dispatchTouchEvent",{type:"touchStart",touchPoints:[{x,y}]});for(let step=1;step<=10;step++){await c.send("Input.dispatchTouchEvent",{type:"touchMove",touchPoints:[{x:x+(tx-x)*step/10,y:y+(ty-y)*step/10}]});await page.waitForTimeout(22);}await c.send("Input.dispatchTouchEvent",{type:"touchEnd",touchPoints:[]});}finally{await c.detach();}
}
test("Pyramid direct sprite cards support tap swap, touch insertion, keyboard, canceled drag and exact ordered start payload",async({page})=>{
 const clean=[];try{
 const f=await battleRoomFixture(fn=>clean.push(fn),{seedPlayer:seed});await ui(page,f);
 await page.getByRole("button",{name:"Explore the Frontier"}).click();await page.getByRole("region",{name:"Battle Pyramid",exact:true}).getByRole("button").click();await clickPyramidHubAction(page);
 const picker=page.getByRole("dialog",{name:"Enter the Battle Pyramid"}),team=picker.getByRole("region",{name:"Your Pyramid team"}),cards=team.locator(".pyramid-drag-card"),names=team.locator(".pyramid-selected-name");
 await expect(picker.getByRole("button",{name:"Reorder team"})).toHaveCount(0);await expect(names).toHaveText(["Charmander","Squirtle","Bulbasaur"]);await expect(cards.locator(".sprite")).toHaveCount(3);for(const sprite of await cards.locator(".sprite").all())await expect(sprite).toBeVisible();
 await cards.nth(0).click();await cards.nth(2).click();await expect(names).toHaveText(["Bulbasaur","Squirtle","Charmander"]);await photo(page,"pyramid-tap-swap");
 async function directTouch(i,j,cancel=false){
  const a=await cards.nth(i).boundingBox(),b=await cards.nth(j).boundingBox(),x=a.x+a.width/2,y=a.y+a.height/2,tx=b.x+b.width/2,ty=b.y+b.height/2;
  const c=await page.context().newCDPSession(page);try{await c.send("Input.dispatchTouchEvent",{type:"touchStart",touchPoints:[{x,y}]});for(let step=1;step<=10;step++){await c.send("Input.dispatchTouchEvent",{type:"touchMove",touchPoints:[{x:x+(tx-x)*step/10,y:y+(ty-y)*step/10}]});await page.waitForTimeout(22);}await photo(page,"pyramid-card-dragging");await c.send("Input.dispatchTouchEvent",{type:cancel?"touchCancel":"touchEnd",touchPoints:[]});}finally{await c.detach();}
 }
 await directTouch(0,2);await expect(names).toHaveText(["Squirtle","Charmander","Bulbasaur"]);await expect(cards.first()).toContainText("Lead");await photo(page,"pyramid-touch-reorder");
 await directTouch(0,1,true);await expect(names).toHaveText(["Squirtle","Charmander","Bulbasaur"]);
 async function mouseDrag(i,j){const a=await cards.nth(i).boundingBox(),b=await cards.nth(j).boundingBox();await page.mouse.move(a.x+a.width/2,a.y+a.height/2);await page.mouse.down();await page.mouse.move(b.x+b.width/2,b.y+b.height/2,{steps:10});await page.mouse.up();}
 await mouseDrag(0,2);await expect(names).toHaveText(["Charmander","Bulbasaur","Squirtle"]);await mouseDrag(2,0);await expect(names).toHaveText(["Squirtle","Charmander","Bulbasaur"]);
 await cards.nth(1).focus();await cards.nth(1).press("ArrowLeft");await expect(names).toHaveText(["Charmander","Squirtle","Bulbasaur"]);await cards.nth(1).press("ArrowLeft");await expect(names).toHaveText(["Squirtle","Charmander","Bulbasaur"]);
 await page.setViewportSize({width:320,height:568});await expect(picker.getByRole("button",{name:"Start Climb"})).toBeInViewport();await expect(cards.first()).toBeInViewport();await photo(page,"pyramid-reorder-narrow");await page.setViewportSize({width:852,height:393});await expect(cards.first()).toBeInViewport();await expect(picker.getByRole("button",{name:"Start Climb"})).toBeInViewport();await photo(page,"pyramid-reorder-landscape");await page.setViewportSize({width:393,height:852});
 await picker.getByRole("button",{name:"Remove Bulbasaur from selected team"}).click();await expect(picker.getByRole("button",{name:"Start Climb"})).toBeDisabled();await picker.getByRole("button",{name:"Select Bulbasaur from Pyramid team"}).click();
 const req=page.waitForRequest(r=>new URL(r.url()).pathname==="/api/pyramid/start");await picker.getByRole("button",{name:"Start Climb"}).click();expect((await req).postDataJSON()).toMatchObject({collectionSpecies:["Squirtle","Charmander","Bulbasaur"],rewardDraft:1});await expect(page.getByRole("region",{name:"Choose your boon"})).toBeVisible();expect((await f.ok("me",undefined,0)).tower.pyramid.run.team.map(m=>m.masterySpecies)).toEqual(["Squirtle","Charmander","Bulbasaur"]);
 }finally{for(const fn of clean.reverse())await fn();}
});
test("Friend reveal and private lineup reorder preserve locked builds and exact server order",async({page})=>{
 test.setTimeout(100000);const clean=[];try{
 const f=await battleRoomFixture(fn=>clean.push(fn));const cap={teamPreview:true,fullTeamRooms:true,rivalries:true},ids=Array.from({length:6},(_,i)=>f.names[0]+"-"+i);
 const {builds}=await f.ok("builds/save",{pokemonId:ids[5],name:"Locked lead",moves:["tackle"],item:"liechiberry"},0);const choices={[ids[5]]:builds.find(b=>b.name==="Locked lead").id};
 const room=await f.ok("battle-rooms",{format:"singles",...cap,roster:ids,builds:choices},0,201),path="battle-rooms/"+room.id;
 await ui(page,f);const rooms=page.getByRole("region",{name:"Battle Rooms"});await rooms.getByRole("button",{name:"Edit roster"}).click();
 const d=page.getByRole("dialog",{name:"Singles room"});await d.getByRole("button",{name:"Reorder team"}).click();const m=modal(page);await expect(m.locator(".roster-order-row").last()).toContainText("Locked lead · Liechi Berry");await swap(m,0,5);await photo(page,"friend-preview-reorder");await m.getByRole("button",{name:"Done"}).click();
 const req=page.waitForRequest(r=>new URL(r.url()).pathname.endsWith(path+"/preview")&&r.method()==="POST");await d.getByRole("button",{name:/Reveal roster/}).click();const body=(await req).postDataJSON();expect(body.roster).toEqual([ids[5],ids[1],ids[2],ids[3],ids[4],ids[0]]);expect(body.builds).toEqual(choices);
 await f.ok(path+"/join",{seat:1,...cap},1);await f.ok(path+"/preview",{roster:ids.map((_,i)=>f.names[1]+"-"+i),builds:{}},1);
 await page.reload();await page.getByRole("navigation",{name:"Main navigation"}).getByRole("button",{name:/^Battles/}).click();await rooms.getByRole("button",{name:"Pick lineup"}).click();
 const group=d.getByRole("group",{name:"Your revealed roster"});
 for(const name of ["Eevee","Squirtle","Bulbasaur"])await group.getByRole("button",{name,exact:true}).click();
 await d.getByRole("button",{name:"Reorder team"}).click();await expect(m.locator(".roster-order-row").first()).toContainText("Locked lead · Liechi Berry");await swap(m,0,2);await photo(page,"friend-private-lineup-reorder");await m.getByRole("button",{name:"Done"}).click();
 await expect(d.getByRole("group",{name:f.names[1]+"’s revealed roster"}).locator("button")).toHaveCount(0);
 const ready=page.waitForRequest(r=>new URL(r.url()).pathname.endsWith(path+"/ready")&&r.method()==="POST");await d.getByRole("button",{name:"Lock lineup · 3 of 3"}).click();expect((await ready).postDataJSON().team).toEqual([ids[0],ids[1],ids[5]]);expect((await ready).postDataJSON().builds||{}).toEqual({});
 await expect(rooms.getByRole("button",{name:/Unready/})).toBeVisible();await expect(page.getByRole("button",{name:"Reorder team"})).toHaveCount(0);
 const r=(await f.ok("battle-rooms?teamPreview=1&rivalries=1&fullTeamRooms=1",undefined,1))[0];await f.ok(path+"/ready",{team:ids.slice(0,3).map((_,i)=>f.names[1]+"-"+i),source:"collection",revision:r.revision},1);
 await expect.poll(async()=> (await f.ok("rooms",undefined,0)).some(r=>r.started&&r.battle)).toBe(true);
 const battle=(await f.ok("rooms",undefined,0)).find(r=>r.id===room.id).battle;expect(battle.party.map(m=>m.id)).toEqual([ids[0],ids[1],ids[5]]);expect(battle.request.side.pokemon[2].item).toBe("liechiberry");
 }finally{for(const fn of clean.reverse())await fn();}
});
test("Tower competitive selection can reorder without changing selected build",async({page})=>{
 const clean=[];try{
 const f=await battleRoomFixture(fn=>clean.push(fn),{seedPlayer:seed});const ids=Array.from({length:3},(_,i)=>f.names[0]+"-"+i);
 for(let i=0;i<3;i++)await f.ok("builds/save",{pokemonId:ids[i],name:"Tower set "+i,moves:["tackle"],...(i===0?{item:"liechiberry"}:{})},0);
 const profile=await ui(page,f);await page.getByRole("button",{name:"Explore the Frontier"}).click();await page.getByRole("region",{name:"Battle Tower",exact:true}).getByRole("button").first().click();
 const d=page.getByRole("dialog",{name:"Enter the Battle Tower"});await d.getByRole("tab",{name:"Competitive"}).click();for(let i=0;i<3;i++)await d.locator(".ct-build-pick").filter({hasText:"Tower set "+i}).click();
 await d.getByRole("button",{name:"Reorder team"}).click();const m=modal(page);await expect(m.locator(".roster-order-row").first()).toContainText("Tower set 0 · Liechi Berry");await swap(m,0,2);await photo(page,"tower-build-reorder");await m.getByRole("button",{name:"Done"}).click();
 const req=page.waitForRequest(r=>new URL(r.url()).pathname==="/api/tower/start");await d.getByRole("button",{name:/Start/}).click();const body=(await req).postDataJSON();expect(body.ids).toEqual([ids[2],ids[1],ids[0]]);expect(body.builds).toEqual(Object.fromEntries(profile.builds.map(b=>[b.pokemonId,b.id])));
 await expect.poll(async()=>!!(await f.ok("me",undefined,0)).tower.run).toBe(true);
 }finally{for(const fn of clean.reverse())await fn();}
});
test("Saved competitive team reorder writes the same slot/build pairs in new order",async({page})=>{
 const clean=[];try{
 const f=await battleRoomFixture(fn=>clean.push(fn),{seedPlayer:seed});const ids=Array.from({length:3},(_,i)=>f.names[0]+"-"+i);
 for(let i=0;i<3;i++)await f.ok("builds/save",{pokemonId:ids[i],name:"Saved set "+i,moves:["tackle"]},0);
 const p=await f.ok("me",undefined,0),slots=ids.map(pokemonId=>({pokemonId,buildId:p.builds.find(b=>b.pokemonId===pokemonId).id}));
 await f.ok("buildteams/save",{name:"Three ordered",slots},0);await ui(page,f);await page.getByRole("button",{name:"Competitive Teams",exact:true}).click();await page.getByRole("button",{name:"Teams",exact:true}).click();
 const card=page.getByRole("article",{name:"Team Three ordered"});await card.getByRole("button",{name:/Edit/}).click();const edit=page.getByRole("dialog",{name:"Edit team"});await edit.getByRole("button",{name:"Reorder team"}).click();
 const m=modal(page);await swap(m,0,2);await photo(page,"saved-team-reorder");await m.getByRole("button",{name:"Done"}).click();await expect(edit.locator(".ct-lineup-slot").first()).toContainText("Pikachu");await edit.getByRole("button",{name:"Save team"}).click();
 await expect.poll(async()=> (await f.ok("me",undefined,0)).buildTeams.find(t=>t.name==="Three ordered").slots).toEqual([slots[2],slots[1],slots[0]]);
 }finally{for(const fn of clean.reverse())await fn();}
});
test("Factory rental ordering keeps the same three rental indexes and starts real battle",async({page})=>{
 const clean=[];try{
 const f=await battleRoomFixture(fn=>clean.push(fn),{seedPlayer:seed});await ui(page,f);await page.getByRole("button",{name:"Explore the Frontier"}).click();await page.getByRole("region",{name:"Battle Factory",exact:true}).getByRole("button").first().click();
 const format=page.getByRole("dialog",{name:"Choose your rental format"});await expect(format).toBeVisible();await format.getByRole("button",{name:"Choose rentals"}).click();
 const d=page.getByRole("dialog",{name:"Choose your rentals"});await expect(d).toBeVisible();const rentals=d.getByRole("list",{name:"Rental Pokémon"}).getByRole("button");for(let i=0;i<3;i++)await rentals.nth(i).click();await d.getByRole("button",{name:"Reorder team"}).click();const m=modal(page);const names=await order(m);await swap(m,0,2);expect(await order(m)).toEqual([names[2],names[1],names[0]]);await photo(page,"factory-rental-reorder");await m.getByRole("button",{name:"Done"}).click();const req=page.waitForRequest(r=>new URL(r.url()).pathname==="/api/factory/pick");await d.getByRole("button",{name:"Start the first battle"}).click();expect((await req).postDataJSON().indexes).toEqual([2,1,0]);await expect(page.locator(".battle-tower-progress")).toContainText("Battle 1");
 }finally{for(const fn of clean.reverse())await fn();}
});
test("Regional Cup registration actual ordered team payload",async({page})=>{
 const clean=[];try{
 const f=await battleRoomFixture(fn=>clean.push(fn),{seedPlayer:seed});const ids=Array.from({length:3},(_,i)=>f.names[0]+"-"+i);
 await ui(page,f);await page.getByRole("region",{name:"World Tournament"}).getByRole("button",{name:"View tournaments"}).click();await page.getByRole("button",{name:"Sinnoh Cup",exact:true}).click();await page.getByRole("button",{name:"Enter cup"}).click();const d=page.getByRole("dialog",{name:"Choose a tournament team"});await d.getByRole("tab",{name:"Collection"}).click();
 for(const name of ["Bulbasaur","Squirtle","Pikachu"])await d.getByRole("region",{name:"Your party"}).getByRole("button",{name:new RegExp("^"+name+",")}).click();
 await d.getByRole("button",{name:"Reorder team"}).click();const m=modal(page);await swap(m,0,2);await photo(page,"regional-cup-reorder");await m.getByRole("button",{name:"Done"}).click();const req=page.waitForRequest(r=>new URL(r.url()).pathname==="/api/tournament/solo/start");await d.getByRole("button",{name:"Lock team"}).click();expect((await req).postDataJSON().ids).toEqual([ids[2],ids[1],ids[0]]);await expect(d).toHaveCount(0);await expect(page.getByRole("button",{name:"Play quarterfinal"})).toBeVisible();
 }finally{for(const fn of clean.reverse())await fn();}
});
test("World private match reorder keeps registered six and existing choice; opponents inert",async({page})=>{
 const clean=[];try{
 const f=await battleRoomFixture(fn=>clean.push(fn),{seedPlayer(p){seed(p);p.tournament={clears:Object.fromEntries(["kanto","johto","hoenn","sinnoh"].map(cup=>[cup,{wins:1}])),run:null};}});const ids=Array.from({length:6},(_,i)=>f.names[0]+"-"+i);
 const {builds}=await f.ok("builds/save",{pokemonId:ids[0],name:"World set",moves:["tackle"],item:"liechiberry"},0);
 await f.ok("tournament/solo/start",{cup:"world",ids,builds:{[ids[0]]:builds.find(b=>b.name==="World set").id},rules:"competitive-v1"},0);
 await ui(page,f);await page.getByRole("region",{name:"World Tournament"}).getByRole("button",{name:"View tournaments"}).click();await page.getByRole("button",{name:"Preview opponent"}).click();
 const d=page.getByRole("dialog",{name:"Team preview"});const group=d.getByRole("group",{name:"Your registered Pokémon"});for(const name of ["Bulbasaur","Squirtle","Pikachu"])await group.getByRole("button",{name,exact:true}).click();
 await d.getByRole("button",{name:"Reorder team"}).click();const m=modal(page);await expect(m.locator(".roster-order-row").first()).toContainText("World set · Liechi Berry");await swap(m,0,2);await photo(page,"world-private-lineup-reorder");await m.getByRole("button",{name:"Done"}).click();await expect(d.getByRole("list",{name:"Opponent’s six Pokémon"}).locator("button")).toHaveCount(0);
 const req=page.waitForRequest(r=>new URL(r.url()).pathname==="/api/tournament/solo/next");await d.getByRole("button",{name:"Start match"}).click();expect((await req).postDataJSON().ids).toEqual([ids[2],ids[1],ids[0]]);await expect(page.getByRole("button",{name:"Fight",exact:true})).toBeVisible();const run=(await f.ok("me",undefined,0)).tournament.run;expect(run.team.map(m=>m.id)).toEqual(ids);expect(run.team[0].build).toBe(builds.find(b=>b.name==="World set").id);
 }finally{for(const fn of clean.reverse())await fn();}
});

// This suite exercises subsequent visits; the dedicated guide suite covers the first-read gate.
test.beforeEach(async({page})=>{await page.addLocatorHandler(page.locator(".frontier-guide").getByRole("button",{name:"Continue",exact:true}),button=>button.click());});
