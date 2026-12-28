import { expect, test } from "@playwright/test";
import { setup } from "../server/test-support/hoenn-journey.js";
import { GUEST_KEY } from "../src/guest.js";

const button = (scope, name) => scope.getByRole("button", { name, exact: true });
const panel = page => page.locator(".ct-build-action-panel");
const more = page => page.getByRole("button", { name: /^More actions for / });

async function builds(page, width, height, beta = true) {
  await page.setViewportSize({ width, height });
  await page.emulateMedia({ reducedMotion: "reduce", colorScheme: width < height ? "light" : "dark" });
  const save = JSON.parse(setup().store.getItem(GUEST_KEY));
  Object.assign(save.player, { currentRegion: "kanto", regionsOpen: [], regionChampions: [], badges: [] });
  save.player.trainerBattles.rival.done = [];
  save.player.builds = save.player.party.map(({ id, moveIds, species }) => ({
    id: "build-" + id, pokemonId: id, name: species, moves: moveIds, item: null,
  }));
  await page.route("**/api/**", route => route.abort());
  await page.addInitScript(({ key, save, beta }) => {
    localStorage.setItem(key, JSON.stringify(save));
    localStorage.setItem("rivals.mode", "guest");
    localStorage.setItem("rivals.whats-changed.v1", "999.9.9");
    localStorage.setItem("rivals.tipsSeen.v1", JSON.stringify(["friends", "journal", "research"]));
    if (beta) {
      localStorage.setItem("rivals.update-channel.v1", "beta");
      localStorage.setItem("rivals.beta-access.v1", "fixture-beta-access");
    }
    window.webkit = { messageHandlers: { rivalsAppleIntelligence: { postMessage: async () => ({ available: true }) } } };
  }, { key: GUEST_KEY, save, beta });
  await page.goto("/");
  await button(page, "Battles").tap();
  await button(page, "Competitive Teams").tap();
  await button(page, "Builds").tap();
  await expect(more(page)).toHaveCount(6);
}

// A clipped button may still be "visible" to Playwright, and click() can
// auto-scroll it into view. Check the actual hit area before any interaction.
async function checkActions(page, names = ["Rotom AI", "Edit", "Duplicate", "Share code", "Delete"]) {
  const actions = panel(page).getByRole("button");
  await expect(actions).toHaveText(names);
  const blocked = await actions.evaluateAll(buttons => buttons.flatMap(button => {
    const { left, right, top, bottom, width, height } = button.getBoundingClientRect();
    const points = [top + 4, (top + bottom) / 2, bottom - 4];
    if (width >= 44 && height >= 44 && left >= 0 && right <= innerWidth && top >= 0 && bottom <= innerHeight &&
        points.every(y => button.contains(document.elementFromPoint((left + right) / 2, y)))) return [];
    return [{ name: button.textContent, top, bottom }];
  }));
  expect(blocked).toEqual([]);
}

for (const [width, height] of [[568, 320], [852, 393], [320, 568], [393, 852]]) {
  test(`Build actions stay tappable on scrolled cards at ${width}×${height}`, async ({ page }) => {
    await builds(page, width, height);
    for (const index of [0, 2, 5]) {
      const trigger = more(page).nth(index);
      await trigger.evaluate(el => el.scrollIntoView({ block: "center", behavior: "instant" }));
      const scroll = await page.evaluate(() => window.scrollY);
      await trigger.tap();
      await checkActions(page);
      await expect(button(panel(page), "Rotom AI")).toBeFocused();
      await page.keyboard.press("Escape");
      await expect(panel(page)).toHaveCount(0);
      await expect(trigger).toBeFocused();
      expect(await page.evaluate(() => window.scrollY)).toBe(scroll);
    }
  });
}

