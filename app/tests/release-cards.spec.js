import { test, expect } from "@playwright/test";
import { setup } from "../server/test-support/hoenn-journey.js";
import { GUEST_KEY } from "../src/guest.js";
import { changelog, releaseLabel, versionNumber } from "../src/changelog.js";

test("grouped release notes use title-and-description cards in the update prompt and Settings", async ({ page }) => {
  page.setDefaultTimeout(8000);
  const { store } = setup();
  const data = JSON.parse(store.getItem(GUEST_KEY));
  Object.assign(data.player, { currentRegion: "kanto", regionChampions: [], regionsOpen: [] });
  data.player.trainerBattles.rival.done = [];
  await page.setViewportSize({ width: 320, height: 740 });
  // Promotion keeps Beta history, which is shown chronologically but can have a
  // lower version number than the previous Main. Start from the most recent
  // actual upgrade version, not the adjacent history entry.
  const previous = changelog.slice(1).filter(entry => versionNumber(entry.version) < versionNumber(changelog[0].version))
    .sort((a, b) => versionNumber(b.version) - versionNumber(a.version))[0];
  await page.addInitScript(({ key, data, seen }) => {
    localStorage.setItem("rivals.mode", "guest");
    localStorage.setItem(key, JSON.stringify(data));
    localStorage.setItem("rivals.whats-changed.v1", seen);
    localStorage.setItem("rivals.tipsSeen.v1", JSON.stringify(["pokemon", "research", "journal", "quests"]));
  }, { key: GUEST_KEY, data, seen: previous.version });
  await page.route("**/api/**", route => route.abort());
  await page.goto("/");
  const latest = changelog[0];
  const dialog = page.getByRole("dialog", { name: "What's changed" });
  await expect(dialog.getByRole("heading", { name: releaseLabel(latest.version) })).toBeVisible();
  await expect(dialog.locator(".rn-item")).toHaveCount(latest.items.length);
  expect(await dialog.locator(".rn-item").first().evaluate(el => el.scrollWidth <= el.clientWidth)).toBe(true);
  await dialog.getByRole("button", { name: "Got it", exact: true }).click();
  const nav = page.getByRole("navigation", { name: "Main navigation" });
  await nav.getByRole("button", { name: "Battles", exact: true }).click();
  await page.getByRole("button", { name: "Settings", exact: true }).click();
  await page.getByRole("button", { name: /^What's New/ }).click();
  const entries = page.locator(".whats-new-entry");
  await expect(entries.first().locator(".rn-item")).toHaveCount(latest.items.length);
  const itemRelease = entries.filter({ has: page.getByRole("heading", { name: /^Version 2\.0\.31(?: Latest)?$/ }) });
  // Historic entries beyond the eight most recent are intentionally not on this page.
  if (changelog.slice(0, 8).some(e => e.version === "2.0.31")) {
    const card = itemRelease.locator(".rn-item");
    await expect(card).toHaveCount(1);
    await expect(card).toHaveAttribute("data-tone", "shop");
    await expect(card.locator("strong")).toHaveText("Bag & Pokémart");
    await expect(card).toContainText("limited purchases");
    await expect(card).toContainText("All Items + Type");
  }
});

for (const viewport of [{ width: 320, height: 568 }, { width: 852, height: 393 }]) {
  test(`What's New scrolls the header and footer together at ${viewport.width}px`, async ({ page }) => {
    const { store } = setup();
    const data = JSON.parse(store.getItem(GUEST_KEY));
    Object.assign(data.player, { currentRegion: "kanto", regionChampions: [], regionsOpen: [] });
    data.player.trainerBattles.rival.done = [];
    await page.setViewportSize(viewport);
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.addInitScript(({ key, data, seen }) => {
      localStorage.setItem("rivals.mode", "guest");
      localStorage.setItem(key, JSON.stringify(data));
      localStorage.setItem("rivals.whats-changed.v1", seen);
      localStorage.setItem("rivals.tipsSeen.v1", JSON.stringify(["journal", "quests", "pokemon"]));
    }, { key: GUEST_KEY, data, seen: changelog[4].version });
    await page.route("**/api/**", route => route.abort());
    await page.goto("/");
    const dialog = page.getByRole("dialog", { name: "What's changed" });
    const scroller = dialog.locator(".whats-changed-scroll");
    const header = dialog.locator(".whats-changed-hero");
    const close = dialog.getByRole("button", { name: "Close what's changed" });
    const done = dialog.getByRole("button", { name: "Got it", exact: true });
    await expect(close).toBeInViewport();
    await expect(done).not.toBeInViewport();
    await expect(dialog.locator("[data-popup-pin]")).toHaveCount(0);
    const scroll = await scroller.boundingBox();
    const card = await dialog.boundingBox();
    expect(scroll.y - card.y).toBeGreaterThanOrEqual(12);
    expect(card.y + card.height - scroll.y - scroll.height).toBeGreaterThanOrEqual(12);
    expect(card.x + card.width - scroll.x - scroll.width).toBeGreaterThanOrEqual(10);
    const start = await header.boundingBox();
    const xStart = await close.boundingBox();
    const rightInset = card.x + card.width - xStart.x - xStart.width;
    const topInset = xStart.y - card.y;
    expect(rightInset).toBeGreaterThanOrEqual(16);
    expect(rightInset).toBeLessThanOrEqual(36);
    expect(topInset).toBeGreaterThanOrEqual(16);
    expect(xStart.width).toBeGreaterThanOrEqual(44);
    expect(xStart.height).toBeGreaterThanOrEqual(44);
    await close.click({ trial: true });
    await scroller.evaluate(el => { el.scrollTop = 100; });
    const moved = await header.boundingBox();
    const xMoved = await close.boundingBox();
    expect(start.y - moved.y).toBeCloseTo(100, 0);
    expect(xStart.y - xMoved.y).toBeCloseTo(100, 0);
    await expect(close).not.toBeInViewport();
    await expect(done).not.toBeInViewport();
    await scroller.evaluate(el => { el.scrollTop = el.scrollHeight; });
    await expect(done).toBeInViewport();
    await done.click();
    await expect(dialog).toHaveCount(0);
  });
}
