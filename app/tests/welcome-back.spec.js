import { expect, test } from "@playwright/test";
import { setup } from "../server/test-support/hoenn-journey.js";
import { ensureResearch } from "../shared/research-quests.js";
import { GUEST_KEY } from "../src/guest.js";

const nav = (page, name) => page.getByRole("navigation", { name: "Main navigation" })
  .getByRole("button", { name: new RegExp(`^${name}(?:,|$)`) }).click();
const recap = (page) => page.getByRole("region", { name: "Welcome Back", exact: true });
const picker = (page) => page.getByRole("combobox", { name: "Welcome Back", exact: true });
async function settings(page) {
  await nav(page, "Battles");
  await page.getByRole("button", { name: "Settings", exact: true }).click();
}
async function seed(page, previous = true, eggWaitMs = 0) {
  const { store } = setup(), data = JSON.parse(store.getItem(GUEST_KEY)), p = data.player, now = Date.now();
  Object.assign(p, { currentRegion: "kanto", regionsOpen: [], regionChampions: [], badges: [], starterPending: false, rivalPending: false });
  p.trainerBattles.rival.done = [];
  p.idleExpedition = null;
  p.idleSummary = {
    id: "qa-welcome-expedition", region: "route-1", startedAt: now - 18000000, endedAt: now - 3600000,
    reason: "Time completed", acknowledged: false, encounters: [], catches: [], evolutions: [],
    items: {}, fossils: [], itemsUsed: {}, familyCandies: {}, research: 20, money: 400,
    moneyLost: 0, candies: 0, xp: 110, ballsSpent: 0, greatSpent: 0, ultraSpent: 0, chainBefore: 0,
  };
  p.eggs = { ...(p.eggs || {}), receivedCount: 0, list: [
    { id: "qa-egg-1", tier: "common", species: "Togepi", since: now - 10000, needMs: 5000, slot: 0 },
    { id: "qa-egg-2", tier: "common", species: "Pichu", since: now - 10000, needMs: 5000, slot: 1 },
    { id: "qa-egg-storage", tier: "common", species: "Eevee", since: null, needMs: 5000 },
  ] };
  if (eggWaitMs) for (const egg of p.eggs.list) if (egg.since != null) egg.needMs = eggWaitMs;
  const q = ensureResearch(p, now);
  q.daily.picks = ["catch"];
  q.daily.stats.catches = 20;
  q.weekly.picks = [];
  const owner = JSON.stringify(["guest", p.trainerId]), snapshotKey = `rivals.welcome-back.state.v1:${owner}`;
  await page.emulateMedia({ reducedMotion: "reduce", colorScheme: "dark" });
  await page.route("**/api/**", route => route.abort());
  await page.addInitScript(({ key, data, snapshotKey, previous }) => {
    localStorage.setItem("rivals.mode", "guest");
    if (!localStorage.getItem(key)) localStorage.setItem(key, JSON.stringify(data));
    if (previous && !localStorage.getItem(snapshotKey))
      localStorage.setItem(snapshotKey, JSON.stringify({ ready: [], pending: [] }));
    localStorage.setItem("rivals.whats-changed.v1", "999.9.9");
    localStorage.setItem("rivals.tipsSeen.v1", JSON.stringify(["pokemon", "quests", "eggs", "journal", "idle", "research"]));
  }, { key: GUEST_KEY, data, snapshotKey, previous });
  await page.goto("/");
  return { owner, snapshotKey };
}

