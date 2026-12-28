import { test, expect } from "@playwright/test";
import { setup } from "../server/test-support/hoenn-journey.js";
import { GUEST_KEY } from "../src/guest.js";

test.use({ timezoneId: "America/Chicago" });

const demoDate = "2026-12-04T15:00:00Z";
const fixtures = [
  ["heavy-rain", "Heavy Rainfall", "Route 10", "Explore", "route-10"],
  ["thunderstorm", "Thunderstorm", "Route 2", "Explore", "route-2"],
  ["bug-contest", "Bug-Catching Contest", "Route 24", "Enter", "route-24"],
  ["trainer-convention", "Trainer Convention", "Cerulean City", "Challenge", "cerulean-city"],
];
const localPlayer = page => page.evaluate(key => JSON.parse(localStorage.getItem(key)).player, GUEST_KEY);
async function openRegion(page, timestamp, reduced) {
  page.setDefaultTimeout(10000);
  const data = JSON.parse(setup().store.getItem(GUEST_KEY));
  Object.assign(data.player, { name: "Trainer Demo", currentRegion: "kanto", huntTarget: null, regionChampions: [], regionsOpen: [] });
  data.player.trainerBattles.rival.done = [];
  await page.clock.setFixedTime(new Date(timestamp));
  await page.emulateMedia({ reducedMotion: reduced ? "reduce" : "no-preference", colorScheme: "dark" });
  await page.route("**/api/**", r => r.abort());
  await page.addInitScript(({ key, data }) => {
    if (sessionStorage.getItem("regional-test-seeded")) return;
    sessionStorage.setItem("regional-test-seeded", "1");
    localStorage.setItem(key, JSON.stringify(data));
    localStorage.setItem("rivals.mode", "guest");
    localStorage.setItem("rivals.palette", "rivals");
    localStorage.setItem("rivals.whats-changed.v1", "999.0.0");
    localStorage.setItem("rivals.tipsSeen.v1", JSON.stringify(["items", "journal", "research", "pokemon", "quests", "explore"]));
    localStorage.setItem(`rivals.world-events.seen.v1:${data.player.trainerId ? JSON.stringify(["guest", data.player.trainerId]) : "local"}`, JSON.stringify(["snowpoint-lights:2026", "winter:2026"]));
  }, { key: GUEST_KEY, data });
  await page.goto("/");
  await expect(page.locator(".opening-animation")).toHaveCount(0);
  await expect(page.getByRole("region", { name: "Regional condition", exact: true })).toHaveCount(0);
  await page.getByRole("navigation", { name: "Main navigation" }).getByRole("button", { name: /^Expeditions/ }).click();
  await expect(page.getByRole("region", { name: "Regional condition", exact: true })).toHaveCount(0);
  await page.locator(".expedition-region").filter({ hasText: "Kanto" }).click();
}
for (const [kind, title, place, action, area] of fixtures) {
  test(`${title} appears inside the region and starts in one tap`, async ({ page }) => {
    await page.setViewportSize({ width: kind === "heavy-rain" ? 320 : 393, height: 852 });
    await openRegion(page, demoDate, false);
    const banners = page.getByRole("region", { name: "Regional condition", exact: true });
    await expect(banners).toHaveCount(4);
    const banner = banners.filter({ has: page.getByRole("heading", { name: title, exact: true }) });
    await expect(banner.getByRole("heading", { name: title })).toBeVisible();
    await expect(banner.getByText(place, { exact: true })).toBeVisible();
    await expect(banner).toHaveAttribute("data-condition", kind);
    const scene = banner.locator(".regional-condition-scene");
    if (kind === "heavy-rain" || kind === "thunderstorm") {
      const rain = kind === "heavy-rain";
      const effect = scene.locator(rain ? ".regional-condition-raindrops" : ".regional-condition-strike");
      await expect(effect).toHaveCSS("animation-name", rain ? "regional-condition-rain" : "regional-condition-strike-light");
      await expect(scene.locator(rain ? ".regional-condition-strike" : ".regional-condition-raindrops")).toHaveCount(0);
      await expect(scene.locator(".regional-condition-atmosphere")).toHaveCSS("animation-name", "none");
      await page.emulateMedia({ reducedMotion: "reduce", colorScheme: "dark" });
      await expect.poll(() => scene.evaluate(e => e.getAnimations({ subtree: true }).length)).toBe(0);
      await expect(effect).toBeVisible();
      await page.emulateMedia({ reducedMotion: "no-preference", colorScheme: "dark" });
    } else {
      await expect(scene.locator(".regional-condition-atmosphere")).toHaveCSS("animation-name", "regional-condition-drift");
    }
    const fits = await banner.evaluate(e => e.scrollWidth <= e.clientWidth + 1);
    expect(fits).toBe(true);
    const artwork = banner.locator(".regional-condition-landscape");
    await expect.poll(() => artwork.evaluate(img => img.complete && img.naturalWidth > 0)).toBe(true);
    await expect(banner).not.toContainText(/ends midnight|on land/i);
    await expect(banner.locator(".regional-condition-mark .sprite")).toHaveCount(0);
    const type = { "heavy-rain": "Water", thunderstorm: "Electric", "bug-contest": "Bug" }[kind];
    if (type) {
      await expect(banner.locator(".regional-condition-type")).toHaveAttribute("data-type", type);
      await expect(banner.getByText(`More ${type}-type Pokémon`, { exact: true })).toHaveCount(kind === "bug-contest" ? 0 : 1);
    } else {
      await expect(banner.locator(".regional-condition-mark .trainer-pic")).toHaveCount(1);
    }
    expect((await banner.boundingBox()).height).toBeLessThan(106);
    const dir = process.env.RIVALS_CONDITION_PREVIEWS;
    if (dir) await page.screenshot({ path: `${dir}/${title}.png`, scale: "css", animations: "disabled" });
    const go = banner.getByRole("button", { name: `${action} ${title} at ${place}` });
    await expect(go).toBeEnabled();
    await go.click();
    // The battle shell renders the same cartridge arena as ordinary battles.
    await expect(page.locator(".battle-stage").first()).toBeVisible({ timeout: 20000 });
    const player = await localPlayer(page);
    if (kind === "bug-contest" || kind === "trainer-convention") {
      expect(player.regionalActivities?.[`kanto:${kind}`]?.kind).toBe(kind);
    } else {
      expect(player.encounter?.area).toBe(area);
    }
  });
}

test("winter seasonal encounters take precedence over the regional condition list", async ({ page }) => {
  await openRegion(page, "2026-12-18T15:00:00Z", true);
  const banners = page.getByRole("region", { name: "Regional condition", exact: true });
  await expect(banners).toHaveCount(1);
  await expect(banners.getByRole("heading", { name: "Trainer Convention" })).toBeVisible();
});
