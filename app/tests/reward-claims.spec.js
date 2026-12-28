import {test,expect} from "@playwright/test";
import {battleRoomFixture} from "../server/test-support/battle-room-fixture.js";
import {setup} from "../server/test-support/hoenn-journey.js";
import {GUEST_KEY} from "../src/guest.js";
import {ensureResearch} from "../shared/research-quests.js";
import {trainerThreshold} from "../shared/trainer-progress.js";

function seed(p) {
  p.currentRegion="kanto";p.regionsOpen=[];p.regionChampions=[];
  if(p.trainerBattles?.rival)p.trainerBattles.rival.done=[];
  p.christmasGift2026={claimedAt:Date.now()};p.trainer??={sources:{},monLevels:{},areas:[]};p.trainer.xp=trainerThreshold(50);
  p.quests={};const q=ensureResearch(p);
  q.daily.picks=["catch","defeat","explore","water"];
  q.weekly.picks=["explore"];q.weekly.stats.areas=Array.from({length:100},(_,i)=>"area-"+i);
  Object.assign(q.daily.stats,{catches:100,defeats:100,areas:Array.from({length:20},(_,i)=>"area-"+i),byType:{Water:100}});
  q.totals.catches=100;q.totals.defeats=100;
  p.speciesLog={Pidgey:{caught:12}};
}
for (const mode of ["guest","network","legacy-network"]) test(`Claim All in Journal and Goals uses ${mode==="legacy-network"?"backward-compatible":mode} flow`,async({page},info)=>{
  const clean=[],requests=[];
  page.setDefaultTimeout(7000);
  try{
    let read, initial, token;
    const guest=mode==="guest";
    if(guest){
      const {store}=setup(),save=JSON.parse(store.getItem(GUEST_KEY));seed(save.player);initial=save.player;
      await page.route("**/api/**",r=>r.abort());
      await page.addInitScript(({save,key})=>{localStorage.setItem("rivals.mode","guest");localStorage.setItem(key,JSON.stringify(save));},{save,key:GUEST_KEY});
      read=()=>page.evaluate(key=>JSON.parse(localStorage.getItem(key)).player,GUEST_KEY);
    }else{
      const fixture=await battleRoomFixture(fn=>clean.push(fn),{seedPlayer:seed});
      token=fixture.tokens[0];initial=await fixture.ok("me",undefined,0);
      read=()=>fixture.ok("me",undefined,0);
      await page.route("**/api/**",async route=>{
        const req=route.request(),url=new URL(req.url());
        const path=url.pathname.slice(5);
        const res=await fixture.call(path+url.search,req.method()==="GET"?undefined:req.postDataJSON(),undefined,req.headers().authorization?.replace(/^Bearer /,""));
        if(res.data?.seasonView)res.data.seasonView.announcement=null;
        if(url.pathname==="/api/frontier/seasons/status"&&res.data)res.data.announcement=null;
        if(mode==="legacy-network"&&res.data){delete (res.data.player||res.data).rewardClaimsVersion;}
        if(/^(quests\/(claim|claim-all)|species-research\/claim|area-mastery\/claim)$/.test(path))requests.push({path,status:res.status,dex:url.searchParams.get("dex")});
        return route.fulfill(res.status===204?{status:204}:{status:res.status,json:res.data});
      });
      await page.addInitScript(token=>{localStorage.setItem("rivals.token",token);localStorage.setItem("rivals.token.server","");},token);
    }
    await page.addInitScript(id=>{
      Object.assign(localStorage,{"rivals.whats-changed.v1":"999.9.9","rivals.refreshed-motion.v1":"1","rivals.palette":"rivals","rivals.tipsSeen.v1":JSON.stringify(["pokemon","research","journal","quests","oak-lab","expeditions"]),"rivals.homeLayout.v1":JSON.stringify({order:["journal","goals"],hidden:[],added:[],sizes:{goals:"full",journal:"full"}})});
      localStorage.setItem(`rivals.welcome.v1:${id}`,"1");
    },initial.trainerId);
    await page.emulateMedia({colorScheme:"dark",reducedMotion:"reduce"});
    await page.addLocatorHandler(page.getByRole("dialog",{name:"Season countdown"}),async d=>await d.getByRole("button",{name:"Continue"}).click());
    await page.addLocatorHandler(page.getByRole("button",{name:"Got it",exact:true}),b=>b.click());
    await page.addLocatorHandler(page.getByRole("dialog",{name:"Delibird Special Delivery"}),async d=>await d.getByRole("button",{name:"Later",exact:true}).click());
    await page.goto("/",{waitUntil:"domcontentloaded"});
    console.log(mode,"page loaded");
    await expect(page.locator(".opening-animation")).toHaveCount(0);
    const gift=page.getByRole("button",{name:/Maybe later|Not now|Close gift/i});if(await gift.count()&&await gift.first().isVisible())await gift.first().click();
    await page.getByRole("button",{name:"Open the Journal",exact:true}).click();
    console.log(mode,"Journal opened");
    const all=page.getByRole("button",{name:/Claim All/});
    await expect(all).toBeEnabled();
    const start=Date.now();await all.click();
    await expect(page.getByRole("button",{name:"Close rewards"})).toBeVisible();
    console.log(`${mode} Journal click→reward dialog ${Date.now()-start}ms`);
    await expect.poll(async()=>(await read()).quests.daily.claimed.length).toBe(4);
    expect((await read()).quests.weekly.claimed).toEqual(["explore"]);
    if(!guest) {
      expect(requests.length).toBe(mode==="legacy-network"?5:1);
      expect(requests.every(v=>v.status===200&&v.dex==="local-v1")).toBe(true);
    }
    await page.screenshot({path:info.outputPath("journal-rewards.png")});
    await page.getByRole("button",{name:"Close rewards"}).click();
    await page.getByRole("navigation",{name:"Main navigation"}).getByRole("button",{name:/^Home/}).click();
    await page.getByRole("button",{name:"Open goals",exact:true}).click();
    const before=requests.length;
    await all.click();
    await expect(page.getByRole("button",{name:"Close rewards"})).toBeVisible();
    expect((await read()).speciesResearch.Pidgey).toBe(1);
    if(!guest) expect(requests.length-before).toBeGreaterThanOrEqual(1);
    if(mode==="network")expect(requests.length-before).toBe(1);
    await page.screenshot({path:info.outputPath("goal-rewards.png")});
    await page.getByRole("button",{name:"Close rewards"}).click();
    await expect(all).toHaveCount(0);
  }catch(e){await page.screenshot({path:info.outputPath("failure.png")}).catch(()=>{});console.log((await page.locator("body").innerText().catch(()=>"")).slice(0,1500));throw e;}finally{await page.unrouteAll({behavior:"ignoreErrors"}).catch(()=>{});await page.close().catch(()=>{});for(const stop of clean.reverse())await stop();}
});
