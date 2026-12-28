import {test,expect} from "@playwright/test";
import {setup} from "../server/test-support/hoenn-journey.js";
import {GUEST_KEY} from "../src/guest.js";
import {trainersAt} from "../shared/trainers.js";

test("Route victory summary starts the next trainer and stops when every local trainer is defeated",async({page},info)=>{
 const {store,client}=setup(),save=JSON.parse(store.getItem(GUEST_KEY)),p=save.player;
 Object.assign(p,{currentRegion:"kanto",regionsOpen:["johto","hoenn","sinnoh"],badges:["boulder"],teamIds:p.teamIds.slice(0,3),pokedex:{seen:[],caught:Array.from({length:80},(_,i)=>"qa-"+i)}});
 store.setItem(GUEST_KEY,JSON.stringify(save));
 const [first,second,...rest]=trainersAt("route-3");
 for(const t of rest)p.trainerBattles.trainers[t.id]={wins:1,lastWin:Date.now()};
 store.setItem(GUEST_KEY,JSON.stringify(save));
 let snapshot=client.api("trainer/battle",{id:first.id}).battle;
 const read=()=>JSON.parse(store.getItem(GUEST_KEY));
 // Test-only opponents start at 1 HP; actual simulator moves, rewards, run
 // progression and carried-over condition are still executed normally.
 const weaken=()=>{const s=read();for(const mon of s.battle.state.sides[1].pokemon)mon.hp=1;store.setItem(GUEST_KEY,JSON.stringify(s));};
 weaken();
 const requests=[];
 let failedOnce=false;
 await page.emulateMedia({colorScheme:"dark",reducedMotion:"reduce"});
 await page.addInitScript(()=>{
  localStorage.setItem("rivals.game-preferences.v1",JSON.stringify({battleSpeed:2,textSpeed:"instant",singleResultCard:true}));
  localStorage.setItem("rivals.palette","rivals");localStorage.setItem("rivals.appearance","dark");
  localStorage.setItem("rivals.token","gym-test");localStorage.setItem("rivals.token.server","");
  localStorage.setItem("rivals.whats-changed.v1","999.9.9");
  localStorage.setItem("rivals.tipsSeen.v1",JSON.stringify(["pokemon","journal","quests","research","friends","gym","trainers"]));
 });
 await page.route("**/api/**",async route=>{
  const path=new URL(route.request().url()).pathname.slice(5);
  if(path==="me")return route.fulfill({json:client.api("me")});
  if(path==="battle")return route.fulfill({json:snapshot});
  if(path==="move"||path==="trainer/battle"){
   const body=route.request().postDataJSON()||{};
   if(path==="trainer/battle"){
    requests.push(body.id);
    if(body.id===second.id&&!failedOnce){failedOnce=true;return route.fulfill({status:503,json:{error:"Temporary test failure"}});}
   }
   const d=client.api(path,body);snapshot=d.battle;
   if(path==="trainer/battle")weaken();
   return route.fulfill({json:d});
  }
  return route.fulfill({json:({rooms:[],friends:{friends:[],incoming:[],outgoing:[]},alerts:{requests:[],challenges:[]}})[path]??[]});
 });
 await page.goto("/");
 await expect(page.locator(".opening-animation")).toHaveCount(0,{timeout:15000});
 const seasonal=page.locator(".world-event-announcement").getByRole("button",{name:"Got it"});
 if(await seasonal.isVisible())await seasonal.click();
 await page.getByRole("navigation",{name:"Main navigation"}).getByRole("button",{name:/^Battles/}).click();
 const psychic=page.locator(".move-grid").getByRole("button",{name:/Psychic/});
 async function win(){
  for(let i=0;i<8&&!snapshot.ended;i++){
   await expect(psychic).toBeEnabled({timeout:25000});
   const turn=snapshot.turn;await psychic.click();
   await expect.poll(()=>snapshot.ended||snapshot.turn>turn,{timeout:6000}).toBe(true);
  }
  expect(snapshot.winner).toBe(p.name);
  await expect(page.getByRole("heading",{name:"Battle rewards"})).toBeVisible({timeout:25000});
 }
 await win();
 const next=page.getByRole("button",{name:/^Next Trainer:/});
 await expect(next).toBeVisible();
 await expect(next).toBeEnabled();
 const rect=await next.boundingBox(), hero=await page.locator(".rewards-hero").boundingBox();
 expect(rect.y).toBeGreaterThanOrEqual(hero.y+hero.height-1);
 await page.screenshot({path:info.outputPath("Route-next-trainer.png"),scale:"css",animations:"disabled"});
 const step1=read().player;expect(step1.trainerBattles.trainers[first.id].wins).toBe(1);
 await next.click();
 await expect.poll(()=>requests.length).toBe(1);
 await expect(next).toBeEnabled({timeout:10000});
 expect(read().player.trainerBattles.trainers[first.id].wins).toBe(1);
 await next.click();
 await expect.poll(()=>snapshot.trainer.id).toBe(second.id);
 await expect(psychic).toBeEnabled({timeout:25000});
 expect(requests).toEqual([second.id,second.id]);
 expect(read().player.tickets).toBe(step1.tickets);
 await win();
 await expect(page.locator(".gym-next-trainer")).toHaveCount(0);
 await expect(page.getByRole("button",{name:"Return to Expeditions",exact:true})).toBeVisible();
 await page.screenshot({path:info.outputPath("Route-all-trainers-defeated.png"),scale:"css",animations:"disabled"});
 expect(requests).toEqual([second.id,second.id]);
 expect(read().player.trainerBattles.trainers[second.id].wins).toBe(1);
});
