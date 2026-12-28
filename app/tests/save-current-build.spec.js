import { test, expect } from "@playwright/test";
import { setup } from "../server/test-support/hoenn-journey.js";
import { GUEST_KEY } from "../src/guest.js";

const cases = [
  { width: 320, height: 568, species: "Mewtwo", item: "leftovers", moves: ["icebeam", "psychic", "thunderbolt", "recover"] },
  { width: 852, height: 393, species: "Magikarp", item: null, moves: ["splash"] },
];

for (const { width, height, species, item, moves } of cases) {
  test(`save the current ${species} setup from Pokémon details at ${width}px`, async ({ page }) => {
    test.setTimeout(25000);
    await page.setViewportSize({ width, height });
    const { store } = setup();
    const fixture = JSON.parse(store.getItem(GUEST_KEY));
    const player = fixture.player;
    Object.assign(player, { currentRegion: "kanto", regionsOpen: [], regionChampions: [] });
    player.trainerBattles.rival.done = [];
    const first = player.party.find(c => c.id === player.teamIds[0]);
    Object.assign(first, { species, heldItem: item, moveIds: moves, learnedMoveIds: [...moves] });
    player.builds = [{ id: "old-build", pokemonId: first.id, name: "Current setup", item: null, moves: ["tackle"] }];
    await page.route("**/api/**", r => r.abort());
    await page.addInitScript(({ key, fixture }) => {
      localStorage.setItem("rivals.mode", "guest");
      localStorage.setItem("rivals.whats-changed.v1", "999.9.9");
      localStorage.setItem("rivals.tipsSeen.v1", JSON.stringify(["pokemon", "journal", "quests", "research"]));
      localStorage.setItem(key, JSON.stringify(fixture));
    }, { key: GUEST_KEY, fixture });
    await page.goto("/");
    await page.locator(".home-party-sprites button").first().click();
    const details = page.getByRole("region", { name: "Pokémon details page" });
    const dropdown = details.locator("details.build-advice");
    await dropdown.locator("summary").click();
    const saveButton = dropdown.getByRole("button", { name: "Save current setup" });
    await expect(saveButton).toBeEnabled();
    await saveButton.click();
    await expect(dropdown.getByRole("button", { name: "Current setup saved" })).toBeDisabled();
    await expect(dropdown.getByText(/Current setup 2.*is in Competitive Teams/)).toBeVisible();

    const after = await page.evaluate(key => JSON.parse(localStorage.getItem(key)).player, GUEST_KEY);
    expect(after.builds).toHaveLength(2);
    expect(after.builds[0].id).toBe("old-build");
    expect(after.builds[1]).toMatchObject({ pokemonId: first.id, name: "Current setup 2", moves, item });
    expect(after.party.find(c => c.id === first.id)).toMatchObject({ moveIds: moves, heldItem: item });
    expect(after.items.leftovers).toBe(player.items.leftovers);
    await expect(details).toBeVisible();
  });
}
