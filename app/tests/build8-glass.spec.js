import { test, expect } from "@playwright/test";
const nav = (p) => p.getByRole("navigation", { name: "Main navigation" });
async function login(page) {
  await page.route("**/api/**", (r) => r.abort());
  await page.goto("/");
  await page.getByRole("button", { name: "Guest", exact: true }).click();
  await page
    .getByRole("button", { name: "Play as guest", exact: true })
    .click();
  await expect(
    page.getByRole("heading", { name: /Good (morning|afternoon|evening|night)/ }),
  ).toBeVisible();
  await expect(page.locator(".opening-animation")).toHaveCount(0);
}
test("glass defaults on, persists off, and preserves direct swipe motion with opaque surfaces", async ({
  page,
}) => {
  await login(page);
  await page
    .getByRole("button", { name: "Trainer account", exact: true })
    .click();
  await page.getByRole("button", { name: /App Theme/ }).click();
  const toggle = page.getByRole("switch", {
    name: "Liquid Glass",
    exact: true,
  });
  await expect(toggle).toBeChecked();
  expect(
    await nav(page).evaluate((n) => getComputedStyle(n).backdropFilter),
  ).not.toBe("none");
  await page.screenshot({ path: "screenshots/build8-glass-settings.png" });
  await toggle.click();
  await expect(toggle).not.toBeChecked();
  await expect(nav(page)).toHaveCSS("backdrop-filter", "none");
  await page.reload();
  await page
    .getByRole("button", { name: "Trainer account", exact: true })
    .click();
  await page.getByRole("button", { name: /App Theme/ }).click();
  await expect(toggle).not.toBeChecked();
  await page.screenshot({ path: "screenshots/build8-solid-settings.png" });
  await nav(page).getByRole("button", { name: "Pokémon", exact: true }).click();
  await page.locator(".pokemon-row").first().click();
  const c = await page.context().newCDPSession(page);
  await c.send("Input.dispatchTouchEvent", {
    type: "touchStart",
    touchPoints: [{ x: 130, y: 420 }],
  });
  for (let x of [150, 180, 210, 240, 280, 310])
    await c.send("Input.dispatchTouchEvent", {
      type: "touchMove",
      touchPoints: [{ x, y: 421 }],
    });
  expect(
    await page
      .locator("main:not([inert])")
      .evaluate(
        (n) => new DOMMatrixReadOnly(getComputedStyle(n).transform).m41,
      ),
  ).toBeGreaterThanOrEqual(80);
  await c.send("Input.dispatchTouchEvent", {
    type: "touchEnd",
    touchPoints: [],
  });
  await c.detach();
  await expect(page.locator(".pokemon-list")).toBeVisible();
  await expect(page.locator(".swipe-backdrop")).toHaveCount(0);
});
test("tracking uses a green bubble only, regional padding is comfortable and Dex tools align", async ({
  page,
}) => {
  await login(page);
  await nav(page).getByRole("button", { name: "Pokémon", exact: true }).click();
  await page.locator(".pokemon-row").first().click();
  const track = page.getByRole("button", { name: "Track", exact: true });
  await track.click();
  await expect(track).toHaveAttribute("aria-pressed", "true");
  await expect(track).toHaveClass(/is-tracked/);
  await expect(track.locator("svg,input")).toHaveCount(0);
  await page.screenshot({ path: "screenshots/build8-tracking.png" });
  await nav(page)
    .getByRole("button", { name: "Expeditions", exact: true })
    .click();
  for (let card of await page.locator(".expedition-region").all()) {
    let outer = await card.boundingBox(),
      last = await card.locator(".region-starters img").last().boundingBox(),
      footer = await card.locator(".region-card-footer").boundingBox(),
      arrow = (await card.locator(".region-card-enter").count())
        ? await card.locator(".region-card-enter").boundingBox()
        : null;
    expect(outer.x + outer.width - last.x - last.width).toBeGreaterThanOrEqual(
      16,
    );
    if (arrow) expect(arrow.y - footer.y).toBeGreaterThanOrEqual(8);
  }
  await page.screenshot({ path: "screenshots/build8-regions.png" });
  await nav(page).getByRole("button", { name: "Pokédex", exact: true }).click();
  const filter = await page
      .getByRole("combobox", { name: "Region", exact: true })
      .boundingBox(),
    counts = await page.locator(".dex-counts").boundingBox();
  expect(
    Math.abs(filter.y + filter.height / 2 - counts.y - counts.height / 2),
  ).toBeLessThan(1);
  await page.screenshot({ path: "screenshots/build8-dex.png" });
});
test("glass respects reduced transparency without changing the saved on preference", async ({
  page,
}) => {
  await login(page);
  const c = await page.context().newCDPSession(page);
  await c.send("Emulation.setEmulatedMedia", {
    features: [{ name: "prefers-reduced-transparency", value: "reduce" }],
  });
  await expect(nav(page)).toHaveCSS("backdrop-filter", "none");
  await expect(page.locator(".home-party-card")).toHaveCSS(
    "backdrop-filter",
    "none",
  );
  await page
    .getByRole("button", { name: "Trainer account", exact: true })
    .click();
  await page.getByRole("button", { name: /App Theme/ }).click();
  await expect(
    page.getByRole("switch", { name: "Liquid Glass", exact: true }),
  ).toBeChecked();
  await c.detach();
});
