import { test, expect } from "@playwright/test";
import { setup } from "../server/test-support/hoenn-journey.js";
import { GUEST_KEY, SIMULATED_KEY } from "../src/guest.js";

for (const [width, height] of [[393, 852], [852, 393]]) {
  test(`Hunt stays lit during a catch at ${width}x${height}`, async ({ page }) => {
    const { store } = setup();
    const data = JSON.parse(store.getItem(GUEST_KEY));
    const p = data.player;
    Object.assign(p, { simulated: true, simRegionLock: true, currentRegion: "kanto", regionsOpen: [],
      regionChampions: [], teamIds: p.party.slice(0, 3).map(mon => mon.id), master: 3 });
    p.trainerBattles.rival.done = [];
    await page.setViewportSize({ width, height });
    await page.addInitScript(({ data, key }) => {
      localStorage.setItem("rivals.mode", "simulated");
      localStorage.setItem(key, JSON.stringify(data));
      localStorage.setItem("rivals.whats-changed.v1", "1.5.9");
      localStorage.setItem("rivals.huntMode", "on");
      localStorage.setItem("rivals.huntIntroSeen", "1");
      localStorage.setItem("rivals.game-preferences.v1", JSON.stringify({ catchShortcut: "master" }));
    }, { data, key: SIMULATED_KEY });

    await page.goto("/");
    await expect(page.locator(".opening-animation")).toHaveCount(0);
    const close = page.getByRole("button", { name: "Close what's changed" });
    if (await close.isVisible()) await close.click();
    await page.getByRole("navigation", { name: "Main navigation" }).getByRole("button", { name: /^Expeditions/ }).click();
    await page.locator(".expedition-region").filter({ hasText: "Kanto" }).click();
    await page.getByRole("button", { name: "Open Route 1", exact: true }).click();
    await page.getByRole("button", { name: /Explore Route 1/ }).first().click();
    await expect(page.locator(".battle-canvas")).toHaveAttribute("data-entry-self", "ready", { timeout: 15000 });

    const hunt = page.getByRole("button", { name: "Hunt mode" });
    await expect(hunt).toBeEnabled();
    await expect(hunt).toHaveAttribute("aria-pressed", "true");
    const pillStyle = (element) => {
      const s = getComputedStyle(element);
      return [s.opacity, s.backgroundColor, s.color, s.borderColor];
    };
    const before = await hunt.evaluate(pillStyle);
    // Sample after the disabled-style transition, while the catch animation is still running.
    await hunt.evaluate((element) => {
      new MutationObserver((mutations, observer) => {
        if (!element.disabled) return;
        observer.disconnect();
        setTimeout(() => {
          const s = getComputedStyle(element);
          window.huntWhileCatching = {
            disabled: element.disabled,
            pressed: element.getAttribute("aria-pressed"),
            style: [s.opacity, s.backgroundColor, s.color, s.borderColor],
          };
        }, 220);
      }).observe(element, { attributes: true, attributeFilter: ["disabled"] });
    });
    await page.getByRole("button", { name: /^Master Ball, / }).click();
    await expect.poll(() => page.evaluate(() => window.huntWhileCatching)).toEqual({ disabled: true, pressed: "true", style: before });
  });
}
