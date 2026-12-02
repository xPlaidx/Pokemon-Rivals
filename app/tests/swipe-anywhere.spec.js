import { test, expect } from "@playwright/test";
// A back swipe works from anywhere on a page, including the empty part of the screen below a short one. Popups never swipe away.
const SIZES = [
  { width: 320, height: 568 },
  { width: 393, height: 852 },
  { width: 430, height: 932 },
];
async function swipe(page, x, y, dx = 210) {
  const cdp = await page.context().newCDPSession(page);
  await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x, y }] });
  for (let i = 1; i <= 7; i++) {
    await cdp.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [{ x: x + (dx * i) / 7, y }] });
    await page.waitForTimeout(20);
  }
  await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
  await cdp.detach();
  await page.waitForTimeout(400);
}
const open = async (page, size) => {
  await page.setViewportSize(size);
  await page.goto("/tests/fixtures/swipe-anywhere.html");
  await page.getByRole("button", { name: "open", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Short screen" })).toBeVisible();
};
for (const size of SIZES) {
  test(`back swipe from the empty lower screen at ${size.width}px`, async ({ page }) => {
    await open(page, size);
    const box = await page.locator("main.short-page").boundingBox();
    const low = size.height - 90; // well below the content, above the tab bar
    expect(low).toBeGreaterThan(box.y + 150);
    for (const x of [size.width * 0.4, size.width * 0.8]) {
      if (x > size.width * 0.5) await page.goto("/tests/fixtures/swipe-anywhere.html"), await page.getByRole("button", { name: "open", exact: true }).click();
      await swipe(page, x, low);
      await expect(page.locator(".screen-name")).toHaveText("list");
    }
  });
  test(`a swipe over a popup or its backdrop never dismisses it at ${size.width}px`, async ({ page }) => {
    await open(page, size);
    await page.getByRole("button", { name: "popup", exact: true }).click();
    await expect(page.getByRole("dialog", { name: "Info" })).toBeVisible();
    await swipe(page, size.width * 0.3, size.height - 90); // empty backdrop
    await swipe(page, size.width * 0.5, size.height / 2); // the popup itself
    await expect(page.getByRole("dialog", { name: "Info" })).toBeVisible();
    await expect(page.locator(".screen-name")).toHaveText("short");
    await expect(page.getByLabel("backs")).toHaveText("0");
  });
}
test("a sideways scroller keeps its own swipe", async ({ page }) => {
  await open(page, SIZES[1]);
  const b = await page.getByTestId("scroller").boundingBox();
  await swipe(page, 200, b.y + 10, -150);
  await expect(page.locator(".screen-name")).toHaveText("short");
});
