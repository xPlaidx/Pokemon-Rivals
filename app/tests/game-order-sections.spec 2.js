import { test, expect } from "@playwright/test";
import { setup } from "../server/test-support/hoenn-journey.js";
import { GUEST_KEY } from "../src/guest.js";
import { journeyChapters } from "../shared/location-journey.js";
import { regionBadges } from "../shared/region-progress.js";
import { areasOf } from "../shared/expeditions.js";
test("all three region dropdowns name their contents at phone widths", async ({
  page,
}) => {
  page.setDefaultTimeout(10000);
  const { store } = setup(),
    d = JSON.parse(store.getItem(GUEST_KEY));
  d.player.regionsOpen = ["johto", "hoenn"];
  d.player.regionChampions = ["kanto", "johto", "hoenn"];
  d.player.badges = ["kanto", "johto", "hoenn"].flatMap(r => regionBadges(r).map(b => b.id));
  d.player.trainerBattles.rival.done = ["champion", "champion-johto", "champion-hoenn"];
  d.player.currentRegion = "kanto";
  const errors = [],
    calls = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.route("**/api/**", (r) => {
    calls.push(r.request().url());
    return r.abort();
  });
  await page.addInitScript(
    ({ d }) => {
      localStorage.setItem("rivals.mode", "guest");
      localStorage.setItem("rivals.guest.v1", JSON.stringify(d));
      localStorage.setItem("rivals.whats-changed.v1", "1.0.17");
      localStorage.setItem(
        "rivals.tipsSeen.v1",
        JSON.stringify([
          "pokemon",
          "gym",
          "trainers",
          "idle",
          "research",
          "journal",
          "oak-lab",
        ]),
      );
    },
    { d },
  );
  await page.goto("/");
  await expect(
    page.getByRole("navigation", { name: "Main navigation" }),
  ).toBeVisible();
  await expect(page.locator(".opening-animation")).toHaveCount(0);
  await page.getByRole("dialog").getByRole("button", { name: "Continue", exact: true }).click();
  for (const region of ["kanto", "johto", "hoenn"]) {
    await page
      .getByRole("navigation", { name: "Main navigation" })
      .getByRole("button", { name: /^Expeditions/ })
      .click();
    await page
      .locator(".expedition-region")
      .filter({ hasText: region.charAt(0).toUpperCase() + region.slice(1) })
      .click();
    const titles = page.locator(".chapter-head .journey-title strong");
    await expect(titles).toHaveText(
      journeyChapters(areasOf(region), region).map((c) => c.title),
    );
    for (const [width, height] of [
      [320, 640],
      [393, 852],
      [852, 393],
    ]) {
      await page.setViewportSize({ width, height });
      expect(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
      ).toBe(true);
    }
    await page.setViewportSize({ width: 393, height: 852 });
    await page.evaluate(async () => {
      await document.fonts.ready;
      await Promise.allSettled(
        document
          .getAnimations()
          .filter((a) => a.effect?.getComputedTiming().iterations !== Infinity)
          .map((a) => a.finished),
      );
    });
    await page.screenshot({ path: `work/game-order-${region}.png` });
  }
  expect(errors).toEqual([]);
  expect(calls).toEqual([]);
});
