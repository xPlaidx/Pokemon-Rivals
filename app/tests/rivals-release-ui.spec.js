import { test, expect } from "@playwright/test";
import { battleRoomFixture } from "../server/test-support/battle-room-fixture.js";
import { mkdir, writeFile } from "node:fs/promises";
import { join } from "node:path";

const names = ["Bulbasaur", "Squirtle", "Pikachu", "Pidgey", "Caterpie", "Eevee"];
const captureDir = process.env.RIVALS_REVIEW_CAPTURE;
async function capture(page, file, target) {
  if (!captureDir) return;
  await mkdir(captureDir,{recursive:true});
  await page.evaluate(async() => { await document.fonts.ready; await Promise.all([...document.querySelectorAll("img")].filter(img=>img.complete).map(img=>img.decode().catch(()=>{}))); });
  if (target) await target.scrollIntoViewIfNeeded();
  const frame = page.viewportSize();
  if (target) {
    const b = await target.boundingBox();
    const rect = [Math.max(1,Math.floor(b.x-3)),Math.max(1,Math.floor(b.y-3)),Math.min(frame.width-1,Math.ceil(b.x+b.width+3)),Math.min(frame.height-1,Math.ceil(b.y+b.height+3))];
    await writeFile(join(captureDir,file+".json"),JSON.stringify({...frame,rect}));
  }
  await page.screenshot({ path: join(captureDir,file+".png"), animations:"disabled", scale:"css" });
}
async function open({browser,baseURL,fixture,index,cleanup, old = false, breakdowns = false}) {
  const viewport = index === 1 ? {width:320,height:740} : {width:393,height:852};
  const ctx = await browser.newContext({baseURL,viewport,isMobile:true,hasTouch:true,reducedMotion:"reduce", colorScheme:old ? "light" : "dark"});
  cleanup.push(() => ctx.close());
  const page = await ctx.newPage();
  await page.clock.setFixedTime(new Date("2026-12-12T16:00:00Z"));
  await page.addLocatorHandler(page.locator(".region-unlock-backdrop"), async popup=>popup.getByRole("button",{name:"Later",exact:true}).click());
  await page.addLocatorHandler(page.getByRole("button",{name:"Got it",exact:true}),b=>b.click());
  await page.addLocatorHandler(page.getByRole("dialog",{name:"Delibird Special Delivery"}).getByRole("button",{name:"Later",exact:true}),b=>b.click());
  await page.addLocatorHandler(page.getByRole("dialog",{name:/Season countdown|Season welcome|Season ending/}).getByRole("button",{name:"Continue",exact:true}),b=>b.click());
  await page.route("**/api/**", async route => {
    const request = route.request();
    const url = new URL(request.url()), path = url.pathname.slice("/api/".length) + url.search;
    const body = request.method() === "GET" ? undefined : request.postDataJSON();
    const response = await fixture.call(path,body,index);
    if (old && url.pathname === "/api/health") delete response.data.friendRivalries;
    if (breakdowns && url.pathname === "/api/rooms" && Array.isArray(response.data)) for (const room of response.data) {
      if (!room.battle?.ended || !room.series) continue;
      const sample = (mon, opponent, amount) => ({
        hpUnit: "percent", teams: [
          { trainer: "LobbyHost", stats: { damageDealt: amount, damageTaken: 125, knockouts: 2, hpRestored: 18, criticalHits: 0 },
            pokemon: [{ id: "viewer", species: mon, stats: { damageDealt: amount, fieldTurns: 4 },
              moves: [{ name: "Tackle", uses: 2, hits: 2, damage: amount }] }] },
          { trainer: "LobbyRival", stats: { damageDealt: 125, damageTaken: amount, knockouts: 1, hpRestored: 24, criticalHits: 0 },
            pokemon: [{ id: "friend", species: opponent, stats: { damageDealt: 125 }, moves: [] }] },
        ],
      });
      const current = sample("Eevee", "Pikachu", 178);
      room.battle.breakdown = current;
      room.breakdowns = room.series.complete ? [
        { id: "draws-first", game: 1, breakdown: sample("Squirtle", "Caterpie", 109) },
        { id: "first-win", game: 1, breakdown: sample("Bulbasaur", "Pidgey", 137) },
        { id: room.id, game: 2, breakdown: current },
      ] : [{ id: room.id, game: 1, breakdown: sample("Bulbasaur", "Pidgey", 137) }];
    }
    await route.fulfill(response.status === 204 ? {status:204} : {status:response.status,json:response.data});
  });
  const profile = await fixture.ok("me",undefined,index);
  await page.addInitScript(({token,trainerId}) => {
    localStorage.setItem("rivals.token",token);
    localStorage.setItem("rivals.token.server","");
    localStorage.setItem("rivals.whats-changed.v1","999.9.9");
    localStorage.setItem("rivals.palette","rivals");
    localStorage.setItem(`rivals.welcome.v1:${trainerId}`,"1");
    localStorage.setItem("rivals.tipsSeen.v1",JSON.stringify(["pokemon","research","journal","quests","friends"]));
  },{token:fixture.tokens[index],trainerId:profile.trainerId || profile.name});
  const health = page.waitForResponse(response => new URL(response.url()).pathname === "/api/health" && response.ok());
  await page.goto("/");
  await page.getByRole("navigation",{name:"Main navigation"}).getByRole("button",{name:/^Battles/}).click();
  await health;
  return page;
}
const lobby = page => page.getByRole("region",{name:"Battle Rooms",exact:true});
const result = page => page.getByRole("region",{name:"Friend battle result",exact:true});
const choice = page => page.getByRole("dialog",{name:"Singles room",exact:true});
async function pickRoster(page) {
  const pick = choice(page);
  await expect(pick.getByRole("button",{name:"Pick 6 more · 0 of 6"})).toBeDisabled();
  await pick.getByRole("tab",{name:"Collection"}).click();
  const party = pick.getByRole("region",{name:"Your party"});
  for (const name of names) await party.getByRole("button",{name:new RegExp(`^${name}, level`)}).click();
  await pick.getByRole("button",{name:"Reveal roster · 6 of 6"}).click();
}
async function lock(page, indices) {
  await expect(choice(page).getByRole("tab",{name:"Collection"})).toHaveCount(0);
  await expect(choice(page).getByRole("tab",{name:"Competitive"})).toHaveCount(0);
  const roster = choice(page).getByRole("group",{name:"Your revealed roster"});
  await expect(roster.locator('[aria-pressed="true"]')).toHaveCount(0);
  for (const i of indices) await roster.getByRole("button",{name:names[i],exact:true}).click();
  await choice(page).getByRole("button",{name:"Lock lineup · 3 of 3"}).click();
}

