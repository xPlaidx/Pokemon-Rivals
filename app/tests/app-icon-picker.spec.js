import { test, expect } from "@playwright/test";
import { setup } from "../server/test-support/hoenn-journey.js";
import { GUEST_KEY } from "../src/guest.js";

async function seed(page, { native = true } = {}) {
  const { store } = setup();
  const data = JSON.parse(store.getItem(GUEST_KEY));
  Object.assign(data.player, {
    currentRegion: "kanto",
    regionsOpen: [],
    regionChampions: [],
    badges: [],
  });
  data.player.trainerBattles.rival.done = [];
  await page.route("**/api/**", (r) => r.abort());
  await page.addInitScript(
    ({ data, key, native }) => {
      if (!sessionStorage.getItem("icon-test-seeded")) {
        sessionStorage.setItem("icon-test-seeded", "yes");
        localStorage.setItem("rivals.mode", "guest");
        localStorage.setItem(key, JSON.stringify(data));
        localStorage.setItem("rivals.icon", "rivals-horizon");
        localStorage.setItem("rivals.whats-changed.v1", "999.9.9");
        localStorage.setItem(
          "rivals.tipsSeen.v1",
          JSON.stringify(["friends", "pokemon"]),
        );
      }
      window.iconChanges = [];
      if (native)
        window.webkit = {
          messageHandlers: {
            rivalsAppIcon: {
              postMessage: (id) => {
                window.iconChanges.push(id);
                if (window.rejectIconChange)
                  return Promise.reject(new Error("The icon couldn’t change."));
                return Promise.resolve("ok");
              },
            },
          },
        };
    },
    { data, key: GUEST_KEY, native },
  );
  await page.setViewportSize({ width: 320, height: 720 });
  await page.goto("/");
  await expect(page.locator(".opening-animation")).toHaveCount(0);
  await openAppearance(page);
}
async function openAppearance(page) {
  await page
    .getByRole("navigation", { name: "Main navigation" })
    .getByRole("button", { name: "Battles", exact: true })
    .click();
  await page.getByRole("button", { name: "Settings", exact: true }).click();
  await page.getByRole("button", { name: /^Appearance/ }).click();
}
test("retired icon preferences become Classic and the Emerald icon options are selectable", async ({
  page,
}) => {
  await seed(page);
  const icons = page.getByRole("group", { name: "App icons", exact: true });
  const buttons = icons.getByRole("button");
  await expect(buttons).toHaveText([
    "Rivals",
    "Classic",
    "Great Ball",
    "Ultra Ball",
    "Premier Ball",
    "Master Ball",
    "Safari Ball",
    "Thunder Stone",
    "Emerald Gem",
    "Shiny Star",
    "Twilight Route",
  ]);
  await expect(
    icons.getByRole("button", { name: "Classic", exact: true }),
  ).toHaveAttribute("aria-pressed", "true");
  await expect
    .poll(() => page.evaluate(() => localStorage.getItem("rivals.icon")))
    .toBe("classic");
  await expect
    .poll(() =>
      icons
        .locator("img")
        .evaluateAll((imgs) =>
          imgs.every((img) => img.complete && img.naturalWidth > 0),
        ),
    )
    .toBe(true);
  for (const name of [
    "Great Ball",
    "Ultra Ball",
    "Premier Ball",
    "Master Ball",
    "Safari Ball",
    "Thunder Stone",
  ]) {
    const option = icons.getByRole("button", { name, exact: true });
    await option.click();
    await expect(option).toHaveAttribute("aria-pressed", "true");
  }
  expect(await page.evaluate(() => window.iconChanges)).toEqual([
    "great-ball",
    "ultra-ball",
    "premier-ball",
    "master-ball",
    "safari-ball",
    "thunder-stone",
  ]);
  await page.reload();
  await expect
    .poll(() => page.evaluate(() => localStorage.getItem("rivals.icon")))
    .toBe("thunder-stone");
  await expect(page.locator('link[rel="icon"]')).toHaveAttribute(
    "href",
    "/app-icons/thunder-stone.png",
  );
});

