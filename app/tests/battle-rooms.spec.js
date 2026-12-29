import { test, expect } from "@playwright/test";
import { battleRoomFixture } from "../server/test-support/battle-room-fixture.js";

for (const path of ["Battle Rooms", "direct invite", "saved teams", "refreshed feedback", "preview builds", "preview direct invite", "preview doubles"]) test(`two phones preview teams and privately choose a lineup (${path})`, async ({browser,baseURL}) => {
  test.setTimeout(120000);
  const withPreview = path.startsWith("preview ");
  const direct = path === "direct invite" || path === "preview direct invite";
  const doubles = path === "preview doubles";
  const format = doubles ? "Doubles" : "Singles";
  const saved = path === "saved teams";
  const cleanup = [];
  try {
    const fixture = await battleRoomFixture(fn => cleanup.push(fn));
    if (saved) await seedSavedTeams(fixture);
    if (withPreview) {
      const { builds } = await fixture.ok("builds/save", { pokemonId: "LobbyHost-5", name: "Private lead", moves: ["tackle"], item: "liechiberry" }, 0);
      await fixture.ok("buildteams/save", { name: "Preview four", slots: [5,0,2,6].map(i => ({pokemonId: `LobbyHost-${i}`, buildId: i === 5 ? builds[0].id : null})) }, 0);
    }
    const open = async (index, viewport) => {
      const context = await browser.newContext({baseURL,viewport,isMobile:true,hasTouch:true});
      cleanup.push(() => context.close());
      const page = await context.newPage();
      await page.clock.setFixedTime(new Date("2026-12-12T16:00:00Z"));
      await page.addLocatorHandler(page.locator(".region-unlock-backdrop"), async popup=>popup.getByRole("button",{name:"Later",exact:true}).click());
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
        localStorage.setItem("rivals.appearance","dark");
        localStorage.setItem("rivals.refreshed-motion.v1","0");
        localStorage.setItem(`rivals.welcome.v1:${trainerId}`,"1");
        localStorage.setItem("rivals.tipsSeen.v1",JSON.stringify(["pokemon","research","journal","quests","friends"]));
      },{token:fixture.tokens[index],trainerId:profile.trainerId || profile.name});
      if (path === "refreshed feedback") await page.addInitScript(() => {
        localStorage.setItem("rivals.update-channel.v1", "beta");
        localStorage.setItem("rivals.beta-access.v1", "fixture");
        localStorage.setItem("rivals.refreshed-motion.v1", "1");
      });
      await page.addLocatorHandler(page.getByRole("button",{name:"Got it",exact:true}).and(page.locator("button:not(.ct-lineup-review button)")), async button=>button.click());
      await page.addLocatorHandler(page.getByRole("dialog",{name:"Delibird Special Delivery"}).getByRole("button",{name:"Later",exact:true}),async button=>button.click());
      await page.addLocatorHandler(page.getByRole("dialog",{name:/Season countdown|Season welcome|Season ending/}).getByRole("button",{name:"Continue",exact:true}),async button=>button.click());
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
      await hostCard.getByRole("button",{name:format,exact:true}).click();
      const openRoom = hostCard.getByRole("button",{name:`Open ${format} room`});
      for (const width of [320, 393, 700]) {
        await host.setViewportSize({width,height:760});
        const card = await hostCard.boundingBox();
        const button = await openRoom.boundingBox();
        expect(Math.abs((card.x + card.width / 2) - (button.x + button.width / 2))).toBeLessThan(2);
      }
      await host.setViewportSize({width:320,height:650});
      await openRoom.click();
      hostPicker = host.getByRole("dialog",{name:`${format} room`});
      await expect(hostPicker.getByRole("group",{name:"Battle style"})).toHaveCount(0);
    }
    const verifyEmpty = async (picker) => {
      await expect(picker.getByRole("button", {name:"Pick 6 more · 0 of 6"})).toBeDisabled();
      await expect(picker.getByRole("tab",{name:"Competitive"})).toHaveAttribute("aria-selected","true");
      await picker.getByRole("tab",{name:"Collection"}).click();
      await expect(picker.getByRole("region", {name:"Your party"}).locator('[aria-pressed="true"]')).toHaveCount(0);
    };
    const pickParty = async (picker) => {
      const party = picker.getByRole("region", {name:"Your party"});
      for (const species of ["Bulbasaur","Squirtle","Pikachu","Pidgey","Caterpie","Eevee"]) {
        await party.getByRole("button", {name:new RegExp(`^${species}, level`)}).click();
      }
    };
    await verifyEmpty(hostPicker);
    if (process.env.RIVALS_EMPTY_PREVIEW_CAPTURE && path === "preview builds") {
      await host.setViewportSize({ width:393, height:852 });
      await hostPicker.screenshot({path:process.env.RIVALS_EMPTY_PREVIEW_CAPTURE, animations:"disabled"});
    }
    if (!withPreview) await pickParty(hostPicker);
    if (saved) { await hostPicker.getByLabel("Held item for Eevee",{exact:true}).selectOption("liechiberry"); await hostPicker.getByLabel("Held item for Pidgey",{exact:true}).selectOption("none"); }
    if (withPreview) {
      await expect(hostPicker.getByRole("region", { name: "Your party" })).toBeVisible();
      await expect(hostPicker.locator(".storage-box")).toBeVisible();
      await hostPicker.getByRole("tab", { name: "Competitive" }).click();
      await expect(hostPicker.getByRole("button", { name: /Private lead, Eevee/ })).toBeEnabled();
      await hostPicker.getByRole("button", { name: /Private lead, Eevee/ }).click();
      await expect(hostPicker.getByRole("button", { name: /Private lead, Eevee, team slot/ })).toHaveAttribute("aria-pressed", "true");
      await hostPicker.getByRole("button", { name: "Team Preview four", exact: true }).click();
      await expect(hostPicker.getByRole("button", { name: /Private lead, Eevee, team slot 1/ })).toHaveAttribute("aria-pressed", "true");
      if (process.env.RIVALS_PREVIEW_CAPTURE && path === "preview builds") {
        await host.setViewportSize({ width: 393, height: 852 });
        await hostPicker.screenshot({ path: process.env.RIVALS_PREVIEW_CAPTURE, animations: "disabled" });
      }
    }
    if (withPreview) {
      await hostPicker.getByRole("tab", { name: "Collection" }).click();
      await hostPicker.getByRole("button", { name: /^Squirtle, level/ }).click();
      await hostPicker.getByRole("button", { name: /^Pidgey, level/ }).click();
      await host.setViewportSize({width:393,height:852});
      await hostPicker.getByLabel("Preview roster builds").evaluate(el=>el.scrollIntoView({block:"start"}));
      await host.screenshot({path:test.info().outputPath("roster-builds.png")});
    }
    const reveal = withPreview ? host.waitForRequest(req => /\/api\/battle-rooms(?:\/[^/]+\/preview)?$/.test(new URL(req.url()).pathname) && req.method() === "POST") : null;
    await hostPicker.getByRole("button",{name:"Reveal roster · 6 of 6"}).click();
    if (withPreview) {
      const body = (await reveal).postDataJSON();
      expect(body.roster).toEqual([5,0,2,6,1,3].map(i => `LobbyHost-${i}`));
      expect(body.builds["LobbyHost-5"]).toBeTruthy();
    }

    await expect(hostCard.getByRole("status")).toContainText("1/2 rosters submitted");
    await friendCard.getByRole("button",{name:format,exact:true}).click();
    await friendCard.getByRole("button",{name:"Join as Opponent"}).click();
    const picker = friend.getByRole("dialog",{name:`${format} room`});
    await verifyEmpty(picker);
    await pickParty(picker);
    await picker.getByRole("button",{name:"Reveal roster · 6 of 6"}).click();
    const hostPreview = hostCard.getByRole("group",{name:"LobbyRival’s revealed roster"});
    await expect(hostPreview).toContainText("Eevee");
    await expect(hostPreview.locator(":scope > span")).toHaveCount(6);
    async function lock(page, card, names) {
      await card.getByRole("button",{name:"Pick lineup"}).click();
      await expect(page.getByRole("tab",{name:"Competitive"})).toHaveAttribute("aria-selected","true");
      await page.getByRole("tab",{name:"Collection"}).click();
      const roster = page.getByRole("group",{name:"Your revealed roster"});
      for(const name of names) await roster.getByRole("button",{name,exact:true}).click();
      if (saved && page === host) await checkSavedTeams(page);
      if (withPreview && page === host) {
        await expect(roster.getByRole("button",{name:/^Eevee/})).toContainText("Private lead");
        await expect(roster.getByRole("button",{name:/^Eevee/})).toContainText("Liechi Berry");
        await expect(page.getByRole("radio",{name:"Private lead"})).toHaveCount(0);
        await expect(page.getByLabel("Held item for Eevee",{exact:true})).toHaveCount(0);
        await page.getByRole("tab",{name:"Competitive"}).click();
        await expect(page.getByRole("button",{name:/Private lead, Eevee/})).toHaveCount(0);
        await page.getByRole("tab",{name:"Collection"}).click();
        await page.getByRole("group",{name:"Your revealed roster"}).evaluate(el=>el.scrollIntoView({block:"end"}));
        await page.screenshot({path:test.info().outputPath("locked-lineup.png")});
      }
      await page.getByRole("button",{name:doubles ? "Lock lineup · 4 of 4" : "Lock lineup · 3 of 3"}).click();
    }
    if (withPreview) {
      const publicRoster = friendCard.getByRole("group", { name: "LobbyHost’s revealed roster" });
      await expect(publicRoster).toContainText("Oddish");
      await expect(publicRoster).not.toContainText("Private lead");
    }
    await lock(host,hostCard,["Eevee","Pikachu","Pidgey", ...(doubles ? ["Oddish"] : [])]);
    await expect(friendCard.getByRole("status")).toContainText("1/2 lineups locked");
    if (path === "refreshed feedback") {
      const publicRoster = friendCard.getByRole("group", { name: "LobbyHost’s revealed roster" });
      await expect(friendCard.locator(".room-lock")).toHaveText("Locked");
      await expect(publicRoster.locator(":scope > span > small")).toHaveText(["Bulbasaur", "Squirtle", "Pikachu", "Pidgey", "Caterpie", "Eevee"]);
      await expect(publicRoster.locator("button, [aria-pressed], [aria-selected]")).toHaveCount(0);
      await expect(friendCard).toContainText("Choose your 3. Your picks stay hidden.");
      await friendCard.screenshot({ path: test.info().outputPath("locked.png") });
    } else await expect(friendCard.locator(".room-lock")).toHaveCount(0);
    await lock(friend,friendCard,["Caterpie","Bulbasaur","Squirtle", ...(doubles ? ["Eevee"] : [])]);
    if (withPreview || saved) {
      // These scenarios exercise the entire preview/lock flow through the real
      // client and assert the engine's actual chosen team. Completion is the
      // server-created battle, independent of a slow UI enter animation.
      await expect.poll(async()=> (await fixture.ok("rooms",undefined,1)).some(r=>!!r.battle && r.started),{timeout:15000}).toBe(true);
    } else {
      await expect(friend.locator(".battle-layout")).toBeVisible();
      await host.getByRole("button",{name:"Enter battle",exact:true}).click();
      await expect(host.locator(".battle-layout")).toBeVisible();
    }
    const [a,b] = await Promise.all([fixture.ok("rooms",undefined,0),fixture.ok("rooms",undefined,1)]);
    assertSameRoom(a,b);
    if (withPreview) expect(a[0].battle.request.side.pokemon[0].item).toBe("liechiberry");
    if (saved) {
      expect(a[0].battle.party.map(mon => mon.id)).toEqual(["LobbyHost-2", "LobbyHost-5", "LobbyHost-3"]);
      expect(a[0].battle.request.side.pokemon[1].item).toBe("liechiberry");
      expect((await fixture.ok("me",undefined,0)).buildTeams).toHaveLength(4);
    }
  } finally {
    for (const close of cleanup.reverse()) await close();
  }
});

