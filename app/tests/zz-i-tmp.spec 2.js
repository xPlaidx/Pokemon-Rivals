import { test, expect } from "@playwright/test";
test("i", async ({ page }) => {
  test.setTimeout(120000);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.route("**/api/**", (r) => r.abort());
  await page.goto("/");
  await page.getByRole("button", { name: "Guest", exact: true }).click();
  await page.getByRole("button", { name: "Play as guest", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Trainer overview" })).toBeVisible();
  await page.evaluate(() => {
    let d = JSON.parse(localStorage.getItem("rivals.guest.v1"));
    const m = d.player.party[0];
    d.player.idleSummary = { id: "s1", region: "route-1", encounters: [{result:"Caught",species:"Pidgey",level:3,at:1},{result:"Defeated",species:"Rattata",level:3,at:2}], party: [{id:m.id,species:m.species,hp:10,maxhp:20,level:5}], research: 45, xp: 120, candies: 2, ballsSpent: 3, greatSpent: 0, ultraSpent: 0, ballsRemaining: 7, items: {basic: 2, potion: 1}, itemsUsed: {}, catches: [], evolutions: [], reason: "Complete" };
    localStorage.setItem("rivals.guest.v1", JSON.stringify(d));
  });
  await page.reload();
  await page.waitForTimeout(7000);
  console.log((await page.locator(".idle-modal").count()));
  await page.screenshot({ path: "/private/tmp/claude-501/shot/i.png" });
});
