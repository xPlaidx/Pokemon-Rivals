import { expect, test } from "@playwright/test";

async function pixels(page, panel, region) {
  return page.locator(panel + " > canvas").evaluate((canvas, region) => {
    const data = canvas.getContext("2d").getImageData(...region).data;
    const colours = new Set();
    for (let i = 0; i < data.length; i += 4)
      if (data[i + 3]) colours.add(Array.from(data.slice(i, i + 3)).join(","));
    return [...colours];
  }, region);
}

test("Sinnoh singles uses Platinum healthbox tiles and updates HP on impact", async ({ page }) => {
  const errors = [];
  page.on("pageerror", e => errors.push(e.message));
  await page.goto("/tests/fixtures/sinnoh-battle.html");
  const foe = ".cartridge-health.enemy";
  const own = ".cartridge-health.ally";
  await expect(page.locator(".battle-canvas")).toHaveAttribute("data-ready", "true");
  await expect(page.locator(foe)).toHaveAttribute("data-hud-theme", "sinnoh");
  // Platinum's red HP and the actual caught + status tiles can coexist.
  await expect.poll(() => pixels(page, foe, [56, 20, 48, 8])).toContain("255,65,16");
  expect(await pixels(page, foe, [8, 20, 8, 8])).toContain("255,255,255");
  await expect(page.locator(foe + ' [data-status-pill="par"]')).toBeVisible();
  await expect(page.locator(foe + ' [data-status-pill]')).toHaveText("PAR");
  expect(await pixels(page, own, [104, 8, 24, 8])).toContain("255,255,255");
  expect(await pixels(page, own, [64, 28, 56, 8])).toContain("255,255,255");
  await expect(page.locator(".battle-message > canvas[width='256']")).toBeVisible();
  await page.locator(".cartridge-viewport").screenshot({ path: test.info().outputPath("sinnoh-singles.png") });
  await page.evaluate(() => window.playHit());
  await expect(page.locator(foe)).toHaveAttribute("data-hp", "4");
  await expect(page.locator("main")).toHaveAttribute("data-presenting", "false");
  expect(errors).toEqual([]);
});

for (const [width, height] of [[393, 852], [852, 393]]) {
  test(`Sinnoh doubles preserves all four full-height boxes at ${width}×${height}`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await page.goto("/tests/fixtures/sinnoh-battle.html?format=doubles");
    await expect(page.locator(".doubles-field .battle-canvas")).toHaveAttribute("data-ready", "true");
    await expect(page.locator(".doubles-hud .cartridge-health[data-hud-theme=sinnoh] > canvas[height='40']")).toHaveCount(4);
    for (const [slot, code] of [["foe.slot0", "par"], ["foe.slot1", "slp"], ["ally.slot1", "brn"]]) {
      const label = page.locator(`.doubles-hud.${slot} [data-status-pill="${code}"] text`);
      await expect(label).toBeVisible();
      await expect(label).toHaveText(code.toUpperCase());
      expect(await label.evaluate(node => {
        const pill = node.getBoundingClientRect();
        const box = node.closest(".hp-panel").querySelector("canvas").getBoundingClientRect();
        return pill.top >= box.top && pill.bottom <= box.bottom && pill.left >= box.left && pill.right <= box.right;
      })).toBe(true);
    }
    const regions = await page.locator(".doubles-hud").evaluateAll(nodes => nodes.map(node => {
      const r = node.querySelector("canvas").getBoundingClientRect();
      const b = node.closest(".battle-field").getBoundingClientRect();
      return {
        className: node.className, top: r.top, bottom: r.top + r.height * .88,
        fit: r.left >= b.left - 1 && r.right <= b.right + 1 && r.top >= b.top - 1 && r.top + r.height * .88 <= b.bottom + 1,
        card: r.toJSON(), field: b.toJSON(),
      };
    }));
    await page.locator(".cartridge-viewport").screenshot({ path: test.info().outputPath("sinnoh-doubles.png") });
    expect(regions.filter(r => !r.fit)).toEqual([]);
    expect(regions[0].bottom).toBeLessThanOrEqual(regions[1].top + 2);
    expect(regions[2].bottom).toBeLessThanOrEqual(regions[3].top + 2);
  });
}

test("the Emerald theme retains its separate compact double boxes", async ({ page }) => {
  await page.goto("/tests/fixtures/sinnoh-battle.html?format=doubles&theme=emerald");
  await expect(page.locator(".doubles-hud .cartridge-health[data-hud-theme=emerald] > canvas[height='28']")).toHaveCount(4);
});


test("Sinnoh terrains and the Platinum HUD load together at different times of day", async ({ page }) => {
  const failed = [];
  page.on("response", response => {
    if (response.status() >= 400 && /emerald\/battle/.test(response.url())) failed.push(response.url());
  });
  for (const backdrop of ["water-twilight", "snow-night", "cave-day", "cynthia-day", "distortion-night"]) {
    await page.goto(`/tests/fixtures/sinnoh-battle.html?backdrop=${backdrop}`);
    await expect(page.locator(".battle-field")).toHaveAttribute("style", new RegExp(backdrop + "\.png"));
    await expect(page.locator(".battle-canvas")).toHaveAttribute("data-ready", "true");
    await expect.poll(() => pixels(page, ".cartridge-health.enemy", [56, 20, 48, 8])).toContain("255,65,16");
  }
  expect(failed).toEqual([]);
});
