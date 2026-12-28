import {test,expect} from "@playwright/test";
import {setup} from "../server/test-support/hoenn-journey.js";
import {GUEST_KEY} from "../src/guest.js";
import { hallRanks, settleFrontierResult, leaveFrontier } from "../shared/frontier-facilities.js";
import {frontierGoals} from "../shared/frontier-goals.js";
const now=Date.UTC(2026,11,20,15);
const qa=process.env.RIVALS_HALL_QA;
function seed(scenario){
 const {store}=setup(),d=JSON.parse(store.getItem(GUEST_KEY)),p=d.player;
 Object.assign(p,{currentRegion:"kanto",regionsOpen:["johto"],regionChampions:["kanto"],simRegionLock:true,teamIds:p.party.slice(0,3).map(c=>c.id),tower:{bp:22,best:14,symbols:{},run:null,hall:{best:20,symbols:{},run:null}}});
 p.trainerBattles.rival.done=["champion"];
 p.party.forEach(c=>c.heldItem=null);
 const h=p.tower.hall;
 const run=(ranks,wins=0)=>({id:"qa-hall",seed:123,wins,startedAt:now,team:[{id:p.teamIds[1]}],phase:"ready",ranks:{...hallRanks(),...ranks},faced:[],cur:null});
 function battle(type,rank,lose=false){
   h.run=run({[type]:rank},rank);
   h.run.phase="battle";h.run.cur={type,mon:{set:1}};
   const e={kind:"tower",facility:"hall",battle:{ended:true,p2:{pokemon:[{fainted:!lose}]}}};
   expect(settleFrontierResult(p,e,now)).toBe(true);
 }
 if(scenario!=="fresh"){
   battle("Fire",9);expect(h.bestTypeRanks.Fire).toBe(10);leaveFrontier(p,"hall",now);
   battle("Water",9);expect(h.bestTypeRanks.Water).toBe(10);leaveFrontier(p,"hall",now);
   // Duplicate type does not increase the distinct lifetime total.
   battle("Fire",0);leaveFrontier(p,"hall",now);
   if(scenario==="lost")battle("Normal",0,true);
   if(scenario==="active")h.run=run({Fire:1,Grass:1},2);
   if(scenario==="legacy") {delete h.bestTypeRanks;h.run=run({Fire:10,Water:10},20);}
   if(scenario==="ranked")h.run={...run({Grass:10},10),season:{ranked:true}};
 }
 return d;
}
async function open(page,scenario){
 const d=seed(scenario);
 await page.clock.setFixedTime(new Date(now));
 await page.emulateMedia({colorScheme:"dark",reducedMotion:"reduce"});
 await page.setViewportSize({width:393,height:852});
 await page.route("**/api/**",r=>r.abort());
 await page.addInitScript(({d,key})=>{
 localStorage.setItem("rivals.mode","guest");
 if(!localStorage.getItem(key))localStorage.setItem(key,JSON.stringify(d));
 localStorage.setItem("rivals.whats-changed.v1","999.9.9");
 localStorage.setItem("rivals.tipsSeen.v1",JSON.stringify(["pokemon","research","journal","quests","friends","trainers","gym","idle","oak-lab"]));
 },{d,key:GUEST_KEY});
 await page.addLocatorHandler(page.getByRole("button",{name:"Got it",exact:true}),b=>b.click());
 await page.addLocatorHandler(page.locator(".region-unlock-backdrop"),async popup=>{await popup.getByRole("button",{name:"Later",exact:true}).click()});
 await page.goto("/");
 await expect(page.locator(".opening-animation")).toHaveCount(0);
 await page.getByRole("navigation",{name:"Main navigation"}).getByRole("button",{name:/^Battles/}).click();
 await page.getByRole("button",{name:"Explore the Frontier"}).click();
 return page.getByRole("region",{name:"Battle Hall",exact:true}).locator(".frontier-facility-stats > span").filter({hasText:"Types beaten"});
}
for(const [scenario,count] of [["retired",2],["lost",2],["active",3],["legacy",2],["fresh",0],["ranked",2]]){
 test(`Hall types beaten: ${scenario}`,async({page})=>{
    const stat=await open(page,scenario);
    if(process.env.RIVALS_BASELINE){console.log(scenario,await stat.innerText());return;}
    await expect(stat.locator("strong")).toHaveText(`${count}/17`);
    if(scenario!=="ranked")expect(frontierGoals(seed(scenario).player).find(g=>g.id==="hall-types-8").progress).toBe(count);
    if(scenario==="retired"){
       await stat.scrollIntoViewIfNeeded();
       if(qa)await page.screenshot({path:`${qa}/hall-lifetime.png`,scale:"css",animations:"disabled"});
       await page.reload();
       await expect(page.locator(".opening-animation")).toHaveCount(0);
       await page.getByRole("navigation",{name:"Main navigation"}).getByRole("button",{name:/^Battles/}).click();
       await page.getByRole("button",{name:"Explore the Frontier"}).click();
       await expect(stat.locator("strong")).toHaveText("2/17");
    }
   });
}
