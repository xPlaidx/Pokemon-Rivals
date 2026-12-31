import {test,expect} from "@playwright/test";
import {battleRoomFixture} from "../server/test-support/battle-room-fixture.js";
import {startPyramid,pyramidAction} from "../shared/battle-pyramid.js";
import {writeFileSync} from "node:fs";
const qa=process.env.SWITCH_QA;
const photo=async(page,key)=>{if(qa)await page.screenshot({path:qa+"/"+key+".png",scale:"css"});};
const controls=page=>page.locator(".battle-controls");
const fight=page=>controls(page).getByRole("button",{name:"Fight",exact:true});
const moveGrid=page=>controls(page).locator(".battle-move");
const selector=page=>controls(page).locator(".switch-row");
function seed(p,forced){p.regionChampions=["kanto","johto","hoenn","sinnoh"];p.regionsOpen=["johto","hoenn","sinnoh"];p.trainerBattles={trainers:{},rival:{done:["champion","champion-johto","champion-hoenn","champion-sinnoh"]}};p.tower={bp:0,symbols:{},run:null};p.tickets=2;
 const r=startPyramid(p,{collectionSpecies:["Charmander","Squirtle","Bulbasaur"],rewardDraft:1},18,Date.now());
 pyramidAction(p,{id:r.id,revision:r.revision,action:"boon",boonId:r.boonOffers[0].id});
 if(forced)for(const m of r.team){m.hp=1;m.moves=[m.moves.find(x=>["growl","tailwhip"].includes(x.id))||m.moves[0]];}
}
async function setup(page,f,{pyramid=true,forced=false,speed=1,reduced=false}={}){
 const profile=await f.ok("me",undefined,0);let initial;
 if(pyramid){const r=profile.tower.pyramid.run,n=r.nodes.find(n=>n.kind==="wild")||r.nodes.find(n=>n.kind==="trainer");initial=(await f.ok("pyramid/action",{id:r.id,revision:r.revision,action:"choose",nodeId:n.id},0)).battle;}
 else initial=(await f.ok("tower/start",{ids:profile.party.slice(0,3).map(m=>m.id),format:"singles"},0)).battle;
 const calls=[];await page.clock.setFixedTime(new Date("2026-12-12T16:00:00Z"));await page.emulateMedia({colorScheme:"dark",reducedMotion:reduced?"reduce":"no-preference"});
 await page.route("**/api/**",async route=>{const req=route.request(),u=new URL(req.url()),body=req.method()==="GET"?undefined:req.postDataJSON();const r=await f.call(u.pathname.slice(5)+u.search,body,undefined,req.headers().authorization?.replace(/^Bearer /,""));if(u.pathname==="/api/move")calls.push({body,battle:r.data?.battle,status:r.status});if(r.data?.seasonView)r.data.seasonView.announcement=null;if(u.pathname==="/api/frontier/seasons/status"&&r.data)r.data.announcement=null;return route.fulfill(r.status===204?{status:204}:{status:r.status,json:r.data});});
 await page.addInitScript(({token,id,speed})=>{Object.assign(localStorage,{"rivals.token":token,"rivals.token.server":"","rivals.palette":"rivals","rivals.appearance":"dark","rivals.whats-changed.v1":"999.9.9","rivals.refreshed-motion.v1":"0","rivals.game-preferences.v1":JSON.stringify({battleSpeed:speed,textSpeed:"instant",muteByDefault:true,visualStyle:"gen3"}),"rivals.tipsSeen.v1":JSON.stringify(["pokemon","research","journal","quests","friends","battle","battle-shortcut","oak-lab","trainers","idle"])});localStorage.setItem("rivals.welcome.v1:"+id,"1");window.__rivalsTrace=[];},{token:f.tokens[0],id:profile.trainerId||profile.name,speed});
 await page.addLocatorHandler(page.getByRole("button",{name:"Got it",exact:true}),b=>b.click());await page.addLocatorHandler(page.locator(".region-unlock-backdrop:not(.grand-champion-backdrop)"),pop=>pop.getByRole("button",{name:"Later",exact:true}).click());await page.addLocatorHandler(page.getByRole("dialog").filter({has:page.getByRole("heading",{name:/Champion of Hoenn|Champion of Sinnoh|Grand Champion|Season/})}).getByRole("button",{name:"Continue",exact:true}),b=>b.click(),{noWaitAfter:true});
 await page.addLocatorHandler(page.getByRole("dialog",{name:"Delibird Special Delivery"}).getByRole("button",{name:"Later",exact:true}),b=>b.click());await page.goto("/",{waitUntil:"domcontentloaded"});await page.getByRole("navigation",{name:"Main navigation"}).getByRole("button",{name:/^Battles/}).click();await expect(moveGrid(page).first()).toBeEnabled({timeout:30000});return {initial,calls};
}
test("Actual Pyramid battle defeat shows compact recap without BP, followed by canonical expedition receipt",async({page})=>{
 test.setTimeout(120000); const cleanup=[];
 try{
 const f=await battleRoomFixture(fn=>cleanup.push(fn),{seedPlayer(p){seed(p,true);}});
 const {initial,calls}=await setup(page,f,{pyramid:true,forced:true,speed:3,reduced:true});
 let b=initial;
 for(let i=0;i<40&&!b.ended;i++){
  if(b.request?.forceSwitch?.[0]){
   const target=b.party.findIndex(m=>m.hp>0&&!m.active);await selector(page).nth(target).click();
  }else{
   const move=moveGrid(page).first();await expect(move).toBeEnabled({timeout:20000});await move.click();
  }
  await expect.poll(()=>calls.length,{timeout:15000}).toBe(i+1);b=calls.at(-1).battle;
 }
 expect(b.ended).toBe(true);expect(b.tower.result.lost).toBe(true);
 const result=page.getByRole("region",{name:"Pyramid battle result"});await expect(result.getByRole("heading",{name:"Expedition ended"})).toBeVisible({timeout:30000});
 await expect(result).toContainText("Defeated on Floor 1");await expect(result).not.toContainText(/BP secured|BP forfeited/i);
 await expect(result.getByRole("region",{name:"Final expedition team"}).locator("article")).toHaveCount(3);
 const last=(await f.ok("me",undefined,0)).tower.pyramid.lastRun;expect(last.endedFloor).toBe(1);expect(last.finalTeam.every(m=>m.hp===0)).toBe(true);
 await page.screenshot({path:"../qa/final-defeat-battle.png",scale:"css",animations:"disabled"});
 await result.getByRole("button",{name:"View expedition recap"}).click();
 const receipt=page.getByRole("region",{name:"Pyramid expedition result"});await expect(receipt.getByRole("heading",{name:"Expedition ended"})).toBeVisible();
 await expect(receipt.getByRole("region",{name:"Final expedition team"}).locator("article")).toHaveCount(3);
 await page.screenshot({path:"../qa/final-defeat-receipt.png",scale:"css",animations:"disabled"});
 await receipt.getByRole("button",{name:"Return to Frontier"}).click();await expect(page.getByRole("region",{name:"Battle Pyramid",exact:true})).toBeVisible();
 }finally{for(const fn of cleanup.reverse())await fn();}
});
