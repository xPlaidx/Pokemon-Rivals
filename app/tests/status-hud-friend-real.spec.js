import {test,expect} from "@playwright/test";
import {battleRoomFixture} from "../server/test-support/battle-room-fixture.js";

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

for(const [format,count,size] of [["singles",2,3],["doubles",2,4],["ffa",3,3],["quads",4,3]]) test(`Authenticated ${format}: real Flame Orb conditions attach to correct battler`,async({page},info)=>{
 test.setTimeout(90000);const cleanup=[];
 try{
  const f=await battleRoomFixture(fn=>cleanup.push(fn),{seedPlayer(p,i){ Object.assign(p,{currentRegion:"kanto",regionsOpen:["johto","hoenn","sinnoh"],regionChampions:["kanto"]}); if(i===0) p.items.flameorb=1;
    for(const [j,c] of p.party.entries()){
     Object.assign(c,{species:j===0&&i===0?"Heracross":c.species,nickname:null,level:50,heldItem:j===0&&i===0?"flameorb":null,moveIds:["protect"],abilitySlot:0,ivs:{hp:31,atk:31,def:31,spa:31,spd:31,spe:31}});
    }
  }}),room=await f.ok("battle-rooms",{format},0,201),path="battle-rooms/"+room.id;
  for(let i=1;i<count;i++)await f.ok(path+"/join",{seat:i},i);
  for(let i=0;i<count;i++)await f.ok(path+"/ready",{team:Array.from({length:size},(_,j)=>f.names[i]+"-"+j),source:"collection"},i);
  await enter(page,f,0,true);
  const entry=page.getByRole("button",{name:"Enter battle",exact:true});if(await entry.isVisible())await entry.click();
  await expect(page.locator(".battle-canvas")).toHaveAttribute("data-ready","true",{timeout:30000});
  const host=page.locator('.hp-panel.ally[data-species="Heracross"]');
  await expect(host).toBeVisible({timeout:30000});
  await expect(host.locator("[data-status-pill]")).toHaveCount(0);
  await expect(page.locator(".move-grid button").first()).toBeEnabled({timeout:30000});
  for(let i=0;i<count;i++){
   const view=(await f.ok("rooms",undefined,i)).find(r=>r.id===room.id).battle;
   if(i===0) expect(view.request.side.pokemon[0].item).toBe("flameorb");
   await f.ok("rooms/"+room.id+"/move",{choice:format==="doubles"?"move 1, move 1":"move 1",choiceVersion:view.choiceVersion},i);
  }
  const latest=()=>f.ok("rooms",undefined,0).then(rooms=>rooms.find(r=>r.id===room.id).battle);
  await expect.poll(async()=> {const b=await latest();return b.self?.status??b.seats?.find(s=>s.self)?.active?.status},{timeout:20000}).toBe("brn");
  await expect(host.locator('[data-status-pill="brn"]')).toBeVisible({timeout:30000});
  await expect(host.locator('[data-status-pill]')).toHaveText("BRN");
  await expect(page.locator(".hp-panel.enemy [data-status-pill]")).toHaveCount(0);
  await page.screenshot({path:info.outputPath(format+"-condition.png")});
 }finally{await page.unrouteAll({behavior:"wait"});await page.close();for(const fn of cleanup.reverse())await fn();}
});
