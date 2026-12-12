import { test, expect } from "@playwright/test";
import { setup } from "../server/test-support/hoenn-journey.js";
import { GUEST_KEY } from "../src/guest.js";

async function openBuild(page, { beta = true, gemini } = {}) {
  const { store, client } = setup();
  const fixture = JSON.parse(store.getItem(GUEST_KEY));
  const player = fixture.player;
  Object.assign(player, { currentRegion: "kanto", regionsOpen: [], regionChampions: [] });
  player.trainerBattles.rival.done = [];
  const p = player.party.find(c => c.id === player.teamIds[0]);
  Object.assign(p, { species: "Mewtwo", moveIds: ["psychic", "recover"], learnedMoveIds: ["icebeam"], heldItem: null });
  player.builds = [{ id: "old-build", pokemonId: p.id, name: "Tower setup", item: null, moves: ["psychic"] }];
  if (gemini) {
    store.setItem(GUEST_KEY, JSON.stringify(fixture));
    await page.route("**/api/**", async route => {
      const path = new URL(route.request().url()).pathname.replace("/api/", "");
      const body = route.request().method() === "POST" ? route.request().postDataJSON() : undefined;
      if (path === "builds/gemini") return gemini(route, body);
      try { await route.fulfill({ json: (await client.api(path, body)) ?? null }); }
      catch (error) { await route.fulfill({ status: 400, json: { error: error.message } }); }
    });
  } else {
    await page.route("**/api/**", route => route.abort());
  }
  await page.addInitScript(({ key, beta, fixture, online }) => {
    if (online) {
      localStorage.removeItem("rivals.mode");
      localStorage.setItem("rivals.token", "fixture-rivals-session");
      localStorage.setItem("rivals.token.server", "");
      localStorage.setItem("rivals.ai-build-provider.v1", "gemini");
    } else localStorage.setItem("rivals.mode", "guest");
    localStorage.setItem("rivals.whats-changed.v1", "999.9.9");
    localStorage.setItem("rivals.tipsSeen.v1", JSON.stringify(["pokemon", "journal", "quests", "research"]));
    if (beta) {
      localStorage.setItem("rivals.update-channel.v1", "beta");
      localStorage.setItem("rivals.beta-access.v1", "fixture-beta-access");
    }
    localStorage.setItem(key, JSON.stringify(fixture));
    Object.defineProperty(navigator, "clipboard", { value: { writeText: async text => { window.lastCopy = text; } } });
    window.webkit = { messageHandlers: { rivalsAppInfo: { postMessage: async ({ url }) => { window.lastExternal = url; return true; } } } };
  }, { key: GUEST_KEY, beta, fixture, online: !!gemini });
  await page.goto("/");
  return p.id;
}
const buildDropdown = async page => {
  await page.locator(".home-party-sprites button").first().click();
  const dropdown = page.getByRole("region", { name: "Pokémon details page" }).locator("details.build-advice");
  await dropdown.locator("summary").click();
  return dropdown;
};
const read = page => page.evaluate(key => JSON.parse(localStorage.getItem(key)).player, GUEST_KEY);
const sample = JSON.stringify({ name: "Ice support", moves: ["recover", "icebeam"], item: null, reason: "More coverage." });

