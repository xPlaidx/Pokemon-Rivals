import {test,expect} from "@playwright/test";
import {battleRoomFixture} from "../server/test-support/battle-room-fixture.js";

test("both shiny appearances are public only after reveal", async ({ page }) => {
  const cleanup=[];
  try {
    const fixture=await battleRoomFixture(fn=>cleanup.push(fn), {
      seedPlayer:(p,i)=>{p.party[i].shiny=true; p.party[i].nickname="Private nickname";},
    });
    const roster=i=>Array.from({length:6},(_,j)=>`Lobby${i?"Rival":"Host"}-${j}`);
    const room=await fixture.ok("battle-rooms",{format:"doubles",teamPreview:true,roster:roster(0)},0,201);
    const routeRoot=`battle-rooms/${room.id}`;
    await fixture.ok(`${routeRoot}/join`,{seat:1,teamPreview:true},1);
    await fixture.ok(`${routeRoot}/preview`,{roster:roster(1)},1);
    const profile=await fixture.ok("me",undefined,1);
    await page.route("**/api/**",async route=>{
      const req=route.request();
      const url=new URL(req.url());
      const body=req.method()==="GET"?undefined:req.postDataJSON();
      const response=await fixture.call(url.pathname.replace("/api/","")+url.search,body,1);
      await route.fulfill(response.status===204?{status:204}:{status:response.status,json:response.data});
    });
    await page.addInitScript(({token,id})=>{
      localStorage.setItem("rivals.token",token);
      localStorage.setItem("rivals.token.server","");
      localStorage.setItem("rivals.whats-changed.v1","999.9.9");
      localStorage.setItem(`rivals.welcome.v1:${id}`,"1");
      localStorage.setItem("rivals.tipsSeen.v1",JSON.stringify(["pokemon","research","journal","quests","friends"]));
    },{token:fixture.tokens[1],id:profile.trainerId||profile.name});
    await page.addLocatorHandler(page.getByRole("button",{name:"Got it",exact:true}), async button=>button.click());

    await page.goto("/");
    await page.getByRole("navigation",{name:"Main navigation"}).getByRole("button",{name:/^Battles/}).click();
    const card=page.getByRole("region",{name:"Battle Rooms",exact:true});
    const host=card.getByRole("group",{name:"LobbyHost’s revealed roster"});
    const rival=card.getByRole("group",{name:"LobbyRival’s revealed roster"});
    await expect(host.getByRole("img",{name:"Shiny Bulbasaur",exact:true}).locator("image")).toHaveAttribute("href",/shiny/);
    await expect(rival.getByRole("img",{name:"Shiny Squirtle",exact:true}).locator("image")).toHaveAttribute("href",/shiny/);
    await expect(host.getByRole("img",{name:"Squirtle",exact:true}).locator("image")).not.toHaveAttribute("href",/shiny/);
    await expect(card).not.toContainText("Private nickname");
    await card.screenshot({path:process.env.RIVALS_SHINY_ROOM_CAPTURE||test.info().outputPath("Shiny Battle Room.png"),animations:"disabled"});
  } finally {for (const fn of cleanup.reverse()) await fn();}
});