function assertSameRoom(a,b) {
  expect(a[0].id).toBe(b[0].id);
  expect(a[0].battle).toBeTruthy();
  expect(b[0].battle).toBeTruthy();
}

// The host reveals the first six. Oddish (6) stays in the box.
async function seedSavedTeams(fixture) {
  const { builds } = await fixture.ok("builds/save", { pokemonId: "LobbyHost-5", name: "Lead", moves: ["tackle"] }, 0);
  for (const [name, indices] of [["Outside", [6]], ["Mixed", [2,6,5]], ["Full", [2,5,3]], ["Four", [5,3,2,1]]]) {
    const slots = indices.map(i => ({ pokemonId: `LobbyHost-${i}`, buildId: i === 5 ? builds[0].id : null }));
    await fixture.ok("buildteams/save", { name, slots }, 0);
  }
}

async function checkSavedTeams(page) {
  const item = name => page.getByLabel(`Held item for ${name}`, { exact: true });
  const team = name => page.getByRole("button", { name: `Team ${name}`, exact: true });
  const review = page.getByRole("dialog", { name: "Review saved team" });
  const unchanged = async () => {
    await expect(page.getByRole("button", { name: "Lock lineup · 3 of 3" })).toBeEnabled();
    await expect(page.locator(".battle-item-name")).toHaveCount(0);
  };
  await expect(item("Eevee")).toHaveCount(0);
  await expect(item("Pidgey")).toHaveCount(0);
  await page.getByRole("tab", { name: "Competitive" }).click();

  const body = page.locator(".team-setup-body");
  expect(await body.evaluate(el => el.scrollWidth <= el.clientWidth + 1)).toBe(true);
  await team("Outside").click();
  await expect(review).toContainText("Not on your revealed roster: Oddish");
  await expect(review.getByRole("button", { name: "Replace lineup" })).toHaveCount(0);
  await page.screenshot({ path: test.info().outputPath("out-of-roster.png") });
  await review.getByRole("button", { name: "Got it" }).click();
  await expect(team("Outside")).toHaveAttribute("aria-pressed","false");
  await unchanged();

  await team("Mixed").click();
  await expect(review).toContainText("Not on your revealed roster: Oddish");
  await expect(review).toContainText("Pikachu, Eevee");
  for (const viewport of [{width:320,height:650}, {width:568,height:320}]) {
    await page.setViewportSize(viewport);
    await expect(review.getByRole("button", {name:"Replace lineup"})).toBeInViewport({ ratio: 1 });
    await page.screenshot({ path: test.info().outputPath(`review-${viewport.width}.png`) });
  }
  await page.setViewportSize({width:320,height:650});
  await review.getByRole("button", { name: "Cancel" }).click();
  await unchanged();

  await team("Four").click();
  await expect(review).toContainText("Over the 3-Pokémon limit: Squirtle");
  await page.keyboard.press("Escape");
  await expect(team("Four")).toBeFocused();
  await unchanged();

  await team("Mixed").tap();
  await expect(review).toBeVisible();
  await page.touchscreen.tap(5, 5);
  await expect(team("Mixed")).toBeFocused();
  await unchanged();

  await team("Mixed").click();
  await review.getByRole("button", { name: "Replace lineup" }).click();
  await expect(page.getByRole("button", { name: "Pick 1 more · 2 of 3" })).toBeDisabled();
  await expect(page.locator(".battle-item-name")).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Lead, Eevee, team slot 2" })).toHaveCount(0);

  await team("Full").click();
  await expect(review).toHaveCount(0);
  await expect(item("Eevee")).toHaveCount(0);
  await expect(item("Pidgey")).toHaveCount(0);
}
