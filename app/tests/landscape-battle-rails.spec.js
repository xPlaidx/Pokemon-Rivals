import {test,expect} from "@playwright/test";
import {setup} from "../server/test-support/hoenn-journey.js";
import {createGuestClient,GUEST_KEY,SIMULATED_KEY} from "../src/guest.js";
const qa=process.env.RIVALS_LANDSCAPE_QA;
const snap=async(page,name)=>{if(qa)await page.screenshot({path:`${qa}/${name}.png`,animations:"disabled",scale:"css"});};
const nav=page=>page.getByRole("navigation",{name:"Main navigation"});
function seed(kind) {
 const {store,client:guest}=setup(),save=JSON.parse(store.getItem(GUEST_KEY)),p=save.player;
 const sim=kind.startsWith("friend")||kind==="triples"||kind==="quads";
 Object.assign(p,{currentRegion:"kanto",regionsOpen:["johto"],regionChampions:["kanto"],simulated:sim,simRegionLock:true,teamIds:p.party.slice(0,kind==="tower-double"?4:6).map(c=>c.id),balls:50,great:80,ultra:90,tower:{bp:57,best:29,symbols:{},run:null}});
 p.trainerBattles.rival.done=["champion"];
 p.party.forEach(c=>c.heldItem=null);

 p.party[0].moveIds=["psychic","thunderbolt","icebeam","flamethrower"];
 p.party[0].nickname="Skelly";
 if(kind==="tower-marowak"){p.party[0].species="Marowak";p.party[0].moveIds=["bonemerang","rage","doubleedge","bonerush"];p.party[0].learnedMoveIds=p.party[0].moveIds;}
 const key=sim?SIMULATED_KEY:GUEST_KEY;
 store.setItem(key,JSON.stringify(save));
 const client=sim?createGuestClient(store,{simulated:true}):guest;
 let result;
 if(kind==="tower"){
   p.tower.run={id:"qa-tower",seed:123,wins:1,team:p.teamIds.slice(0,3).map(id=>({id})),phase:"ready"};
   store.setItem(key,JSON.stringify(save));result=client.api("tower/next",{});
 } else if(kind.startsWith("tower")) result=client.api("tower/start",{ids:p.teamIds.slice(0,kind==="tower-double"?4:3),format:kind==="tower-double"?"doubles":"singles"});
 else if(kind==="wild") result=client.api("expedition",{region:"route-1",method:"land"});
 else if(kind==="trainer")result=client.api("trainer/battle",{id:"bug-catcher-greg"});
 else if(kind==="friend-single"||kind==="friend-double")result=client.api("simulated/friend",{rival:"maya",style:kind==="friend-single"?"singles":"doubles"});
 else if(kind==="triples")result=client.api("simulated/ffa",{rivals:["maya","ethan"]});
 else if(kind==="quads")result=client.api("simulated/quads",{partner:"test",rivals:["maya","ethan"]});
 else if(kind==="hall"){client.api("hall/start",{ids:[p.teamIds[1]]});result=client.api("hall/next",{type:"Fire"});}
 else if(kind==="factory"){client.api("factory/start",{format:"singles"});result=client.api("factory/pick",{indexes:[0,1,2]});}
 else if(kind==="castle"){client.api("castle/start",{ids:p.teamIds.slice(0,3),format:"singles"});result=client.api("castle/next",{lead:p.teamIds[0]});}
 else if(kind==="arcade"){const started=client.api("arcade/start",{ids:p.teamIds.slice(0,3),format:"singles"});client.api("arcade/stop",{tile:0,runId:started.player.tower.arcade.run.id,battle:1});result=client.api("arcade/next",{lead:p.teamIds[0]});}
 else if(kind==="tournament"){client.api("tournament/solo/start",{cup:"kanto",ids:p.teamIds.slice(0,3),format:"singles"});result=client.api("tournament/solo/next",{});}
 const live=JSON.parse(store.getItem(key));
 // Synthetic test only: weaken tower foes to keep the results regression focused.
 if(kind==="tower") for(const mon of live.battle.state.sides[1].pokemon)mon.hp=1;
 return {data:JSON.stringify(live),key,sim};
}
async function open(page,kind){
 await page.clock.setFixedTime(new Date("2026-12-20T15:00:00Z"));
 await page.emulateMedia({colorScheme:"dark",reducedMotion:"reduce"});
 await page.setViewportSize({width:852,height:393});
 const {data,key,sim}=seed(kind);
 await page.route("**/api/**",r=>r.abort());
 await page.addInitScript(({data,key,sim})=>{
  localStorage.setItem("rivals.mode",sim?"simulated":"guest");
  if(!localStorage.getItem(key))localStorage.setItem(key,data);
  localStorage.setItem("rivals.whats-changed.v1","999.9.9");
  localStorage.setItem("rivals.game-preferences.v1",JSON.stringify({battleSpeed:3,textSpeed:"instant",muteByDefault:true,catchShortcut:"ultra",battleShortcut:"great",singleResultCard:true}));
  localStorage.setItem("rivals.tipsSeen.v1",JSON.stringify(["pokemon","research","journal","quests","friends","trainers","gym","idle","oak-lab"]));
  Object.defineProperty(screen.orientation,"angle",{get:()=>90});
 },{data,key,sim});
 await page.addLocatorHandler(page.getByRole("button",{name:"Got it",exact:true}),b=>b.click());
 await page.addLocatorHandler(page.locator(".region-unlock-backdrop"),async popup=>{await popup.getByRole("button",{name:"Later",exact:true}).click()});
 await page.goto("/");
 await expect(page.locator(".opening-animation")).toHaveCount(0);
 if(!await page.locator(".battle-layout").isVisible())await nav(page).getByRole("button",{name:/^Battles/}).click();
 await expect(page.locator(".battle-layout")).toBeVisible({timeout:15000});
 await expect(page.locator(".battle-move").first()).toBeVisible({timeout:15000});
 await page.addStyleTag({content:":root{--sai-l:50px;--sai-r:0px}"});
 await expect(page.locator(".battle-move").first()).toBeEnabled({timeout:15000});
}
async function metrics(page){
 return page.locator(".battle-controls").evaluate(panel=>{
  const r=e=>e.getBoundingClientRect(), p=r(panel), buttons=[...panel.querySelectorAll(".battle-tabs button")], moves=[...panel.querySelectorAll(".battle-move")];
  const boundsInside=(a,b)=>a.left>=b.left-1&&a.right<=b.right+1&&a.top>=b.top-1&&a.bottom<=b.bottom+1;
  const moveText=m=>[...m.querySelectorAll(".battle-move-name,.battle-move-meta,.battle-move-figures")].every(x=>boundsInside(r(x),r(m)));
  return {shortcuts:document.querySelectorAll(".battle-heading-actions .landscape-quick-actions").length,rail:[p.width,p.height],tabs:buttons.map(e=>({text:e.innerText,top:r(e).top,left:r(e).left,right:r(e).right,bottom:r(e).bottom})),moves:moves.map(e=>({name:e.innerText.replace(/\n/g," "),height:r(e).height,within:boundsInside(r(e),p),textFits:moveText(e)})),scrollHeight:panel.scrollHeight,clientHeight:panel.clientHeight,overflow:panel.scrollWidth>panel.clientWidth+1};
 });
}
async function finishTower(page){
 const result=page.getByRole("region",{name:"Battle Tower result"});
 for(let i=0;i<12&&!await result.isVisible();i++){
  const moves=page.locator(".battle-move[aria-disabled=false]");
  const replacement=page.locator(".battle-switch-list button:not([disabled])").first();
  await expect.poll(async()=>await result.isVisible()||await moves.count()>0||await replacement.isVisible(),{timeout:15000}).toBe(true);
  if(await result.isVisible())break;
  if(await replacement.isVisible())await replacement.click();
  else {
    const preferred=page.getByRole("button",{name:new RegExp("^"+["Ice Beam","Flamethrower","Thunderbolt","Psychic"][i%4]+" PP")});
    if(await preferred.isVisible()&&await preferred.isEnabled())await preferred.click();else await moves.first().click();
  }
  await page.waitForTimeout(650);
 }
 await expect(result).toBeVisible({timeout:15000});
 return result;
}
test("tower singles shows full controls and nonoverlapping results",async({page})=>{
 await open(page,"tower");
 await snap(page,"Tower controls");
 const before=await metrics(page);console.log("Tower controls",JSON.stringify(before));
 if(!process.env.RIVALS_BASELINE){
  expect(before.shortcuts).toBe(0);
  expect(before.tabs).toHaveLength(3);
  expect(before.tabs.every(b=>Math.abs(b.top-before.tabs[0].top)<2)).toBe(true);
  expect(before.moves.every(m=>m.within&&m.textFits)).toBe(true);
 }
 const result=await finishTower(page);
 const panel=page.locator(".battle-controls");
 expect(await panel.evaluate(e=>e.scrollTop)).toBe(0);
 await snap(page,"Tower result top");
 const layout=()=>panel.evaluate(e=>{
  const result=e.querySelector(".battle-post-turn"),card=e.querySelector(".frontier-result"),breakdown=e.querySelector(".breakdown-card"),box=x=>x?.getBoundingClientRect();
  return {cardBottom:box(card)?.bottom,flowBottom:box(result)?.bottom,breakdownTop:box(breakdown)?.top,overlap:box(breakdown)?.top<box(card)?.bottom-1,railHeight:e.clientHeight,scrollHeight:e.scrollHeight};
 });
 console.log("Tower result",JSON.stringify(await layout()));
 if(process.env.RIVALS_BASELINE)return;
 for(const [width,height] of [[667,375],[852,393],[932,430]]){
  await page.setViewportSize({width,height});
  expect((await layout()).overlap).toBe(false);
  expect(await result.evaluate(el=>el.scrollWidth<=el.clientWidth+1)).toBe(true);
  await result.getByRole("button",{name:"Continue to next battle"}).scrollIntoViewIfNeeded();
  await expect(result.getByRole("button",{name:"Continue to next battle"})).toBeInViewport();
  const rest=await result.getByRole("button",{name:"Rest for now"}).boundingBox();
  const next=await result.getByRole("button",{name:"Continue to next battle"}).boundingBox();
  expect(next.x+next.width).toBeLessThanOrEqual(rest.x);
  expect(next.width).toBeGreaterThan(rest.width);
  expect(Math.abs(rest.y-next.y)).toBeLessThan(2);
 }
 await page.setViewportSize({width:393,height:852});
 const restPortrait=await result.getByRole("button",{name:"Rest for now"}).boundingBox();
 const nextPortrait=await result.getByRole("button",{name:"Continue to next battle"}).boundingBox();
 expect(nextPortrait.y+nextPortrait.height).toBeLessThanOrEqual(restPortrait.y);
 await expect(result.getByRole("button",{name:"Continue to next battle"})).toHaveClass(/primary/);
 await expect(result.getByRole("button",{name:"Rest for now"})).toHaveClass(/secondary/);
 await page.addStyleTag({content:":root{--sai-l:0px;--sai-r:0px}"});
 await result.getByRole("button",{name:"Rest for now"}).scrollIntoViewIfNeeded();
 await snap(page,"Tower result portrait");
 await page.addStyleTag({content:":root{--sai-l:50px;--sai-r:0px}"});
 await page.setViewportSize({width:852,height:393});await panel.evaluate(e=>e.scrollTop=0);await snap(page,"Tower result top");
 await result.getByRole("button",{name:"Continue to next battle"}).scrollIntoViewIfNeeded();
 await expect(result.getByRole("button",{name:"Continue to next battle"})).toBeInViewport();
 await snap(page,"Tower result actions");
 const breakdown=page.getByRole("button",{name:/Battle Breakdown/});
 await breakdown.scrollIntoViewIfNeeded();await breakdown.click();
 await expect(breakdown).toHaveAttribute("aria-expanded","true");
 expect((await layout()).overlap).toBe(false);
 await result.getByRole("button",{name:"Continue to next battle"}).click();
 await expect(page.locator(".battle-move").first()).toBeVisible({timeout:15000});
});
for(const kind of ["tower-marowak","tower-double","wild","trainer","friend-single","friend-double","triples","quads","factory","hall","castle","arcade","tournament"])test(`${kind} controls remain usable in landscape`,async({page})=>{
 await open(page,kind);
 for(const [width,height] of [[667,375],[852,393],[932,430]]){
  await page.setViewportSize({width,height});await page.waitForTimeout(100);
  const m=await metrics(page);
  expect(m.shortcuts).toBe(kind==="wild"?1:0);
  expect(m.overflow).toBe(false);
  const bounds=await page.locator(".battle-layout").evaluate(el=>{
   const field=el.querySelector(".cartridge-viewport")?.getBoundingClientRect(),rail=el.querySelector(".battle-controls")?.getBoundingClientRect();
   return {sideBySide:field.right<=rail.left+1,inside:field.left>=-1&&field.top>=-1&&field.bottom<=innerHeight+1&&rail.right<=innerWidth+1};
  });
  expect(bounds).toEqual({sideBySide:true,inside:true});
  expect(m.moves.every(x=>x.textFits)).toBe(true);
  if(kind==="tower-marowak"){const name=page.locator(".battle-move-name strong",{hasText:"Bonemerang"});expect(await name.evaluate(el=>el.scrollWidth<=el.clientWidth+1 && el.getBoundingClientRect().height<=parseFloat(getComputedStyle(el).lineHeight)+1)).toBe(true);}
  expect(m.tabs.every(b=>Math.abs(b.top-m.tabs[0].top)<2)).toBe(true);
  if(["tower-marowak","wild","trainer","friend-single","factory","hall","castle","arcade","tournament"].includes(kind))expect(m.moves.every(x=>x.within)).toBe(true);
  for(const move of await page.locator(".battle-move").all()) {await move.scrollIntoViewIfNeeded();await expect(move).toBeInViewport();}
  if(kind.includes("tower")||["factory","hall","castle","arcade","tournament"].includes(kind)){await expect(page.locator(".battle-tabs button",{hasText:"Bag"})).toHaveCount(0);}
 }
 await page.locator(".battle-controls").evaluate(e=>e.scrollTop=0);
 await page.setViewportSize({width:852,height:393});await snap(page,kind+" controls");
});
