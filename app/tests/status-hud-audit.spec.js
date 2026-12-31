import { expect,test } from "@playwright/test";
import { setup } from "../server/test-support/hoenn-journey.js";
import { GUEST_KEY } from "../src/guest.js";

for(const style of ["gen3","gen4"])for(const stale of [false,true])test(`Tower Flame Orb ${style} ${stale?"stale active status":"ordinary snapshot"} reaches HUD and switch menu`,async({page})=>{
 const {store,client}=setup();const save=JSON.parse(store.getItem(GUEST_KEY)),p=save.player;
 Object.assign(p,{currentRegion:"kanto",regionsOpen:["johto","hoenn","sinnoh"],regionChampions:["kanto"],teamIds:["qa-0","qa-1","qa-2"]});
 p.trainerBattles.rival.done=["champion"];
 Object.assign(p.party[0],{species:"Heracross",nickname:"Queen Beetle",gender:"F",shiny:true,ability:"Guts",abilitySlot:1,heldItem:"flameorb",moveIds:["protect","facade","megahorn","closecombat"],nature:"Adamant",ivs:{hp:31,atk:31,def:31,spa:31,spd:31,spe:31},evs:{hp:252,atk:252,def:0,spa:0,spd:4,spe:0}});
 p.tower={bp:64,best:30,symbols:{},run:{id:"streak",seed:123,wins:30,team:p.teamIds.map(id=>({id})),phase:"ready"}};
 store.setItem(GUEST_KEY,JSON.stringify(save));
 let snapshot=null;
 await page.clock.setFixedTime(new Date("2026-12-20T15:00:00Z"));
 await page.emulateMedia({reducedMotion:"reduce",colorScheme:"dark"});
 await page.addInitScript(style=>{
 localStorage.setItem("rivals.appearance","dark");localStorage.setItem("rivals.palette","rivals");localStorage.setItem("rivals.game-preferences.v1",JSON.stringify({battleSpeed:3,textSpeed:"instant",visualStyle:style,muteByDefault:true}));localStorage.setItem("rivals.token","status-test");localStorage.setItem("rivals.token.server","");
 localStorage.setItem("rivals.whats-changed.v1","999.9.9");localStorage.setItem("rivals.tipsSeen.v1",JSON.stringify(["pokemon","journal","quests","research","friends"]));window.__rivalsTrace=[];
 },style);
 await page.addLocatorHandler(page.getByRole("button",{name:"Got it",exact:true}),b=>b.click());
 await page.addLocatorHandler(page.locator(".region-unlock-backdrop"),async popup=>{await popup.getByRole("button",{name:"Later",exact:true}).click()});
 await page.route("**/api/**",async route=>{
 const path=new URL(route.request().url()).pathname.slice(5);
 if(path==="tower/next"||path==="move"){const d=client.api(path,route.request().postDataJSON()||{});snapshot=d.battle;console.log(path,JSON.stringify({self:snapshot.self,condition:snapshot.request?.side?.pokemon?.[0]?.condition,item:snapshot.request?.side?.pokemon?.[0]?.item,events:snapshot.events.slice(-8)}));if(stale&&path==="move"&&d.battle.self.status==="brn") {d.battle={...d.battle,self:{...d.battle.self,status:""}};}return route.fulfill({json:d});}
 if(path==="me")return route.fulfill({json:client.api("me")});
 if(path==="battle")return route.fulfill({body:JSON.stringify(snapshot),contentType:"application/json"});
 return route.fulfill({json:({rooms:[],friends:{friends:[],incoming:[],outgoing:[]},alerts:{requests:[],challenges:[]}})[path]??[]});
 });
 await page.goto("/");
 await expect(page.locator(".opening-animation")).toHaveCount(0);
 await page.getByRole("navigation",{name:"Main navigation"}).getByRole("button",{name:/^Battles/}).click();
 await page.getByRole("button",{name:"Explore the Frontier"}).click();
 await page.getByRole("button",{name:/Battle Tower.*Current streak/}).click();
 const protect=page.locator(".move-grid").getByRole("button",{name:/Protect/});
 await expect(protect).toBeEnabled({timeout:19000});
 const pill = page.locator(".hp-panel.ally [data-status-pill]");
 await expect(pill).toHaveCount(0);
 await protect.click();
 await expect.poll(()=>snapshot?.self?.status,{timeout:10000}).toBe("brn");
 console.log("APP SNAPSHOT",JSON.stringify({self:snapshot.self,condition:snapshot.request.side.pokemon[0].condition,events:snapshot.events.slice(-9)}));
 await expect(protect).toBeEnabled({timeout:25000});
 await expect(page.locator(".hp-panel.ally footer")).toContainText("BRN");
 await expect(pill).toBeVisible();
 await expect(pill).toHaveText("BRN");
 await expect(pill).toHaveAttribute("data-status-pill", "brn");
 // Losing the drawing surface cannot erase the separate status label.
 const canvas = page.locator(".hp-panel.ally > canvas");
 await canvas.evaluate(c => c.getContext("2d").clearRect(0, 0, c.width, c.height));
 await expect(pill).toBeVisible();
 await canvas.evaluate(c => c.dispatchEvent(new Event("contextrestored")));
 await expect.poll(() => canvas.evaluate(c =>
   c.getContext("2d").getImageData(45, 16, 30, 10).data.some((v, i) => i % 4 === 3 && v > 0)
 )).toBe(true);
 await page.locator(".battle-tabs").getByRole("button",{name:"Pokémon",exact:true}).click();
 await expect(page.locator(".switch-row").first().locator('[data-status-pill="brn"]')).toHaveText("BRN");
 await expect(page.locator(".hp-panel.ally footer")).toContainText("BRN");
 await page.screenshot({path:`../qa/tower-burn-${style}-${stale?"stale":"actual"}.png`});
});

// This suite exercises subsequent visits; the dedicated guide suite covers the first-read gate.
test.beforeEach(async({page})=>{await page.addLocatorHandler(page.locator(".frontier-guide").getByRole("button",{name:"Continue",exact:true}),button=>button.click());});
