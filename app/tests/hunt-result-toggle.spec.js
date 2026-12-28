import {test,expect} from "@playwright/test";
import {setup} from "../server/test-support/hoenn-journey.js";
import {GUEST_KEY} from "../src/guest.js";

async function normalEncounter(page,{landscape=false}={}){
 const {store,client}=setup(),save=JSON.parse(store.getItem(GUEST_KEY)),p=save.player;
 Object.assign(p,{name:"Avery",trainerId:"qa-late-hunt",currentRegion:"kanto",regionsOpen:[],regionChampions:[],badges:[],master:5,tickets:20,teamIds:[p.party[0].id]});
 p.trainerBattles.rival.done=[];p.huntTarget=null;p.huntChain=null;
 store.setItem(GUEST_KEY,JSON.stringify(save));
 // Start through the actual Expeditions UI so the correct area/method is retained.
 await page.setViewportSize(landscape?{width:852,height:393}:{width:393,height:852});
 await page.emulateMedia({colorScheme:"dark",reducedMotion:"reduce"});
 await page.clock.setFixedTime(new Date("2026-12-10T16:00:00Z"));
 await page.route("**/api/**",route=>route.abort());
 await page.addInitScript(({key,data})=>{
  localStorage.setItem("rivals.mode","guest");localStorage.setItem(key,data);
  localStorage.setItem("rivals.whats-changed.v1","999.9.9");
  localStorage.setItem("rivals.huntMode","off");localStorage.setItem("rivals.huntIntroSeen","1");
  localStorage.setItem("rivals.game-preferences.v1",JSON.stringify({battleSpeed:3,textSpeed:"instant",muteByDefault:true,singleResultCard:true,catchShortcut:"master"}));
  localStorage.setItem("rivals.tipsSeen.v1",JSON.stringify(["pokemon","trainers","battle","battle-shortcut","friends","explore","shiny-hunt"]));
 },{key:GUEST_KEY,data:store.getItem(GUEST_KEY)});
 await page.goto("/");
 const nav=page.getByRole("navigation",{name:"Main navigation"});
 await nav.getByRole("button",{name:/^Expeditions/}).click();
 await page.locator(".expedition-region").filter({hasText:"Kanto"}).click();
 await page.getByRole("button",{name:"Open Route 1",exact:true}).click();
 await page.getByRole("button",{name:/Explore Route 1/}).first().click();
 await expect(page.locator(".battle-canvas")).toHaveAttribute("data-ready","true");
 const move=page.getByRole("button",{name:/^Psychic PP/});
 const result=page.getByRole("button",{name:"Return to Expeditions",exact:true});
 await expect(move).toBeEnabled({timeout:15000});await move.click();
 for(let i=0;i<4;i++){
   if(await result.isVisible())break;
   await expect(result.or(move)).toBeVisible({timeout:15000});
   if(await result.isVisible())break;
   if(await move.isEnabled())await move.click();
 }
 await expect(result).toBeVisible({timeout:15000});
 return {hunt:page.getByRole("button",{name:"Hunt mode"}),panel:page.locator(".battle-controls"),result};
}
for(const landscape of [false,true]){
 test("enable Hunt from the already-settled encounter summary, then start exactly one new battle ("+(landscape?"landscape":"portrait")+")",async({page})=>{
  const {hunt,panel,result}=await normalEncounter(page,{landscape});
  await expect(hunt).toHaveAttribute("aria-pressed","false");
  const savedBefore=await page.evaluate(key=>JSON.parse(localStorage.getItem(key)).player,GUEST_KEY);
  expect(savedBefore.encounter).toBeFalsy();
  await hunt.click();
  await expect(hunt).toHaveAttribute("aria-pressed","true");
  const next=page.getByRole("button",{name:"Next Encounter",exact:true});
  await expect(next).toBeVisible();
  await expect(panel).not.toHaveAttribute("inert","");
  if(process.env.HUNT_TOGGLE_PREVIEW&&!landscape){await next.scrollIntoViewIfNeeded();await page.screenshot({path:process.env.HUNT_TOGGLE_PREVIEW+"/Hunt next encounter.png",animations:"disabled"});}
  // Toggle back off and on; no new encounter or payment before explicit Next.
  await hunt.click();await expect(result).toBeVisible();await expect(panel).not.toHaveAttribute("inert","");
  await hunt.click();await expect(next).toBeEnabled();
  const stillSettled=await page.evaluate(key=>JSON.parse(localStorage.getItem(key)).player,GUEST_KEY);
  expect(stillSettled.hunt.encounters).toBe(savedBefore.hunt.encounters);
  expect(stillSettled.encounter).toBeFalsy();
  await next.click();
  await expect.poll(()=>page.evaluate(key=>JSON.parse(localStorage.getItem(key)).player.encounter?.area,GUEST_KEY),{timeout:15000}).toBe("route-1");
  await expect(page.locator(".battle-canvas")).toHaveAttribute("data-ready","true");
  await expect(panel).not.toHaveAttribute("inert","");
  await expect(page.getByRole("button",{name:/^Psychic PP/})).toBeEnabled();
  const restored=await page.evaluate(key=>JSON.parse(localStorage.getItem(key)).player,GUEST_KEY);
  const local=await page.evaluate(()=>JSON.parse(localStorage.getItem("rivals.huntSession.v1:qa-late-hunt")));
  expect(restored.hunt.encounters).toBe(savedBefore.hunt.encounters+1);
  expect(local.records).toHaveLength(0);
  expect(local.current.settled).toBe(false);
 });
}
