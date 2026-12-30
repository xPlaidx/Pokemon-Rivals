import {hubOf,clickPyramidHubAction} from "./support/pyramid-hub.js";
import {test,expect} from "@playwright/test";
import {battleRoomFixture} from "../server/test-support/battle-room-fixture.js";
const photo=(page,key)=>process.env.PYRAMID_QA&&page.screenshot({path:`${process.env.PYRAMID_QA}/real-${key}.png`,scale:"css",animations:"disabled"});
test("Real account, actual Pyramid battle renderer, revision-scoped moves, route refresh and extraction without owned collection mutation",async({page})=>{
 test.setTimeout(180000);
 const cleanup=[];
 try{
 const fixture=await battleRoomFixture(fn=>cleanup.push(fn),{seedPlayer(p,i){
   p.regionChampions=["kanto","johto","hoenn","sinnoh"];p.regionsOpen=["johto","hoenn","sinnoh"];p.trainerBattles={trainers:{},rival:{done:["champion","champion-johto","champion-hoenn","champion-sinnoh"]}};
   p.tower={bp:0,symbols:{},run:null};p.tickets=5;
   // Three fully evolved owned starters with perfect IVs; run begins at legal Lv5 baby forms.
   for(const [j,species] of ["Charizard","Blastoise","Venusaur"].entries())Object.assign(p.party[j],{species,level:70,moveIds:["earthquake"],heldItem:"leftovers",nature:"Adamant",ivs:{hp:31,atk:31,def:31,spa:31,spd:31,spe:31}});
 }});
 const p=await fixture.ok("me",undefined,0);expect(p.pyramidVersion).toBe(1);expect(p.tower.symbols).toEqual({});expect(p.tower.pyramid.unlocked).toBe(true);
 await page.clock.setFixedTime(new Date("2026-12-12T16:00:00Z"));await page.emulateMedia({colorScheme:"dark",reducedMotion:"reduce"});
 await page.route("**/api/**",async route=>{
 const req=route.request(),u=new URL(req.url());
 const r=await fixture.call(u.pathname.slice(5)+u.search,req.method()==="GET"?undefined:req.postDataJSON(),undefined,req.headers().authorization?.replace(/^Bearer /,""));
 if(r.data?.seasonView)r.data.seasonView.announcement=null;
 if(u.pathname==="/api/frontier/seasons/status"&&r.data)r.data.announcement=null;
 return route.fulfill(r.status===204?{status:204}:{status:r.status,json:r.data});
 });
 await page.addInitScript(({token,id})=>{
 localStorage.setItem("rivals.token",token);localStorage.setItem("rivals.token.server","");
 localStorage.setItem("rivals.palette","rivals");localStorage.setItem("rivals.appearance","dark");localStorage.setItem("rivals.whats-changed.v1","999.9.9");
 localStorage.setItem("rivals.refreshed-motion.v1","0");localStorage.setItem("rivals.game-preferences.v1",JSON.stringify({battleSpeed:3,textSpeed:"instant",muteByDefault:true,visualStyle:"gen3"}));
 localStorage.setItem("rivals.tipsSeen.v1",JSON.stringify(["pokemon","research","journal","quests","friends","battle","battle-shortcut","oak-lab","trainers","idle"]));
 localStorage.setItem("rivals.welcome.v1:"+id,"1");
 },{token:fixture.tokens[0],id:p.trainerId||p.name});
 await page.addLocatorHandler(page.getByRole("button",{name:"Got it",exact:true}),b=>b.click());await page.addLocatorHandler(page.locator(".region-unlock-backdrop").getByRole("button",{name:"Later",exact:true}),b=>b.click({timeout:2000}).catch(()=>{}),{noWaitAfter:true});
 const errors=[];page.on("pageerror",e=>{errors.push(e.message);console.log("PAGE ERROR",e.message)});
 await page.addLocatorHandler(page.getByRole("dialog").filter({has:page.getByRole("heading",{name:/Champion of Hoenn|Champion of Sinnoh|Grand Champion|Season/})}).getByRole("button",{name:"Continue",exact:true}),b=>b.click(),{noWaitAfter:true});
 await page.goto("/",{waitUntil:"domcontentloaded"});console.log("Navigated",await page.title());await page.waitForTimeout(1000);await photo(page,"00-start");await expect(page.locator(".opening-animation")).toHaveCount(0,{timeout:15000});
 await page.getByRole("navigation",{name:"Main navigation"}).getByRole("button",{name:/^Battles/}).click();
 await page.getByRole("button",{name:"Explore the Frontier"}).click();
 const tile=page.getByRole("region",{name:"Battle Pyramid",exact:true});await expect(tile).toBeVisible();await tile.scrollIntoViewIfNeeded();await photo(page,"01-tile");
 await tile.getByRole("button").click();await clickPyramidHubAction(page);const picker=page.getByRole("dialog",{name:"Enter the Battle Pyramid"});
 await expect(picker.getByRole("region",{name:"Your Pyramid team"})).toContainText("3/3 selected");
 await expect(picker.getByRole("button",{name:"Start Climb"})).toBeEnabled();await photo(page,"02-picker");await picker.getByRole("button",{name:"Start Climb"}).click();
 const boon=page.getByRole("region",{name:"Choose your boon"});await expect(boon).toBeVisible();await photo(page,"02b-act1-boon");await boon.locator(".pyramid-boon-choice").first().click();await boon.getByRole("button",{name:/^Choose /}).click();
 const route=page.getByRole("region",{name:"Choose your next room"});await expect(route).toBeVisible();
 const team=page.getByRole("region",{name:"Expedition team"});await expect(team).toContainText("Charmander");await expect(team).toContainText("Squirtle");await expect(team).toContainText("Bulbasaur");
 await photo(page,"03-map");await page.setViewportSize({width:852,height:393});await photo(page,"03b-landscape");await page.setViewportSize({width:393,height:852});
 let state=(await fixture.ok("me",undefined,0)).tower.pyramid.run;expect(state.team.map(m=>m.level)).toEqual([5,5,5]);expect(state.team.every(m=>!m.item)).toBe(true);
 await route.locator("button[data-node-id]").first().click();await route.getByRole("button",{name:/^Enter /}).click();
 const moves=page.locator(".battle-controls .battle-move");await expect(moves.first()).toBeEnabled({timeout:30000});await photo(page,"04-battle");
 const turnBefore=(await fixture.ok("battle",undefined,0)).turn;
 await moves.first().click();await expect.poll(async()=>{const b=await fixture.ok("battle",undefined,0);return b?.turn>turnBefore||b?.ended;},{timeout:15000}).toBeTruthy();
 await expect.poll(async()=>{const b=await fixture.ok("battle",undefined,0);return b?.tower?.facility;}).toBe("pyramid");
 // Actual saved battle survives reload, and current battle can be resumed
 // from the ordinary battle entry without creating another encounter.
 const before=(await fixture.ok("me",undefined,0)).tower.pyramid.run;
 await page.reload();await expect(page.locator(".opening-animation")).toHaveCount(0,{timeout:15000});
 if(!(await page.locator(".battle-controls").isVisible()))await page.getByRole("navigation",{name:"Main navigation"}).getByRole("button",{name:/^Battles/}).click();
 await expect(page.locator(".battle-controls")).toBeVisible({timeout:15000});
 const after=(await fixture.ok("me",undefined,0)).tower.pyramid.run;expect(after.id).toBe(before.id);expect(after.revision).toBe(before.revision);
 // Complete the active run through the actual in-battle retirement action; this
 // exercises the server endpoint, result handoff and isolation.
 await expect(page.getByRole("button",{name:"Retire",exact:true})).toBeEnabled({timeout:20000});{
  await page.getByRole("button",{name:"Retire",exact:true}).click();
  const dialog=page.getByRole("dialog");await expect(dialog).toBeVisible();await dialog.getByRole("button",{name:/^(Retire|Confirm|Yes|Leave|Forfeit)/i}).first().click();
 }
 await expect.poll(async()=>(await fixture.ok("me",undefined,0)).tower.pyramid.run,{timeout:10000}).toBeNull();
 const final=await fixture.ok("me",undefined,0);
 expect(final.tower.pyramid.run).toBeNull();expect(final.party.map(m=>({id:m.id,species:m.species,level:m.level,heldItem:m.heldItem,moveIds:m.moveIds}))).toEqual(p.party.map(m=>({id:m.id,species:m.species,level:m.level,heldItem:m.heldItem,moveIds:m.moveIds})));
 expect(errors).toEqual([]);
 }finally{for(const fn of cleanup.reverse())await fn();}
});
