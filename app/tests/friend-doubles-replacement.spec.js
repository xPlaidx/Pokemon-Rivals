import { test, expect } from "@playwright/test";
import { setup } from "../server/test-support/hoenn-journey.js";
import { GUEST_KEY } from "../src/guest.js";

for (const size of [{ width: 320, height: 680 }, { width: 393, height: 852 }, { width: 852, height: 393 }]) {
  test(`online Doubles has one replacement heading and two readable team counters at ${size.width}px`, async ({ page }) => {
    const { store } = setup();
    const p = JSON.parse(store.getItem(GUEST_KEY)).player;
    Object.assign(p, { name: "Trainer", currentRegion: "kanto", regionChampions: [], regionsOpen: [], encounter: null });
    p.trainerBattles.rival.done = [];
    const mon = (species, name, hp, trainer) => ({ species, name, hp, maxhp: 100, level: 50, trainer, fainted: hp === 0 });
    const my = [mon("Snorlax", "Wumbo", 0, p.name), mon("Magneton", "Cobalt", 92, p.name),
      mon("Poliwrath", "Poliwrath", 0, p.name), mon("Pikachu", "Pikachu", 100, p.name)];
    const foe = [mon("Slaking", "Slay Queen", 20, "Friend"), mon("Shuckle", "Koopa", 100, "Friend")];
    const battle = {
      format: "doubles", side: "p1", turn: 6, events: [], party: my, self: my[0], opponent: foe[0],
      selfActive: my.slice(0, 2), opponentActive: foe, selfBalls: ["fainted", "ok", "fainted", "ok"],
      opponentBalls: ["ok", "ok", "ok", "ok"],
      request: { forceSwitch: [true, false], side: { pokemon: my.map((m, i) => ({
        ident: `p1: ${m.name}`, details: `${m.species}, L50`, condition: m.fainted ? "0 fnt" : `${m.hp}/100`, active: i < 2,
      })) } },
    };
    const room = { id: "doubles-fixture", started: true, host: p.name, guest: "Friend", battle };
    let choice;
    await page.setViewportSize(size);
    await page.emulateMedia({ reducedMotion: "reduce", colorScheme: "dark" });
    await page.addInitScript(() => {
      localStorage.setItem("rivals.token", "doubles-fixture");
      localStorage.setItem("rivals.token.server", "");
      localStorage.setItem("rivals.whats-changed.v1", "999.9.9");
      localStorage.setItem("rivals.tipsSeen.v1", JSON.stringify(["pokemon", "journal", "research", "friends"]));
    });
    await page.route("**/api/**", route => {
      const endpoint = new URL(route.request().url()).pathname.split("/").at(-1);
      if (endpoint === "move") {
        choice = route.request().postDataJSON().choice;
        battle.waiting = true;
        return route.fulfill({ json: room });
      }
      const responses = { me: p, battle: null, rooms: [room], friends: { friends: [], incoming: [], outgoing: [] } };
      return route.fulfill({ json: responses[endpoint] ?? [] });
    });
    await page.goto("/");
    await expect(page.locator(".opening-animation")).toHaveCount(0);
    await page.getByRole("navigation", { name: "Main navigation" }).getByRole("button", { name: /^Battles(,|$)/ }).click();
    await expect(page.getByRole("heading", { name: "Choose your next partner.", exact: true })).toHaveCount(1);
    await expect(page.getByText("Send out a partner for Wumbo.")).toBeVisible();
    const field = page.locator(".doubles-field");
    for (const [side, count] of [["own", 2], ["foe", 4]]) {
      const indicator = field.locator(`.health-ball-row[data-side="${side}"]`);
      const image = indicator.getByRole("img", { name: `${count} of 4 Pokémon left` });
      const canvas = image.locator("canvas");
      await expect(canvas).toBeVisible();
      await expect.poll(() => canvas.evaluate(el => {
        const ctx = el.getContext("2d");
        return [0, 10, 20, 30].every(x => ctx.getImageData(x, 0, 8, 8).data.some((v, i) => i % 4 === 3 && v > 0));
      })).toBe(true);
      const pixels = await canvas.boundingBox();
      const tray = await indicator.boundingBox();
      const bounds = await field.boundingBox();
      expect(pixels.width).toBeGreaterThanOrEqual(38);
      expect(tray.x).toBeGreaterThanOrEqual(bounds.x - 1);
      expect(tray.x + tray.width).toBeLessThanOrEqual(bounds.x + bounds.width + 1);
      expect(tray.y).toBeGreaterThanOrEqual(bounds.y - 1);
      expect(tray.y + tray.height).toBeLessThanOrEqual(bounds.y + bounds.height + 1);
      if (side === "own") {
        const hp = await field.locator(".doubles-hud.ally.slot0").boundingBox();
        expect(tray.y + tray.height).toBeLessThanOrEqual(hp.y);
        expect(hp.y - tray.y - tray.height).toBeLessThanOrEqual(3);
        expect(tray.x).toBeGreaterThan(bounds.x + bounds.width * 0.65);
        expect(tray.x + tray.width).toBeLessThan(hp.x + hp.width);
      }
    }
    const replacement = page.getByRole("button", { name: /Pikachu Lv\. 50/ });
    await expect(replacement).toBeEnabled();
    if (size.width === 393 && process.env.RIVALS_DOUBLES_PREVIEW)
      await page.screenshot({ path: process.env.RIVALS_DOUBLES_PREVIEW, animations: "disabled" });
    await replacement.click();
    await expect.poll(() => choice).toBe("switch 4, pass");
  });
}
