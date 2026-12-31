import {test,expect} from "@playwright/test";
import {battleRoomFixture} from "../server/test-support/battle-room-fixture.js";
const qa=process.env.RIVALS_FRONTIER_RANKINGS_QA;
const photo=async(page,name)=>{await page.waitForTimeout(180);if(qa)await page.screenshot({path:qa+"/"+name+".png",scale:"css",animations:"disabled"});};
function seed(p,i){
 p.regionChampions=["kanto","johto","hoenn","sinnoh"];p.regionsOpen=["johto","hoenn","sinnoh"];
 p.trainerBattles={rival:{done:["champion","champion-johto","champion-hoenn","champion-sinnoh"]}};
 p.avatar=["red","leaf","brendan","red","red"][i];
 p.tower={bp:27,best:[28,42,57,14,300][i],symbols:{},run:null,
   doubles:{best:[19,14,35,19,300][i]},pyramid:{best:[18,20,23,13,30][i],run:null,symbols:{}},
   factory:{best:[21,14,14,7,300][i],doubles:{best:i===0?3:0}},
   castle:{best:0,doubles:{best:0}},arcade:{best:[4,1,16,0,300][i]},hall:{best:[2,10,4,20,300][i]}};
 if(i===2)p.tower.ordinaryBest=42; // tied with Rival even though the lifetime career best is larger
 p.tower.totalWins=[62,74,120,35,999][i];
 p.tower.pyramid.best=[30,30,23,13,30][i];
 p.tower.pyramid.ascensions=i===0?{"Bulbasaur|Charmander|Squirtle":0}:i===1?{"Bulbasaur|Charmander|Squirtle":2}:{};
 p.tower.hall.bestTypeRanks=i===0?{Fire:8,Water:2}:i===1?{Water:10,Steel:4,Fire:2}:i===2?{Ice:8}:{};
}
async function enter(page,f,index=0,{failFirst=false}={}){
 const profile=await f.ok("me",undefined,index);let failed=false;
 await page.clock.setFixedTime(new Date("2026-12-12T16:00:00Z"));await page.emulateMedia({colorScheme:"dark",reducedMotion:"reduce"});
 await page.route("**/api/**",async route=>{
   const req=route.request(),url=new URL(req.url());
   if(failFirst&&!failed&&url.pathname==="/api/frontier/friend-rankings"){failed=true;return route.fulfill({status:503,json:{error:"Temporary ranking test outage"}});}
   const r=await f.call(url.pathname.slice(5)+url.search,req.method()==="GET"?undefined:req.postDataJSON(),undefined,req.headers().authorization?.replace(/^Bearer /,""));
   if(r.data?.seasonView)r.data.seasonView.announcement=null;
   if(url.pathname==="/api/frontier/seasons/status"&&r.data)r.data.announcement=null;
   return route.fulfill(r.status===204?{status:204}:{status:r.status,json:r.data});
 });
 await page.addInitScript(({token,id})=>{
   Object.assign(localStorage,{"rivals.token":token,"rivals.token.server":"","rivals.palette":"rivals","rivals.appearance":"dark","rivals.whats-changed.v1":"999.9.9","rivals.refreshed-motion.v1":"0","rivals.game-preferences.v1":JSON.stringify({battleSpeed:3,textSpeed:"instant",muteByDefault:true,visualStyle:"gen3"}),"rivals.tipsSeen.v1":JSON.stringify(["pokemon","research","journal","quests","friends","battle","battle-shortcut","oak-lab","trainers","idle"])});
   localStorage.setItem("rivals.welcome.v1:"+id,"1");
 },{token:f.tokens[index],id:profile.trainerId||profile.name});
 await page.addLocatorHandler(page.getByRole("button",{name:"Got it",exact:true}),b=>b.click());
 await page.addLocatorHandler(page.getByRole("dialog",{name:"Delibird Special Delivery"}).getByRole("button",{name:"Later",exact:true}),b=>b.click());
 await page.addLocatorHandler(page.getByRole("dialog").filter({has:page.getByRole("heading",{name:/Champion of Hoenn|Champion of Sinnoh|Grand Champion|Season/})}).getByRole("button",{name:"Continue",exact:true}),b=>b.click(),{noWaitAfter:true});
 await page.goto("/",{waitUntil:"domcontentloaded"});
 await page.getByRole("navigation",{name:"Main navigation"}).getByRole("button",{name:/^Battles/}).click();
 await page.getByRole("button",{name:"Explore the Frontier"}).click();
 const tile=page.getByRole("button",{name:/Friend Rankings All-time Frontier records/});
 await expect(tile).toBeVisible();
 return {tile};
}
const region=page=>page.getByRole("region",{name:"Frontier Friend Rankings",exact:true});
const ranks=page=>region(page).getByRole("list",{name:"Ranked trainers",exact:true});
const scoreList=page=>ranks(page).locator(".friend-frontier-rank-score strong").allTextContents();

