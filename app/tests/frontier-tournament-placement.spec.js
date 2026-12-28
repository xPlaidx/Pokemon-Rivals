import { test, expect } from "@playwright/test";
import { setup } from "../server/test-support/hoenn-journey.js";
import { GUEST_KEY, SIMULATED_KEY } from "../src/guest.js";

test.beforeEach(async ({ page }) => {
  await page.clock.setFixedTime(Date.UTC(2026, 11, 17, 18));
});

async function battles(page) {
  const { store } = setup();
  const save = JSON.parse(store.getItem(GUEST_KEY));
  Object.assign(save.player, {
    simulated: true,
    simRegionLock: true,
    currentRegion: "kanto",
    regionsOpen: [],
    regionChampions: [],
  });
  save.player.badges = [];
  save.player.trainerBattles.rival.done = [];
  save.player.tower = { bp: 40, best: 14, symbols: {}, run: null };
  await page.addInitScript(({ save, key }) => {
    localStorage.setItem("rivals.mode", "simulated");
    localStorage.setItem(key, JSON.stringify(save));
    localStorage.setItem("rivals.whats-changed.v1", "999.9.9");
    localStorage.setItem("rivals.palette", "rivals");
    localStorage.setItem("rivals.tipsSeen.v1", JSON.stringify(["pokemon","research","journal","quests","friends"]));
    localStorage.setItem("rivals.egg-notice.v1:simulated:" + (save.player.trainerId || save.player.name), "99");
  }, { save, key: SIMULATED_KEY });
  await page.emulateMedia({ colorScheme: "dark", reducedMotion: "reduce" });
  await page.goto("/",{waitUntil:"domcontentloaded"});
  const close = page.getByRole("button", { name: "Close what's changed" });
  if (await close.isVisible()) await close.click();
  const later = page.getByRole("button", {name:"Later",exact:true});
  if (await later.isVisible()) await later.click();
  await page.getByRole("navigation", { name: "Main navigation" }).getByRole("button", { name: /^Battles/ }).click();
}

const cardFor = (page, title) => page.locator("section").filter({has:page.getByRole("heading", {name:title, exact:true})}).last();

for (const width of [320, 393, 430]) {
  test(`Tournament sits directly below Frontier; Passport stays inside Frontier at ${width}px`, async ({ page }, info) => {
    await page.setViewportSize({ width, height: width === 320 ? 740 : 852 });
    await battles(page);
    const frontier = page.getByRole("region", { name: "Battle Frontier", exact:true });
    const tournament = cardFor(page, "World Tournament");
    await expect(frontier).toBeVisible();
    await expect(tournament).toBeVisible();
    await expect(page.getByText("Frontier Passport", { exact:true })).toHaveCount(0);
    expect(await frontier.evaluate((section) => section.nextElementSibling?.textContent)).toContain("World Tournament");
    for (const card of [frontier, tournament]) {
      expect(await card.evaluate((el) => {
        const rect = el.getBoundingClientRect();
        return rect.left >= 0 && rect.right <= innerWidth && el.scrollWidth <= el.clientWidth + 1;
      })).toBe(true);
    }
    await frontier.scrollIntoViewIfNeeded();
    if (width === 393) await page.screenshot({path:info.outputPath("battles-world-tournament-placement.png"), animations:"disabled", scale:"css"});
    await frontier.getByRole("button", { name: "Explore the Frontier" }).click();
    await expect(page.getByRole("heading", { name:"Battle Frontier", exact:true })).toBeVisible();
    for (const name of ["Frontier Passport", "Battle Castle", "Battle Arcade"]) {
      await expect(name === "Frontier Passport" ? page.getByRole("button",{name:/Frontier\s*Passport/}) : page.getByRole("region", {name,exact:true})).toBeVisible();
    }
    if (width === 393) {
      await page.getByRole("button",{name:/Frontier Passport/}).scrollIntoViewIfNeeded();
      await page.screenshot({path:info.outputPath("frontier-expansion-placement.png"), animations:"disabled", scale:"css"});
      await page.getByRole("button", {name:"Back to Battles"}).click();
      await tournament.getByRole("button", {name:"View tournaments"}).click();
      await expect(page.getByRole("heading", {name:"World Tournament",exact:true})).toBeVisible();
      await page.screenshot({path:info.outputPath("world-tournament-solo.png"), animations:"disabled", scale:"css"});
    }
  });
}