test("Battle Rooms keep exactly one format visibly selected", async ({browser,baseURL}) => {
  const cleanup = [];
  try {
    const fixture = await battleRoomFixture(fn => cleanup.push(fn));
    const page = await open({browser,baseURL,fixture,index:0,cleanup});
    const group = lobby(page).getByRole("group",{name:"Room format"});
    for (const name of ["Singles","Triples","Quads","Doubles"]) {
      const selected = group.getByRole("button",{name,exact:true});
      await selected.click();
      await expect(selected).toHaveAttribute("aria-pressed","true");
      await expect(selected).toHaveClass(/\bprimary\b/);
      await expect(selected.locator("svg")).toHaveCount(0);
      await expect(group.locator('[aria-pressed="true"]')).toHaveCount(1);
      const other = group.locator('[aria-pressed="false"]').first();
      const fills = async button => button.evaluate(el => getComputedStyle(el).background);
      expect(await fills(selected)).not.toBe(await fills(other));
      await expect(lobby(page).getByRole("button",{name:`Open ${name} room`,exact:true})).toBeVisible();
    }
    await lobby(page).getByRole("button",{name:"Best of three",exact:true}).click();
    await group.getByRole("button",{name:"Doubles",exact:true}).click();
    await expect(group.getByRole("button",{name:"Doubles",exact:true})).toHaveAttribute("aria-pressed","true");
    await expect(lobby(page).getByRole("button",{name:"Best of three",exact:true})).toHaveAttribute("aria-pressed","true");
    await lobby(page).getByRole("heading",{name:"Battle Rooms",exact:true}).scrollIntoViewIfNeeded();
    await capture(page,"Selected-Battle-Room",group);
  } finally {
    for (const close of cleanup.reverse()) await close();
  }
});

