import { expect, test } from "@playwright/test";
import { setup } from "../server/test-support/hoenn-journey.js";
import { GUEST_KEY } from "../src/guest.js";


// These flows are unrelated to seasonal announcements.
test.beforeEach(async ({ page }) => {
  await page.clock.setFixedTime(new Date("2026-12-08T15:00:00Z"));
});
const nav = (page, name) => page.getByRole("navigation", { name: "Main navigation" }).getByRole("button", { name: new RegExp(`^${name}(?:,|$)`) }).click();
async function settings(page) {
  await nav(page, "Battles");
  await page.getByRole("button", { name: "Settings", exact: true }).click();
}
async function collection(page) {
  await nav(page, "Pokémon");
  const tab = page.getByRole("tab", { name: "Collection", exact: true });
  if (await tab.getAttribute("aria-selected") !== "true") await tab.click();
}
const search = (page) => page.getByRole("searchbox", { name: "Search Pokémon" });
const favorites = (page) => page.getByRole("button", { name: "Favorites only", exact: true });
const sort = (page) => page.getByRole("combobox", { name: "Sort" });
const stored = (page, name) => page.getByRole("button", { name: new RegExp(`^${name}.*stored`) });
const remember = (page) => page.getByRole("switch", { name: "Remember Collection filters" });
const release = (page) => page.locator(".storage-release-bar").getByRole("button", { name: "Release", exact: true });

async function seed(page, width = 393, height = 852) {
  const { store } = setup(), data = JSON.parse(store.getItem(GUEST_KEY)), p = data.player;
  Object.assign(p, { currentRegion: "kanto", regionsOpen: [], regionChampions: [], badges: [] });
  p.trainerBattles.rival.done = [];
  p.teamIds = p.teamIds.slice(0, 2);
  for (const c of p.party) { c.favorite = c.species === "Tyranitar"; c.heldItem = null; c.shiny = c.favorite; }
  await page.setViewportSize({ width, height });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.route("**/api/**", route => route.abort());
  await page.addInitScript(({ key, data }) => {
    localStorage.setItem("rivals.mode", "guest");
    if (!localStorage.getItem(key)) localStorage.setItem(key, JSON.stringify(data));
    localStorage.setItem("rivals.whats-changed.v1", "999.9.9");
    localStorage.setItem("rivals.tipsSeen.v1", JSON.stringify(["pokemon", "items"]));
  }, { key: GUEST_KEY, data });
  await page.goto("/");
}
for (const [width, height] of [[320, 740], [852, 393]]) {
  test(`Collection restores only an opted-in trainer's filters and can reset them at ${width}px`, async ({ page }) => {
    await seed(page, width, height);
    await collection(page);
    await search(page).fill("Tyr");
    await nav(page, "Home");
    await collection(page);
    await expect(search(page)).toHaveValue("");
    await settings(page);
    await expect(remember(page)).not.toBeChecked();
    await remember(page).check();
    await collection(page);
    await search(page).fill("Tyr");
    await sort(page).selectOption("species");
    await favorites(page).click();
    const shiny = page.getByRole("button", { name: "Shiny only" });
    await shiny.click();
    await nav(page, "Home");
    await collection(page);
    await expect(search(page)).toHaveValue("Tyr");
    await page.reload();
    await collection(page);
    await expect(search(page)).toHaveValue("Tyr");
    await expect(sort(page)).toHaveValue("species");
    await expect(favorites(page)).toHaveAttribute("aria-pressed", "true");
    await expect(shiny).toHaveAttribute("aria-pressed", "true");
    const reset = page.getByRole("button", { name: "Reset filters" });
    await expect(reset).toBeVisible();
    expect(await page.locator(".storage-filter-stack").evaluate(el => el.scrollWidth <= el.clientWidth)).toBe(true);
    await reset.click();
    await expect(search(page)).toHaveValue("");
    await expect(sort(page)).toHaveValue("default");
    await expect(shiny).toHaveAttribute("aria-pressed", "false");
    await search(page).fill("Tyr");
    await page.evaluate(key => {
      const save = JSON.parse(localStorage.getItem(key));
      save.player.trainerId = "second-local-trainer";
      localStorage.setItem(key, JSON.stringify(save));
    }, GUEST_KEY);
    await page.reload();
    await collection(page);
    await expect(search(page)).toHaveValue("");
    await settings(page);
    await expect(remember(page)).not.toBeChecked();
  });
}

