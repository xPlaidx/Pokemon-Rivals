import { test, expect } from "@playwright/test";
import { setup } from "../server/test-support/hoenn-journey.js";
import { GUEST_KEY } from "../src/guest.js";

test("Day Care shows one active mode and preserves that mode and queued eggs", async ({ page }, testInfo) => {
  const { store } = setup();
  const save = JSON.parse(store.getItem(GUEST_KEY));
  const p = save.player;
  Object.assign(p, { currentRegion: "kanto", regionsOpen: [], regionChampions: [] });
  p.trainerBattles.rival.done = [];
  p.party.push(...["M", "F"].map((gender, i) => ({
    id: `parent-${i}`, species: "Pidgeotto", gender, level: 20, xp: 0, nature: "Jolly", region: "kanto",
  })));
  const now = Date.now();
  const egg = { species: "Pidgey", tier: "common", nature: "Bold", madeAt: now };
  p.daycare = { pairs: [{ a: "parent-0", b: "parent-1", key: "parent-0+parent-1", last: now, eggs: [egg], egg }] };
  await page.setViewportSize({ width: 320, height: 568 });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.addInitScript(({ key, save }) => {
    if (!localStorage.getItem(key)) localStorage.setItem(key, JSON.stringify(save));
    localStorage.setItem("rivals.mode", "guest");
    localStorage.setItem("rivals.menuPreview.v1", "1");
    localStorage.setItem("rivals.whats-changed.v1", "999.9.9");
    localStorage.setItem("rivals.tipsSeen.v1", JSON.stringify(["eggs","daycare","pokemon","research","quests","journal"]));
  }, { key: GUEST_KEY, save });
  const openDayCare = async () => {
    await page.getByRole("navigation", { name: "Main navigation" }).getByRole("button", { name: /^Pokémon/ }).click();
    await page.getByRole("button", { name: /^Eggs/ }).click();
    await page.getByRole("button", { name: /^Day Care/ }).click();
  };
  await page.goto("/");
  await openDayCare();
  const pair = page.locator(".daycare-pair").first();
  const group = pair.getByRole("radiogroup", { name: "Day Care activity for pair 1" });
  const breed = group.getByRole("radio", { name: "Breed eggs" });
  const train = group.getByRole("radio", { name: "Train moves" });
  const selectedMark = group.locator(".daycare-mode-check:visible");
  const selectedMode = name => group.locator(".daycare-mode").filter({ hasText: name });
  await expect(breed).toBeChecked();
  await expect(train).not.toBeChecked();
  await expect(selectedMark).toHaveCount(1);
  await expect(selectedMode("Breed eggs").locator(".daycare-mode-check")).toBeVisible();
  for (const radio of [breed, train]) {
    expect(await radio.evaluate(el => el.getBoundingClientRect().height)).toBeGreaterThanOrEqual(44);
  }
  await train.tap();
  await expect(train).toBeChecked();
  await expect(breed).not.toBeChecked();
  await expect(selectedMode("Train moves").locator(".daycare-mode-check")).toBeVisible();
  await expect(pair.getByText("Compatible · paused")).toBeVisible();
  await expect(pair.getByRole("button", { name: "Collect egg" })).toBeVisible();
  await pair.screenshot({ path: testInfo.outputPath("training-320.png") });
  await page.reload();
  await openDayCare();
  await expect(train).toBeChecked();
  await train.focus();
  await train.press("ArrowLeft");
  await expect(breed).toBeChecked();
  await expect(selectedMark).toHaveCount(1);
  await expect(pair.getByText("Compatible · paused")).toHaveCount(0);
  await expect(pair.getByRole("button", { name: "Collect egg" })).toBeVisible();
});
