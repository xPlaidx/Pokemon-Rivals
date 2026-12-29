import { test, expect } from "@playwright/test";
import { battleRoomFixture } from "../server/test-support/battle-room-fixture.js";

test("host sees own submitted shiny roster and invites into existing open room", async ({browser,baseURL}) => {
  const cleanup=[];
  try {
    const fixture=await battleRoomFixture(fn=>cleanup.push(fn), { seedPlayer:(p,i)=>{p.party[i].shiny=true;} });
    const roster=i=>Array.from({length:6},(_,j)=>`${fixture.names[i]}-${j}`);
    const room=await fixture.ok("battle-rooms",{format:"doubles",teamPreview:true,roster:roster(0)},0,201);
    const open=async i=>{
      const context=await browser.newContext({baseURL, viewport:{width:393,height:852},isMobile:true,hasTouch:true,deviceScaleFactor:2});
      cleanup.push(()=>context.close());
      const page=await context.newPage();
      await page.route("**/api/**",async route=>{
        const req=route.request(), url=new URL(req.url());
        const result=await fixture.call(url.pathname.replace("/api/","")+url.search,req.method()==="GET"?undefined:req.postDataJSON(),i);
        if(result.data?.seasonView)result.data.seasonView.announcement=null;
        if(url.pathname==="/api/frontier/seasons/status"&&result.data)result.data.announcement=null;
        await route.fulfill(result.status===204?{status:204}:{status:result.status,json:result.data});
      });
      const profile=await fixture.ok("me",undefined,i);
      await page.addInitScript(({token,id})=>{
        localStorage.setItem("rivals.token",token);
        localStorage.setItem("rivals.appearance","dark");
        localStorage.setItem("rivals.palette","rivals");
        localStorage.setItem("rivals.token.server","");
        localStorage.setItem("rivals.whats-changed.v1","999.9.9");
        localStorage.setItem(`rivals.welcome.v1:${id}`,"1");
        localStorage.setItem("rivals.tipsSeen.v1",JSON.stringify(["pokemon","research","journal","quests","friends"]));
      },{token:fixture.tokens[i],id:profile.trainerId||profile.name});
      await page.addLocatorHandler(page.getByRole("button",{name:"Got it",exact:true}), async b=>b.click());
      await page.clock.setFixedTime(new Date("2026-12-12T16:00:00Z"));
      await page.goto("/");
      await page.getByRole("navigation",{name:"Main navigation"}).getByRole("button",{name:/^Battles/}).click();
      return page;
    };
    const host=await open(0), h=host.getByRole("region",{name:"Battle Rooms",exact:true});
    const mine=h.getByRole("group",{name:"Your submitted roster"});
    await expect(mine.locator(":scope > span")).toHaveCount(6);
    await expect(mine.getByRole("img",{name:"Shiny Bulbasaur",exact:true})).toBeVisible();
    await expect(h.getByRole("button",{name:"Invite friend",exact:true})).toBeEnabled();
    await h.getByRole("region",{name:"LobbyHost’s room"}).evaluate(el=>el.scrollIntoView({block:"center",behavior:"instant"}));
    await h.getByRole("region",{name:"LobbyHost’s room"}).screenshot({path:test.info().outputPath("Submitted roster.png"),animations:"disabled"});
    for (const width of [320,393]) {
      await host.setViewportSize({width,height:852});
      const card=h.getByRole("region",{name:"LobbyHost’s room"});
      expect(await card.evaluate(el=>el.scrollWidth<=el.clientWidth+1)).toBe(true);
    }
    await h.getByRole("button",{name:"Invite friend",exact:true}).click();
    const invite = host.getByRole("dialog",{name:"Invite a friend"});
    await expect(invite).toBeVisible();
    await invite.screenshot({path:test.info().outputPath("Invite friend.png"),animations:"disabled"});
    await invite.getByRole("button",{name:"Invite "+fixture.names[1]}).click();
    await expect(invite).toHaveCount(0);
    await expect(h.getByText("Invite sent", {exact:true})).toBeVisible();
    await expect(mine.locator(":scope > span")).toHaveCount(6);
    const friend=await open(1), f=friend.getByRole("region",{name:"Battle Rooms",exact:true});
    await expect(f.getByRole("button",{name:"Join as Opponent"})).toBeVisible();
    await expect(f.getByText("Invited",{exact:true})).toBeVisible();
    await expect(f.locator(".battle-public-roster")).toHaveCount(0);
    await f.getByRole("region",{name:"LobbyHost’s room"}).evaluate(el=>el.scrollIntoView({block:"center",behavior:"instant"}));
    await f.getByRole("region",{name:"LobbyHost’s room"}).screenshot({path:test.info().outputPath("Received invitation.png"),animations:"disabled"});
    await f.getByRole("button",{name:"Join as Opponent"}).click();
    const picker=friend.getByRole("dialog",{name:"Doubles room"});
    await expect(picker).toBeVisible();
    await expect(picker.getByRole("tab",{name:"Competitive"})).toHaveAttribute("aria-selected","true");
    await picker.getByRole("tab",{name:"Collection"}).click();
    for (const species of ["Bulbasaur","Squirtle","Pikachu","Pidgey","Caterpie","Eevee"])
      await picker.getByRole("region",{name:"Your party"}).getByRole("button",{name:new RegExp(`^${species}, level`)}).click();
    await picker.getByRole("button",{name:"Reveal roster · 6 of 6"}).click();
    await expect(f.getByRole("group",{name:"LobbyHost’s revealed roster"}).locator(":scope > span")).toHaveCount(6);
    await expect(h.getByRole("group",{name:"LobbyRival’s revealed roster"}).locator(":scope > span")).toHaveCount(6);
    expect((await fixture.ok("battle-rooms?teamPreview=1",undefined,0))[0].id).toBe(room.id);
  } finally {for (const fn of cleanup.reverse()) await fn();}
});
