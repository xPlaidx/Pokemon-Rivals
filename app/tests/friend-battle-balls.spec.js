import { test, expect } from "@playwright/test";
import { setup } from "../server/test-support/hoenn-journey.js";
import { GUEST_KEY } from "../src/guest.js";
import { mkdirSync } from "node:fs";
// Friend battles (here against a simulated rival) show team counters at three phone widths. Doubles only shows the opposing team.
const nav = (page, name) => page.getByRole("navigation", { name: "Main navigation" }).getByRole("button", { name: new RegExp(`^${name}(,|$)`) });
function fixture() {
  const { store } = setup(), d = JSON.parse(store.getItem(GUEST_KEY));
  Object.assign(d.player, { currentRegion: "kanto", regionsOpen: [], regionChampions: [], simulated: true });
  d.player.party.slice(1).forEach(mon=>mon.heldItem=null); // Friend item clause: one copy of Leftovers.
  return d;
}
async function enter(page, d) {
  await page.addInitScript(([d]) => {
    localStorage.setItem("rivals.mode", "simulated");
    if (!localStorage.getItem("rivals.guest.v1")) localStorage.setItem("rivals.guest.v1", JSON.stringify(d));
    if (!localStorage.getItem("rivals.simulated.v1")) localStorage.setItem("rivals.simulated.v1", JSON.stringify(d));
    localStorage.setItem("rivals.whats-changed.v1", "9.9.9");
    localStorage.setItem("rivals.game-preferences.v1", JSON.stringify({ battleSpeed: 3 }));
    localStorage.setItem("rivals.tipsSeen.v1", JSON.stringify(["pokemon", "research", "oak-lab", "journal", "quests", "friends"]));
  }, [d]);
  await page.goto("/");
  await expect(page.locator(".opening-animation")).toHaveCount(0);
  const close = page.getByRole("button", { name: "Close what's changed" });
  if (await close.isVisible()) await close.click();
  await page.locator(".region-unlock-backdrop").getByRole("button", { name: "Later" }).click({ timeout: 1500 }).catch(() => {});
  mkdirSync("work/fb", { recursive: true });
}
for (const width of [320, 393, 430]) for (const style of ["Singles", "Doubles"]) {
  test(`${style} friend battle shows the expected Poké Ball counters at ${width}px`, async ({ page }) => {
    test.setTimeout(90000);
    await page.setViewportSize({ width, height: 852 });
    await enter(page, fixture());
    await nav(page, "Battles").click();
    await page.getByRole("button", { name: "Battle", exact: true }).first().click();
    await page.getByRole("button", { name: style, exact: true }).click();
    await page.getByRole("button", { name: /Start simulated battle/ }).click();
    const rows = page.locator(".health-ball-row");
    await expect(rows).toHaveCount(style === "Doubles" ? 1 : 2, { timeout: 20000 });
    if (style === "Doubles") await expect(rows.first()).toHaveAttribute("data-side", "foe");
    await page.waitForTimeout(2500);
    await page.screenshot({ path: `work/fb/${style.toLowerCase()}-${width}.png` });
    for (const row of await rows.all()) {
      await expect(row.locator(".ball-row canvas")).toBeVisible();
      const box = await row.boundingBox(), field = await page.locator(".battle-field").boundingBox();
      // Inside the battlefield, nothing spills out.
      expect(box.x).toBeGreaterThanOrEqual(field.x - 1);
      expect(box.x + box.width).toBeLessThanOrEqual(field.x + field.width + 1);
      expect(box.y).toBeGreaterThanOrEqual(field.y - 1);
      expect(box.y + box.height).toBeLessThanOrEqual(field.y + field.height + 1);
    }
    await expect(page.locator(".health-ball-row .ball-row").first()).toHaveAttribute("aria-label", style === "Doubles" ? "4 of 4 Pokémon left" : "3 of 3 Pokémon left");
  });
}
