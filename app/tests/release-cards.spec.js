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
  await page.setViewportSize({ width: 393, height: 852 });
  await page.emulateMedia({reducedMotion:"reduce",colorScheme:"dark"});
  await page.clock.setFixedTime(new Date("2026-12-20T15:00:00Z"));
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
  }, { key: GUEST_KEY, data, seen: "5.7.0" });
  await page.route("**/api/**", route => route.abort());
  await page.goto("/");
  const latest = changelog[0];
  const dialog = page.getByRole("dialog", { name: "What's changed" });
  await expect(dialog.getByRole("heading", { name: releaseLabel(latest.version) })).toBeVisible();
  await expect(page.locator(".opening-animation")).toHaveCount(0);
  await expect(dialog.locator(".rn-item")).toHaveCount(latest.items.length);
  await expect(dialog.locator(".rn-feature-group")).toHaveCount(4);
  await expect(dialog.getByRole("heading",{name:"Battle Pyramid",exact:true})).toHaveCount(1);
  await expect(dialog.getByRole("region",{name:"Battle Pyramid",exact:true}).locator(".rn-item")).toHaveCount(4);
  if(process.env.RIVALS_NOTES_QA) await dialog.screenshot({path:process.env.RIVALS_NOTES_QA+"/grouped-update-393.png",scale:"css",animations:"disabled"});
  expect(await dialog.locator(".rn-item").first().evaluate(el => el.scrollWidth <= el.clientWidth)).toBe(true);
  await dialog.getByRole("button", { name: "Got it", exact: true }).click();
  const nav = page.getByRole("navigation", { name: "Main navigation" });
  await nav.getByRole("button", { name: "Battles", exact: true }).click();
  await page.getByRole("button", { name: "Settings", exact: true }).click();
  await page.getByRole("button", { name: /^What's New/ }).click();
  const entries = page.locator(".whats-new-entry");
  await expect(entries.first().locator(".rn-item")).toHaveCount(latest.items.length);
  await expect(entries.first().locator(".rn-feature-group")).toHaveCount(4);
  const prior=entries.filter({has:page.getByRole("heading",{name:"Version 5.7.3",exact:true})});
  await expect(prior.locator(".rn-feature-group")).toHaveCount(1);
  await expect(prior.getByRole("region",{name:"Battle Pyramid",exact:true}).locator(".rn-item")).toHaveCount(5);
  const mixed=entries.filter({has:page.getByRole("heading",{name:"Version 5.7.1",exact:true})});
  await expect(mixed.locator(".rn-feature-heading h4")).toHaveText(["Battle Frontier","Battle Pyramid","Friends & Messages","Battles"]);
  const major=entries.filter({has:page.getByRole("heading",{name:"Version 5.7.0",exact:true})});
  await expect(major.locator(".rn-feature-heading h4")).toHaveText(["Battle Pyramid","Battle Frontier","Friend battles","General improvements"]);
  await expect(major.getByRole("region",{name:"Battle Pyramid",exact:true}).locator(".rn-item")).toHaveCount(6);
  if(process.env.RIVALS_NOTES_QA){
    await entries.first().screenshot({path:process.env.RIVALS_NOTES_QA+"/grouped-history-393.png",scale:"css",animations:"disabled"});
    await page.setViewportSize({width:393,height:1100});
    await mixed.scrollIntoViewIfNeeded();
    await mixed.screenshot({path:process.env.RIVALS_NOTES_QA+"/grouped-mixed-393.png",scale:"css",animations:"disabled"});
  }
  for(const width of [320,852]){
    await page.setViewportSize({width,height:width===320?568:393});
    expect(await mixed.evaluate(el=>[...el.querySelectorAll(".rn-feature-group,.rn-item")].every(x=>x.scrollWidth<=x.clientWidth+1))).toBe(true);
  }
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
