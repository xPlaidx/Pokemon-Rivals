import { test, expect } from "@playwright/test";
import { setup } from "../server/test-support/hoenn-journey.js";
import { GUEST_KEY } from "../src/guest.js";

// Max button, capped contributions, and a project that only moves into "Working on" on the next visit.
for (const width of [320, 393]) {
  test(`Oak Lab Max button and deferred Working on at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 852 });
    const { store } = setup(),
      data = JSON.parse(store.getItem(GUEST_KEY)),
      p = data.player;
    p.pokedex.caught = Array.from({ length: 60 }, (_, i) => `mon${i}`);
    p.research = 300;
    p.oak ??= { projects: {}, trades: {} };
    p.oak.projects = {};
    await page.addInitScript((saved) => {
      localStorage.setItem("rivals.mode", "guest");
      localStorage.setItem("rivals.guest.v1", saved);
      localStorage.setItem("rivals.homeLayout.v1", JSON.stringify({ added: ["eggs"], hidden: [], order: ["eggs", "party", "research"] }));
      localStorage.setItem("rivals.tipsSeen.v1", JSON.stringify(["idle", "gym", "trainers", "research", "quests", "journal", "pokemon", "oak-lab"]));
    }, JSON.stringify(data));
    await page.goto("/");
    await expect(page.locator(".opening-animation")).toHaveCount(0);
    const got = page.getByRole("button", { name: "Got it", exact: true });
    if (await got.isVisible()) await got.click();
    const later = page.getByRole("button", { name: "Later", exact: true });
    await later.waitFor({ timeout: 5000 }).then(() => later.click()).catch(() => {});
    const open = async () => {
      await page.getByRole("button", { name: "Open research", exact: true }).click();
      await expect(page.locator(".oak-lab")).toBeVisible();
    };
    await open();
    const card = page.locator(".lab-project").first();
    await expect(card.locator(".lab-contributions button")).toHaveCount(4);
    const boxes = await card.locator(".lab-contributions button").evaluateAll((b) => b.map((e) => e.getBoundingClientRect()));
    for (const r of boxes) expect(r.width).toBeGreaterThanOrEqual(44);
    expect(Math.max(...boxes.map((r) => r.right))).toBeLessThanOrEqual(width);
    await card.getByRole("button", { name: /^Contribute 50 to/ }).click();
    await expect(card.locator(".lab-next-count b")).toHaveText("50");
    await expect(page.locator(".lab-working")).toHaveCount(0); // not moved while on the screen
    await card.getByRole("button", { name: /^Contribute all available points/ }).click();
    await expect(card.locator(".lab-next-count b")).toHaveText("300"); // Max poured in every point held
    await expect(page.locator(".lab-working")).toHaveCount(0);
    // Leave and come back: now it is listed under Working on.
    await page.getByRole("navigation", { name: "Main navigation" }).getByRole("button", { name: /^Pokémon/ }).click();
    await page.getByRole("navigation", { name: "Main navigation" }).getByRole("button", { name: /^Home/ }).click();
    await open();
    await expect(page.locator(".lab-working")).toHaveCount(1);
  });
}
