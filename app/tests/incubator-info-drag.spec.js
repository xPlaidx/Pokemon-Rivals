import { test, expect } from "@playwright/test";
import { setup } from "../server/test-support/hoenn-journey.js";
import { GUEST_KEY } from "../src/guest.js";
import { addEgg } from "../shared/eggs.js";

async function openEggs(page, viewport = { width: 393, height: 650 }, shinyIncubator = false) {
  const { store } = setup();
  const data = JSON.parse(store.getItem(GUEST_KEY));
  const p = data.player;
  Object.assign(p, {
    currentRegion: "kanto", regionsOpen: [], regionChampions: [], badges: [],
    eggs: { list: [], counter: 0, breed: {}, hatched: [], incubator: 1, shinyIncubator },
  });
  p.trainerBattles.rival.done = [];
  for (let i = 0; i < 18; i++) addEgg(p, { species: "Pidgey", tier: "common" });
  await page.setViewportSize(viewport);
  await page.route("**/api/**", r => r.abort());
  await page.addInitScript(({ data, key }) => {
    localStorage.setItem("rivals.mode", "guest");
    localStorage.setItem(key, JSON.stringify(data));
    localStorage.setItem("rivals.eggsIntroSeen", "1");
    localStorage.setItem("rivals.whats-changed.v1", "999.9.9");
    localStorage.setItem("rivals.tipsSeen.v1", JSON.stringify(["pokemon", "gym", "trainers", "research", "quests", "journal", "idle", "oak-lab"]));
    const p = data.player;
    localStorage.setItem(`rivals.egg-notice.v1:guest:${p.trainerId || p.name}`, String(p.eggs.receivedCount || 0));
  }, { data, key: GUEST_KEY });
  await page.goto("/");
  await expect(page.locator(".opening-animation")).toHaveCount(0);
  await page.getByRole("navigation", { name: "Main navigation" }).getByRole("button", { name: /^Pokémon/ }).click();
  await page.getByRole("button", { name: /^Eggs waiting:/ }).click();
}

const scrollY = page => page.evaluate(() => window.scrollY);
const center = async node => {
  const b = await node.boundingBox();
  return { x: b.x + b.width / 2, y: b.y + b.height / 2 };
};

test("Incubator header shows only capacity and an info button for its current upgrade", async ({ page }) => {
  await openEggs(page);
  const heading = page.getByRole("heading", { name: /^Incubators \(0\/\d+\)$/ });
  const info = page.getByRole("button", { name: "Incubator info" });
  await expect(heading.locator("..").getByRole("button", { name: "Incubator info" })).toBeVisible();
  await expect(page.getByText("Lava-armoured shells keep every egg snug.")).toHaveCount(0);
  await info.click();
  const dialog = page.getByRole("dialog", { name: "Magma Armor Incubators" });
  await expect(dialog).toContainText("Lava-armoured shells keep every egg snug.");
  await expect(dialog).toContainText("25% faster");
  await expect(dialog.getByText(/^Each completed Battle Tower/)).toBeVisible();
  await expect(dialog).not.toContainText("Shiny Incubator:");
  await dialog.getByRole("button", { name: "Got it", exact: true }).click();
  await expect(dialog).toHaveCount(0);
});

test("Shiny Incubator keeps its odds and hatch time in Incubator info only", async ({ page }) => {
  await openEggs(page, { width: 320, height: 568 }, true);
  await expect(page.locator(".incubator-slot").getByText("Shiny", { exact: true })).toBeVisible();
  await expect(page.getByText(/the normal shiny roll misses/i)).toHaveCount(0);
  await page.getByRole("button", { name: "Incubator info" }).click();
  const dialog = page.getByRole("dialog", { name: "Magma Armor Incubators" });
  await expect(dialog.getByText(/Shiny Incubator: If the normal shiny roll misses.*separate 25% chance.*twice as long/i)).toBeVisible();
  await dialog.getByRole("button", { name: "Got it", exact: true }).click();
  await expect(page.getByText(/the normal shiny roll misses/i)).toHaveCount(0);
});