test("Two phones play a series, restart a rematch, and view both records", async ({browser,baseURL}) => {
  test.setTimeout(100000);
  const realStats = process.env.RIVALS_TEST_REAL_BREAKDOWN === "1";
  const cleanup = [];
  try {
    const fixture = await battleRoomFixture(fn => cleanup.push(fn), realStats ? {seedPlayer: p => p.party.forEach(mon => { mon.moveIds = ["swift"]; })} : {});
    const [host,rival] = await Promise.all([0,1].map(index=>open({browser,baseURL,fixture,index,cleanup,breakdowns:!realStats})));
    await lobby(host).getByRole("button",{name:"Singles",exact:true}).click();
    await lobby(host).getByRole("button",{name:"Best of three",exact:true}).click();
    await expect(lobby(host).getByRole("button",{name:"Best of three",exact:true})).toHaveAttribute("aria-pressed","true");
    await expect(lobby(host).getByText(/First to 2 wins/)).toHaveCount(0);
    expect(await lobby(host).evaluate(el => el.nextElementSibling.getBoundingClientRect().top - el.getBoundingClientRect().bottom)).toBeGreaterThanOrEqual(12);
    await lobby(host).scrollIntoViewIfNeeded();
    if (captureDir) {
      await host.getByRole("region",{name:"Battle Stats",exact:true}).scrollIntoViewIfNeeded();
      await capture(host,"Battles-Layout");
    }
    await capture(host,"Best-of-Three",lobby(host).getByRole("group",{name:"Match length"}));
    const create = host.waitForRequest(req => new URL(req.url()).pathname === "/api/battle-rooms" && req.method() === "POST");
    await lobby(host).getByRole("button",{name:"Open Singles room"}).click();
    await expect(choice(host).getByRole("group",{name:"Team size"})).toBeVisible();
    await pickRoster(host);
    expect((await create).postDataJSON()).toMatchObject({format:"singles",bestOf:3,teamPreview:true});
    await expect(lobby(host).getByLabel("Best-of-three score")).toContainText("Game 1");
    await lobby(rival).getByRole("button",{name:"Singles",exact:true}).click();
    await lobby(rival).getByRole("button",{name:"Join as Opponent"}).click();
    await pickRoster(rival);
    await lobby(host).getByRole("button",{name:"Pick lineup",exact:true}).click();
    await lock(host,[0,1,2]);
    await lobby(rival).getByRole("button",{name:"Pick lineup",exact:true}).click();
    await lock(rival,[3,4,5]);
    await expect(host.locator(".battle-layout")).toBeVisible({timeout:15000});
    await expect(rival.locator(".battle-layout")).toBeVisible();
    const [game1] = await fixture.ok("rooms",undefined,0);
    if (realStats) for (const i of [0,1]) await fixture.ok(`rooms/${game1.id}/move`,{choice:"move 1"},i);
    await fixture.ok(`rooms/${game1.id}/leave`,{},1);
    await expect(result(host).getByLabel("Best-of-three score")).toContainText("1 : 0");
    await result(host).scrollIntoViewIfNeeded();
    await capture(host,"Rematch-Result",result(host));
    await result(host).getByRole("button",{name:"Next game",exact:true}).click();
    await expect(result(host).getByRole("status")).toContainText("Waiting");
    await result(host).getByRole("button",{name:"Withdraw",exact:true}).click();
    await expect(result(host).getByRole("button",{name:"Next game",exact:true})).toBeVisible();
    await result(rival).getByRole("button",{name:"Next game",exact:true}).click();
    await result(host).getByRole("button",{name:"Next game",exact:true}).click();
    for (const page of [host,rival]) {
      await expect(choice(page).getByRole("heading",{name:"Pick your private lineup"})).toBeVisible();
      await expect(choice(page).getByLabel("Best-of-three score")).toContainText("Game 2");
      await expect(choice(page).getByRole("tab",{name:"Collection"})).toHaveCount(0);
      await expect(choice(page).getByRole("tab",{name:"Competitive"})).toHaveCount(0);
      await expect(choice(page).getByRole("group",{name:"Your revealed roster"}).getByRole("button")).toHaveCount(6);
      await expect(choice(page).getByRole("group",{name:/’s revealed roster/}).locator("button, [aria-pressed]")).toHaveCount(0);
    }
    await lock(host,[5,4,3]);
    await lock(rival,[2,1,0]);
    await expect(host.locator(".battle-layout")).toBeVisible({timeout:15000});
    const game2 = (await fixture.ok("rooms",undefined,0)).find(r=>r.started && !r.battle.ended);
    expect(game2.id).not.toBe(game1.id);
    if (realStats) for (const i of [0,1]) await fixture.ok(`rooms/${game2.id}/move`,{choice:"move 1"},i);
    await fixture.ok(`rooms/${game2.id}/leave`,{},1);
    const finalScore = result(host).getByLabel("Best-of-three score");
    await expect(finalScore).toContainText("You won the series");
    await expect(finalScore.getByLabel("You 2, LobbyRival 0")).toContainText("2 – 0");
    await expect(result(rival).getByLabel("Best-of-three score")).toContainText("LobbyHost won the series");
    const [rematch, back] = await Promise.all([
      result(host).getByRole("button", { name: "Rematch series" }).boundingBox(),
      result(host).getByRole("button", { name: "Back to Battles" }).boundingBox()
    ]);
    expect(rematch.y + rematch.height).toBeLessThanOrEqual(back.y);
    expect(Math.abs(rematch.width - back.width)).toBeLessThan(2);
    await capture(host,"Rematch-Series",result(host));
    const comparison = result(host).getByRole("region", {name:"Compare Battlers",exact:true});
    await comparison.getByRole("button",{name:/Compare Battlers/}).click();
    await expect(comparison.getByRole("button", {name:"Game 2", exact:true})).toHaveAttribute("aria-pressed","true");
    if (realStats) {
      const actual = (await fixture.ok("rooms",undefined,0)).find(r=>r.id===game2.id);
      expect(actual.breakdowns.map(row=>row.game)).toEqual([1,2]);
      const actualDamage = actual.battle.breakdown.teams[0].stats.damageDealt;
      expect(actualDamage).toBeGreaterThan(0);
      await expect(comparison.getByText(`${actualDamage}%`).first()).toBeVisible();
      await capture(host,"Battle-Breakdown-Friends",comparison);
      await comparison.getByRole("button",{name:"Pokémon",exact:true}).click();
      const foe = actual.battle.breakdown.teams[1].pokemon[0];
      await comparison.getByRole("button",{name:new RegExp("^" + (foe.name || foe.species))}).first().click();
      await expect(comparison.getByRole("region",{name:`${foe.name || foe.species} breakdown`}).getByText("Swift",{exact:true})).toBeVisible();
      await comparison.getByRole("button",{name:"Game 1",exact:true}).click();
      await expect(comparison.getByRole("button",{name:"Game 1",exact:true})).toHaveAttribute("aria-pressed","true");
      const narrow = result(rival).getByRole("region",{name:"Compare Battlers",exact:true});
      await narrow.getByRole("button",{name:/Compare Battlers/}).click();
      await expect(narrow.getByRole("strong").filter({hasText:/^LobbyHost$/})).toBeVisible();
      expect(await rival.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
    } else {
      await expect(comparison.getByText("178%").first()).toBeVisible();
      const stats = comparison.getByRole("table", {name:"Trainer totals"});
      for (const [metric, cell, value] of [
        ["Damage dealt", 0, "178%"], ["Damage taken", 0, "125%"],
        ["Knockouts", 0, "2"], ["HP restored", 1, "24%"],
      ]) {
        const row = stats.getByRole("row").filter({has:host.getByRole("rowheader",{name:metric,exact:true})});
        await expect(row.locator(".breakdown-leading-value")).toHaveCount(1);
        await expect(row.getByRole("cell").nth(cell).locator(".breakdown-leading-value")).toContainText(value);
      }
      await expect(stats.getByRole("row").filter({hasText:"Critical hits"}).locator(".breakdown-leading-value")).toHaveCount(0);
      await expect(stats.locator(".breakdown-leading-value").filter({hasText:"✓"})).toHaveCount(0);
      if (process.env.RIVALS_BREAKDOWN_CAPTURE) {
        await comparison.scrollIntoViewIfNeeded();
        await comparison.screenshot({ path: join(process.env.RIVALS_BREAKDOWN_CAPTURE, "Friend-Battle-Breakdown.png"), animations: "disabled", scale: "css" });
      }
      await comparison.getByRole("button", {name:"Pokémon", exact:true}).click();
      await expect(comparison.getByRole("list",{name:"LobbyRival’s Pokémon"}).getByText("Pikachu",{exact:true})).toBeVisible();
      await comparison.getByRole("button", {name:/^Pikachu/}).click();
      await expect(comparison.getByRole("region",{name:"Pikachu breakdown"}).getByRole("list",{name:"Moves used"})).toHaveCount(0);
      await comparison.getByRole("button", {name:"Game 1 · Try 1", exact:true}).click();
      await expect(comparison.getByText("109%").first()).toBeVisible();
      await comparison.getByRole("button", {name:"Game 1 · Try 2", exact:true}).click();
      await expect(comparison.getByText("137%").first()).toBeVisible();
    }
    await expect(result(host).getByRole("button",{name:"Rematch series",exact:true})).toBeEnabled();
    await result(host).getByRole("button",{name:"Back to Battles",exact:true}).click();
    const stats = host.getByRole("region",{name:"Battle Stats",exact:true});
    await stats.getByRole("button",{name:/Battle Stats/}).click();
    await expect(host.getByRole("heading",{name:"Battle Stats",exact:true})).toBeVisible();
    await expect(host.getByLabel("2 wins, 0 losses, 0 draws")).toBeVisible();
    await expect(host.getByLabel("1 win, 0 losses, 0 draws")).toBeVisible();
    await capture(host,"Battle-Stats",host.getByRole("region",{name:"Friend battle record"}));
    await host.getByLabel("Battle format").selectOption("doubles");
    await expect(host.getByText("No games to show yet.")).toBeVisible();
    await host.getByLabel("Battle format").selectOption("singles");
    await host.getByRole("button",{name:"Series",exact:true}).click();
    await host.getByRole("button",{name:"Head-to-head with LobbyRival",exact:true}).click();
    await expect(host.getByRole("heading",{name:"Head-to-head",exact:true})).toBeVisible();
    await expect(host.getByRole("heading",{name:"LobbyRival",exact:true})).toBeVisible();
    await capture(host,"Head-to-Head",host.locator(".rivals-opponent"));
    await host.getByRole("button",{name:"Challenge",exact:true}).click();
    const direct = host.getByRole("dialog",{name:"Battle LobbyRival",exact:true});
    await expect(direct.getByRole("button",{name:"Best of three",exact:true})).toBeVisible();
    await direct.getByRole("button",{name:"Triples",exact:true}).click();
    await expect(direct.getByRole("button",{name:"Best of three",exact:true})).toHaveCount(0);
    await direct.getByRole("button",{name:"Close",exact:true}).first().click();
    await host.getByRole("button",{name:/Back to Battle Stats/}).click();
    await host.getByRole("button",{name:/Back to Battles/}).click();
    await host.getByRole("button",{name:"LobbyRival's trainer card",exact:true}).click();
    await host.getByRole("dialog",{name:"LobbyRival's trainer card"}).getByRole("button",{name:"Head-to-head",exact:true}).click();
    await expect(host.getByRole("heading",{name:"LobbyRival",exact:true})).toBeVisible();
    for (const width of [393,320]) {
      await host.setViewportSize({width,height:852});
      expect(await host.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
    }
    // Both can later revisit the completed game's old results to start a new series.
    await host.getByRole("button",{name:/Back to Battles/}).click();
    await host.getByRole("button",{name:"View result",exact:true}).last().click();
    await result(host).getByRole("button",{name:"Rematch series",exact:true}).click();
    await result(rival).getByRole("button",{name:"Rematch series",exact:true}).click();
    await expect(choice(rival).getByRole("heading",{name:"Pick your preview roster"})).toBeVisible();
    await expect(choice(rival).getByRole("button",{name:"Pick 6 more · 0 of 6"})).toBeDisabled();
  } finally {
    for (const close of cleanup.reverse()) await close();
  }
});

test("Older servers don’t show controls they can’t handle",async({browser,baseURL}) => {
  const cleanup = [];
  try {
    const fixture = await battleRoomFixture(fn => cleanup.push(fn));
    const page = await open({browser,baseURL,fixture,index:0,cleanup,old:true});
    await expect(page.getByRole("region",{name:"Battle Stats",exact:true})).toHaveCount(0);
    await lobby(page).getByRole("button",{name:"Singles",exact:true}).click();
    await expect(lobby(page).getByRole("button",{name:"Best of three",exact:true})).toHaveCount(0);
    await expect(lobby(page).getByRole("button",{name:"Open Singles room",exact:true})).toBeEnabled();
  } finally {
    for (const close of cleanup.reverse()) await close();
  }
});
