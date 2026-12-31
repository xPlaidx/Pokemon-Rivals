import { test, expect } from "@playwright/test";
import { setup } from "../server/test-support/hoenn-journey.js";
import { GUEST_KEY, SIMULATED_KEY } from "../src/guest.js";

async function openFrontier(page, { castleAfterWin = false } = {}) {
  const { store } = setup(), d = JSON.parse(store.getItem(GUEST_KEY)), p = d.player;
  Object.assign(p, { simulated: true, simRegionLock: true, currentRegion: "kanto", regionsOpen: [], regionChampions: [] });
  p.trainerBattles.rival.done = []; p.badges = [];
  for (const mon of p.party) mon.heldItem = null;
  p.tower = { bp: 22, best: 38, symbols: { silver: true }, run: null };
  if (castleAfterWin) {
    p.tower.castle = { best: 1, totalWins: 1, symbols: {}, run: {
      id: "preview-after-one", seed: 818, wins: 1, phase: "ready", startedAt: Date.now(), cp: 8, scouted: null, loan: null,
      team: p.party.slice(0, 3).map((mon, i) => ({ id: mon.id, state: { hp: i === 0 ? 114 : 182, maxhp: 182, status: "", pp: i === 0 ? { psychic: 7, thunderbolt: 12 } : {} } })),
    } };
  }
  await page.addInitScript(({ d, key }) => {
    localStorage.setItem("rivals.mode", "simulated");
    localStorage.setItem(key, localStorage.getItem(key) || JSON.stringify(d));
    localStorage.setItem("rivals.whats-changed.v1", "999.9.9");
    localStorage.setItem("rivals.appearance", "dark");
    localStorage.setItem(`rivals.egg-notice.v1:simulated:${d.player.trainerId || d.player.name}`, "999");
  }, { d, key: SIMULATED_KEY });
  await page.goto("/");
  await expect(page.locator(".opening-animation")).toHaveCount(0);
  const close = page.getByRole("button", { name: "Close what's changed" });
  if (await close.isVisible()) await close.click();
  const later = page.getByRole("button", { name: "Later", exact: true });
  if (await later.isVisible()) await later.click();
  await page.getByRole("navigation", { name: "Main navigation" }).getByRole("button", { name: /^Battles/ }).click();
  await page.getByRole("button", { name: "Explore the Frontier" }).click();
}
async function enter(page, name) {
  await page.getByRole("button", { name: new RegExp(name) }).click();
  const picker = page.getByRole("dialog", { name: `Enter the ${name}` });
  const party = picker.locator(".party-slots > button");
  for (const i of [0, 1, 2]) await party.nth(i).click();
  await picker.getByRole("button", { name: "Start (free run)" }).click();
}
async function shot(page, name) {
  if (!process.env.FRONTIER_SHOTS) return;
  await expect(page.getByText("Eggs received", { exact: true })).toHaveCount(0, { timeout: 8500 });
  await page.screenshot({ path: `${process.env.FRONTIER_SHOTS}/${name}.png`, scale: "css", animations: "disabled" });
}

test("the Passport is inside the Frontier and reads a historical streak without inventing records", async ({ page }) => {
  await page.setViewportSize({ width: 393, height: 852 });
  await openFrontier(page);
  const entry = page.getByRole("button",{name:/Frontier Passport/});
  await expect(entry).toContainText("1/18");
  const goals = page.getByRole("button",{name:/Goals & Achievements/});
  const tower = page.getByRole("button",{name:/Battle Tower.*Best streak/});
  const radii = await Promise.all([goals,entry,tower].map(el=>el.evaluate(e=>getComputedStyle(e.closest(".frontier-location-card") || e).borderTopLeftRadius)));
  expect(new Set(radii).size).toBe(1);
  await expect(goals.locator("svg")).toHaveCount(0);
  await expect(entry.locator("svg")).toHaveCount(0);
  for (const width of [320,393,430]) {
    await page.setViewportSize({width,height:852});
    const [g,p] = await Promise.all([goals.boundingBox(),entry.boundingBox()]);
    expect(Math.abs(g.width-p.width)).toBeLessThan(1);
    expect(Math.abs(g.y-p.y)).toBeLessThan(1);
    expect(p.x).toBeGreaterThan(g.x);
    expect(await entry.evaluate(el=>el.scrollWidth<=el.clientWidth+1)).toBe(true);
    expect(await goals.evaluate(el=>el.scrollWidth<=el.clientWidth+1)).toBe(true);
  }
  await page.setViewportSize({width:393,height:852});
  await goals.click();
  await expect(page.getByRole("heading",{name:"Frontier Rewards",exact:true})).toBeVisible();
  await page.getByRole("button",{name:/Back to (Battle )?Frontier/}).click();

  await expect(page.getByRole("button",{name:/Battle Tower.*Best streak/})).toContainText("Silver Symbol");
  await entry.evaluate(el => { for (let node=el.parentElement; node; node=node.parentElement) node.scrollTop=0; window.scrollTo(0,0); });
  await shot(page, "passport-frontier-card");
  await entry.click();
  const passport = page.locator(".passport-page");
  await expect(passport).toContainText("Best streak: 38 · At least 38 wins");
  await expect(passport.locator(".passport-sheet")).toHaveCount(5);
  await expect(passport.locator(".passport-stamp[data-earned=true]")).toHaveCount(1);
  await expect(passport.getByRole("region",{name:"Battle Tower",exact:true})).toContainText("Win battle 70");
  await page.setViewportSize({width:393,height:932});
  await shot(page, "passport-dedicated-screen");
  for (const width of [320,393,430]) {
    await page.setViewportSize({width,height:852});
    expect(await passport.evaluate(el=>el.scrollWidth <= el.clientWidth + 1)).toBe(true);
  }
  await page.getByRole("button",{name:"Back to Battle Frontier"}).click();
  await expect(entry).toBeVisible();
  await page.setViewportSize({ width: 320, height: 740 });
  for (const card of ["Battle Castle", "Battle Arcade"]) {
    const button = page.getByRole("button", { name: new RegExp(card) });
    expect(await button.evaluate(el => el.scrollWidth <= el.clientWidth)).toBe(true);
  }
});

