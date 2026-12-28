import {test, expect} from "@playwright/test";
import {battleRoomFixture} from "../server/test-support/battle-room-fixture.js";

test("updated iOS bundle keeps regular rooms when an older server has no Rivals capability", async ({page}) => {
  const cleanup = [];
  const f = await battleRoomFixture(fn => cleanup.push(fn));
  try {
    const addedCalls = [];
    await page.emulateMedia({reducedMotion:"reduce"});
    await page.addInitScript(({token}) => {
      localStorage.setItem("rivals.token",token);
      localStorage.setItem("rivals.token.server","");
      localStorage.setItem("rivals.whats-changed.v1","3.7.11");
      localStorage.setItem("rivals.tipsSeen.v1",JSON.stringify(["pokemon","research","journal","quests","friends"]));
    },{token:f.tokens[0]});
    await page.route("**/api/**",async route => {
      const r=route.request(),u=new URL(r.url());
      const path=u.pathname.replace("/api/","")+u.search;
      if(path==="friend-battle-stats" || path.includes("/rematch")) addedCalls.push(path);
      const x=await f.call(path,r.method()==="GET"?undefined:r.postDataJSON(),0);
      if(u.pathname==="/api/health") delete x.data.friendRivalries;
      await route.fulfill(x.status===204?{status:204}:{status:x.status,json:x.data});
    });
    await page.goto("/");
    const health=page.waitForResponse(r=>new URL(r.url()).pathname==="/api/health" && r.ok());
    await page.getByRole("navigation",{name:"Main navigation"}).getByRole("button",{name:/^Battles/}).click();
    await health;
    const rooms=page.getByRole("region",{name:"Battle Rooms",exact:true});
    await rooms.getByRole("button",{name:"Singles",exact:true}).click();
    await rooms.getByRole("button",{name:"Open Singles room"}).click();
    await expect(page.getByRole("dialog",{name:"Singles room"}).getByRole("button",{name:"Pick 6 more · 0 of 6"})).toBeDisabled();
    await expect(page.getByRole("region",{name:"Battle Stats",exact:true})).toHaveCount(0);
    expect(addedCalls).toEqual([]);
  } finally {
    await page.close();
    for (const close of cleanup.reverse()) await close();
  }
});
