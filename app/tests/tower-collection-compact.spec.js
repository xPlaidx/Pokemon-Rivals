import { expect,test } from "@playwright/test";
import { setup } from "../server/test-support/hoenn-journey.js";
import { GUEST_KEY } from "../src/guest.js";
test("Compact Tower turn keeps party data, controls and subsequent moves usable",async({page})=>{
 const {store,client}=setup();
 const save=JSON.parse(store.getItem(GUEST_KEY)),p=save.player;
 Object.assign(p,{currentRegion:"kanto",regionsOpen:["johto","hoenn","sinnoh"],regionChampions:["kanto"],teamIds:["qa-0","qa-1","qa-2"]});
 p.trainerBattles.rival.done=["champion"];
 Object.assign(p.party[0],{species:"Heracross",nickname:"Queen Beetle",gender:"F",shiny:true,ability:"Guts",abilitySlot:1,heldItem:"flameorb",moveIds:["protect","facade","megahorn","closecombat"],nature:"Adamant"});
 p.tower={bp:64,best:30,symbols:{},run:{id:"streak",seed:123,wins:30,team:p.teamIds.map(id=>({id})),phase:"ready"}};
 store.setItem(GUEST_KEY,JSON.stringify(save));
 let battle=null,calls=0,compactCalls=0;
 const revision="a".repeat(64);
 await page.emulateMedia({reducedMotion:"reduce",colorScheme:"dark"});
 await page.addInitScript(()=>{
 localStorage.setItem("rivals.game-preferences.v1",JSON.stringify({battleSpeed:2,textSpeed:"instant"})); localStorage.setItem("rivals.token","status-test");localStorage.setItem("rivals.token.server","");
 localStorage.setItem("rivals.whats-changed.v1","999.9.9");localStorage.setItem("rivals.tipsSeen.v1",JSON.stringify(["pokemon","journal","quests","research","friends"]));
 });
 await page.route("**/api/**",async route=>{
  const url=new URL(route.request().url()),path=url.pathname.slice(5);
  if(path==="tower/next"||path==="move"){
   const d=client.api(path,route.request().postDataJSON()||{});battle=d.battle;
   d.player.collectionRevision=revision;
   if(path==="move"){
    calls++;console.log("move query",url.searchParams.get("collectionRevision"),"battle kind",d.battle.kind,"tower",d.battle.tower);
    if(url.searchParams.get("collectionRevision")===revision&&!d.battle.ended){delete d.player.party;d.player.partyUnchanged=true;compactCalls++;}
   }
   return route.fulfill({json:d});
  }
  if(path==="me"){const d=client.api("me");d.collectionRevision=revision;return route.fulfill({json:d});}
  if(path==="battle")return route.fulfill({json:battle});
  return route.fulfill({json:({rooms:[],friends:{friends:[],incoming:[],outgoing:[]},alerts:{requests:[],challenges:[]}})[path]??[]});
 });
 await page.goto("/");
 await page.getByRole("navigation",{name:"Main navigation"}).getByRole("button",{name:/^Battles/}).click();
 await page.getByRole("button",{name:"Explore the Frontier"}).click();
 await page.getByRole("button",{name:/Battle Tower.*Current streak/}).click();
 const protect=page.locator(".move-grid").getByRole("button",{name:/Protect/});
 await expect(protect).toBeEnabled({timeout:19000});
 await protect.click();
 await expect.poll(()=>compactCalls).toBe(1);
 await expect(protect).toBeEnabled({timeout:25000});
 await expect(page.locator(".hp-panel.ally footer")).toContainText("BRN");
 await page.locator(".battle-tabs").getByRole("button",{name:"Pokémon",exact:true}).click();
 await expect(page.locator(".switch-row").first()).toContainText("Queen Beetle");
 await expect(page.locator(".switch-row").first()).toContainText("BRN");
 await page.locator(".battle-tabs").getByRole("button",{name:"Fight",exact:true}).click();
 await protect.click();
 await expect.poll(()=>calls).toBe(2);
 await expect.poll(()=>compactCalls).toBe(2);
 await expect(protect).toBeEnabled({timeout:25000});
});

// This suite exercises subsequent visits; the dedicated guide suite covers the first-read gate.
test.beforeEach(async({page})=>{await page.addLocatorHandler(page.locator(".frontier-guide").getByRole("button",{name:"Continue",exact:true}),button=>button.click());});
