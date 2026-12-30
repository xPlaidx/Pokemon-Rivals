import { expect,test } from "@playwright/test";
import { setup } from "../server/test-support/hoenn-journey.js";
import { GUEST_KEY } from "../src/guest.js";
for(const [kind,speed] of [["visitor",1],["visitor",3],["brain",3]]) {
 test(`${kind} introduction is readable at ${speed}x`,async({page},info)=>{
 const {store,client}=setup(),save=JSON.parse(store.getItem(GUEST_KEY)),p=save.player;
 Object.assign(p,{name:"Preview Trainer",currentRegion:"kanto",regionsOpen:["johto","hoenn","sinnoh"],regionChampions:["kanto"],teamIds:["qa-0","qa-1","qa-2"]});
 p.trainerBattles.rival.done=["champion"];
 p.christmasGift2026={claimedAt:Date.UTC(2026,11,25)};
 p.tower={bp:64,best:34,symbols:{},run:{id:"preview",seed:123,wins:kind==="brain"?34:30,team:p.teamIds.map(id=>({id})),phase:"ready"}};
 store.setItem(GUEST_KEY,JSON.stringify(save));
 let battle=null,moves=0;
 await page.emulateMedia({reducedMotion:"reduce",colorScheme:"dark"});
 await page.addInitScript(speed=>{
 localStorage.setItem("rivals.game-preferences.v1",JSON.stringify({battleSpeed:speed,textSpeed:"instant"}));localStorage.setItem("rivals.token","fixture");localStorage.setItem("rivals.token.server","");
 localStorage.setItem("rivals.whats-changed.v1","999.9.9");localStorage.setItem("rivals.tipsSeen.v1",JSON.stringify(["pokemon","journal","quests","research","friends","battle","battle-shortcut"]));
 },speed);
 await page.route("**/api/**",async route=>{
  const path=new URL(route.request().url()).pathname.slice(5);
  if(path==="tower/next"||path==="move"){
   const d=client.api(path,route.request().postDataJSON()||{});
   if(path==="move")moves++;
   if(kind==="visitor"){
    d.battle.trainer={id:"tower-visitor-31",name:"Riley (AI)",avatar:"may",visiting:true};
    d.battle.opponentAvatar="may";
   }
   battle=d.battle;return route.fulfill({json:d});
  }
  if(path==="me")return route.fulfill({json:client.api("me")});
  if(path==="battle")return route.fulfill({json:battle});
  return route.fulfill({json:({rooms:[],friends:{friends:[],incoming:[],outgoing:[]},alerts:{requests:[],challenges:[]}})[path]??[]});
 });
 await page.goto("/");
 await page.getByRole("navigation",{name:"Main navigation"}).getByRole("button",{name:/^Battles/}).click();
 await page.getByRole("button",{name:"Explore the Frontier"}).click();
 await page.emulateMedia({reducedMotion:"no-preference"});
 await page.getByRole("button",{name:/Battle Tower.*Current streak/}).click();
 const intro=page.locator(`[data-intro=${kind}]`);
 await expect(intro).toContainText(kind==="visitor"?"Riley (AI)":"Anabel");
 await expect(intro).toHaveCSS("--intro-display","3000ms");
 await expect(intro).toHaveCSS("animation-duration","3s");
 await expect(intro).toHaveCSS("pointer-events","auto");
 await expect(page.locator(".cartridge-viewport")).toHaveCount(0);
 await expect(page.locator(".move-grid button").first()).toBeDisabled();
 if(kind==="brain"){await expect(intro).toContainText("Frontier Brain");expect(await intro.locator("small").evaluate(el=>el.scrollWidth<=el.clientWidth+1)).toBe(true);}
 await page.waitForTimeout(500);
 await page.screenshot({path:info.outputPath(`${kind}-intro.png`),scale:"css"});
 await page.waitForTimeout(900);
 await expect(intro).toBeVisible();
 expect(moves).toBe(0);
 await expect(intro).toHaveCount(0,{timeout:4500});
 await expect(page.locator(".move-grid button").first()).toBeEnabled({timeout:12000});
 });
}

// This suite exercises subsequent visits; the dedicated guide suite covers the first-read gate.
test.beforeEach(async({page})=>{await page.addLocatorHandler(page.locator(".frontier-guide").getByRole("button",{name:"Continue",exact:true}),button=>button.click());});