test("Castle uses the real team picker, starts with a chosen lead and enters its own battle", async ({ page }) => {
  await page.setViewportSize({ width: 393, height: 852 });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await openFrontier(page);
  await enter(page, "Battle Castle");
  const prep = page.getByRole("dialog", { name: "Battle Castle run" });
  await expect(prep.getByRole("region", { name: "Castle service desk" })).toContainText("0 CP");
  await expect(prep.getByRole("button", { name: "Start battle" })).toBeDisabled();
  await prep.getByRole("button", { name: "Mewtwo Full HP" }).click();
  await prep.locator(".frontier-expansion-prep").scrollIntoViewIfNeeded();
  await shot(page, "battle-castle-opening");
  await prep.getByRole("button", { name: "Start battle" }).click();
  await expect(page.getByRole("heading", { name: "Battle Castle" })).toBeVisible();
  await expect(page.locator(".battle-tower-progress")).toContainText("Battle 1");
});

test("Arcade commits the result on a still board before the lead can be chosen", async ({ page }) => {
  await page.setViewportSize({ width: 393, height: 852 });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await openFrontier(page);
  await enter(page, "Battle Arcade");
  const prep = page.getByRole("dialog", { name: "Battle Arcade run" });
  await expect(prep.getByRole("group", { name: "Choose your lead Pokémon" })).toHaveCount(0);
  await expect(prep.locator(".arcade-tile.active")).toHaveCount(0);
  await expect(prep.getByRole("button", { name: "Use still board" })).toHaveCount(0);
  await prep.getByRole("button", { name: "Stop the board", exact: true }).click();
  await expect(prep.locator(".arcade-tile.active")).toHaveCount(1);
  const tile = await prep.locator(".arcade-tile.active strong").textContent();
  await expect(prep.getByRole("status")).toContainText(tile);
  await expect(prep.getByRole("button", { name: "Stop the board", exact: true })).toHaveCount(0);
  await prep.getByRole("button", { name: "Dragonite", exact: true }).click();
  await prep.locator(".frontier-expansion-prep").scrollIntoViewIfNeeded();
  await shot(page, "battle-arcade");
  await prep.getByRole("button", { name: "Start battle" }).click();
  await expect(page.getByRole("heading", { name: "Battle Arcade" })).toBeVisible();
  await expect(page.locator(".battle-tower-progress")).toContainText("Battle 1");
});

test("Castle desk displays the retained injury and affordable healing after a win", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await openFrontier(page, { castleAfterWin: true });
  const prep = page.getByRole("dialog", { name: "Battle Castle run" });
  await expect(prep.getByRole("region", { name: "Castle service desk" })).toContainText("8 CP");
  await expect(prep.getByRole("button", {name: "Mewtwo 114/182 HP"})).toBeVisible();
  await prep.getByRole("button", { name: "Mewtwo 114/182 HP" }).click();
  await prep.scrollIntoViewIfNeeded();
  await shot(page, "battle-castle");
  await prep.getByRole("button", {name: "Restore HP 6 CP"}).click();
  await expect(prep.getByRole("button", {name: "Mewtwo 182/182 HP"})).toBeVisible();
  await expect(prep.locator(".castle-desk .status-chip")).toHaveText("2 CP");
});

test("Arcade moving marker can be stopped on a visible Rain tile", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await openFrontier(page);
  await enter(page, "Battle Arcade");
  const prep = page.getByRole("dialog", { name: "Battle Arcade run" });
  const button = prep.getByRole("button", { name: "Stop the board", exact: true });
  await expect(button).toBeEnabled();
  // Observe the committed DOM tile and invoke its neighbor in the same task,
  // so machine scheduling cannot move the board between observing and tapping.
  await prep.evaluate(el => new Promise(resolve => {
    const stopAtRain = (_, observer) => {
      if (el.querySelector(".arcade-tile.active strong")?.textContent !== "Rain") return;
      observer?.disconnect();
      [...el.querySelectorAll("button")].find(b => b.textContent === "Stop the board").click();
      resolve();
    };
    const observer = new MutationObserver(stopAtRain);
    observer.observe(el, { subtree: true, attributes: true, attributeFilter: ["class"] });
    stopAtRain(null, observer);
  }));
  await expect(prep.getByRole("status")).toContainText("Both teams start in rain.");
  await prep.getByRole("button", { name: "Dragonite", exact: true }).click();
  await prep.locator(".frontier-expansion-prep").scrollIntoViewIfNeeded();
  await shot(page, "battle-arcade-rain");
});

// This suite exercises subsequent visits; the dedicated guide suite covers the first-read gate.
test.beforeEach(async({page})=>{
 await page.addLocatorHandler(page.locator(".frontier-guide").getByRole("button",{name:"Continue",exact:true}),button=>button.click());
 await page.addLocatorHandler(page.getByRole("dialog").filter({has:page.getByRole("heading",{name:"Snowpoint Lights",exact:true})}).getByRole("button",{name:"Got it",exact:true}),button=>button.click());
});
