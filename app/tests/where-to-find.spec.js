import { test, expect } from "@playwright/test";
import { setup } from "../server/test-support/hoenn-journey.js";
import { GUEST_KEY } from "../src/guest.js";
import { BADGES } from "../shared/trainer-progress.js";

async function start(page, badges = []) {
  const { store } = setup(), d = JSON.parse(store.getItem(GUEST_KEY)), p = d.player;
  Object.assign(p, { name: "Trainer Demo", currentRegion: "kanto", regionChampions: [], regionsOpen: [], badges, huntTarget: "rattata" });
  p.trainerBattles.rival.done = [];
  p.pokedex = { ...p.pokedex, seen: ["pidgey", "magikarp", "mewtwo"], caught: ["pidgey", "magikarp"] };
  await page.setViewportSize({ width: 320, height: 568 });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.route("**/api/**", r => r.abort());
  await page.addInitScript(({ d, key }) => {
    localStorage.setItem("rivals.mode","guest");
    if (!localStorage.getItem(key)) localStorage.setItem(key,JSON.stringify(d));
    localStorage.setItem("rivals.palette","rivals");
    localStorage.setItem("rivals.whats-changed.v1","999.9.9");
    localStorage.setItem("rivals.tipsSeen.v1",JSON.stringify(["pokemon","research","journal","quests","friends"]));
  }, { d, key: GUEST_KEY });
  await page.goto("/");
}
const nav = (page, name) => page.getByRole("navigation", { name: "Main navigation" }).getByRole("button", { name });
const state = page => page.evaluate(key => {
  const p = JSON.parse(localStorage.getItem(key)).player;
  return { tickets: p.tickets, target: p.huntTarget, encounter: p.encounter, methods: localStorage.getItem("rivals.encounterMethods") };
}, GUEST_KEY);
const where = page => page.getByRole("region", { name: "Where to Find", exact: true });
async function openEntry(page, re) {
  await nav(page, /^Pokémon/).click();
  await page.getByRole("tab", { name: "Pokédex" }).click();
  await page.getByRole("button", { name: re }).click();
  await page.getByRole("button", { name: "Where to Find", exact: true }).click();
}

test("phone: an unlocked Pokédex route returns to the origin entry, tab, scroll and focus with no spend", async ({ page }) => {
  await start(page);
  await openEntry(page, /^Pokédex 016 Pidgey$/);
  await expect(where(page).getByRole("button")).toHaveCount(2);
  await expect(where(page)).not.toContainText(/Johto|Hoenn|Sinnoh|Night only|Day only/);
  const link = where(page).getByRole("button", { name: /Route 2/ });
  await expect(link).toContainText("Tall grass");
  await link.evaluate(el => el.scrollIntoView({block:"center",behavior:"instant"}));
  const from = await page.evaluate(() => window.scrollY);
  expect(from).toBeGreaterThan(0);
  const before = await state(page);
  await link.click();
  await expect(page.getByRole("heading", { name: "Route 2", exact:true })).toBeVisible();
  await expect(page.getByRole("button", { name: "Explore Route 2", exact:true })).toBeVisible();
  expect(await state(page)).toEqual(before);
  await page.getByRole("button", { name: "Back to Pokédex" }).click();
  await expect(page.getByRole("heading", { name: "Pidgey", exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: "Where to Find", exact:true })).toHaveAttribute("aria-pressed","true");
  await expect(link).toBeFocused();
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(from);
});

test("phone: choose an exact rod without overwriting the remembered method, including return by keyboard", async ({ page }) => {
  await start(page, BADGES.slice(0, 5).map(b => b.id));
  await page.evaluate(() => localStorage.setItem("rivals.encounterMethods",JSON.stringify({"pallet-town":"surf"})));
  await openEntry(page, /^Pokédex 129 Magikarp$/);
  const link = where(page).getByRole("button", { name: /Pallet Town Good Rod/ });
  await expect(link).toBeVisible();
  const before = await state(page);
  await link.click();
  await expect(page.getByRole("heading", { name: "Pallet Town", exact:true })).toBeVisible();
  await expect(page.getByLabel("Encounter Method", { exact:true })).toHaveValue("good-rod");
  expect(await state(page)).toEqual(before);
  // Accessible Back and internal SwipePage share the same action; keyboard uses that real Back control.
  await page.getByRole("button", { name: "Back to Pokédex" }).focus();
  await page.keyboard.press("Enter");
  await expect(link).toBeFocused();
});

test("phone: Area Sightings opens the same Where to Find and Back returns to that nested entry", async ({ page }) => {
  await start(page);
  await nav(page, /^Expeditions/).click();
  await page.getByRole("button", { name: /^Kanto/ }).click();
  await page.getByRole("button", { name: "Open Route 1", exact:true }).click();
  await page.getByRole("region", { name: "Area sightings" }).getByRole("button", { name: "Pidgey, 0 encountered here, caught" }).click();
  await page.getByRole("button", { name: "Where to Find", exact:true }).click();
  const link = where(page).getByRole("button", { name: /Route 2/ });
  await link.click();
  await expect(page.getByRole("heading", { name: "Route 2", exact:true })).toBeVisible();
  await page.getByRole("button", { name: "Back to Pokédex" }).click();
  await expect(link).toBeFocused();
  await page.getByRole("button", { name: "Back to location" }).click();
  await expect(page.getByRole("heading", { name: "Route 1", exact:true })).toBeVisible();
});

test("phone: research-only entry keeps Journal guidance without outing a locked cave", async ({ page }) => {
  await start(page);
  await openEntry(page, /^Pokédex 150 Mewtwo$/);
  await expect(where(page)).toContainText("Research encounter");
  await expect(where(page)).toContainText("Journal");
  await expect(where(page)).not.toContainText("Cerulean Cave");
  await expect(where(page).getByRole("button")).toHaveCount(0);
});
