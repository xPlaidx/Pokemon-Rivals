import { expect, test } from "@playwright/test";
import entryData from "../src/platinum-entry.json" with { type: "json" };

const peek = (page, slot) => page.evaluate(slot => window.fighterSizes?.()[slot]?.key, slot);

for (const [format, own, opponent] of [["singles", "self", "opponent"], ["doubles", "self0", "opponent0"], ["multi", "mine", "foe0"]]) {
  test(`Sinnoh ${format} plays the original shiny back and female front poses`, async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "no-preference" });
    const errors = [];
    page.on("pageerror", error => errors.push(error.message));
    await page.goto(`/tests/fixtures/sinnoh-entry.html?format=${format}`);
    await expect.poll(() => page.evaluate(() => typeof window.sendOut)).toBe("function");
    if (format === "singles") await expect.poll(() => peek(page, opponent)).toBe("gen4/pikachu");
    for (const [side, slot, species, base] of [
      ["self", own, "Shinx", "gen4-back-shiny/shinx"],
      ["opponent", opponent, "Luxio", "gen4-shiny/luxiofemale"],
    ]) {
      const [texture, frame] = entryData.frames[base];
      await page.evaluate(async ([side, species]) => {
        window.entryTextures.length = 0;
        await window.sendOut(side, species, true);
      }, [side, species]);
      await expect.poll(() => page.evaluate(() => window.entryTextures)).toContainEqual([`platinum-entry-${texture}`, frame]);
      await expect.poll(() => peek(page, slot)).toBe(base);
      expect(await page.evaluate(() => window.entryTextures.some(([key]) => key.startsWith("entry-gen3")))).toBe(false);
    }
    expect(errors).toEqual([]);
  });
}

test("Gen III keeps its original entrance sprites", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.goto("/tests/fixtures/sinnoh-entry.html?format=singles&style=gen3");
  await expect.poll(() => peek(page, "opponent")).toBe("gen3/pikachu");
  await page.evaluate(() => window.sendOut("opponent", "Bulbasaur"));
  await expect.poll(() => page.evaluate(() => window.entryTextures.some(([key]) => key === "entry-gen3/bulbasaur"))).toBe(true);
  await expect.poll(() => peek(page, "opponent")).toBe("gen3/bulbasaur");
});

test("Reduce Motion displays the original Platinum sprite without entry frame playback", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/tests/fixtures/sinnoh-entry.html?format=singles");
  await expect.poll(() => peek(page, "opponent")).toBe("gen4/pikachu");
  await page.evaluate(() => window.sendOut("opponent", "Luxio", true));
  await expect.poll(() => peek(page, "opponent")).toBe("gen4-shiny/luxiofemale");
  await expect(page.locator("main")).toHaveAttribute("data-presenting", "false");
  expect(await page.evaluate(() => window.entryTextures)).toEqual([]);
});

test("missing alternate art falls back to the unchanged Platinum pose", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "no-preference" });
  const [pageName] = entryData.frames["gen4-shiny/luxiofemale"];
  await page.route(`**/platinum/entry/${pageName}.png`, route => route.abort());
  await page.goto("/tests/fixtures/sinnoh-entry.html?format=singles");
  await expect.poll(() => peek(page, "opponent")).toBe("gen4/pikachu");
  await page.evaluate(() => window.sendOut("opponent", "Luxio", true));
  await expect.poll(() => peek(page, "opponent")).toBe("gen4-shiny/luxiofemale");
  await expect(page.locator("main")).toHaveAttribute("data-presenting", "false");
  expect(await page.evaluate(() => window.entryTextures)).toEqual([]);
});

test("a shiny Plant Cloak Burmy keeps its shiny palette during and after entering battle", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.goto("/tests/fixtures/sinnoh-entry.html?format=singles");
  await expect.poll(() => peek(page, "opponent")).toBe("gen4/pikachu");
  const [pageName, frame] = entryData.frames["gen4-shiny/burmy"];
  await page.evaluate(() => window.sendOut("opponent", "Burmy", true));
  await expect.poll(() => page.evaluate(() => window.entryTextures)).toContainEqual([`platinum-entry-${pageName}`, frame]);
  await expect.poll(() => peek(page, "opponent")).toBe("gen4-shiny/burmy");
  await expect(page.locator(".battle-canvas")).toHaveAttribute("data-shiny-sparkle", "true");
});
