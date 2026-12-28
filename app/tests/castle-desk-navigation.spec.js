import {test, expect} from "@playwright/test";
import {setup} from "../server/test-support/hoenn-journey.js";
import {GUEST_KEY} from "../src/guest.js";
const qa=process.env.RIVALS_CASTLE_QA;
const snap=async(page,name)=>{if(qa)await page.screenshot({path:`${qa}/${name}.png`,animations:"disabled",scale:"css"});};
async function openCastleBattle(page, width, height, format="singles"){
  const {store,client}=setup(),save=JSON.parse(store.getItem(GUEST_KEY)),p=save.player;
  Object.assign(p,{currentRegion:"kanto",regionsOpen:["johto"],regionChampions:["kanto"],simRegionLock:true,teamIds:p.party.slice(0,format==="doubles"?4:3).map(c=>c.id),tower:{bp:57,best:29,symbols:{},run:null}});
  p.trainerBattles.rival.done=["champion"];
  p.party.forEach(c=>{c.heldItem=null;c.moveIds=["icebeam","flamethrower","thunderbolt","psychic"];c.learnedMoveIds=c.moveIds;});
  store.setItem(GUEST_KEY,JSON.stringify(save));
  client.api("castle/start",{ids:p.teamIds,format});
  client.api("castle/next",format==="doubles"?{leads:p.teamIds.slice(0,2)}:{lead:p.teamIds[0]});
  const live=JSON.parse(store.getItem(GUEST_KEY));
  for(const mon of live.battle.state.sides[1].pokemon)mon.hp=1;
  await page.clock.setFixedTime(new Date("2026-12-20T15:00:00Z"));
  await page.emulateMedia({colorScheme:"dark",reducedMotion:"reduce"});
  await page.setViewportSize({width,height});
  await page.route("**/api/**",r=>r.abort());
  await page.addInitScript(({data})=>{
    localStorage.setItem("rivals.mode","guest");
    localStorage.setItem("rivals.guest.v1",data);
    localStorage.setItem("rivals.whats-changed.v1","999.9.9");
    localStorage.setItem("rivals.game-preferences.v1",JSON.stringify({battleSpeed:3,textSpeed:"instant",muteByDefault:true,singleResultCard:true}));
    localStorage.setItem("rivals.tipsSeen.v1",JSON.stringify(["pokemon","research","journal","quests","friends","trainers","gym","idle","oak-lab"]));
  },{data:JSON.stringify(live)});
  await page.addLocatorHandler(page.getByRole("button",{name:"Got it",exact:true}),b=>b.click());
  await page.addLocatorHandler(page.locator(".region-unlock-backdrop"),async popup=>{await popup.getByRole("button",{name:"Later",exact:true}).click()});
  await page.goto("/");
  await expect(page.locator(".opening-animation")).toHaveCount(0);
  if(!await page.locator(".battle-layout").isVisible())await page.getByRole("navigation",{name:"Main navigation"}).getByRole("button",{name:/^Battles/}).click();
  await expect(page.locator(".battle-move").first()).toBeEnabled({timeout:15000});
  const result=page.getByRole("region",{name:"Battle Castle result"});
  for(let i=0;i<12&&!await result.isVisible();i++){
    const move=page.locator(".battle-move[aria-disabled=false]").first();
    await expect.poll(async()=>await result.isVisible()||((await move.count())>0&&await move.isEnabled({timeout:500})),{timeout:15000}).toBe(true);
    if(await result.isVisible())break;
    await move.click();await page.waitForTimeout(650);
  }
  await expect(result).toBeVisible({timeout:15000});
  return result;
}
for(const [width,height] of [[393,852],[320,740],[852,393]]){
  test(`Castle service desk opens at its controls ${width} x ${height}`,async({page})=>{
    const result=await openCastleBattle(page,width,height);
    await result.getByRole("button",{name:"Open Castle service desk"}).click();
    const desk=page.getByRole("region",{name:"Castle service desk"});
    await expect(desk).toBeVisible();
    const bounds=()=>desk.evaluate(e=>{const r=e.getBoundingClientRect(),h=e.querySelector("header").getBoundingClientRect(),nav=document.querySelector(".bottom-nav")?.getBoundingClientRect();return {top:r.top,header:h.top,headerBottom:h.bottom,bottom:nav?.top||innerHeight,scroll:window.scrollY};});
    if(process.env.RIVALS_BASELINE){console.log("Baseline",await bounds());await snap(page,`before-${width}`);return;}
    await expect.poll(async()=>{const b=await bounds();return b.header>=0&&b.headerBottom<b.bottom&&b.scroll>0;}).toBe(true);
    console.log("Destination",await bounds());await snap(page,`desk-${width}`);
    const cp=desk.locator(".status-chip");await expect(cp).toContainText("CP");
    const start=page.getByRole("region",{name:"Battle Castle",exact:true});
    await expect(start.getByRole("button",{name:"Start battle"})).toBeDisabled();
    await start.locator(".frontier-expansion-mon:not([disabled])").first().click();
    await expect(start.getByRole("button",{name:"Start battle"})).toBeEnabled();
    await start.getByRole("button",{name:"Start battle"}).click();
    await expect(page.locator(".battle-move").first()).toBeVisible({timeout:15000});
  });
}
test("Rest for now returns to Battles and ordinary Frontier navigation remains unscrolled",async({page})=>{
  const result=await openCastleBattle(page,393,852);
  await result.getByRole("button",{name:"Rest for now"}).click();
  const explore=page.getByRole("button",{name:"Explore the Frontier"});
  await expect(explore).toBeVisible();
  await explore.click();
  await expect(page.getByRole("heading",{name:"Battle Frontier",exact:true})).toBeVisible();
  await expect.poll(()=>page.evaluate(()=>window.scrollY)).toBe(0);
});
