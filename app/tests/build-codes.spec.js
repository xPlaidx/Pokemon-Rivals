import { expect, test } from "@playwright/test";
import { setup } from "../server/test-support/hoenn-journey.js";
import { GUEST_KEY } from "../src/guest.js";
import { catalog } from "../shared/game-data.js";
import { PROJECTS } from "../shared/items.js";
import { MART } from "../shared/mart.js";
import { encodeBuildCode } from "../src/build-codes.js";

const button = (scope, name) => scope.getByRole("button", { name, exact: true });
const codeField = scope => scope.getByRole("textbox", { name: "Build code" });

async function openBuilds(page, { shop = false } = {}) {
  const save = JSON.parse(setup().store.getItem(GUEST_KEY));
  Object.assign(save.player, { currentRegion: "kanto", regionsOpen: [], regionChampions: [], badges: [] });
  save.player.trainerBattles.rival.done = [];
  const mon = save.player.party[0];
  mon.evs = { hp: 0, atk: 0, def: 0, spa: 252, spd: 0, spe: 100 };
  mon.trainedEvs = { ...mon.evs, hp: 80 };
  if (shop) {
    save.player.badges = ["boulder", "cascade", "thunder", "rainbow", "soul"];
    save.player.pokedex.caught = Object.values(catalog.pokemon).slice(0, 60).map(c => c.name);
    save.player.trainer = { xp: 1000000, sources: {} };
    save.player.oak.projects = Object.fromEntries(PROJECTS.filter(x => ["supplies", "tm1", "tm2"].includes(x.id)).map(x => [x.id, x.cost]));
    save.player.items.tm30 = 0;
    delete save.player.tmUnlocks?.tm30;
  }
  save.player.items.choiceband = 0;
  for (const c of save.player.party) if (c.heldItem === "choiceband") c.heldItem = null;
  save.player.builds = [{ id: "local-build", pokemonId: mon.id, name: "Mind Games", item: null, moves: mon.moveIds }];
  await page.clock.setFixedTime(new Date("2026-12-10T18:00:00Z"));
  await page.route("**/api/**", route => route.abort());
  await page.addInitScript(({ key, save }) => {
    if (!localStorage.getItem(key)) localStorage.setItem(key, JSON.stringify(save));
    localStorage.setItem("rivals.mode", "guest");
    localStorage.setItem("rivals.whats-changed.v1", "999.9.9");
    localStorage.setItem("rivals.tipsSeen.v1", JSON.stringify(["friends", "journal", "research"]));
  }, { key: GUEST_KEY, save });
  await page.emulateMedia({ colorScheme: "dark", reducedMotion: "reduce" });
  await page.addLocatorHandler(page.getByRole("button", { name: "Got it", exact: true }), b => b.click());
  await page.addLocatorHandler(page.locator(".region-unlock-backdrop"), popup => popup.getByRole("button", { name: "Later", exact: true }).click());
  await page.goto("/");
  await expect(page.locator(".opening-animation")).toHaveCount(0);
  await page.getByRole("navigation", { name: "Main navigation" }).getByRole("button", { name: /^Battles/ }).tap();
  await button(page, "Competitive Teams").tap();
  await button(page, "Builds").tap();
  return mon;
}

test("actual Builds UI shares, reviews and saves a separate preset", async ({ page, context }) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await openBuilds(page);
  await button(page, "More actions for Mind Games").tap();
  await button(page, "Share code").tap();
  const share = page.getByRole("dialog", { name: "Share build code" });
  await expect(share).toBeVisible();
  const code = await codeField(share).inputValue();
  expect(code).toMatch(/^RIVALS2\./);
  await button(share, "Copy code").tap();
  await expect(share.getByRole("status")).toHaveText("Code copied.");
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(code);
  if (process.env.CODE_PREVIEWS) await page.screenshot({ path: process.env.CODE_PREVIEWS + "/share-build-code.png" });
  await button(share, "Close share build code").tap();
  await button(page, "Import code").tap();
  const sheet = page.getByRole("dialog", { name: "Import build code" });
  if (process.env.CODE_PREVIEWS) await page.screenshot({ path: process.env.CODE_PREVIEWS + "/paste-build-code.png" });
  await codeField(sheet).fill(code);
  await button(sheet, "Preview build").tap();
  await expect(sheet.getByText("Psychic", { exact: true })).toBeVisible();
  const buildName = sheet.getByRole("textbox", { name: "Build name", exact: true });
  await expect(buildName).toHaveValue("Mind Games");
  await expect(buildName).toHaveAttribute("maxlength", "20");
  await buildName.fill("Mind Games II");
  await expect(page.getByRole("article", { name: "Build Mind Games", includeHidden: true })).toHaveCount(1);
  if (process.env.CODE_PREVIEWS) await page.screenshot({ path: process.env.CODE_PREVIEWS + "/preview-build-code.png" });
  await button(sheet, "Save build").tap();
  await expect(sheet).toHaveCount(0);
  await expect(page.getByRole("article", { name: "Build Mind Games", exact: true })).toHaveCount(1);
  await expect(page.getByRole("article", { name: "Build Mind Games II", exact: true })).toHaveCount(1);
  const saved = await page.evaluate(key => JSON.parse(localStorage.getItem(key)).player.builds, GUEST_KEY);
  expect(saved).toHaveLength(2);
  expect(saved[0]).toMatchObject({ id: "local-build", name: "Mind Games" });
  expect(saved[1]).toMatchObject({ name: "Mind Games II", pokemonId: saved[0].pokemonId, moves: saved[0].moves, item: null,
    training: { evs: { hp: 0, atk: 0, def: 0, spa: 252, spd: 0, spe: 100 } } });
});

