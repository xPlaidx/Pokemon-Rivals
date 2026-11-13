import { test } from "@playwright/test";
test("prog", async ({ page }) => {
  page.setDefaultTimeout(8000);
  await page.setViewportSize({ width: 393, height: 852 });
  await page.goto("http://127.0.0.1:5173/");
  await page.getByRole("button", { name: "Guest", exact: true }).click();
  await page.locator(".starter").first().click();
  await page.getByRole("button", { name: "Play as guest", exact: true }).click();
  await page.waitForTimeout(6800);
  await page.locator(".home-quests-link").click();
  await page.waitForTimeout(500);
  console.log(await page.evaluate(() => { const p=document.querySelector(".research-objective progress"); const c=getComputedStyle(p); return JSON.stringify({v:p.value,max:p.max,bg:c.backgroundColor,app:c.appearance,acc:c.accentColor,well:getComputedStyle(document.documentElement).getPropertyValue("--well"),accent:getComputedStyle(document.documentElement).getPropertyValue("--accent")}); }));
  await page.screenshot({ path: "/tmp/prog.png" });
});