test("older signed-in servers keep original Frontier, without showing unsupported new modes", async ({ page }) => {
  const { battleRoomFixture } = await import("../server/test-support/battle-room-fixture.js");
  const cleanup = [];
  const f = await battleRoomFixture(fn=>cleanup.push(fn), {seedPlayer(p){
    p.trainerBattles = {rival:{done:["champion"]}};
    p.regionsOpen = ["johto"];
  }});
  try {
    const attemptedNewMode = [];
    await page.emulateMedia({colorScheme:"dark",reducedMotion:"reduce"});
    const profile = await f.ok("me",undefined,0);
    await page.addInitScript(({token,trainerId})=>{
      localStorage.setItem("rivals.token",token);
      localStorage.setItem("rivals.token.server","");
      localStorage.setItem("rivals.whats-changed.v1","999.9.9");
      localStorage.setItem("rivals.palette","rivals");
      localStorage.setItem("rivals.tipsSeen.v1",JSON.stringify(["pokemon","research","journal","quests","friends"]));
      localStorage.setItem("rivals.welcome.v1:"+trainerId,"1");
    },{token:f.tokens[0],trainerId:profile.trainerId || profile.name});
    await page.route("**/api/**",async route=>{
      const req=route.request();
      const u=new URL(req.url());
      const path=u.pathname.replace("/api/","")+u.search;
      if(/^(tournament|castle|arcade)\//.test(path)) attemptedNewMode.push(path);
      const result=await f.call(path,req.method()==="GET"?undefined:req.postDataJSON(),0);
      if (result.data && typeof result.data === "object") {
        delete result.data.worldTournament;
        delete result.data.worldTournamentCompetitive;
        delete result.data.frontierExpansion;
        if (result.data.player) {
          delete result.data.player.worldTournament;
          delete result.data.player.worldTournamentCompetitive;
          delete result.data.player.frontierExpansion;
        }
      }
      await route.fulfill(result.status===204?{status:204}:{status:result.status,json:result.data});
    });
    await page.goto("/",{waitUntil:"domcontentloaded"});
    const health = page.waitForResponse(r=>new URL(r.url()).pathname === "/api/health" && r.ok());
    await page.getByRole("navigation",{name:"Main navigation"}).getByRole("button",{name:/^Battles/}).click();
    await health;
    const overview=page.getByRole("region",{name:"Battle Frontier",exact:true});
    await expect(overview).toBeVisible();
    await expect(page.getByRole("region",{name:"World Tournament",exact:true})).toHaveCount(0);
    await overview.getByRole("button",{name:"Explore the Frontier"}).click();
    for(const venue of ["Tower","Factory","Hall"]) await expect(page.getByRole("button",{name:new RegExp("Battle "+venue)})).toBeVisible();
    await expect(page.getByRole("region",{name:"Battle Castle",exact:true})).toHaveCount(0);
    await expect(page.getByRole("region",{name:"Battle Arcade",exact:true})).toHaveCount(0);
    expect(attemptedNewMode).toEqual([]);
  } finally {
    await page.close();
    for(const close of cleanup.reverse()) await close();
  }
});

test("the signed-in Tournament card is ready with Battles even while health is pending", async ({ page }) => {
  const { battleRoomFixture } = await import("../server/test-support/battle-room-fixture.js");
  const cleanup = [];
  const f = await battleRoomFixture(fn => cleanup.push(fn), { seedPlayer(p) {
    p.trainerBattles = { rival:{ done:["champion"] } };
    p.regionsOpen = ["johto"];
  }});
  let releaseHealth;
  const healthGate = new Promise(resolve => { releaseHealth = resolve; });
  try {
    const profile = await f.ok("me", undefined, 0);
    expect(profile.worldTournamentCompetitive).toBe(1);
    await page.emulateMedia({ reducedMotion:"reduce" });
    await page.addInitScript(({ token, trainerId }) => {
      localStorage.setItem("rivals.token", token);
      localStorage.setItem("rivals.token.server", "");
      localStorage.setItem("rivals.whats-changed.v1", "999.9.9");
      localStorage.setItem("rivals.tipsSeen.v1", JSON.stringify(["pokemon","research","journal","quests","friends"]));
      localStorage.setItem("rivals.welcome.v1:" + trainerId, "1");
    }, { token:f.tokens[0], trainerId:profile.trainerId || profile.name });
    await page.route("**/api/**", async route => {
      const req = route.request(), u = new URL(req.url());
      if (u.pathname === "/api/health") await healthGate;
      const path = u.pathname.replace("/api/", "") + u.search;
      const result = await f.call(path, req.method() === "GET" ? undefined : req.postDataJSON(), 0);
      await route.fulfill(result.status === 204 ? { status:204 } : { status:result.status, json:result.data });
    });
    await page.goto("/", { waitUntil:"domcontentloaded" });
    await page.getByRole("navigation", { name:"Main navigation" }).getByRole("button", { name:/^Battles/ }).click();
    const overview = page.getByRole("region", { name:"Battle Frontier", exact:true });
    const card = page.getByRole("region", { name:"World Tournament", exact:true });
    await expect(overview).toBeVisible();
    await expect(card).toBeVisible({ timeout:2500 });
    expect(await overview.evaluate(el => el.nextElementSibling?.getAttribute("aria-label"))).toBe("World Tournament");

    // It remains a fully usable link without waiting for a background health response.
    await card.getByRole("button", { name:"View tournaments" }).click();
    await expect(page.getByRole("heading", { name:"World Tournament", exact:true })).toBeVisible();
    releaseHealth();
    await page.getByRole("button", { name:"Back to Battles" }).click();
    await expect(card).toBeVisible();
  } finally {
    releaseHealth();
    await page.close();
    for (const close of cleanup.reverse()) await close();
  }
});