test("bad codes and missing Pokémon never save, but a build can have no moves or item", async ({ page }) => {
  await page.setViewportSize({ width: 568, height: 320 });
  const mon = await openBuilds(page);
  await button(page, "Import code").tap();
  const sheet = page.getByRole("dialog", { name: "Import build code" });
  const preview = async code => {
    await codeField(sheet).fill(code);
    await button(sheet, "Preview build").tap();
  };
  await preview("not-a-code");
  await expect(sheet.getByRole("alert")).toContainText("valid Rivals build code");
  await preview(encodeBuildCode({ species: "Bulbasaur" }, { name: "Other species", moves: ["tackle"], item: null }));
  await expect(sheet.getByText(/No matching Pokémon/)).toBeVisible();
  await expect(button(sheet, "Save build")).toBeDisabled();
  await button(sheet, "Change code").tap();
  const legacyCode = encodeBuildCode({ species: mon.species }, { name: "Needs work", moves: ["spore"], item: "choiceband" });
  expect(legacyCode).toMatch(/^RIVALS1\./);
  await preview(legacyCode);
  await expect(sheet.getByRole("region", { name: "Not available" }).getByText("Spore", { exact: true })).toBeVisible();
  await expect(sheet.getByRole("region", { name: "Not available" }).getByText("Choice Band", { exact: true })).toBeVisible();
  await expect(sheet.getByLabel(/Move slot [1-4]: empty/)).toHaveCount(4);
  if (process.env.CODE_PREVIEWS) {
    await page.setViewportSize({ width: 393, height: 852 });
    await page.screenshot({ path: process.env.CODE_PREVIEWS + "/empty-build-import.png" });
    await page.setViewportSize({ width: 568, height: 320 });
  }
  await button(sheet, "Save build").tap();
  await expect(sheet).toHaveCount(0);
  const saved = await page.evaluate(key => JSON.parse(localStorage.getItem(key)).player.builds.at(-1), GUEST_KEY);
  expect(saved).toMatchObject({ name: "Needs work", moves: [], item: null });
  expect(saved.training).toBeUndefined();
  await button(page, "More actions for Needs work").tap();
  await button(page, "Edit").tap();
  const edit = page.getByRole("dialog", { name: "Edit build" });
  await expect(button(edit, "Add a move")).toHaveCount(4);
  await edit.getByRole("textbox", { name: "Build name" }).fill("Empty, updated");
  await button(edit, "Save build").tap();
  await expect(edit).toHaveCount(0);
  await expect(page.getByRole("article", { name: "Build Empty, updated" })).toBeVisible();
  const updated = await page.evaluate(key => JSON.parse(localStorage.getItem(key)).player.builds.at(-1), GUEST_KEY);
  expect(updated).toMatchObject({ name: "Empty, updated", moves: [], item: null });
});