test("all Welcome Back settings are selectable, persist, and reveal exactly the ready actions", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 740 });
  await seed(page);
  await expect(recap(page).getByRole("button", { name: /Expedition finished/ })).toBeVisible();
  await expect(recap(page).getByRole("button", { name: /2 eggs hatched/ })).toHaveCount(0);
  const more = recap(page).getByRole("button", { name: "See 2 more updates" });
  await more.click();
  await expect(recap(page).getByRole("button", { name: /2 eggs hatched/ })).toBeVisible();
  await expect(recap(page).getByRole("button", { name: /1 goal reward ready/ })).toBeVisible();
  await settings(page);
  await expect(picker(page)).toHaveValue("priority");
  await picker(page).selectOption("compact");
  await nav(page, "Home");
  const summary = recap(page).getByRole("button", { name: /^Welcome Back/ });
  await expect(summary).toHaveAttribute("aria-expanded", "false");
  await summary.click();
  await expect(summary).toHaveAttribute("aria-expanded", "true");
  await expect(recap(page).getByRole("button", { name: /2 eggs hatched/ })).toBeVisible();
  for (const viewport of [{ width:320,height:740 }, { width:852,height:393 }]) {
    await page.setViewportSize(viewport);
    expect(await recap(page).evaluate(el => el.scrollWidth <= el.clientWidth + 1)).toBe(true);
  }
  await settings(page);
  await picker(page).selectOption("full");
  await page.reload();
  await expect(recap(page).getByRole("button", { name: /2 eggs hatched/ })).toBeVisible();
  await expect(recap(page).getByRole("button", { name: /Expedition finished/ })).toBeVisible();
  await expect(recap(page).getByRole("button", { name: /1 goal reward ready/ })).toBeVisible();
  await recap(page).getByRole("button", { name: /1 goal reward ready/ }).click();
  await expect(page.getByRole("heading", { name: "Journal", exact: true })).toBeVisible();
  const saved = await page.evaluate(k => JSON.parse(localStorage.getItem(k)).player, GUEST_KEY);
  expect(saved.quests.daily.claimed).not.toContain("catch");
  await nav(page, "Home");
  await recap(page).getByRole("button", { name: /2 eggs hatched/ }).click();
  await expect(page.getByRole("heading", { name: "Eggs", exact: true })).toBeVisible();
  const hatch = page.getByRole("dialog", { name: /hatched from the egg/i });
  await expect(hatch).toBeVisible();
  await hatch.getByRole("button", { name: "Continue", exact: true }).click();
  await hatch.getByRole("button", { name: "Continue", exact: true }).click();
  await expect(hatch).toHaveCount(0);
  await nav(page, "Home");
  await settings(page);
  await picker(page).selectOption("off");
  await nav(page, "Home");
  await expect(recap(page)).toHaveCount(0);
  await expect(page.getByRole("region", { name: "Ready", exact: true })).toContainText("Idle expedition finished");
  await page.reload();
  await expect(page.getByRole("region", { name: "Ready", exact: true })).toBeVisible();
  await expect(recap(page)).toHaveCount(0);
});

test("dismissing Welcome Back survives relaunch without collecting or acknowledging anything", async ({ page }) => {
  await seed(page);
  await recap(page).getByRole("button", { name: "Dismiss Welcome Back" }).click();
  await expect(recap(page)).toHaveCount(0);
  await page.reload();
  await expect(page.getByRole("region", { name: "Ready", exact: true })).toBeVisible();
  await expect(recap(page)).toHaveCount(0);
  const saved = await page.evaluate(k => JSON.parse(localStorage.getItem(k)).player, GUEST_KEY);
  expect(saved.idleSummary.acknowledged).toBe(false);
  expect(saved.eggs.list).toHaveLength(1);
  expect(saved.eggs.hatched).toHaveLength(2);
  expect(saved.quests.daily.claimed).not.toContain("catch");
});

test("existing tasks aren't mislabeled as new on first use", async ({ page }) => {
  await seed(page, false);
  await expect(page.getByRole("region", { name: "Ready", exact: true })).toBeVisible();
  await expect(recap(page)).toHaveCount(0);
  await nav(page, "Battles");
  await nav(page, "Home");
  await expect(recap(page)).toHaveCount(0);
});


test("an egg that becomes ready while backgrounded appears when Rivals is brought forward", async ({ page }) => {
  await page.clock.install({ time: new Date() });
  await seed(page, false, 180000);
  await expect(page.getByRole("region", { name: "Ready", exact: true })).toBeVisible();
  await expect(recap(page)).toHaveCount(0);
  await page.evaluate(() => {
    Object.defineProperty(document, "visibilityState", { configurable: true, value: "hidden" });
    document.dispatchEvent(new Event("visibilitychange"));
  });
  await page.clock.fastForward(185000);
  await expect(recap(page)).toHaveCount(0);
  await page.evaluate(() => {
    Object.defineProperty(document, "visibilityState", { configurable: true, value: "visible" });
    document.dispatchEvent(new Event("visibilitychange"));
  });
  await expect(recap(page).getByRole("button", { name: /2 eggs ready to hatch/ })).toBeVisible();
  await expect(recap(page).getByRole("button", { name: /Expedition finished/ })).toHaveCount(0);
});