test("Expanded actual rankings show all friends across boards, ties, no-record, distinct modes",async({page})=>{
 const cleanup=[];try{
 const f=await battleRoomFixture(fn=>cleanup.push(fn),{seedPlayer:seed});
 await page.setViewportSize({width:393,height:852});
 const {tile}=await enter(page,f);await tile.click();const screen=region(page);
 const scores=(title)=>screen.getByRole("list",{name:title+" ranked trainers"}).locator(".friend-frontier-rank-score strong").allTextContents();
 await expect.poll(()=>scoreList(page)).toEqual(["42","42","28","14"]);
 await expect.poll(()=>scores("Career wins")).toEqual(["74","62","≥42","35"]);
 await expect(screen.getByRole("list",{name:"Career wins ranked trainers"})).not.toContainText("LobbyStranger");
 await photo(page,"expanded-tower");
 await screen.getByRole("button",{name:"Doubles"}).click();
 await expect.poll(()=>scoreList(page)).toEqual(["35","19","19","14"]);
 await expect.poll(()=>scores("Career wins")).toEqual(["≥35","≥19","≥19","≥14"]);
 const facility=screen.getByRole("combobox",{name:"Facility"});
 await facility.selectOption("pyramid");
 await expect.poll(()=>scoreList(page)).toEqual(["30","30","23","13"]);
 await expect.poll(()=>scores("Highest Ascension cleared")).toEqual(["A2","A0","—","—"]);
 const asc=screen.getByRole("list",{name:"Highest Ascension cleared ranked trainers"});
 await expect(asc.locator(".friend-frontier-rank-position")).toHaveText(["1","2","—","—"]);
 await expect(asc).toContainText("Not cleared");
 await photo(page,"expanded-pyramid");
 await page.setViewportSize({width:320,height:852});
 expect(await screen.evaluate(el=>el.scrollWidth<=el.clientWidth+1)).toBe(true);
 await photo(page,"expanded-pyramid-narrow");
 await page.setViewportSize({width:393,height:852});
 await facility.selectOption("hall");
 await expect.poll(()=>scores("Highest type rank")).toEqual(["10","8","8","0"]);
 await expect.poll(()=>scores("Types defeated")).toEqual(["3","2","1","0"]);
 if(qa){
   const typeRank=screen.getByRole("region",{name:"Battle Hall highest type rank rankings",exact:true});
   await typeRank.evaluate(el=>{
     for(let scroll=el.parentElement;scroll;scroll=scroll.parentElement){
       if(scroll.scrollHeight>scroll.clientHeight+2&&/(auto|scroll)/.test(getComputedStyle(scroll).overflowY)){
         scroll.scrollTop+=el.getBoundingClientRect().top-scroll.getBoundingClientRect().top-18;return;
       }
     }
     window.scrollBy(0,el.getBoundingClientRect().top-18);
   });
   await photo(page,"expanded-hall-ranks");
   await screen.getByRole("region",{name:"Battle Hall types defeated rankings",exact:true}).screenshot({path:qa+"/expanded-hall-types-defeated.png",scale:"css",animations:"disabled"});
 }
 await facility.selectOption("castle");
 await expect(screen.getByText("No verified career wins.")).toBeVisible();
 await expect.poll(()=>scores("Career wins")).toEqual(["0","0","0","0"]);
 }finally{for(const fn of cleanup.reverse())await fn();}
});
