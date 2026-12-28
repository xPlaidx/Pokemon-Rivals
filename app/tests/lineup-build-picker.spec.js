import { test, expect } from "@playwright/test";
import { setup } from "../server/test-support/hoenn-journey.js";
import { GUEST_KEY } from "../src/guest.js";

test("phone: save six from Party, Collection and builds in the lineup editor", async ({ page }) => {
  const { store } = setup();
  const fixture = JSON.parse(store.getItem(GUEST_KEY));
  const player = fixture.player;
  Object.assign(player, { currentRegion: "kanto", regionsOpen: [], regionChampions: [] });
  player.trainerBattles.rival.done = [];
  player.teamIds = ["qa-0", "qa-1", "qa-3"];
  for (const mon of player.party) if (mon.id !== "qa-0") mon.heldItem = null;
  player.buildTeams = [];
  player.builds = [
    { id: "mind", pokemonId: "qa-0", name: "Mind lead", item: null, moves: ["psychic"] },
    { id: "ice", pokemonId: "qa-0", name: "Ice lead", item: null, moves: ["icebeam"] },
    { id: "rock", pokemonId: "qa-2", name: "Rock pressure", item: null, moves: ["rockslide"] },
  ];
  const original = player.builds;
  await page.clock.setFixedTime(new Date("2026-12-08T15:00:00Z"));
  await page.emulateMedia({ reducedMotion: "reduce", colorScheme: "dark" });
  await page.route("**/api/**", route => route.abort());
  await page.addInitScript(({ key, fixture }) => {
    localStorage.setItem("rivals.mode", "guest");
    localStorage.setItem("rivals.whats-changed.v1", "999.9.9");
    localStorage.setItem("rivals.tipsSeen.v1", JSON.stringify(["pokemon", "journal", "quests", "research"]));
    if (!localStorage.getItem(key)) localStorage.setItem(key, JSON.stringify(fixture));
  }, { key: GUEST_KEY, fixture });
  await page.goto("/");
  await page.getByRole("navigation", { name: "Main navigation" }).getByRole("button", { name: "Battles", exact: true }).click();
  await page.getByRole("button", { name: "Competitive Teams", exact: true }).click();
  await page.getByRole("button", { name: "Builds", exact: true }).click();
  const card = page.getByRole("article", { name: "Build Mind lead" });
  const more = card.getByRole("button", { name: "More actions for Mind lead" });
  for (const width of [320, 393]) {
    await page.setViewportSize({ width, height: 852 });
    const heading = card.getByRole("heading", { name: "Mind lead" });
    await expect(heading).toBeVisible();
    expect(await heading.evaluate(el => el.offsetHeight)).toBeLessThan(32);
    await expect(more).toHaveAttribute("aria-expanded", "false");
    expect((await more.boundingBox()).width).toBeGreaterThanOrEqual(44);
  }
  await more.click();
  const actions = page.getByRole("dialog", { name: "Actions for Mind lead" });
  await expect(actions.getByRole("button", { name: "Edit" })).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(more).toBeFocused();
  await expect(actions).toHaveCount(0);
  await more.click();
  await actions.getByRole("button", { name: "Duplicate" }).click();
  const duplicate = page.getByRole("article", { name: "Build Mind lead copy" });
  await expect(duplicate).toBeVisible();
  for (const confirm of [false, true]) {
    await duplicate.getByRole("button", { name: "More actions for Mind lead copy" }).click();
    await page.getByRole("dialog", { name: "Actions for Mind lead copy" }).getByRole("button", { name: "Delete", exact: true }).click();
    const prompt = page.getByRole("dialog", { name: "Delete Mind lead copy?" });
    await expect(prompt).toBeVisible();
    await prompt.getByRole("button", { name: confirm ? "Delete build" : "Keep build" }).click();
  }
  await expect(duplicate).toHaveCount(0);
  await expect(card.getByText("Mewtwo · Lv. 50", { exact: true })).toBeVisible();
  await card.getByRole("button", { name: "Edit Mind lead" }).click();
  const buildEditor = page.getByRole("dialog", { name: "Edit build" });
  await expect(buildEditor.getByText("Lv. 50", { exact: true })).toBeVisible();
  await buildEditor.getByRole("button", { name: "Close edit build" }).click();
  await page.getByRole("button", { name: "New build", exact: true }).click();
  const newBuildPicker = page.getByRole("dialog", { name: "Choose a Pokémon" });
  await expect(newBuildPicker.getByRole("button", { name: /Mewtwo.*Lv\. 50/i })).toBeVisible();
  await newBuildPicker.getByRole("tab", { name: "Collection" }).click();
  await expect(newBuildPicker.getByRole("button", { name: /Tyranitar, level 50/i })).toBeVisible();
  await newBuildPicker.getByRole("button", { name: "Close choose a pokémon" }).click();
  await page.getByRole("button", { name: "Back to Competitive Teams" }).click();
  await page.getByRole("button", { name: "Teams", exact: true }).click();
  await page.getByRole("button", { name: "New team", exact: true }).click();
  const editor = page.getByRole("dialog", { name: "New team" });
  await editor.getByPlaceholder("Team name").fill("Preset lineup");
  const add = () => editor.getByRole("button", { name: /^Add Pokémon/ }).first().click();
  await add();
  const picker = page.getByRole("dialog", { name: "Choose a Pokémon" });
  await expect(picker.getByRole("tab", { name: "Party" })).toBeVisible();
  await expect(picker.getByRole("tab", { name: "Collection" })).toBeVisible();
  await picker.getByRole("tab", { name: "Moveset Builds" }).click();
  await picker.getByRole("searchbox", { name: "Search builds" }).fill("Ice Beam");
  await expect(picker.getByRole("button", { name: "Mind lead, Mewtwo" })).toHaveCount(0);
  const ice = picker.getByRole("button", { name: "Ice lead, Mewtwo" });
  await expect(ice.getByText("Mewtwo · Lv. 50", { exact: true })).toBeVisible();
  await ice.click();
  await expect(editor.getByText("Ice Beam", { exact: true })).toBeVisible();
  await add();
  await expect(picker.getByRole("tab", { name: "Moveset Builds" })).toHaveAttribute("aria-selected", "true");
  await expect(picker.getByRole("button", { name: /Mind lead, Mewtwo, already/ })).toBeDisabled();
  await picker.getByRole("button", { name: "Rock pressure, Tyranitar" }).click();
  for (const [source, name] of [["Party", "Dragonite"], ["Party", "Lugia"], ["Collection", "Ho-Oh"], ["Collection", "Zapdos"]]) {
    await add();
    await picker.getByRole("tab", { name:source, exact:true }).click();
    await picker.getByRole("button", { name: new RegExp(source === "Party" ? `${name}.*Lv\\. 50` : `^${name}, level 50`, "i") }).click();
  }
  await expect(editor.getByRole("heading", {name:"Lineup 6 of 6"})).toBeVisible();
  await expect(editor.getByRole("button", { name:/^Add Pokémon/ })).toHaveCount(0);
  await editor.getByRole("button", {name:"Move Zapdos up"}).click();

  await editor.getByRole("button", { name: "Save team" }).click();
  await expect(page.getByRole("heading", { name: "Preset lineup" })).toBeVisible();
  const read = () => page.evaluate(key => JSON.parse(localStorage.getItem(key)).player, GUEST_KEY);
  const saved = await read();
  expect(saved.buildTeams[0].slots).toEqual([
    { pokemonId: "qa-0", buildId: "ice" }, { pokemonId: "qa-2", buildId: "rock" },
    ...["qa-1","qa-3","qa-5","qa-4"].map(pokemonId=>({pokemonId,buildId:null})),
  ]);
  expect(saved.builds).toEqual(original);
  expect(saved.party.find(c => c.id === "qa-0").level).toBe(100);
  expect(saved.party.find(c => c.id === "qa-2").level).toBe(100);
  await expect(page.getByRole("article", { name: "Team Preset lineup" }).getByText("Lv. 50", { exact: true })).toHaveCount(6);
  expect(saved.party.find(c => c.id === "qa-0").heldItem).toBe("leftovers");
  if (process.env.RIVALS_SIX_TEAM_SHOT) {
    await page.setViewportSize({ width: 393, height: 932 });
    await page.getByRole("article", { name: "Team Preset lineup" }).screenshot({path:process.env.RIVALS_SIX_TEAM_SHOT});
  }
  await page.reload();
  expect((await read()).buildTeams[0].slots).toEqual(saved.buildTeams[0].slots);
});
