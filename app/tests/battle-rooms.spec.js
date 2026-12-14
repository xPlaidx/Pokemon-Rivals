import { test, expect } from "@playwright/test";
import { battleRoomFixture } from "../server/test-support/battle-room-fixture.js";

for (const direct of [false, true]) test(`two phones preview teams and privately choose a lineup (${direct ? "direct invite" : "Battle Rooms"})`, async ({browser,baseURL}) => {
  const cleanup = [];
  try {
    const fixture = await battleRoomFixture(fn => cleanup.push(fn));
    const open = async (index, viewport) => {
      const context = await browser.newContext({baseURL,viewport,isMobile:true,hasTouch:true});
      cleanup.push(() => context.close());
      const page = await context.newPage();
      await page.route("**/api/**", async route => {
        const request = route.request();
        const url = new URL(request.url());
        const path = url.pathname.replace("/api/","") + url.search;
        const body = request.method() === "GET" ? undefined : request.postDataJSON();
        const token = request.headers().authorization?.replace(/^Bearer /,"");
        const response = await fixture.call(path,body,undefined,token);
        await route.fulfill(response.status === 204 ? {status:204} : {status:response.status,json:response.data});
      });
      const profile = await fixture.ok("me",undefined,index);
      await page.addInitScript(({token,trainerId}) => {
        localStorage.setItem("rivals.token",token);
        localStorage.setItem("rivals.token.server","");
        localStorage.setItem("rivals.whats-changed.v1","999.9.9");
        localStorage.setItem(`rivals.welcome.v1:${trainerId}`,"1");
        localStorage.setItem("rivals.tipsSeen.v1",JSON.stringify(["pokemon","research","journal","quests","friends"]));
      },{token:fixture.tokens[index],trainerId:profile.trainerId || profile.name});
      await page.goto("/");
      const capability = page.waitForResponse(response => new URL(response.url()).pathname === "/api/health" && response.ok());
      await page.getByRole("navigation",{name:"Main navigation"}).getByRole("button",{name:/^Battles/}).click();
      await capability;
      return page;
    };
    const [host, friend] = await Promise.all([open(0,{width:320,height:650}),open(1,{width:393,height:852})]);
    const hostCard = host.getByRole("region",{name:"Battle Rooms",exact:true});
    const friendCard = friend.getByRole("region",{name:"Battle Rooms",exact:true});
    for (const format of ["Singles","Doubles","Triples","Quads"])
      await expect(hostCard.getByRole("button",{name:format,exact:true})).toBeVisible();
    await expect(host.getByText(/Battle with a code/)).toHaveCount(0);
    await expect(host.getByRole("textbox",{name:"Battle code"})).toHaveCount(0);
    let hostPicker;
    if (direct) {
      await host.getByRole("button",{name:"Battle LobbyRival",exact:true}).click();
      hostPicker = host.getByRole("dialog",{name:"Battle LobbyRival"});
    } else {
      await hostCard.getByRole("button",{name:"Singles",exact:true}).click();
      const openRoom = hostCard.getByRole("button",{name:"Open Singles room"});
      for (const width of [320, 393, 700]) {
        await host.setViewportSize({width,height:760});
        const card = await hostCard.boundingBox();
        const button = await openRoom.boundingBox();
        expect(Math.abs((card.x + card.width / 2) - (button.x + button.width / 2))).toBeLessThan(2);
      }
      await host.setViewportSize({width:320,height:650});
      await openRoom.click();
      hostPicker = host.getByRole("dialog",{name:"Singles room"});
      await expect(hostPicker.getByRole("group",{name:"Battle style"})).toHaveCount(0);
    }
    await hostPicker.getByRole("button",{name:"Reveal roster · 6 of 6"}).click();
    await expect(hostCard.getByRole("status")).toContainText("1/2 rosters submitted");
    await friendCard.getByRole("button",{name:"Singles",exact:true}).click();
    await friendCard.getByRole("button",{name:"Join as Opponent"}).click();
    const picker = friend.getByRole("dialog",{name:"Singles room"});
    await picker.getByRole("button",{name:"Reveal roster · 6 of 6"}).click();
    const hostPreview = hostCard.getByRole("group",{name:"LobbyRival’s revealed roster"});
    await expect(hostPreview).toContainText("Eevee");
    await expect(hostPreview.locator(":scope > span")).toHaveCount(6);
    async function lock(page, card, names) {
      await card.getByRole("button",{name:"Pick lineup"}).click();
      const roster = page.getByRole("group",{name:"Your revealed roster"});
      for(const name of names) await roster.getByRole("button",{name,exact:true}).click();
      await page.getByRole("button",{name:"Lock lineup · 3 of 3"}).click();
    }
    await lock(host,hostCard,["Eevee","Pikachu","Pidgey"]);
    await expect(friendCard.getByRole("status")).toContainText("1/2 lineups locked");
    await lock(friend,friendCard,["Caterpie","Bulbasaur","Squirtle"]);
    await expect(friend.locator(".battle-layout")).toBeVisible();
    await host.getByRole("button",{name:"Enter battle",exact:true}).click();
    await expect(host.locator(".battle-layout")).toBeVisible();
    const [a,b] = await Promise.all([fixture.ok("rooms",undefined,0),fixture.ok("rooms",undefined,1)]);
    assertSameRoom(a,b);
  } finally {
    for (const close of cleanup.reverse()) await close();
  }
});

function assertSameRoom(a,b) {
  expect(a[0].id).toBe(b[0].id);
  expect(a[0].battle).toBeTruthy();
  expect(b[0].battle).toBeTruthy();
}
