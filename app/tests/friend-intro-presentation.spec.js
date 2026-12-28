import {test,expect} from "@playwright/test";
import {battleRoomFixture} from "../server/test-support/battle-room-fixture.js";
test("a live friend battle reveals both public card looks at fixed readable timing",async ({page})=>{
  const cleanup=[];
  try {
    const {call,ok,names,tokens}=await battleRoomFixture(fn=>cleanup.push(fn),{seedPlayer(p,i){
      const style=i===0?"gold":"ocean", background=i===0?"cave":"water";
      p.avatar=i===0?"red":"leaf";
      p.cosmetics={owned:{styles:[style],backgrounds:[background]},equipped:{style,background}};
    }});
    const room = await ok("battle-rooms",{format:"singles"},0,201);
    const path=`battle-rooms/${room.id}`;
    await ok(`${path}/join`,{seat:1},1);
    const ready=i=>ok(`${path}/ready`,{team:[0,1,2].map(j=>`${names[i]}-${j}`),source:"collection"},i);
    await ready(1);
    await page.route("**/api/**", async route=>{
      const req=route.request(),url=new URL(req.url());
      const response=await call(url.pathname.slice(5)+url.search,req.method()==="GET"?undefined:req.postDataJSON(),undefined,req.headers().authorization?.replace(/^Bearer /,""));
      await route.fulfill(response.status===204?{status:204}:{status:response.status,json:response.data});
    });
    const p=await ok("me",undefined,0);
    await page.addInitScript(({token,id})=>{
      Object.assign(localStorage,{"rivals.token":token,"rivals.token.server":"","rivals.palette":"rivals",
        "rivals.whats-changed.v1":"999.9.9","rivals.update-channel.v1":"beta","rivals.beta-access.v1":"fixture",
        "rivals.refreshed-motion.v1":"1","rivals.game-preferences.v1":JSON.stringify({battleSpeed:3}),"rivals.tipsSeen.v1":JSON.stringify(["pokemon","research","journal","quests","friends","battle","battle-shortcut"])});
      localStorage.setItem(`rivals.welcome.v1:${id}`,"1");
    },{token:tokens[0],id:p.trainerId});
    await page.clock.setFixedTime(new Date("2026-12-04T15:00:00Z"));
    await page.emulateMedia({reducedMotion:"reduce",colorScheme:"dark"});
    const idleRooms=page.waitForResponse(r=>new URL(r.url()).pathname==="/api/rooms" && r.ok(),{timeout:12000});
    await page.goto("/");
    await page.addLocatorHandler(page.locator(".catch-summary-backdrop"),async()=>{await page.locator(".catch-summary-backdrop").getByRole("button",{name:"Continue",exact:true}).click()});
    await page.getByRole("navigation",{name:"Main navigation"}).getByRole("button",{name:/^Battles/}).click({timeout:12000});
    await idleRooms;
    await page.emulateMedia({reducedMotion:"no-preference"});
    await ready(0);
    const entry=page.getByRole("button",{name:"Enter battle",exact:true});
    await entry.click({timeout:15000});
    const cue=page.locator('[data-intro="friend"]');
    await expect(cue).toHaveCSS("--intro-display", "3000ms");
    await expect(cue).toHaveCSS("animation-duration", "3s");
    await expect(cue).toHaveCSS("pointer-events","auto");
    await expect(page.locator(".cartridge-viewport")).toHaveCount(0);
    await expect(cue).toContainText(names[0]);
    await expect(cue).toContainText(names[1]);
    await expect(cue.locator(".duel-intro-card").last()).toHaveAttribute("data-style","ocean");
    const dir=process.env.RIVALS_PRESENTATION_CAPTURES;
    if(dir){
      await page.waitForTimeout(220);
      await page.screenshot({path:dir+"/Friend-Intro.png",scale:"css"});
    }
    await expect(cue).toHaveCount(0);
  } finally {
    for(const stop of cleanup.reverse())await stop();
  }
});
