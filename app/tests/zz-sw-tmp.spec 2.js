import { test } from "@playwright/test";
test("sw", async ({ page }) => {
  await page.route("**/api/**", (r) => r.abort());
  await page.goto("/");
  await page.getByRole("button", { name: "Guest", exact: true }).click();
  await page.getByRole("button", { name: "Play as guest", exact: true }).click();
  await page.waitForTimeout(2500);
  await page.evaluate(() => {
    const saved = JSON.parse(localStorage.getItem("rivals.guest.v1"));
    saved.player.party[0].heldItem = "leftovers";
    saved.player.party[0].item = "leftovers";
    localStorage.setItem("rivals.guest.v1", JSON.stringify(saved));
  });
  await page.reload();
  await page.waitForTimeout(2500);
  await page.getByRole("navigation", { name: "Main navigation" }).getByRole("button", { name: "Battles", exact: true }).click();
  await page.locator(".practice-shortcut").click();
  await page.waitForTimeout(3500);
  await page.getByRole("button", { name: "Pokémon", exact: true }).click();
  await page.waitForTimeout(800);
  await page.screenshot({ path: "/tmp/sw.png" });
});
