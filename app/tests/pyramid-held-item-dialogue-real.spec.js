import {test,expect} from "@playwright/test";
import {battleRoomFixture} from "../server/test-support/battle-room-fixture.js";
import {startPyramid,pyramidAction} from "../shared/battle-pyramid.js";
import {clickPyramidHubAction} from "./support/pyramid-hub.js";

// The bitmap battle sprites require a functioning headless GPU context.
test.use({launchOptions:{args:["--use-gl=angle","--use-angle=swiftshader","--enable-unsafe-swiftshader"]}});

// Use the real entry flow, the actual temporary account API and its actual
// Showdown battle. The run carries a legal equipped item and nonfull HP.
function seed(item){return(p,i)=>{
 if(i!==0)return;
 p.regionChampions=["kanto","johto","hoenn","sinnoh"];p.regionsOpen=["johto","hoenn","sinnoh"];
 p.trainerBattles={trainers:{},rival:{done:["champion","champion-johto","champion-hoenn","champion-sinnoh"]}};
 p.tower={bp:0,symbols:{},run:null};p.tickets=7;
 const r=startPyramid(p,{collectionSpecies:["Squirtle","Charmander","Bulbasaur"],rewardDraft:1,expeditionVersion:1},18,Date.now());
 pyramidAction(p,{id:r.id,revision:r.revision,expeditionVersion:1,action:"boon",boonId:r.boonOffers.find(x=>x.id!=="fieldMedic")?.id||r.boonOffers[0].id});
 const lead=r.team[0];lead.item=item==="Sitrus Berry"?"sitrusberry":"leftovers";
 lead.hp=Math.floor(lead.maxhp*(item==="Sitrus Berry"?.49:.55));
 lead.moves=[{id:"protect",name:"Protect",pp:10,maxpp:10},...lead.moves.filter(m=>m.id!=="protect")].slice(0,4);
};}
for(const item of ["Sitrus Berry","Leftovers"])test("Battle Pyramid actual held "+item+" appears in cartridge text",async({page},info)=>{
 test.setTimeout(95000);const cleanup=[];try{
 const f=await battleRoomFixture(fn=>cleanup.push(fn),{seedPlayer:seed(item)}),profile=await f.ok("me",undefined,0);
 expect(profile.tower.pyramid.run.team[0].item).toBe(item==="Sitrus Berry"?"sitrusberry":"leftovers");
 await page.setViewportSize({width:393,height:852});await page.emulateMedia({colorScheme:"dark",reducedMotion:"no-preference"});
 await page.clock.setFixedTime(new Date("2026-12-12T16:00:00Z"));
 await page.addInitScript(({token,id})=>{
  Object.assign(localStorage,{"rivals.token":token,"rivals.token.server":"","rivals.whats-changed.v1":"999.9.9","rivals.palette":"rivals","rivals.appearance":"dark","rivals.refreshed-motion.v1":"0","rivals.game-preferences.v1":JSON.stringify({battleSpeed:1,textSpeed:"instant",muteByDefault:true,visualStyle:"gen3"}),"rivals.tipsSeen.v1":JSON.stringify(["pokemon","research","journal","quests","friends","battle","battle-shortcut","oak-lab","trainers","idle"])});
  localStorage.setItem("rivals.welcome.v1:"+id,"1");window.__rivalsTrace=[];
 },{token:f.tokens[0],id:profile.trainerId||profile.name});
 await page.route("**/api/**",async route=>{
  const req=route.request(),u=new URL(req.url()),payload=req.method()==="GET"?undefined:req.postDataJSON();
  const r=await f.call(u.pathname.slice(5)+u.search,payload,undefined,req.headers().authorization?.replace(/^Bearer /,""));
  if(r.data?.seasonView)r.data.seasonView.announcement=null;
  if(u.pathname==="/api/frontier/seasons/status"&&r.data)r.data.announcement=null;
  await route.fulfill(r.status===204?{status:204}:{status:r.status,json:r.data});
 });
 await page.addLocatorHandler(page.getByRole("button",{name:"Got it",exact:true}),b=>b.click());
 await page.addLocatorHandler(page.getByRole("dialog",{name:"Delibird Special Delivery"}).getByRole("button",{name:"Later",exact:true}),b=>b.click(),{noWaitAfter:true});
 await page.addLocatorHandler(page.getByRole("dialog").filter({has:page.getByRole("heading",{name:/Champion of Hoenn|Champion of Sinnoh|Grand Champion|Season/})}).getByRole("button",{name:"Continue",exact:true}),b=>b.click(),{noWaitAfter:true});
 await page.goto("/");
 await page.getByRole("navigation",{name:"Main navigation"}).getByRole("button",{name:/^Battles/}).click();
 await page.getByRole("button",{name:"Explore the Frontier"}).click();
 await page.getByRole("region",{name:"Battle Pyramid",exact:true}).getByRole("button").click();await clickPyramidHubAction(page);
 const route=page.getByRole("region",{name:"Choose your next room"});
 const node=profile.tower.pyramid.run.nodes.find(n=>["wild","trainer","elite","guardian"].includes(n.kind));
 expect(node).toBeTruthy();
 await route.locator(`button[data-node-id="${node.id}"]`).click();
 await route.getByRole("button",{name:/^Enter /}).click();
 await expect(page.locator(".battle-canvas")).toHaveAttribute("data-ready","true",{timeout:30000});
 const move=page.locator(".battle-controls .battle-move").filter({hasText:"Protect"}).first();
 await expect(move).toBeEnabled({timeout:30000});
 const before=await f.ok("battle?expeditionVersion=1",undefined,0);
 const cursor=before.events.at(-1)?.id??-1;
 await page.evaluate(()=>window.__rivalsTrace=[]);
 await move.click();
 const line=item==="Sitrus Berry"?/ate its Sitrus Berry!/:/Leftovers restored HP!/;
 await expect(page.locator(".battle-message [role=status]")).toHaveText(line,{timeout:30000});
 await expect.poll(()=>page.evaluate(item=>window.__rivalsTrace.some(e=>e.kind==="typed"&&e.text.includes(item)),item)).toBe(true);
 await page.screenshot({path:info.outputPath("pyramid-held-item-visible.png"),scale:"css"});
 const after=await f.ok("battle?expeditionVersion=1",undefined,0),events=after.events.filter(e=>e.id>cursor);
 const heal=events.find(e=>e.kind==="-heal"&&e.target==="p1");
 expect(heal).toBeTruthy();
 expect(heal.hpAfter).toBeGreaterThan(before.self.hp);
 if(item==="Sitrus Berry"){
  const a=events.find(e=>e.itemActivation?.item===item);expect(a.id).toBeLessThan(heal.id);
  expect(heal.residualText).toBeUndefined();
 }else expect(heal.residualText).toMatch(line);
 await expect(move).toBeEnabled({timeout:30000});
 const trace=await page.evaluate(()=>window.__rivalsTrace);
 const announcement=trace.findIndex(e=>e.kind==="shown"&&e.text.includes(item)),healed=trace.findIndex(e=>e.kind==="heal");
 expect(announcement).toBeGreaterThanOrEqual(0);expect(healed).toBeGreaterThan(announcement);
 }finally{await page.unrouteAll({behavior:"wait"});await page.close();for(const fn of cleanup.reverse())await fn();}
});
