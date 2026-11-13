import { test, expect } from "@playwright/test";

async function guest(page) {
  await page.route("**/api/**", (route) => route.abort());
  await page.goto("/");
  await page.getByRole("button", { name: "Guest", exact: true }).click();
  await page.getByRole("button", { name: "Play as guest" }).click();
  await expect(page.locator(".opening-animation")).toHaveCount(0);
}
const tab = (page, id) => page.locator(`[data-tab=${id}]`);

test("region and location headers share back behavior and default to the lowest unlocked method", async ({
  page,
}) => {
  await guest(page);
  await page.evaluate(() => {
    const key = "rivals.guest.v1";
    const save = JSON.parse(localStorage.getItem(key));
    save.player.trainer.xp = 514800;
    localStorage.setItem(key, JSON.stringify(save));
  });
  await page.reload();
  await expect(page.locator(".opening-animation")).toHaveCount(0);
  await tab(page, "explore").click();
  await page.locator(".expedition-region").filter({ hasText: "Kanto" }).click();
  await expect(page.locator(".expedition-heading")).toContainText("Kanto");
  await expect(page.locator(".location-filters")).toContainText(
    "Location type",
  );
  await page
    .getByRole("button", { name: "Open Pallet Town", exact: true })
    .click();
  await expect(page.locator(".expedition-heading")).toContainText(
    "Pallet Town",
  );
  await expect(page.getByLabel("Encounter Method")).toHaveValue("old-rod");
  await page
    .getByRole("button", { name: "Back to Kanto", exact: true })
    .click();
  await expect(
    page.getByRole("heading", { name: "Kanto", exact: true }),
  ).toBeVisible();
  const cdp = await page.context().newCDPSession(page);
  await cdp.send("Input.dispatchTouchEvent", {
    type: "touchStart",
    touchPoints: [{ x: 20, y: 400 }],
  });
  for (const x of [60, 100, 140, 200, 260, 310]) {
    await cdp.send("Input.dispatchTouchEvent", {
      type: "touchMove",
      touchPoints: [{ x, y: 400 }],
    });
  }
  await cdp.send("Input.dispatchTouchEvent", {
    type: "touchEnd",
    touchPoints: [],
  });
  await cdp.detach();
  await expect(page.locator(".region-browser")).toBeVisible();
  await expect(tab(page, "explore")).toHaveAttribute("aria-current", "page");
});

test("resume skips send-outs and trainer battles keep both shortcuts while disabling balls", async ({
  page,
}) => {
  await guest(page);
  await tab(page, "friends").click();
  await page
    .getByRole("button", { name: "Practice battle", exact: true })
    .click();
  await expect(page.locator(".battle-canvas")).toHaveAttribute(
    "data-entry-self",
    "ready",
    { timeout: 15000 },
  );
  await expect(
    page.getByRole("button", { name: "Catch · Throw Poké Ball" }),
  ).toBeDisabled();
  await page.getByRole("button", { name: "Shortcut +" }).click();
  await expect(page.getByLabel("Catch shortcut")).toHaveValue("basic");
  await page.getByLabel("Catch shortcut").selectOption("great");
  await page.getByRole("button", { name: "Back from settings" }).click();
  await expect(
    page.getByRole("button", { name: "Catch · Throw Great Ball" }),
  ).toBeDisabled();
  await expect(page.locator(".battle-canvas")).not.toHaveAttribute(
    "data-entry-self",
    "pending",
  );
  await expect(page.locator(".battle-canvas")).not.toHaveAttribute(
    "data-trainer-sendout",
    "self",
  );
});
