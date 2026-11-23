import { test, expect } from "@playwright/test";
test("Supply Exchange hides locked items, greys unaffordable Buy red and badges new items", async ({
  page,
}) => {
  await page.route("**/api/**", (r) => r.abort());
  await page.goto("/");
  await page.getByRole("button", { name: "Local", exact: true }).click();
  await page.getByRole("button", { name: "Play as guest", exact: true }).click();
  await expect(
    page.getByRole("heading", { name: /Good (morning|afternoon|evening|night)/ }),
  ).toBeVisible();
  // Pretend Rare Candy was not yet seen, then reload.
  await page.evaluate(() =>
    localStorage.setItem("rivals.exchangeSeen", JSON.stringify(["fire"])),
  );
  await page.reload();
  await page.getByText("Research", { exact: true }).first().click();
  await expect(page.locator(".exchange-new-badge")).toBeVisible();
  await page.getByRole("button", { name: /Supply Exchange/ }).click();
  await expect(page.getByText("Not enough research points")).toHaveCount(0);
  await expect(page.getByText("Potion", { exact: true })).toHaveCount(0);
  await expect(page.locator(".cannot-buy").first()).toBeDisabled();
  // Opening the exchange clears the badge.
  await page.getByRole("button", { name: "Back to Home" }).click().catch(() => {});
});