for (const viewport of [{ width: 320, height: 650 }, { width: 852, height: 393 }]) {
  test(`the pinned incubator accepts a lower egg without scrolling back at ${viewport.width}px`, async ({ page }) => {
    await openEggs(page, viewport);
    const slot = page.getByRole("button", { name: "Incubator 1: empty" });
    const dock = page.locator(".egg-incubator-dock");
    const card = page.locator(".egg-square").nth(14);
    const eggId = await card.getAttribute("data-egg-id");
    const grip = card.locator(".egg-drag-handle");
    await grip.evaluate(el => el.scrollIntoView({ block: "center", behavior: "instant" }));
    const { y, height } = await dock.boundingBox();
    const gripCenter = await center(grip);
    if (gripCenter.y < y + height + 12) {
      await page.evaluate(delta => window.scrollBy({ top: delta, behavior: "instant" }), gripCenter.y - y - height - 24);
    }
    const before = await scrollY(page);
    expect(before).toBeGreaterThan(180);
    await expect(slot).toBeInViewport();
    const from = await center(grip);
    const to = await center(slot);
    expect(from.y).toBeGreaterThan(y + height);
    expect(await slot.evaluate(el => {
      const r = el.getBoundingClientRect();
      return el.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2));
    })).toBe(true);
    const cdp = await page.context().newCDPSession(page);
    await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [from] });
    await cdp.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [to] });
    await expect(page.locator(".egg-ghost")).toBeVisible();
    await expect(slot).toHaveAttribute("data-over", "true");
    expect(await scrollY(page)).toBe(before);
    await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
    await expect(page.locator('.incubator-slot[data-drop="slot:0"]')).toHaveAttribute("data-egg-id", eggId);
    await expect(page.locator(".egg-ghost")).toHaveCount(0);
    await cdp.detach();
  });
}

test("holding an egg above the dock still scrolls upward", async ({ page }) => {
  await openEggs(page);
  const grip = page.locator(".egg-square").nth(14).locator(".egg-drag-handle");
  await grip.evaluate(el => el.scrollIntoView({ block: "center", behavior: "instant" }));
  const before = await scrollY(page);
  const from = await center(grip);
  const cdp = await page.context().newCDPSession(page);
  await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [from] });
  await cdp.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [{ x: from.x, y: 18 }] });
  await expect(page.locator(".egg-ghost")).toBeVisible();
  await expect.poll(() => scrollY(page)).toBeLessThan(before - 150);
  await cdp.send("Input.dispatchTouchEvent", { type: "touchCancel", touchPoints: [] });
  await expect(page.locator(".egg-ghost")).toHaveCount(0);
  await cdp.detach();
});

test("holding an egg near the bottom scrolls down and cancelling stops without changing egg order", async ({ page }) => {
  await openEggs(page);
  const cards = page.locator(".egg-square");
  const ids = () => cards.evaluateAll(nodes => nodes.map(node => node.dataset.eggId));
  const expected = await ids();
  const grip = cards.nth(2).locator(".egg-drag-handle");
  await grip.evaluate(el => el.scrollIntoView({ block: "center", behavior: "instant" }));
  const before = await scrollY(page);
  const from = await center(grip);
  const cdp = await page.context().newCDPSession(page);
  await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [from] });
  await cdp.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [{ x: from.x, y: 625 }] });
  await expect.poll(() => scrollY(page)).toBeGreaterThan(before + 120);
  await cdp.send("Input.dispatchTouchEvent", { type: "touchCancel", touchPoints: [] });
  await expect(page.locator(".egg-ghost")).toHaveCount(0);
  const after = await scrollY(page);
  await page.waitForTimeout(180);
  expect(await scrollY(page)).toBe(after);
  expect(await ids()).toEqual(expected);
  await cdp.detach();
});
