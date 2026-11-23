import { test, expect } from "@playwright/test";
test("Research balance saves headroom and both Lab back controls return Home", async ({
  page,
}) => {
  await page.route("**/api/**", (r) => r.abort());
  await page.goto("/");
  await page.getByRole("button", { name: "Local", exact: true }).click();
  await page
    .getByRole("button", { name: "Play as guest", exact: true })
    .click();
  await expect(
    page.getByRole("heading", { name: /Good (morning|afternoon|evening|night)/ }),
  ).toBeVisible();
  await page
    .getByRole("button", { name: "Open research", exact: true })
    .click();
  await expect(page.getByText(/Put your field research/)).toHaveCount(0);
  const balance = await page.locator(".research-balance-hero").boundingBox();
  expect(balance.height).toBeLessThan(100);
  await page.getByRole("button", { name: "Back to Home", exact: true }).click();
  await expect(
    page.getByRole("heading", { name: /Good (morning|afternoon|evening|night)/ }),
  ).toBeVisible();
  await page
    .getByRole("button", { name: "Open research", exact: true })
    .click();
  const b = await page.locator(".research-wallet").boundingBox(),
    x = b.x + 8,
    y = b.y + 110,
    cdp = await page.context().newCDPSession(page);
  await cdp.send("Input.dispatchTouchEvent", {
    type: "touchStart",
    touchPoints: [{ x, y }],
  });
  for (let i = 1; i <= 6; i++) {
    await cdp.send("Input.dispatchTouchEvent", {
      type: "touchMove",
      touchPoints: [{ x: x + 35 * i, y }],
    });
    await page.waitForTimeout(20);
  }
  await cdp.send("Input.dispatchTouchEvent", {
    type: "touchEnd",
    touchPoints: [],
  });
  await expect(
    page.getByRole("heading", { name: /Good (morning|afternoon|evening|night)/ }),
  ).toBeVisible();
  await cdp.detach();
});
test("zero-stock items disappear from the Bag", async ({ page }) => {
  await page.route("**/api/**", (r) => r.abort());
  await page.goto("/");
  await page.getByRole("button", { name: "Local", exact: true }).click();
  await page
    .getByRole("button", { name: "Play as guest", exact: true })
    .click();
  await page.getByRole("button", { name: "Open Bag", exact: true }).click();
  await page.getByRole("button", { name: "Held", exact: true }).click();
  await expect(
    page.getByRole("button", { name: "Give Oran Berry", exact: true }),
  ).toHaveCount(0);
  await expect(page.locator(".inventory-list")).toBeEmpty();
});