test("portrait anchors to the trigger, rotation repositions, and tapping outside closes only the menu", async ({ page }) => {
  await builds(page, 393, 852);
  const trigger = more(page).nth(2);
  await trigger.evaluate(el => el.scrollIntoView({ block: "center", behavior: "instant" }));
  const rect = await trigger.boundingBox();
  await trigger.tap();
  const menu = await panel(page).boundingBox();
  expect(menu.x + menu.width).toBeCloseTo(rect.x + rect.width, 0);
  expect(menu.y).toBeCloseTo(rect.y + rect.height + 5, 0);
  for (const [width, height] of [[568, 320], [852, 393]]) {
    await page.setViewportSize({ width, height });
    // Read immediately: the previous portrait inset may still be present
    // before the browser delivers its resize event.
    const center = await page.evaluate(() => {
      const box = document.querySelector(".ct-build-action-panel").getBoundingClientRect();
      return [box.x + box.width / 2, box.y + box.height / 2];
    });
    expect(center).toEqual([width / 2, height / 2]);
    await page.evaluate(() => new Promise(resolve => requestAnimationFrame(resolve)));
    await checkActions(page);
    await page.setViewportSize({ width: 393, height: 852 });
    await checkActions(page);
    await expect(button(panel(page), "Rotom AI")).toBeFocused();
  }
  await page.touchscreen.tap(32, 28);
  await expect(panel(page)).toHaveCount(0);
  await expect(trigger).toBeFocused();
  await expect(page.getByRole("heading", { name: "Builds", exact: true })).toBeVisible();
});

test("landscape actions open the right surface and never leave a hidden dialog behind", async ({ page }) => {
  await builds(page, 568, 320);
  const trigger = button(page, "More actions for Dragonite");
  await trigger.evaluate(el => el.scrollIntoView({ block: "center", behavior: "instant" }));
  await trigger.tap();
  await button(panel(page), "Edit").tap();
  await expect(panel(page)).toHaveCount(0);
  await expect(page.getByRole("dialog", { name: "Edit build" })).toBeVisible();
  await button(page, "Close edit build").tap();
  await trigger.tap();
  await button(panel(page), "Rotom AI").tap();
  await expect(panel(page)).toHaveCount(0);
  await expect(button(page, "Use Apple Intelligence")).toBeEnabled();
  await button(page, "Back to Builds").tap();
  await expect(trigger).toBeEnabled();
  await expect(page.locator("dialog[open]")).toHaveCount(0);
});

test("duplicate and confirm or cancel delete only the intended build", async ({ page }) => {
  await builds(page, 852, 393);
  const original = button(page, "More actions for Dragonite");
  const copy = button(page, "More actions for Dragonite copy");
  await original.tap();
  await button(panel(page), "Duplicate").tap();
  await expect(copy).toBeEnabled();
  await copy.tap();
  await button(panel(page), "Delete").tap();
  await checkActions(page, ["Keep build", "Delete build"]);
  await expect(button(panel(page), "Keep build")).toBeFocused();
  await button(panel(page), "Keep build").tap();
  await expect(copy).toBeFocused();
  await copy.tap();
  await button(panel(page), "Delete").tap();
  await button(panel(page), "Delete build").tap();
  await expect(copy).toHaveCount(0);
  await expect(original).toBeEnabled();
  await expect(more(page)).toHaveCount(6);
});

test("non-Beta builds omit Rotom even with a native bridge", async ({ page }) => {
  await builds(page, 568, 320, false);
  await more(page).first().tap();
  await checkActions(page, ["Edit", "Duplicate", "Share code", "Delete"]);
});

test("app Back closes the actions before leaving Builds", async ({ page }) => {
  await page.setViewportSize({ width: 568, height: 320 });
  await page.goto("/tests/fixtures/competitive-teams.html");
  await button(page, "Competitive Teams").tap();
  await button(page, "Builds").tap();
  const trigger = button(page, "More actions for Wall");
  await trigger.tap();
  await expect(panel(page)).toBeVisible();
  await page.evaluate(() => window.__pageBack());
  await expect(panel(page)).toHaveCount(0);
  await expect(trigger).toBeFocused();
  await page.evaluate(() => window.__pageBack());
  await expect(page.getByRole("heading", { name: "Competitive Teams" })).toBeVisible();
});
