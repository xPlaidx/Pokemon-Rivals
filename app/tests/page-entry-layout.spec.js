import { expect, test } from "@playwright/test";
import { setup } from "../server/test-support/hoenn-journey.js";
import { GUEST_KEY } from "../src/guest.js";

for (const [label, size] of Object.entries({
  phone: { width: 393, height: 852 },
  landscape: { width: 852, height: 393 },
})) test(`Tab columns and sticky insets are final on arrival: ${label}`, async ({ page }) => {
  const { store } = setup();
  const save = JSON.parse(store.getItem(GUEST_KEY));
  Object.assign(save.player, { currentRegion: "kanto", regionsOpen: [], regionChampions: [], badges: [] });
  save.player.trainerBattles.rival.done = [];
  save.player.items.potion = 3;
  await page.setViewportSize(size);
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.route("**/api/**", route => route.abort());
  await page.addInitScript(({ key, save }) => {
    Object.assign(localStorage, {
      [key]: JSON.stringify(save), "rivals.mode": "guest",
      "rivals.update-channel.v1": "beta", "rivals.beta-access.v1": "fixture",
      "rivals.refreshed-motion.v1": "1", "rivals.menuPreview.v1": "1",
      "rivals.whats-changed.v1": "999.9.9",
    });
  }, { key: GUEST_KEY, save });
  await page.goto("/", {waitUntil:"domcontentloaded"});
  const nav = page.getByRole("navigation", { name: "Main navigation" });
  await expect(nav).toBeVisible({timeout:15000});
  await expect(page.locator(".opening-animation")).toHaveCount(0);
  const destinations = [
    [nav.getByRole("button", { name: /^Items/ }), "items"],
    [page.getByRole("tab", { name: /^Pokémart/ }), "mart"],
    [nav.getByRole("button", { name: /^Pokémon/ }), "collection"],
    [nav.getByRole("button", { name: /^Expeditions/ }), "explore"],
    [nav.getByRole("button", { name: /^Battles/ }), "friends"],
    [nav.getByRole("button", { name: /^Home/ }), "home"],
  ];
  for (const [button, route] of destinations) {
    await page.evaluate(route => {
      const main = document.querySelector("#main");
      window.entryFrames = new Promise(resolve => {
        const frames = [];
        const sample = () => {
          const { x, width } = main.getBoundingClientRect();
          const style = getComputedStyle(main);
          const topbar = document.querySelector(".topbar");
          frames.push({ x, width, left: style.paddingLeft,
            actualHeader: topbar.offsetHeight, headerInset: style.getPropertyValue("--rivals-topbar-height").trim() });
          if (frames.length >= 23) resolve(frames);
          else requestAnimationFrame(sample);
        };
        const observer = new MutationObserver(() => {
          if (!main.classList.contains("screen-" + route)) return;
          observer.disconnect();
          sample(); // Before the first paint of the destination.
        });
        observer.observe(main, { attributes: true, attributeFilter: ["class"] });
      });
    }, route);
    await button.first().click({timeout:8000});
    await expect(page.locator("#main")).toHaveClass(new RegExp(`screen-${route}`));
    const frames = await page.evaluate(() => window.entryFrames);
    const final = frames.at(-1);
    for (const f of frames) {
      expect(Math.abs(f.x - final.x), `${route} horizontal position`).toBeLessThan(.75);
      expect(Math.abs(f.width - final.width), `${route} width`).toBeLessThan(.75);
      expect(f.left).toBe(final.left);
      expect(f.headerInset, `${route} sticky inset`).toBe(f.actualHeader ? `${f.actualHeader}px` : "0px");
    }
  }
});
