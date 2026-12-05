import { expect, test } from "@playwright/test";

const sprite = (page, slot) =>
  page.evaluate((slot) => window.fighterSizes?.()[slot], slot);

test("singles keeps its field size when switching between 64 and 80 px sprite frames", async ({
  page,
}) => {
  await page.goto("/tests/fixtures/battle-sprite-size.html?format=singles");
  await expect
    .poll(() => sprite(page, "self"))
    .toMatchObject({ key: "gen3-back/pikachu", width: 192, height: 192 });
  for (const [side, species, shiny, key] of [
    ["self", "Shinx", false, "gen4-back/shinx"],
    ["opponent", "Luxio", true, "gen4-shiny/luxiofemale"],
    ["self", "Pikachu", false, "gen3-back/pikachu"],
  ]) {
    await page.evaluate(
      ([side, species, shiny]) => window.sendOut(side, species, shiny),
      [side, species, shiny],
    );
    await expect.poll(async () => (await sprite(page, side))?.key).toBe(key);
    await expect(page.locator("main")).toHaveAttribute(
      "data-presenting",
      "false",
    );
    expect(await sprite(page, side)).toEqual({
      key,
      width: 192,
      height: 192,
      visible: true,
    });
  }
});

for (const [format, slot, size] of [
  ["doubles", "opponent0", 128],
  ["multi", "foe0", 160],
]) {
  test(
    format + " keeps its field size after a Gen IV send-out",
    async ({ page }) => {
      await page.goto(
        "/tests/fixtures/battle-sprite-size.html?format=" + format,
      );
      await page.waitForFunction(() => !!window.sendOut);
      await page.evaluate(() => window.sendOut("opponent", "Luxio", true));
      expect(await sprite(page, slot)).toEqual({
        key: "gen4-shiny/luxiofemale",
        width: size,
        height: size,
        visible: true,
      });
    },
  );
}
