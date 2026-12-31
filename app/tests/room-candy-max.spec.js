import {test,expect} from "@playwright/test";
import {setup} from "../server/test-support/hoenn-journey.js";
import {GUEST_KEY} from "../src/guest.js";
import {battleRoomFixture} from "../server/test-support/battle-room-fixture.js";
const out=process.env.ROOM_CANDY_QA;
for (const width of [320,393,852]) test("Room labels centered at "+width,async({page,baseURL})=>{
 const cleanup=[];try{
 const f=await battleRoomFixture(fn=>cleanup.push(fn));
 await page.setViewportSize({width,height:width===852?393:852});
 const p=await f.ok("me",undefined,0);
 await page.clock.setFixedTime(new Date("2026-12-12T16:00:00Z"));
 await page.emulateMedia({colorScheme:"dark",reducedMotion:"reduce"});
 await page.route("**/api/**",async route=>{
  const r=route.request(),u=new URL(r.url());
  const result=await f.call(u.pathname.replace("/api/","")+u.search,r.method()==="GET"?undefined:r.postDataJSON(),undefined,r.headers().authorization?.replace(/^Bearer /,""));
  await route.fulfill(result.status===204?{status:204}:{status:result.status,json:result.data});
 });
 await page.addInitScript(({token,id})=>{
  localStorage.setItem("rivals.token",token);localStorage.setItem("rivals.token.server","");
  localStorage.setItem("rivals.whats-changed.v1","999.9.9");localStorage.setItem("rivals.appearance","dark");
  localStorage.setItem("rivals.refreshed-motion.v1","0");localStorage.setItem("rivals.welcome.v1:"+id,"1");
  localStorage.setItem("rivals.tipsSeen.v1",JSON.stringify(["pokemon","research","journal","quests","friends"]));
 },{token:f.tokens[0],id:p.trainerId||p.name});
 await page.addLocatorHandler(page.getByRole("button",{name:"Got it",exact:true}),b=>b.click());
 await page.addLocatorHandler(page.locator(".region-unlock-backdrop"),popup=>popup.getByRole("button",{name:"Later",exact:true}).click());
 await page.addLocatorHandler(page.getByRole("dialog",{name:"Delibird Special Delivery"}).getByRole("button",{name:"Later",exact:true}),b=>b.click());
 await page.addLocatorHandler(page.getByRole("dialog",{name:/Season countdown|Season welcome|Season ending/}).getByRole("button",{name:"Continue",exact:true}),b=>b.click());
 await page.goto("/");
 await page.getByRole("navigation",{name:"Main navigation"}).getByRole("button",{name:/^Battles/}).click();
 const card=page.getByRole("region",{name:"Battle Rooms"});
 const group=card.getByRole("group",{name:"Room format"});
 await expect(group.getByRole("button")).toHaveCount(4);
 for(const b of await group.getByRole("button").all()){
  const box=await b.boundingBox();
  for(const el of [b.locator("span"),b.locator("small")]){
   const r=await el.boundingBox();expect(Math.abs(box.x+box.width/2-r.x-r.width/2)).toBeLessThan(2);
  }
 }
 if(out)await card.screenshot({path:out+"/Rooms-"+width+".png",animations:"disabled",scale:"css"});
 } finally {for(const fn of cleanup.reverse())await fn();}
});
for(const {width,stock,hp,qty,gain} of [{width:393,stock:638,hp:0,qty:63,gain:252},{width:320,stock:2,hp:0,qty:2,gain:8},{width:852,stock:4,hp:249,qty:1,gain:3}]) test("Candy maximum "+width,async({page})=>{
 const {store}=setup(),data=JSON.parse(store.getItem(GUEST_KEY)),p=data.player;
 Object.assign(p,{currentRegion:"kanto",regionsOpen:[],regionChampions:[],badges:[],teamIds:["qa-0"],pokemonCandies:{Tentacool:stock}});
 p.trainerBattles.rival.done=[];
 const stats={hp,atk:0,def:0,spa:0,spd:0,spe:0};
 Object.assign(p.party[0],{species:"Tentacruel",nickname:"Tentacruel",evs:stats,trainedEvs:stats,level:50,xp:0,shiny:false});
 await page.setViewportSize({width,height:width===852?393:852});
 await page.clock.setFixedTime(new Date("2026-12-10T18:00:00Z"));
 await page.emulateMedia({colorScheme:"dark",reducedMotion:"reduce"});
 await page.route("**/api/**",r=>r.abort());
 await page.addInitScript(({data,key})=>{
 localStorage.setItem("rivals.mode","guest");localStorage.setItem(key,JSON.stringify(data));localStorage.setItem("rivals.menuPreview.v1","1");localStorage.setItem("rivals.whats-changed.v1","999.9.9");localStorage.setItem("rivals.appearance","dark");
 localStorage.setItem("rivals.tipsSeen.v1",JSON.stringify(["pokemon","journal","research","quests","friends","bag","items"]));
 },{data,key:GUEST_KEY});
 await page.goto("/");await expect(page.locator(".opening-animation")).toHaveCount(0);
 await page.locator(".home-party-sprites button").first().click();
 await page.getByRole("button",{name:/Candies/}).click();
 const panel=page.getByRole("region",{name:"Candy EV training"});
 const max=panel.getByRole("button",{name:"Max",exact:true});
 if(qty>1){await expect(max).toBeEnabled();if(out && width===393)await page.screenshot({path:out+"/Candies-before-Max.png",animations:"disabled",scale:"css"});await max.click();}
 await expect(max).toBeDisabled();
 const use=panel.getByRole("button",{name:`Use ${qty} ${qty===1?"candy":"candies"} · +${gain} EVs`});
 await expect(use).toBeEnabled();
 const read=()=>page.evaluate(key=>JSON.parse(localStorage.getItem(key)).player,GUEST_KEY);
 expect((await read()).pokemonCandies.Tentacool).toBe(stock);
 const stepper=panel.getByRole("group",{name:"Candy quantity"});
 expect(await stepper.evaluate(el=>el.scrollWidth<=el.clientWidth+1)).toBe(true);
 if(out)await page.screenshot({path:out+"/Candies-"+width+".png",animations:"disabled",scale:"css"});
 await use.click();
 await expect(panel.locator(".candy-balance")).toContainText(String(stock-qty));
 expect((await read()).party[0].trainedEvs.hp).toBe(hp+gain);
 expect((await read()).pokemonCandies.Tentacool||0).toBe(stock-qty);
 await expect(max).toBeDisabled();
});
