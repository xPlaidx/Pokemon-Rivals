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

for (const [move, frame] of [
  ["Hyper Beam", "orbs_8x8:0"],
  ["Dragon Rage", "small_ember_32x32:0"],
  ["Razor Leaf", "razor_leaf_32x16:0"],
  ["Magical Leaf", "razor_leaf_32x16:0"],
  ["Water Pulse", "blue_ring_2_16x32:0"],
]) {
  test(`${move} launches visibly on a miss without spawning impact sprites`, async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "no-preference" });
    await page.goto("/tests/fixtures/battle-sprite-size.html?format=singles");
    await expect.poll(() => page.evaluate(() => window.fighterSizes?.().opponent?.visible)).toBe(true);
    const arena = page.locator("main");
    await expect(arena).toHaveAttribute("data-presenting", "false");
    await page.evaluate((move) => window.playMove(move, "-miss"), move);
    await expect(page.locator(".battle-canvas")).toHaveAttribute("data-animation", move);
    await expect(arena).toHaveAttribute("data-presenting", "false");
    const frames = await page.evaluate(() => window.moveSprites);
    expect(frames.length).toBeGreaterThan(0);
    expect([...new Set(frames)]).toEqual([frame]);
  });
}
