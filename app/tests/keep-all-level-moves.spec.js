import { test, expect } from "@playwright/test";
import { setup } from "../server/test-support/hoenn-journey.js";
import { GUEST_KEY } from "../src/guest.js";

test("20 Rare Candies produce multiple offers and Keep All keeps Staryu's four moves", async ({ page }) => {
  const { store } = setup();
  const data = JSON.parse(store.getItem(GUEST_KEY));
  const p = data.player, mon = p.party[0];
  const moves = ["watergun", "rapidspin", "recover", "camouflage"];
  Object.assign(p, { currentRegion: "kanto", regionsOpen: [], regionChampions: [], badges: [], teamIds: [mon.id] });
  p.trainerBattles.rival.done = [];
  Object.assign(mon, { species: "Staryu", nickname: "Staryu", level: 35, xp: 0,
    moveIds: [...moves], learnedMoveIds: [...moves], pendingMoves: [] });
  p.items.rarecandy = 20;
  await page.setViewportSize({ width: 320, height: 740 });
  await page.route("**/api/**", route => route.abort());
  await page.addInitScript(({ key, data }) => {
    if (!localStorage.getItem(key)) localStorage.setItem(key, JSON.stringify(data));
    localStorage.setItem("rivals.mode", "guest");
    localStorage.setItem("rivals.menuPreview.v1", "1");
    localStorage.setItem("rivals.whats-changed.v1", "999.9.9");
    localStorage.setItem("rivals.tipsSeen.v1", JSON.stringify(["pokemon", "journal", "research"]));
  }, { key: GUEST_KEY, data });
  await page.goto("/");
  await expect(page.locator(".opening-animation")).toHaveCount(0);
  await page.getByRole("navigation", { name: "Main navigation" }).getByRole("button", { name: "Items", exact: true }).click();
  const candy = page.locator('.items-bag section[data-item-id="rarecandy"]');
  await candy.getByRole("button", { name: /^Rare Candy/ }).click();
  await candy.getByRole("button", { name: "Find Pokémon", exact: true }).click();
  await page.getByRole("region", { name: "Choose an item recipient" }).getByRole("button", { name: /Staryu/ }).click();
  await candy.getByRole("button", { name: /^Rare Candy quantity: 1\./ }).click();
  const input = candy.getByRole("textbox", { name: "Rare Candy quantity" });
  await input.fill("20");
  await input.press("Enter");
  await candy.getByRole("button", { name: "Use 20 Rare Candies", exact: true }).click();

  const dialog = page.getByRole("dialog", { name: "Learn a move" });
  await expect(dialog.getByRole("heading", { name: "Staryu wants to learn Gyro Ball" })).toBeVisible();
  await dialog.getByRole("button", { name: "Keep current moves", exact: true }).click();
  await expect(dialog.getByRole("heading", { name: "Staryu wants to learn Light Screen" })).toBeVisible();
  const keepAll = dialog.getByRole("button", { name: "Keep All", exact: true });
  await expect(keepAll).toBeEnabled();
  await expect.poll(async () => Math.round((await keepAll.boundingBox()).height)).toBeGreaterThanOrEqual(44);
  const button = await keepAll.boundingBox();
  const heading = await dialog.getByRole("heading").boundingBox();
  expect(button.x).toBeGreaterThanOrEqual(heading.x + heading.width);
  expect(button.x + button.width).toBeLessThan(320);
  if (process.env.RIVALS_KEEP_ALL_PREVIEW)
    await page.screenshot({ path: process.env.RIVALS_KEEP_ALL_PREVIEW, animations: "disabled" });
  await keepAll.click();
  await expect(dialog).toHaveCount(0);
  await page.reload();
  await expect(page.locator(".opening-animation")).toHaveCount(0);
  await expect(dialog).toHaveCount(0);
  const saved = await page.evaluate(({ key, id }) => {
    const p = JSON.parse(localStorage.getItem(key)).player;
    return p.party.find(c => c.id === id);
  }, { key: GUEST_KEY, id: mon.id });
  expect(saved.level).toBe(55);
  expect(saved.pendingMoves).toEqual([]);
  expect(saved.moveIds).toEqual(moves);
  expect(saved.learnedMoveIds).toContain("hydropump");
});