test("Rivals is a separate Home Screen icon; Classic stays selectable", async ({ page }) => {
  await seed(page);
  const choice = (name) => page.getByRole("button", { name, exact: true });
  const rivals = choice("Rivals");
  const classic = choice("Classic");
  await expect(classic).toHaveAttribute("aria-pressed", "true");
  await expect(rivals.locator("img")).toHaveAttribute("src", "/app-icons/rivals.png");
  await rivals.click();
  await expect(rivals).toHaveAttribute("aria-pressed", "true");
  await expect(page.locator('link[rel="icon"]')).toHaveAttribute("href", "/app-icons/rivals.png");
  await expect(page.getByRole("switch", { name: "Match app theme" })).toHaveCount(0);
  expect(await page.evaluate(() => window.iconChanges)).toEqual(["rivals"]);
  await page.reload();
  await openAppearance(page);
  await expect(rivals).toHaveAttribute("aria-pressed", "true");
  expect(await page.evaluate(() => window.iconChanges)).toEqual([]);
  await classic.click();
  await expect(classic).toHaveAttribute("aria-pressed", "true");
  expect(await page.evaluate(() => window.iconChanges)).toEqual(["classic"]);
});

async function chooseColor(page, label, value) {
  await page.getByRole("button", { name: label, exact: true }).click();
  await page
    .getByRole("listbox", { name: label })
    .getByRole("button", { name: value, exact: true })
    .click();
}

test("Classic matches the in-app background, while Home Screen matching is opt-in and preserves custom icons", async ({
  page,
}) => {
  await seed(page);
  const match = page.getByRole("switch", { name: "Match app theme" });
  const classic = page.getByRole("button", { name: "Classic", exact: true });
  const preview = classic.locator("img");
  const favicon = page.locator('link[rel="icon"]');
  const dark = page.getByRole("button", { name: "Dark", exact: true });
  const light = page.getByRole("button", { name: "Light", exact: true });
  const seen = () => page.evaluate(() => window.iconChanges);

  await dark.click();
  await expect(match).not.toBeChecked();
  await chooseColor(page, "Color theme", "Canopy");
  await expect(preview).toHaveCSS("background-color", "rgb(15, 27, 21)");
  await expect(favicon).toHaveAttribute(
    "href",
    "/app-icons/classic-palette-canopy.png",
  );
  expect(await seen()).toEqual([]);

  await match.check();
  await expect(match).toBeChecked();
  expect(await seen()).toEqual(["classic:palette-canopy"]);
  await chooseColor(page, "Color theme", "Frostlight");
  await expect(preview).toHaveCSS("background-color", "rgb(16, 24, 39)");
  await expect
    .poll(seen)
    .toEqual(["classic:palette-canopy", "classic:palette-frostlight"]);
  await light.click();
  await expect(preview).toHaveCSS("background-color", "rgb(220, 235, 246)");
  expect(await seen()).toHaveLength(2);
  await dark.click();

  await chooseColor(page, "Background color", "Forest");
  await expect(preview).toHaveCSS("background-color", "rgb(20, 71, 43)");
  await expect
    .poll(seen)
    .toEqual([
      "classic:palette-canopy",
      "classic:palette-frostlight",
      "classic:background-forest",
    ]);
  await chooseColor(page, "Color theme", "Sunstone");
  expect(await seen()).toHaveLength(3); // Explicit background still wins.

  await page.getByRole("button", { name: "Great Ball", exact: true }).click();
  await expect(match).toHaveCount(0);
  await chooseColor(page, "Background color", "Purple");
  await expect(favicon).toHaveAttribute("href", "/app-icons/great-ball.png");
  expect((await seen()).slice(3)).toEqual(["great-ball"]);
  await classic.click();
  await expect(match).toBeChecked();
  expect((await seen()).at(-1)).toBe("classic:background-purple");

  await page.reload();
  await openAppearance(page);
  await expect(match).toBeChecked();
  await expect(favicon).toHaveAttribute(
    "href",
    "/app-icons/classic-background-purple.png",
  );
  expect(await seen()).toEqual([]); // Do not show a system alert on launch.
  await match.uncheck();
  await expect(match).not.toBeChecked();
  expect(await seen()).toEqual(["classic"]);
  await chooseColor(page, "Background color", "Navy");
  await expect(preview).toHaveCSS("background-color", "rgb(18, 38, 74)");
  expect(await seen()).toEqual(["classic"]);
});

test("Home Screen switch is hidden on the web and doesn’t persist after a native error", async ({
  page,
  context,
}) => {
  await seed(page);
  const match = page.getByRole("switch", { name: "Match app theme" });
  await page.evaluate(() => {
    window.rejectIconChange = true;
  });
  await match.click();
  await expect
    .poll(() => page.evaluate(() => window.iconChanges.length))
    .toBe(1);
  await expect(match).toBeEnabled();
  await expect(match).not.toBeChecked();
  expect(
    await page.evaluate(() =>
      localStorage.getItem("rivals.classicIconMatchesTheme"),
    ),
  ).toBeNull();

  const web = await context.newPage();
  await seed(web, { native: false });
  await expect(
    web.getByRole("switch", { name: "Match app theme" }),
  ).toHaveCount(0);
});
