import { test, expect } from "@playwright/test";
import { setup } from "../server/test-support/hoenn-journey.js";
import { changelog } from "../src/changelog.js";
import { GUEST_KEY } from "../src/guest.js";
import { BOX_SIZE } from "../shared/storage.js";


// These flows are unrelated to seasonal announcements.
test.beforeEach(async ({ page }) => {
  await page.clock.setFixedTime(new Date("2026-12-08T15:00:00Z"));
});
test("Select moves boxed Pokémon across boxes, then supports confirmed batch release", async ({ page }) => {
  const { store } = setup();
  const data = JSON.parse(store.getItem(GUEST_KEY));
  const p = data.player, [lead, template] = p.party;
  Object.assign(p, { currentRegion: "kanto", regionChampions: [], regionsOpen: [], badges: [] });
  p.trainerBattles.rival.done = [];
  const mon = (id, species) => ({ ...template, id, species, shiny: false, heldItem: null });
  const full = Array.from({ length: BOX_SIZE - 1 }, (_, i) => mon(`fill-${i}`, "Caterpie"));
  const first = mon("batch-first", "Pidgey"), second = mon("batch-second", "Eevee"), stay = mon("batch-stay", "Rattata");
  p.party = [lead, first, second, stay, ...full];
  p.teamIds = [lead.id];
  p.boxNames = { 2: "Reserve" };
  p.boxSlots = Array(BOX_SIZE * 4).fill(null);
  p.boxSlots[0] = first.id;
  p.boxSlots[BOX_SIZE] = second.id;
  for (let i = 0; i < full.length; i++) p.boxSlots[BOX_SIZE * 2 + i] = full[i].id;
  p.boxSlots[BOX_SIZE * 3] = stay.id;

  await page.setViewportSize({ width: 320, height: 740 });
  await page.route("**/api/**", route => route.abort());
  await page.addInitScript(({ key, data, version }) => {
    localStorage.setItem("rivals.mode", "guest");
    localStorage.setItem(key, JSON.stringify(data));
    localStorage.setItem("rivals.whats-changed.v1", version);
    localStorage.setItem("rivals.tipsSeen.v1", JSON.stringify(["pokemon"]));
  }, { data, key: GUEST_KEY, version: changelog[0].version });
  await page.goto("/");
  await expect(page.locator(".opening-animation")).toHaveCount(0);
  for (const name of ["Got it", "Later"]) {
    const action = page.getByRole("button", { name, exact: true });
    if (await action.isVisible()) await action.click();
  }
  await page.getByRole("navigation", { name: "Main navigation" }).getByRole("button", { name: "Pokémon", exact: true }).click();
  await page.getByRole("tab", { name: "Collection", exact: true }).click();
  const select = page.getByRole("button", { name: "Select", exact: true });
  const boxButton = species => page.getByRole("button", { name: new RegExp(`^${species}.*stored`) });
  const save = () => page.evaluate(key => JSON.parse(localStorage.getItem(key)).player, GUEST_KEY);
  await select.click();
  await boxButton("Pidgey").click();
  await expect(boxButton("Pidgey")).toHaveAttribute("aria-pressed", "true");
  await page.getByRole("button", { name: "Next box" }).click();
  await boxButton("Eevee").click();
  await expect(page.locator(".release-count")).toHaveText("2 selected");
  const bar = page.locator(".storage-release-bar");
  const done = bar.getByRole("button", { name: "Done", exact: true });
  const selectBox = bar.getByRole("button", { name: "Deselect box", exact: true });
  const move = bar.getByRole("button", { name: "Move to box", exact: true });
  const gather = bar.getByRole("button", { name: "Gather", exact: true });
  const release = bar.getByRole("button", { name: "Release", exact: true });
  const [frame, count, finish, pick, transfer, collect, remove] = await Promise.all(
    [bar, bar.locator(".release-count"), done, selectBox, move, gather, release].map(node => node.boundingBox())
  );
  expect(finish.x).toBeGreaterThan(count.x);
  expect(Math.abs(count.y + count.height / 2 - finish.y - finish.height / 2)).toBeLessThan(2);
  expect(pick.y).toBeGreaterThanOrEqual(finish.y + finish.height);
  expect([transfer.y, collect.y]).toEqual([pick.y, pick.y]);
  expect(pick.x + pick.width).toBeLessThan(transfer.x);
  expect(transfer.x + transfer.width).toBeLessThan(collect.x);
  expect(collect.x + collect.width).toBeLessThanOrEqual(frame.x + frame.width + 1);
  expect(remove.width).toBeGreaterThanOrEqual(160);
  expect(remove.y).toBeGreaterThanOrEqual(collect.y + collect.height);
  expect(Math.abs(remove.x + remove.width / 2 - frame.x - frame.width / 2)).toBeLessThan(2);
  for (const button of [finish, pick, transfer, collect, remove]) expect(button.height).toBeGreaterThanOrEqual(44);
  await expect(gather).toBeDisabled();
  await selectBox.click();
  await expect(bar.locator(".release-count")).toHaveText("1 selected");
  await bar.getByRole("button", { name: "Select box", exact: true }).click();
  await expect(bar.locator(".release-count")).toHaveText("2 selected");
  await move.click();
  const picker = page.getByRole("dialog", { name: "Move to box" });
  const destination = picker.getByLabel("Destination box");
  await expect(destination.locator('option[value="2"]')).toHaveJSProperty('disabled', true);
  await destination.selectOption("3");
  await picker.getByRole("button", { name: "Cancel" }).click();
  expect((await save()).boxSlots[0]).toBe(first.id);
  await move.click();
  await destination.selectOption("3");
  await picker.getByRole("button", { name: "Move 2" }).click();
  await expect(boxButton("Pidgey")).toBeVisible();
  await expect(boxButton("Eevee")).toBeVisible();
  const moved = await save();
  expect(moved.teamIds).toEqual([lead.id]);
  expect(moved.boxSlots.slice(BOX_SIZE * 3, BOX_SIZE * 3 + 3)).toEqual([stay.id, first.id, second.id]);
  expect(moved.boxSlots[0]).toBeNull();
  expect(moved.boxSlots[BOX_SIZE]).toBeNull();

  await select.click();
  await boxButton("Pidgey").click();
  await boxButton("Eevee").click();
  await release.click();
  const ask = page.getByRole("dialog", { name: "Release 2 Pokémon?" });
  await ask.getByRole("button", { name: "Cancel", exact: true }).click();
  expect((await save()).party.some(c => c.id === first.id)).toBe(true);
  await release.click();
  await ask.getByRole("button", { name: "Release" }).click();
  await expect(ask).toHaveCount(0);
  expect((await save()).party.filter(c => [first.id, second.id].includes(c.id))).toEqual([]);
  await expect(boxButton("Rattata")).toBeVisible();
});
