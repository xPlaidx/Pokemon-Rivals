import { expect, test } from "@playwright/test";

test("battle balls use the same visible scale across Emerald, Platinum and Apricorn art", async ({ page }) => {
  await page.goto("/tests/fixtures/battle-ball.html");
  await page.waitForFunction(() => !!window.showBall);
  for (const [key, expected, source] of [
    ["emerald", [32, 32], 24],
    ["level", [32, 32], 30],
    ["platinum", [32, 32], 32],
    ["quick", [32, 32], 32],
    ["heavy", [32, 28.8], 30],
    ["timer", [32 * 18 / 19, 32], 32],
  ]) {
    const ball = await page.evaluate((key) => window.showBall(key), key);
    expect(ball.width, key).toBeCloseTo(expected[0]);
    expect(ball.height, key).toBeCloseTo(expected[1]);
    expect(ball.origin, key).toEqual([0.5, 0.5]);
    expect(ball.originalSize, key).toEqual([source, source]);
  }
  const smaller = await page.evaluate(() => window.showBall("level", 2 / 3));
  expect(smaller.width).toBeCloseTo(26.88);
  expect(smaller.height).toBeCloseTo(26.88);
});
