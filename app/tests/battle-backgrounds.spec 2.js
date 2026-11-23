import { test, expect } from "@playwright/test";
test("all 25 backgrounds render in the real battle arena without asset failures", async ({ page }) => {
  test.setTimeout(120000);
  const errors = [], missing = [];
  await page.emulateMedia({ reducedMotion: "reduce" });
  page.on("pageerror", e => errors.push(e.message));
  page.on("response", r => { if (r.status() >= 400 && /emerald\/battle/.test(r.url())) missing.push(r.url()); });
  await page.goto("/tests/fixtures/battle-backgrounds.html");
  const select = page.getByRole("combobox", { name: "Background" });
  await expect(select).toBeVisible();
  const cases = await select.locator("option").allTextContents();
  expect(cases).toHaveLength(25);
  for (const name of cases) {
    await select.selectOption(name);
    await expect(page.locator(".battle-field")).toHaveAttribute("style", new RegExp(name.replaceAll("/", "\\/").replaceAll("-", "\\-") + "\\.png"));
    const ready = page.locator('.battle-canvas[data-ready="true"]');
    await expect(ready).toBeVisible({ timeout: 15000 });
    await expect(page.locator(".arena-unavailable")).toHaveCount(0);
    await expect.poll(() => page.locator(".battle-message canvas").evaluate(c => c.getContext("2d").getImageData(120, 24, 1, 1).data[3])).toBe(255);
    await page.locator(".battle-stage").screenshot({ path: `work/battle-background-audit/render-${name.replaceAll("/", "-")}.png`, animations: "disabled" });
  }
  // Inspect the fixed shore background and the true water background on both layouts.
  for (const size of [{ width: 320, height: 568 }, { width: 852, height: 393 }]) {
    await page.setViewportSize(size);
    for (const name of ["sand", "water"]) {
      await select.selectOption(name);
      await expect(page.locator('.battle-canvas[data-ready="true"]')).toBeVisible();
      await page.locator(".battle-stage").screenshot({ path: `work/battle-background-audit/render-${name}-${size.width}.png`, animations: "disabled" });
    }
  }
  expect(errors).toEqual([]); expect(missing).toEqual([]);
});
