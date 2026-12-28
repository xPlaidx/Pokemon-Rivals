import { test, expect } from '@playwright/test';
import { battleRoomFixture } from '../server/test-support/battle-room-fixture.js';
import { regionBadges } from '../shared/region-progress.js';
import { newHuntSession } from '../src/hunt-session.js';
const cleanup=[];
test.afterEach(async({page})=>{await page.close();while(cleanup.length)await cleanup.pop()()});
async function setup(page,{stale=false}={}){
 const f=await battleRoomFixture(fn=>cleanup.push(fn),{seedPlayer(p){
  const base=p.party[0];p.currentRegion="johto";p.regionsOpen=["johto"];p.regionChampions=["kanto","johto"];p.badges=[...regionBadges("kanto"),...regionBadges("johto")].map(b=>b.id);
  p.party=["Bronzong","Blaziken","Aggron","Salamence","Dusknoir","Octillery"].map((species,j)=>({...base,species,id:p.name+"-team-"+j,level:54+j,moveIds:["psychic"],ivs:{hp:31,atk:31,def:31,spa:31,spd:31,spe:31}}));
  p.party.push(...Array.from({length:656},(_,j)=>({...base,species:"Oddish",id:p.name+"-boxed-"+j,level:5,moveIds:["absorb"]})));
  p.teamIds=p.party.slice(0,6).map(m=>m.id);p.balls=192;p.ultra=966;p.master=10;p.christmasGift2026={claimedAt:Date.now()};
  p.encounter={...base,id:p.name+"-wild",species:"Oddish",level:5,shiny:false,moveIds:["absorb","sweetscent"],area:"johto-ilex-forest",method:"land",expeditionBonusPending:true};
  p.expeditionLocation="johto-ilex-forest";
  p.huntRewardBank={id:"saved-five",amounts:{money:240,research:25,balls:2,great:1},trainerXP:{battle:25},items:{},pokemonCandies:{},fossils:[],location:{areaId:"johto-ilex-forest",method:"land"}};
 }});
 const me=await f.ok('me?dex=local-v1',undefined,0);
 if(me.seasonView?.announcement)await f.ok("frontier/seasons/seen",{key:me.seasonView.announcement.key},0);
 const summary={...newHuntSession(me.trainerId,"Ilex Forest"),finished:true,stopping:true,
  location:{areaId:"johto-ilex-forest",method:"land"},current:{key:"fifth",settled:true},
  records:Array.from({length:5},(_,i)=>({key:"old-"+i,outcome:"win",caught:null}))};
 await page.emulateMedia({reducedMotion:"reduce",colorScheme:"dark"});
 await page.clock.setFixedTime(new Date("2026-12-20T15:00:00Z"));
 await page.addInitScript(({token,id,summary})=>{
  Object.assign(localStorage,{"rivals.token":token,"rivals.token.server":"","rivals.whats-changed.v1":"999.9.9","rivals.huntMode":"off","rivals.huntIntroSeen":"1","rivals.game-preferences.v1":JSON.stringify({battleSpeed:3,textSpeed:"instant",muteByDefault:true}),"rivals.tipsSeen.v1":"[\"pokemon\",\"battle\",\"quests\",\"research\",\"friends\",\"journal\"]"});
  localStorage.setItem("rivals.welcome.v1:"+id,"1");localStorage.setItem("rivals.huntSession.v1:"+id,JSON.stringify(summary));
 },{token:f.tokens[0],id:me.trainerId,summary});
 await page.addLocatorHandler(page.getByRole("button",{name:"Got it",exact:true}).first(),b=>b.click());

 let claims=0, com=0;
 await page.route("**/api/**",async route=>{
  let req=route.request(),u=new URL(req.url()),path=u.pathname.slice(5);
  if(path==="hunt/finish")claims++;
  if(path==="move")com++;
  const result=await f.call(path+u.search,req.method()==="GET"?undefined:req.postDataJSON(),0);
  if(stale&&claims===0&&path==="me"){return route.fulfill({json:{...result.data,encounter:null}});}
  if(stale&&claims===0&&path==="battle"){return route.fulfill({body:"null",contentType:"application/json"});}
  return route.fulfill(result.status===204?{status:204}:{status:result.status,json:result.data});
 });
 await page.goto("/");
 return {f,me,claims:()=>claims,com:()=>com};
}
for(const stale of [false,true])test(stale?"payout conflict recovers an unseen active encounter without losing the bank":"reload with a finished Hunt and saved Oddish restores battle instead of blocking it",async({page},info)=>{
 const s=await setup(page,{stale});
 const summary=page.getByRole("dialog",{name:"Hunt summary"});
 if(process.env.BASELINE==="1"){
  await expect(summary).toBeVisible({timeout:15000});await summary.getByRole("button",{name:"Collect & continue"}).click();
  await expect(summary.getByRole("alert")).toContainText("Finish your current encounter first");
  await page.screenshot({path:info.outputPath("deadlock.png"),scale:"css"});return;
 }
 if(stale){
  await expect(summary).toBeVisible({timeout:15000});
  await summary.getByRole("button",{name:"Collect & continue"}).click();
 }
 await expect(summary).toHaveCount(0,{timeout:15000});
 const move=page.locator(".move-grid").getByRole("button",{name:/Psychic/});
 await expect(move).toBeEnabled({timeout:15000});
 await page.screenshot({path:info.outputPath("restored-encounter.png"),scale:"css"});
 await move.click();await expect.poll(async()=> (await s.f.ok("me",undefined,0)).encounter).toBeNull();
 await expect(summary).toBeVisible({timeout:15000});
 await expect(summary).toContainText("6");
 await page.screenshot({path:info.outputPath("collectable-summary.png"),scale:"css"});
 const before=await s.f.ok("me",undefined,0);assertBank(before);
 await summary.getByRole("button",{name:"Collect & continue"}).click();
 await expect(summary).toHaveCount(0,{timeout:15000});
 const after=await s.f.ok("me",undefined,0);expect(after.huntRewardBank).toBeFalsy();expect(after.research-before.research).toBe(before.huntRewardBank.amounts.research);expect(s.com()).toBe(1);
 expect(s.claims()).toBe(stale?2:1);
});
function assertBank(p){expect(p.huntRewardBank.amounts.research).toBeGreaterThanOrEqual(25);expect(p.huntRewardBank.amounts.money).toBeGreaterThanOrEqual(240);}
