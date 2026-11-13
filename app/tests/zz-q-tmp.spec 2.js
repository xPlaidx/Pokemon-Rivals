import { test, expect } from "@playwright/test";
test("q", async ({ page }) => {
  test.setTimeout(90000); page.setDefaultTimeout(8000);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.route("**/api/**", (r) => r.abort());
  await page.goto("/");
  await page.getByRole("button", { name: "Guest", exact: true }).click();
  await page.getByRole("button", { name: "Play as guest", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Trainer overview" })).toBeVisible();
  await page.evaluate(() => {
    let d = JSON.parse(localStorage.getItem("rivals.guest.v1"));
    d.player.quests.daily.stats.catches = 10;
    d.player.quests.weekly.stats.catches = 10;
    d.player.quests.legends.articuno.discovered = true; d.player.quests.legends.articuno.firstClaimed = true; d.player.quests.legends.articuno.progress = {visits:2,typedDefeats:5,activeClears:1,lastExpedition:"x"};
    localStorage.setItem("rivals.guest.v1", JSON.stringify(d));
  });
  await page.reload();
  await page.waitForTimeout(6500);
  await page.getByRole("button", { name: "Open research quests", exact: true }).click();
  await page.waitForTimeout(500);
  await page.screenshot({ path: "/private/tmp/claude-501/shot/q1.png", clip:{x:0,y:100,width:390,height:150} });
  await page.getByRole("button", { name: "Claim reward", exact: true }).filter({ visible: true }).first().click();
  await page.waitForTimeout(1500);
  await page.screenshot({ path: "/private/tmp/claude-501/shot/q2.png", clip:{x:0,y:250,width:390,height:300} });
});