test("a guest can buy a missing TM, add a move, skip unavailable parts and apply only earned EVs", async ({ page }) => {
  const mon = await openBuilds(page, { shop: true });
  const getPlayer = () => page.evaluate(key => JSON.parse(localStorage.getItem(key)).player, GUEST_KEY);
  const before = await getPlayer();
  await button(page, "Import code").tap();
  const sheet = page.getByRole("dialog", { name: "Import build code" });
  const included = sheet.getByRole("region", { name: "Included in build" });
  const unavailable = sheet.getByRole("region", { name: "Not available" });
  await codeField(sheet).fill(encodeBuildCode(mon, { name: "Mixed import", moves: ["psychic", "shadowball", "recover", "spore"], item: "choiceband",
    evs: { hp: 100, atk: 0, def: 0, spa: 152, spd: 0, spe: 200 } }));
  await button(sheet, "Preview build").tap();
  const buildName = sheet.getByRole("textbox", { name: "Build name", exact: true });
  await buildName.fill("Mixed renamed");
  await expect(included.getByText("Psychic", { exact: true })).toBeVisible();
  await expect(included.getByLabel(/Move slot [2-4]: empty/)).toHaveCount(3);
  await expect(sheet.getByText("80 / 100")).toBeVisible();
  await expect(sheet.getByText("100 / 200")).toBeVisible();
  if (process.env.CODE_PREVIEWS) await page.screenshot({ path: process.env.CODE_PREVIEWS + "/partial-build-import.png" });
  await button(unavailable, "Buy TM30 Shadow Ball").tap();
  expect((await getPlayer()).money).toBe(before.money);
  await button(unavailable, "Cancel purchase").tap();
  await button(unavailable, "Buy TM30 Shadow Ball").tap();
  await button(unavailable, "Confirm purchase").tap();
  await expect(included.getByText("Shadow Ball", { exact: true })).toBeVisible();
  expect((await getPlayer()).money).toBe(before.money - MART.tm30.price);
  await button(unavailable, "Add move: Recover").tap();
  await expect(included.getByText("Recover", { exact: true })).toBeVisible();
  const keepCurrent = sheet.getByRole("checkbox", { name: "Use this Pokémon’s current EV spread instead" });
  await keepCurrent.check();
  await expect(sheet.getByText("80 / 100")).toHaveCount(0);
  await keepCurrent.uncheck();
  await expect(sheet.getByText("80 / 100")).toBeVisible();
  if (process.env.CODE_PREVIEWS) await page.screenshot({ path: process.env.CODE_PREVIEWS + "/earned-ev-import.png" });
  await expect(buildName).toHaveValue("Mixed renamed");
  await button(sheet, "Save build").tap();
  await expect(sheet).toHaveCount(0);
  const after = await getPlayer();
  expect(after.builds.at(-1)).toMatchObject({ name: "Mixed renamed", moves: ["psychic", "shadowball", "recover"], item: null,
    training: { evs: { hp: 80, atk: 0, def: 0, spa: 152, spd: 0, spe: 100 } } });
  expect(after.party[0]).toMatchObject({ moveIds: before.party[0].moveIds, evs: before.party[0].evs, heldItem: before.party[0].heldItem });
});


test("import name is validated, changes are discarded on cancel, and a new preview uses its own name", async ({ page }) => {
  const mon = await openBuilds(page);
  const savedBuilds = () => page.evaluate(key => JSON.parse(localStorage.getItem(key)).player.builds, GUEST_KEY);
  const before = await savedBuilds();
  const codeA = encodeBuildCode(mon, { name: "First code", moves: mon.moveIds, item: null });
  const codeB = encodeBuildCode(mon, { name: "Second code", moves: mon.moveIds, item: null });
  await button(page, "Import code").tap();
  const sheet = page.getByRole("dialog", { name: "Import build code" });
  const name = sheet.getByRole("textbox", { name: "Build name", exact: true });
  await codeField(sheet).fill(codeA);
  await button(sheet, "Preview build").tap();
  await expect(name).toHaveValue("First code");
  await name.fill("   ");
  await expect(button(sheet, "Save build")).toBeDisabled();
  await name.fill("<>");
  await expect(name).toHaveValue("");
  await expect(button(sheet, "Save build")).toBeDisabled();
  await name.fill("123456789012345678901234");
  await expect(name).toHaveValue("12345678901234567890");
  await button(sheet, "Change code").tap();
  await codeField(sheet).fill(codeB);
  await button(sheet, "Preview build").tap();
  await expect(name).toHaveValue("Second code");
  await name.fill("Unsaved name");
  await button(sheet, "Close import build code").tap();
  await expect(sheet).toHaveCount(0);
  expect(await savedBuilds()).toEqual(before);
  await button(page, "Import code").tap();
  await codeField(sheet).fill(codeB);
  await button(sheet, "Preview build").tap();
  await expect(name).toHaveValue("Second code");
  await page.setViewportSize({ width: 320, height: 690 });
  await name.fill("Second code revised");
  await expect(button(sheet, "Save build")).toBeEnabled();
  expect(await sheet.evaluate(el => el.scrollWidth <= el.clientWidth + 1)).toBe(true);
  await page.setViewportSize({ width: 393, height: 852 });
  await name.fill("  Revised title  ");
  await button(sheet, "Save build").tap();
  await expect(sheet).toHaveCount(0);
  expect((await savedBuilds()).at(-1).name).toBe("Revised title");
});
