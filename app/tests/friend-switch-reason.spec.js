import {test,expect} from "@playwright/test";
import {battleRoomFixture} from "../server/test-support/battle-room-fixture.js";
import {switchSeed,startSwitchRoom} from "../server/test-support/friend-switch-fixture.js";
for (const format of ["singles","doubles"]) test(`real ${format} trapped switch is dialogue only and does not consume a turn`,async({page})=>{
 const cleanup=[];
 try{
  const fixture=await battleRoomFixture(fn=>cleanup.push(fn),{seedPlayer:switchSeed});
  const {path,view}=await startSwitchRoom(fixture,format);
  const doubles=format==="doubles";
  await fixture.ok(path,{choice:doubles?"move 1 1, move 1":"move 1"},0);
  await fixture.ok(path,{choice:doubles?"move 2 1, move 1":"move 2"},1); // Mean Look
  const before=await view(0);
  await page.clock.setFixedTime(new Date("2026-12-12T16:00:00Z"));
  await page.route("**/api/**",async route=>{
    const r=route.request(),url=new URL(r.url()),path=url.pathname.replace("/api/","")+url.search;
    const result=await fixture.call(path,r.method()==="GET"?undefined:r.postDataJSON(),undefined,r.headers().authorization?.replace(/^Bearer /,""));
    await route.fulfill(result.status===204?{status:204}:{status:result.status,json:result.data});
  });
  const profile=await fixture.ok("me",undefined,0);
  await page.addInitScript(({token,id})=>{
    localStorage.setItem("rivals.token",token);localStorage.setItem("rivals.token.server","");
    localStorage.setItem("rivals.whats-changed.v1","999.9.9");localStorage.setItem("rivals.appearance","dark");
    localStorage.setItem("rivals.refreshed-motion.v1","0");localStorage.setItem(`rivals.welcome.v1:${id}`,"1");
    localStorage.setItem("rivals.tipsSeen.v1",JSON.stringify(["pokemon","research","journal","quests","friends"]));
  },{token:fixture.tokens[0],id:profile.trainerId||profile.name});
  await page.addLocatorHandler(page.getByRole("button",{name:"Got it",exact:true}),b=>b.click());
  await page.addLocatorHandler(page.locator(".region-unlock-backdrop"),async popup=>popup.getByRole("button",{name:"Later",exact:true}).click());
  await page.goto("/");
  await page.getByRole("navigation",{name:"Main navigation"}).getByRole("button",{name:/^Battles/}).click();
  await expect(page.locator(".battle-tabs").getByRole("button",{name:"Pokémon",exact:true})).toBeEnabled({timeout:30000});
  await page.locator(".battle-tabs").getByRole("button",{name:"Pokémon",exact:true}).click();
  const target=page.locator(".switch-row").filter({hasText:doubles?"Drifblim":"Tyranitar"});
  await expect(target).toBeEnabled();
  await target.click();
  if(doubles) await page.locator(".battle-move").filter({hasText:"Protect"}).first().click();
  await expect(page.locator(".battle-message [role=status]")).toContainText("trapped and can’t switch out");
  await expect(page.locator(".battle-controls .battle-action-error")).toHaveCount(0);
  expect((await view(0)).turn).toBe(before.turn);
  await page.waitForTimeout(4200); // allow the cartridge text to finish typing
  await page.screenshot({path:`../qa/trapped-${format}-dialogue-portrait.png`,animations:"disabled",scale:"css"});
  await page.setViewportSize({width:852,height:393});
  await page.waitForTimeout(500);
  await expect(page.locator(".battle-message [role=status]")).toContainText("trapped and can’t switch out");
  await expect(page.locator(".battle-controls .battle-action-error")).toHaveCount(0);
  await page.screenshot({path:`../qa/trapped-${format}-dialogue-landscape.png`,animations:"disabled",scale:"css"});
  if(doubles) return; // first pick remains editable; the server has consumed no turn.
  await page.locator(".battle-tabs").getByRole("button",{name:"Fight",exact:true}).click();
  await expect(page.locator(".battle-action-error")).toHaveCount(0);
  await page.locator(".battle-move").first().click();
  await expect.poll(async()=>(await view(0)).waiting).toBeTruthy();
  await fixture.ok(path,{choice:"move 3"},1);
  await expect.poll(async()=>(await view(0)).turn).toBe(before.turn+1);
 }finally{for(const fn of cleanup.reverse())await fn();}
});
