import {test,expect} from "@playwright/test";
import {setup} from "../server/test-support/hoenn-journey.js";
import {GUEST_KEY} from "../src/guest.js";
const photo=async(page,key)=>{if(process.env.BATTLE_FILL_QA)await page.screenshot({path:process.env.BATTLE_FILL_QA+"/"+key+".png",scale:"css",animations:"disabled"});};
async function enter(page,kind="tower"){
 const {store,client}=setup(),d=JSON.parse(store.getItem(GUEST_KEY)),p=d.player;
 Object.assign(p,{currentRegion:"kanto",regionsOpen:["johto"],regionChampions:["kanto"],teamIds:p.party.slice(0,kind==="doubles"?4:3).map(c=>c.id),tower:{bp:19,best:29,symbols:{},run:null}});
 p.trainerBattles.rival.done=["champion"];p.party.forEach(c=>c.heldItem=null);p.party[0].moveIds=["psychic","thunderbolt","icebeam","flamethrower"];
 store.setItem(GUEST_KEY,JSON.stringify(d));if(kind==="wild")client.api("expedition",{region:"route-1",method:"land"});else client.api("tower/start",{ids:p.teamIds,format:kind==="doubles"?"doubles":"singles"});
 const live=store.getItem(GUEST_KEY);await page.clock.setFixedTime(new Date("2026-12-20T15:00:00Z"));await page.emulateMedia({colorScheme:"dark",reducedMotion:"reduce"});
 await page.route("**/api/**",r=>r.abort());await page.addInitScript(({live})=>{localStorage.setItem("rivals.mode","guest");localStorage.setItem("rivals.guest.v1",live);localStorage.setItem("rivals.whats-changed.v1","999.9.9");localStorage.setItem("rivals.refreshed-motion.v1","0");localStorage.setItem("rivals.game-preferences.v1",JSON.stringify({battleSpeed:3,textSpeed:"instant",muteByDefault:true}));localStorage.setItem("rivals.tipsSeen.v1",JSON.stringify(["pokemon","research","journal","quests","friends","trainers","gym","idle","oak-lab"]));},{live});
 await page.addLocatorHandler(page.getByRole("button",{name:"Got it",exact:true}),b=>b.click());await page.addLocatorHandler(page.locator(".region-unlock-backdrop"),async b=>{await b.getByRole("button",{name:"Later",exact:true}).click({timeout:1500}).catch(()=>{});},{noWaitAfter:true});await page.goto("/");await expect(page.locator(".opening-animation")).toHaveCount(0);
 if(!await page.locator(".battle-layout").isVisible())await page.getByRole("navigation",{name:"Main navigation"}).getByRole("button",{name:/^Battles/}).click();
 await expect(page.locator(".battle-move").first()).toBeEnabled({timeout:15000});
}
async function metrics(page){return page.evaluate(()=>{const el=document.querySelector(".battle-controls"),a=el.getBoundingClientRect(),n=document.querySelector(".bottom-nav"),b=n.getBoundingClientRect(),s=document.querySelector(".battle-stage").getBoundingClientRect(),h=document.querySelector("main > .section-heading").getBoundingClientRect(),main=document.querySelector("main"),c=getComputedStyle(el),nav=getComputedStyle(n);return {gap:b.top-a.bottom,controls:{top:a.top,bottom:a.bottom,height:a.height,width:a.width,margin:c.marginBottom,client:el.clientHeight,scroll:el.scrollHeight},nav:{top:b.top,height:b.height,bottom:b.bottom,padding:nav.padding},stage:{top:s.top,bottom:s.bottom},headerBottom:h.bottom,pageScroll:main.scrollHeight-main.clientHeight,overflow:getComputedStyle(main).overflow,viewport:[innerWidth,innerHeight]};});}
test("Actual Tower portrait control rail fills the space above tabs with safe insets; landscape remains unchanged",async({page})=>{
 test.setTimeout(90000);
 await page.setViewportSize({width:393,height:852});await enter(page);
 for(const [w,h,top,bottom] of [[393,852,59,34],[430,932,59,34],[320,568,20,0],[393,600,59,34],[393,852,0,0]]){
   await page.setViewportSize({width:w,height:h});await page.addStyleTag({content:`:root{--safe-top:${top}px!important;--safe-bottom:${bottom}px!important}`});await page.waitForTimeout(300);
   const m=await metrics(page);console.log(JSON.stringify(m));expect(m.controls.top).toBeGreaterThanOrEqual(m.stage.bottom);expect(m.gap).toBeGreaterThanOrEqual(4);expect(m.headerBottom).toBeLessThanOrEqual(m.stage.top+1);expect(m.pageScroll).toBeLessThanOrEqual(1);if(!process.env.FILL_BASELINE)expect(m.gap).toBeLessThanOrEqual(12);if(!process.env.FILL_BASELINE){
     const layout=await page.evaluate(()=>{const p=document.querySelector(".battle-controls"),b=p.getBoundingClientRect(),moves=[...p.querySelectorAll(".battle-move")],first=p.querySelector(".battle-tabs").getBoundingClientRect(),last=moves.at(-1).getBoundingClientRect();return {inset:first.left-b.left,top:first.top-b.top,bottom:b.bottom-last.bottom,moveWidth:moves[0].getBoundingClientRect().width,contentOverflows:moves.some(m=>m.scrollWidth>m.clientWidth+1||m.scrollHeight>m.clientHeight+1),scroll:p.scrollHeight-p.clientHeight};});console.log("layout",JSON.stringify(layout));expect(layout.inset).toBeLessThanOrEqual(12);expect(layout.top).toBeLessThanOrEqual(12);expect(layout.contentOverflows).toBe(false);if(h>=852){expect(layout.bottom).toBeGreaterThanOrEqual(4);expect(layout.bottom).toBeLessThanOrEqual(13);expect(layout.scroll).toBeLessThanOrEqual(1);}
   }await photo(page,`${process.env.FILL_BASELINE?"before":"after"}-${w}x${h}-safe${bottom}`);
  }
  await page.setViewportSize({width:393,height:852});await page.addStyleTag({content:":root{--safe-top:59px!important;--safe-bottom:34px!important}"});await page.locator(".battle-tabs").getByRole("button",{name:"Pokémon",exact:true}).click();
  const switchRows=page.locator(".battle-switch-list .switch-row");await expect(switchRows).toHaveCount(3);const m=await metrics(page);expect(m.gap).toBeGreaterThanOrEqual(4);await switchRows.last().scrollIntoViewIfNeeded();await expect(switchRows.last()).toBeInViewport();await photo(page,"switch-list-"+(process.env.FILL_BASELINE?"before":"after"));
  await page.locator(".battle-tabs").getByRole("button",{name:"Fight",exact:true}).click();
  await page.setViewportSize({width:852,height:393});await page.addStyleTag({content:":root{--safe-top:0px!important;--safe-bottom:21px!important;--sai-l:50px;--sai-r:0px}"});await page.waitForTimeout(300);const land=await metrics(page);console.log("landscape",JSON.stringify(land));expect(land.controls.margin).toBe("0px");expect(land.controls.bottom).toBeLessThanOrEqual(land.viewport[1]);expect(land.controls.height).toBeGreaterThan(200);await photo(page,"landscape-"+(process.env.FILL_BASELINE?"before":"after"));
});

for(const kind of ["wild","doubles"]) test(kind+" portrait controls retain safe separation and scrollable contents",async({page})=>{
 test.setTimeout(90000);await page.setViewportSize({width:393,height:852});await enter(page,kind);await page.addStyleTag({content:":root{--safe-top:59px!important;--safe-bottom:34px!important}"});
 for(const [w,h] of [[393,852],[393,600],[320,568]]){
   await page.setViewportSize({width:w,height:h});await page.waitForTimeout(250);const m=await metrics(page);
   expect(m.gap).toBeGreaterThanOrEqual(4);expect(m.gap).toBeLessThanOrEqual(12);expect(m.pageScroll).toBeLessThanOrEqual(1);expect(m.controls.top).toBeGreaterThanOrEqual(m.stage.bottom);if(w===393&&h===852)await photo(page,kind+"-fight");
   const panel=page.locator(".battle-controls");await panel.evaluate(el=>el.scrollTop=el.scrollHeight);expect(await panel.evaluate(el=>el.scrollTop+el.clientHeight>=el.scrollHeight-2)).toBe(true);
 }
});
