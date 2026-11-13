import { test } from "@playwright/test";
test("tabs", async ({ page }) => {
  page.setDefaultTimeout(8000);
  await page.setViewportSize({ width: 393, height: 852 });
  await page.goto("http://127.0.0.1:5173/");
  await page.getByRole("button", { name: "Guest", exact: true }).click();
  await page.locator(".starter").first().click();
  await page.getByRole("button", { name: "Play as guest", exact: true }).click();
  await page.waitForTimeout(6800);
  await page.getByRole("button", { name: /Journal/ }).first().click();
  await page.waitForTimeout(500);
  const r = await page.evaluate(() => {
    document.querySelectorAll(".segmented button").forEach((b) => {
      if (!b.querySelector(".claim-count")) { const s = document.createElement("span"); s.className = "claim-count"; s.textContent = "2"; b.querySelector(".tab-label").appendChild(s); }
    });
    return [...document.querySelectorAll(".research-journal > .segmented button")].map((b) => {
      const bb = b.getBoundingClientRect(), n = b.querySelector(".claim-count").getBoundingClientRect(), l = b.querySelector(".tab-label").getBoundingClientRect();
      return { w: Math.round(bb.width), left: Math.round(l.left - bb.left), badgeToEdge: Math.round(bb.right - n.right), centered: Math.round((l.left - bb.left) - (bb.right - l.right)) };
    });
  });
  console.log(JSON.stringify(r));
  await page.screenshot({ path: "/tmp/tabs.png", clip: { x: 0, y: 100, width: 393, height: 200 } });
});
