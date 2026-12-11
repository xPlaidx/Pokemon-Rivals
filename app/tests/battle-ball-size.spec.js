import { expect, test } from "@playwright/test";

test("battle balls use the same visible scale across Emerald, Platinum and Apricorn art", async ({ page }) => {
  await page.goto("/tests/fixtures/battle-ball.html");
  await page.waitForFunction(() => !!window.showBall);
  for (const [key, expected, source] of [
    ["emerald", [27, 27], 24],
    ["level", [27, 27], 30],
    ["platinum", [27, 27], 32],
    ["quick", [27, 27], 32],
    ["heavy", [30, 27], 30],
    ["timer", [27, 28.5], 32],
  ]) {
    const ball = await page.evaluate((key) => window.showBall(key), key);
    expect([ball.width, ball.height], key).toEqual(expected);
    expect(ball.origin, key).toEqual([0.5, 0.5]);
    expect(ball.originalSize, key).toEqual([source, source]);
  }
  const smaller = await page.evaluate(() => window.showBall("level", 2 / 3));
  expect([smaller.width, smaller.height]).toEqual([18, 18]);
});
