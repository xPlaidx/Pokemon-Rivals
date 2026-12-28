import { expect, test } from "@playwright/test";

async function picker(page, { phase, style }) {
  await page.setViewportSize({ width: 320, height: 700 });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto(`/tests/fixtures/competitive-teams.html?setup&six&phase=${phase}&style=${style}`);
  const dlg = page.getByRole("dialog", { name:"Battle Riley" });
  await dlg.getByRole("tab", { name:"Competitive", exact:true }).click();
  const saved = dlg.getByRole("button", { name:"Team Six Squad", exact:true });
  await expect(saved.locator(".ct-chip-sprites .sprite")).toHaveCount(6);
  expect(await saved.evaluate(el => el.scrollWidth <= el.clientWidth + 1)).toBe(true);
  await saved.click();
  return dlg;
}

test("a saved six loads into a friend preview, including the sixth Pokémon's own build", async ({ page }) => {
  const dlg = await picker(page, {phase:"roster",style:"singles"});
  await expect(page.getByRole("dialog", {name:"Review saved team"})).toHaveCount(0);
  await dlg.getByRole("button", {name:"Reveal roster · 6 of 6", exact:true}).click();
  const result = JSON.parse(await page.locator("output").textContent());
  expect(result.team).toEqual(["a","b","c","d","e","f"]);
  expect(result.builds.f).toBeTruthy();
});

for (const [style, size] of [["singles",3],["doubles",4]]) {
  test(`loading a six-member team for private ${style} keeps the ${size}-Pokémon limit`, async ({ page }) => {
    const dlg = await picker(page, {phase:"lineup", style});
    const review = page.getByRole("dialog", {name:"Review saved team"});
    await expect(review).toContainText(`Over the ${size}-Pokémon limit:`);
    await review.getByRole("button", {name:"Use lineup", exact:true}).click();
    await dlg.getByRole("button", {name:`Lock lineup · ${size} of ${size}`,exact:true}).click();
    const result = JSON.parse(await page.locator("output").textContent());
    expect(result.team).toEqual(["a","b","c","d"].slice(0,size));
    expect(result.builds).toEqual({});
  });
}