test("protected favorite blocks the whole release until unstarred; turning shielding off keeps the star", async ({ page }) => {
  await seed(page);
  await collection(page);
  await page.getByRole("button", { name: "Select", exact: true }).click();
  await stored(page, "Tyranitar").click();
  await stored(page, "Lugia").click();
  await release(page).click();
  const batch = page.getByRole("dialog", { name: "Release 2 Pokémon?" });
  await expect(batch.getByText(/selection includes favorites/)).toBeVisible();
  await expect(batch.getByRole("button", { name: "Release 2 Pokémon", exact: true })).toBeDisabled();
  await batch.getByRole("button", { name: "Cancel", exact: true }).click();
  await page.locator(".storage-release-bar").getByRole("button", { name: "Done", exact: true }).click();
  const slot = stored(page, "Tyranitar");
  await slot.click();
  const selected = page.locator(".storage-selection");
  await expect(selected.getByText(/protected from release/)).toBeVisible();
  await selected.locator(".storage-selection-title strong").click();
  await page.getByRole("button", { name: "Release", exact: true }).click();
  const single = page.getByRole("dialog", { name: "Release Tyranitar?" });
  await expect(single.getByRole("button", { name: "Release Tyranitar", exact: true })).toBeDisabled();
  await single.getByRole("button", { name: "Cancel", exact: true }).click();
  await settings(page);
  const protect = page.getByRole("switch", { name: "Protect favorites from release" });
  await expect(protect).toBeChecked();
  await protect.uncheck();
  await nav(page, "Pokémon");
  await expect(page.getByRole("button", { name: "Remove from favorites" })).toBeVisible();
  await page.getByRole("button", { name: "Release", exact: true }).click();
  await expect(single.getByRole("button", { name: "Release Tyranitar", exact: true })).toBeEnabled();
  await single.getByRole("button", { name: "Cancel", exact: true }).click();
  await settings(page);
  await protect.check();
  await nav(page, "Pokémon");
  await page.getByRole("button", { name: "Remove from favorites" }).click();
  await expect(page.getByRole("button", { name: "Add to favorites" })).toBeVisible();
  await page.getByRole("button", { name: "Release", exact: true }).click();
  await single.getByRole("button", { name: "Release Tyranitar", exact: true }).click();
  await expect(single).toHaveCount(0);
  expect(await page.evaluate(key => JSON.parse(localStorage.getItem(key)).player.party.some(c => c.species === "Tyranitar"), GUEST_KEY)).toBe(false);
});

test("release review safely dismisses by default key, Escape and outside tap", async ({ page }) => {
  await seed(page, 320, 740);
  await collection(page);
  const slot = stored(page, "Lugia");
  await slot.click();
  await page.locator(".storage-selection-title strong").click();
  const open = page.getByRole("button", { name: "Release", exact: true });
  const review = page.getByRole("dialog", { name: "Release Lugia?" });
  const savedOwned = () => page.evaluate(key => JSON.parse(localStorage.getItem(key)).player.party.some(c => c.species === "Lugia"), GUEST_KEY);
  for (const dismiss of [() => page.keyboard.press("Enter"), () => page.keyboard.press("Escape"), () => page.mouse.click(2, 2)]) {
    await open.click();
    const cancel = review.getByRole("button", { name: "Cancel", exact: true });
    const action = review.getByRole("button", { name: "Release Lugia", exact: true });
    await expect(cancel).toBeFocused();
    await expect(review).toContainText("This can’t be undone.");
    const [left, right] = await Promise.all([cancel.boundingBox(), action.boundingBox()]);
    expect(left.x).toBeLessThan(right.x);
    expect(left.height).toBeGreaterThanOrEqual(44);
    expect(right.height).toBeGreaterThanOrEqual(44);
    await dismiss();
    await expect(review).toHaveCount(0);
    await expect(open).toBeFocused();
    expect(await savedOwned()).toBe(true);
  }
  await open.click();
  await review.getByRole("button", { name: "Release Lugia", exact: true }).click();
  await expect.poll(savedOwned).toBe(false);
});
