import { expect, test } from "@playwright/test";

for (const [outcome, copies] of [["hit", 6], ["-miss", 3], ["-immune", 3]]) {
  test(`Ember displays the correct flame sprites for ${outcome}`, async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "no-preference" });
    const errors = [];
    page.on("pageerror", (error) => errors.push(error.message));
    await page.goto("/tests/fixtures/battle-sprite-size.html?format=singles");
    await expect.poll(() => page.evaluate(() => window.fighterSizes?.().opponent?.visible)).toBe(true);
    await expect(page.locator("main")).toHaveAttribute("data-presenting", "false");
    await page.evaluate((outcome) => window.playMove("Ember", outcome), outcome);
    await expect(page.locator(".battle-canvas")).toHaveAttribute("data-animation-script", "Move_EMBER");
    await expect(page.locator("main")).toHaveAttribute("data-presenting", "false");
    expect(await page.evaluate(() => window.moveSprites)).toEqual(Array(copies).fill("small_ember_32x32:0"));
    expect(errors).toEqual([]);
  });
}