test("phone: choose Claude in Settings, copy prompt, validate reply, and save separately", async ({page}) => {
  await page.setViewportSize({width: 375, height: 667});
  const id = await openBuild(page);
  await page.getByRole("navigation", {name: "Main navigation"}).getByRole("button", {name: "Battles", exact: true}).click();

  await page.getByRole("button", {name: "Settings", exact: true}).first().click();
  await page.getByLabel("AI provider").selectOption("claude");
  await expect.poll(() => page.evaluate(() => localStorage.getItem("rivals.ai-build-provider.v1"))).toBe("claude");
  await page.reload();
  await (await buildDropdown(page)).getByRole("button", {name: "Ask AI"}).click();
  const dialog = page.getByRole("dialog", {name: "Ask AI"});
  await dialog.getByLabel("What should this build do?").fill("Give me an Ice move");
  await dialog.getByRole("button", {name: "Copy prompt & open Claude"}).click();
  await expect.poll(() => page.evaluate(() => window.lastExternal)).toBe("https://claude.ai/new");
  const prompt = await page.evaluate(() => window.lastCopy);
  expect(prompt).toContain("icebeam");
  expect(prompt).not.toContain(id);
  const reply = dialog.getByLabel("Paste the AI reply");
  await reply.fill(JSON.stringify({name:"bad", moves:["splash"], item:null}));
  await dialog.getByRole("button", {name:"Preview build"}).click();
  await expect(dialog.getByRole("alert")).toContainText("aren’t available");
  await expect(dialog.getByRole("button", {name:"Save as new build"})).toHaveCount(0);
  await reply.fill(sample);
  await dialog.getByRole("button", {name:"Preview build"}).click();
  await expect(dialog.getByRole("region",{name:"Build preview"})).toContainText("Ice Beam");
  expect((await read(page)).builds).toHaveLength(1);
  await dialog.getByRole("button", {name:"Save as new build"}).click();
  await expect(dialog.getByRole("status")).toContainText("Saved");
  const after = await read(page);
  expect(after.builds[0].moves).toEqual(["psychic"]);
  expect(after.builds[1]).toMatchObject({name:"Ice support",pokemonId:id,moves:["recover","icebeam"],item:null});
  expect(after.party.find(p => p.id === id).moveIds).toEqual(["psychic", "recover"]);
});

test("ChatGPT is default and overwriting a saved build requires separate confirmation", async ({page}) => {
  const id = await openBuild(page);
  await (await buildDropdown(page)).getByRole("button", {name: "Ask AI"}).click();
  const dialog = page.getByRole("dialog", {name:"Ask AI"});
  await expect(dialog.getByRole("button", {name:"Copy prompt & open ChatGPT"})).toBeVisible();
  await dialog.getByLabel("Starting build").selectOption("old-build");
  await dialog.getByLabel("Paste the AI reply").fill(sample);
  await dialog.getByRole("button", {name:"Preview build"}).click();
  await dialog.getByRole("button", {name:"Update existing"}).click();
  expect((await read(page)).builds[0].moves).toEqual(["psychic"]);
  await dialog.getByRole("button", {name:"Confirm update"}).click();
  await expect(dialog.getByRole("status")).toContainText("Updated");
  expect((await read(page)).builds).toEqual([{ id:"old-build",pokemonId:id,name:"Tower setup",item:null,moves:["recover","icebeam"] }]);
});

test("Main does not show Ask AI", async ({page}) => {
  await openBuild(page,{beta:false});
  await expect((await buildDropdown(page)).getByRole("button",{name:"Ask AI"})).toHaveCount(0);
});

test("phone: Gemini stays in Rivals, asks consent first, and never auto-saves", async ({ page }) => {
  const requests = [];
  const id = await openBuild(page, { gemini: (route, payload) => {
    requests.push(payload);
    return route.fulfill({ json: { reply: sample } });
  } });
  await (await buildDropdown(page)).getByRole("button", { name: "Ask AI" }).click();
  const dialog = page.getByRole("dialog", { name: "Ask AI" });
  await expect(dialog.getByRole("button", { name: "Ask Gemini" })).toBeDisabled();
  await expect(dialog.getByLabel("Paste the AI reply")).toHaveCount(0);
  await dialog.getByLabel("Build goal").selectOption("doubles");
  await dialog.getByRole("checkbox").check();
  expect(requests).toHaveLength(0);
  await dialog.getByRole("button", { name: "Ask Gemini" }).click();
  await expect(dialog.getByRole("region", { name: "Build preview" })).toContainText("Ice Beam");
  expect(requests).toEqual([{ pokemonId: id, goal: "doubles", consent: true, betaToken: "fixture-beta-access" }]);
  expect(await page.evaluate(() => window.lastExternal)).toBeUndefined();
  await dialog.getByRole("button", { name: "Save as new build" }).click();
  await expect(dialog.getByRole("status")).toContainText("Saved");
});
