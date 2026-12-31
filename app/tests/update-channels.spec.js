import { test, expect } from "@playwright/test";
import { setup } from "../server/test-support/hoenn-journey.js";
import { GUEST_KEY } from "../src/guest.js";
// Run with VITE_API_URL pointing at this preview; all update traffic is intercepted.
async function start(page) {
  page.setDefaultTimeout(10000);
  const { store } = setup();
  const data = JSON.parse(store.getItem(GUEST_KEY));
  Object.assign(data.player, { currentRegion: "kanto", regionsOpen: [], regionChampions: [] });
  data.player.trainerBattles.rival.done = [];
  const errors = [], gameCalls = [], feeds = [];
  const state = { betaStatus: 200, delayed: false, release: null };
  page.on("pageerror", (error) => errors.push(error.message));
  await page.context().route("https://release.example.test/**", (route) => route.fulfill({ body: "Installer" }));
  await page.route("**/api/**", (route) => {
    if (route.request().url().endsWith("/api/health")) return route.fulfill({ json: { ok: true, apiVersion: 1 } });
    gameCalls.push(route.request().url()); return route.abort();
  });
  await page.route("**/app-update/**", async (route) => {
    const url = route.request().url();
    if (url.endsWith("/access")) {
      const valid = route.request().postDataJSON().code === "testers-code";
      return route.fulfill({ status: valid ? 200 : 403, json: valid ? { token: "test-token" } : { error: "wrong" } });
    }
    const beta = url.includes("/beta/");
    feeds.push({ beta, auth: route.request().headers().authorization });
    if (beta && state.delayed) await new Promise((resolve) => { state.release = resolve; });
    const status = beta ? state.betaStatus : 200;
    return route.fulfill({ status, json: status === 200 ? { build: beta ? 219 : 218, version: beta ? "1.0.19" : "1.0.18", notes: [beta ? "Beta preview" : "Main release"], url: `https://release.example.test/install${beta ? "/beta" : ""}` } : {} });
  });
  await page.addInitScript(({ data }) => {
    localStorage.setItem("rivals.mode", "guest");
    if (!localStorage.getItem("rivals.guest.v1")) localStorage.setItem("rivals.guest.v1", JSON.stringify(data));
    localStorage.setItem("rivals.whats-changed.v1", "1.0.17");
    localStorage.setItem("rivals.tipsSeen.v1", JSON.stringify(["pokemon", "research", "journal", "quests", "idle", "oak-lab"]));
  }, { data });
  await page.goto("/");
  await expect(page.getByRole("navigation", { name: "Main navigation" })).toBeVisible();
  await expect(page.locator(".opening-animation")).toHaveCount(0);
  return { errors, gameCalls, feeds, state };
}
const settings = async (page) => {
  const update = page.getByRole("dialog", { name: "Update", exact: true });
  if (await update.isVisible()) await update.getByRole("button", { name: "Later", exact: true }).click();
  await page.getByRole("navigation", { name: "Main navigation" }).getByRole("button", { name: "Battles", exact: true }).click();
  await page.getByRole("button", { name: "Settings", exact: true }).click();
};
const check = async (page) => {
  await page.getByRole("button", { name: /^Check for Updates/ }).click();
  return page.getByRole("dialog", { name: "Update", exact: true });
};

test("only invited testers enable Beta; selected branch persists and opens the matching installer", async ({ page }) => {
  const { errors, gameCalls, feeds } = await start(page);
  await settings(page);
  const branch = page.getByRole("combobox", { name: "Update branch" });
  await expect(branch).toHaveValue("main");
  await branch.selectOption("beta");
  expect(await page.evaluate(() => localStorage.getItem("rivals.update-channel.v1"))).not.toBe("beta");
  await page.getByLabel("Beta access code", { exact: true }).fill("wrong-code");
  await page.getByRole("button", { name: "Enable Beta", exact: true }).click();
  await expect(page.getByRole("alert")).toContainText("isn't right");
  expect(feeds.some((f) => f.beta)).toBe(false);
  await page.getByLabel("Beta access code", { exact: true }).fill("testers-code");
  await page.getByRole("button", { name: "Enable Beta", exact: true }).click();
  await expect(page.getByText("Tester access enabled.", { exact: false })).toBeVisible();
  const prompt = await check(page);
  await expect(prompt).toContainText("Beta preview");
  expect(feeds.filter((f) => f.beta).every((f) => f.auth === "Bearer test-token")).toBe(true);
  await prompt.getByRole("button", { name: "Later", exact: true }).click();
  await page.reload();
  await expect(page.locator(".opening-animation")).toHaveCount(0);
  await settings(page);
  await expect(branch).toHaveValue("beta");
  await check(page);
  const popup = page.waitForEvent("popup");
  await prompt.getByRole("button", { name: "View Update", exact: true }).click();
  const install = await popup;
  await install.waitForURL("https://release.example.test/install/beta");
  await install.close();
  await branch.selectOption("main");
  await check(page);
  await expect(prompt).toContainText("Main release");
  await prompt.getByRole("button", { name: "Later", exact: true }).click();
  for (const viewport of [{ width: 320, height: 740 }, { width: 393, height: 852 }, { width: 852, height: 393 }]) {
    await page.setViewportSize(viewport);
    await branch.scrollIntoViewIfNeeded();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  }
  await page.setViewportSize({ width: 393, height: 852 });
  await branch.scrollIntoViewIfNeeded();
  await page.screenshot({ path: "/private/tmp/rivals-beta-settings.png", animations: "disabled" });
  expect(errors).toEqual([]);
  expect(gameCalls).toEqual([]);
});

test("empty or revoked Beta access and old branch responses cannot offer the wrong update", async ({ page }) => {
  const { errors, gameCalls, state } = await start(page);
  await settings(page);
  const branch = page.getByRole("combobox", { name: "Update branch" });
  await branch.selectOption("beta");
  await page.getByLabel("Beta access code", { exact: true }).fill("testers-code");
  await page.getByRole("button", { name: "Enable Beta", exact: true }).click();
  await expect(page.getByText("Tester access enabled.", { exact: false })).toBeVisible();
  state.betaStatus = 404;
  const prompt = await check(page);
  await expect(prompt).toContainText("No Beta updates yet");
  await prompt.getByRole("button", { name: "OK", exact: true }).click();
  state.betaStatus = 200;
  state.delayed = true;
  await page.getByRole("button", { name: /^Check for Updates/ }).click();
  await expect.poll(() => !!state.release).toBe(true);
  await branch.selectOption("main");
  state.release();
  state.delayed = false;
  await check(page);
  await expect(prompt).toContainText("Main release");
  await expect(prompt).not.toContainText("Beta preview");
  await prompt.getByRole("button", { name: "Later", exact: true }).click();
  await branch.selectOption("beta");
  await page.getByLabel("Beta access code", { exact: true }).fill("testers-code");
  await page.getByRole("button", { name: "Enable Beta", exact: true }).click();
  await expect(page.getByText("Tester access enabled.", { exact: false })).toBeVisible();
  state.betaStatus = 403;
  await check(page);
  await expect(prompt).toContainText("Beta access expired");
  await expect(branch).toHaveValue("main");
  expect(await page.evaluate(() => localStorage.getItem("rivals.beta-access.v1"))).toBeNull();
  await prompt.getByRole("button", { name: "OK", exact: true }).click();
  expect(errors).toEqual([]);
  expect(gameCalls).toEqual([]);
});
