import { expect, test } from "@playwright/test";
import { setup } from "../server/test-support/hoenn-journey.js";
import { GUEST_KEY } from "../src/guest.js";

const button = (page, name) => page.getByRole("button", { name, exact: true });
const saved = page => page.evaluate(key => JSON.parse(localStorage.getItem(key)).player, GUEST_KEY);
const motion = page => page.evaluate(() => window.controlMotion);
async function guest(page, mode) {
  await page.emulateMedia({ reducedMotion: mode === "reduced" ? "reduce" : "no-preference" });
  const save = JSON.parse(setup().store.getItem(GUEST_KEY));
  const p = save.player;
  Object.assign(p, { currentRegion: "kanto", regionsOpen: [], regionChampions: [], badges: [] });
  p.trainerBattles.rival.done = [];
  p.builds = p.party.map(({ id, moveIds, species }) => ({
    id: "build-" + id, pokemonId: id, name: species, moves: moveIds, item: null,
  }));
  p.teamIds = p.party.slice(0, 5).map(c => c.id);
  p.boxSlots = [p.party[5].id];
  await page.route("**/api/**", route => route.abort());
  await page.addInitScript(({ key, save, mode }) => {
    localStorage.setItem(key, JSON.stringify(save));
    localStorage.setItem("rivals.mode", "guest");
    localStorage.setItem("rivals.whats-changed.v1", "999.9.9");
    localStorage.setItem("rivals.tipsSeen.v1", JSON.stringify(["pokemon", "friends", "journal", "research"]));
    localStorage.setItem("rivals.update-channel.v1", "beta");
    localStorage.setItem("rivals.beta-access.v1", "fixture");
    localStorage.setItem("rivals.refreshed-motion.v1", mode === "classic" ? "0" : "1");
    window.controlMotion = [];
    document.addEventListener("animationstart", e => window.controlMotion.push(e.animationName));
  }, { key: GUEST_KEY, save, mode });
  await page.goto("/");
  await expect(button(page, "Battles")).toBeVisible();
  return p;
}

for (const mode of ["refreshed", "classic", "reduced"]) {
  test(`Builds overflow menu, rotation and Edit preserve focus and data (${mode})`, async ({ page }) => {
    const p = await guest(page, mode);
    for (const name of ["Battles", "Competitive Teams", "Builds"]) await button(page, name).tap();
    const opener = page.getByRole("button", { name: /^More actions for / }).nth(2);
    await opener.evaluate(el => el.scrollIntoView({ block: "center", behavior: "instant" }));
    await opener.tap();
    const panel = page.locator(".ct-build-action-panel");
    await expect(panel).toBeVisible();
    await expect(button(panel, "Edit")).toBeFocused();
    if (mode === "refreshed") await expect.poll(() => motion(page)).toContain("ct-menu-arrive");
    await page.setViewportSize({ width: 568, height: 320 });
    const rect = await panel.boundingBox();
    expect(rect.y + rect.height / 2).toBeCloseTo(160);
    expect(rect.x + rect.width / 2).toBeCloseTo(284);
    await page.keyboard.press("Escape");
    await expect(opener).toBeFocused();
    await page.setViewportSize({ width: 393, height: 852 });
    await opener.tap();
    await button(panel, "Edit").tap();
    await expect(panel).toHaveCount(0);
    const dismiss = button(page, "Close edit build");
    await expect(dismiss).toBeVisible();
    if (mode === "refreshed") {
      await expect(dismiss).toBeFocused();
      await expect.poll(() => motion(page)).toContain("ct-edit-arrive");
    } else {
      expect((await motion(page)).filter(name => /^ct-(edit|menu)/.test(name))).toEqual([]);
    }
    await dismiss.tap();
    await expect(dismiss).toHaveCount(0);
    if (mode === "refreshed") await expect(opener).toBeFocused();
    expect((await saved(page)).builds).toEqual(p.builds);
  });

  test(`Collection drag, swap and cancellation preserve actual slots (${mode})`, async ({ page }) => {
    const p = await guest(page, mode);
    await button(page, "Pokémon").tap();
    await page.getByRole("tab", { name: "Collection" }).tap();
    const slot = (zone, i) => page.locator(`.storage-transfer [data-storage-zone="${zone}"][data-storage-index="${i}"]`);
    const box = slot("box", 0), party = slot("party", 5);
    await expect(box).toBeVisible();
    async function point(el) {
      const r = await el.boundingBox();
      await page.mouse.move(r.x + r.width / 2, r.y + r.height / 2, { steps: 5 });
    }
    const ghost = page.locator(".storage-drag-ghost");
    if (mode === "refreshed") {
      await point(box);
      await page.mouse.down();
      await expect.poll(() => motion(page)).toContain("storage-hold");
      await expect(ghost).toHaveCount(0);
      await page.mouse.up();
      await expect(box).toHaveAttribute("aria-pressed", "true");
    }
    async function drag(from, to) {
      await point(from);
      await page.mouse.down();
      await point(to);
      await expect(ghost).toBeVisible();
      await expect(to).toHaveClass(/drop-target/);
    }
    await drag(box, party);
    await page.mouse.up();
    await expect(ghost).toHaveCount(0);
    await expect.poll(async () => (await saved(page)).teamIds).toEqual([...p.teamIds, p.party[5].id]);
    if (mode === "refreshed") await expect.poll(() => motion(page)).toContain("storage-land");
    await drag(party, slot("party", 0));
    await page.mouse.up();
    const swapped = [p.party[5].id, ...p.teamIds.slice(1), p.teamIds[0]];
    await expect.poll(async () => (await saved(page)).teamIds).toEqual(swapped);
    await drag(party, box);
    await party.dispatchEvent("pointercancel", { pointerId: 1 });
    await page.mouse.up();
    await expect(ghost).toHaveCount(0);
    await expect(page.locator(".storage-transfer .drop-target")).toHaveCount(0);
    expect((await saved(page)).teamIds).toEqual(swapped);
    const names = (await motion(page)).filter(name => /^storage-(lift|land|target)$/.test(name));
    if (mode === "refreshed") {
      expect(names).toContain("storage-lift");
      expect(names).toContain("storage-target");
      expect(names.filter(name => name === "storage-land")).toHaveLength(2);
    } else expect(names).toEqual([]);
  });
}
