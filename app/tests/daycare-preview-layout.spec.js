import { test, expect } from "@playwright/test";
import { setup } from "../server/test-support/hoenn-journey.js";
import { GUEST_KEY } from "../src/guest.js";

async function openPicker(page) {
  const save = JSON.parse(setup().store.getItem(GUEST_KEY));
  const p = save.player;
  Object.assign(p, {
    currentRegion: "kanto",
    regionsOpen: [],
    regionChampions: [],
    teamIds: ["qa-1", "qa-2", "qa-3"],
    daycare: { pairs: [{ a: "qa-0", b: null, eggs: [], last: Date.now() }] },
  });
  p.trainerBattles.rival.done = [];
  Object.assign(p.party[0], {
    species: "Bulbasaur",
    gender: "F",
    moveIds: ["vinewhip", "charm", "tackle", "growl"],
  });
  Object.assign(p.party[1], {
    species: "Eevee",
    gender: "F",
    moveIds: ["curse", "tackle", "growl", "quickattack"],
  });
  p.items.destinyknot = 1;
  await page.route("**/api/**", (route) => route.abort());
  await page.addInitScript(
    ({ save, key }) => {
      localStorage.setItem(key, JSON.stringify(save));
      localStorage.setItem("rivals.mode", "guest");
      localStorage.setItem("rivals.whats-changed.v1", "999.9.9");
      localStorage.setItem(
        "rivals.tipsSeen.v1",
        JSON.stringify(["eggs", "daycare", "pokemon", "research", "quests", "journal"]),
      );
    },
    { save, key: GUEST_KEY },
  );
  await page.emulateMedia({ reducedMotion: "reduce", colorScheme: "dark" });
  await page.goto("/");
  await page
    .getByRole("navigation", { name: "Main navigation" })
    .getByRole("button", { name: /^Pokémon/ })
    .click();
  await page.getByRole("button", { name: /^Eggs/ }).click();
  await page.getByRole("button", { name: /^Day Care/ }).click();
  await page
    .getByRole("button", { name: /Slot 2.*Add Pokémon/ })
    .first()
    .click();
}

for (const [width, height] of [
  [568, 320],
  [852, 393],
  [393, 852],
  [320, 568],
]) {
  test(`Day Care selection, items and swap at ${width}x${height}`, async ({ page }, info) => {
    page.setDefaultTimeout(4500);
    const errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
    await page.setViewportSize({ width, height });
    await openPicker(page);
    const btn = (name) => page.getByRole("button", { name }).first();
    const preview = page.getByRole("region", { name: "Selected Pokémon" });
    const save = () => page.evaluate((key) => JSON.parse(localStorage.getItem(key)).player, GUEST_KEY);
    if (width > height) {
      const fit = page.getByRole("combobox", { name: /Partner compatibility for Bulbasaur/ });
      await expect(fit).toBeVisible();
      await fit.selectOption("moves");
      await expect(fit).toHaveValue("moves");
      await fit.selectOption("all");
    }
    await btn(/^Eevee, female.*can share egg moves/).click();
    const fitPreview = page.getByRole("region",{name:"Partner preview"});
    await expect(fitPreview.getByRole("listitem")).toHaveText(["Bulbasaur → EeveeCharm", "Eevee → BulbasaurCurse"]);
    await expect(preview.getByRole("listitem").locator("span")).toHaveText([
      "Curse",
      "Tackle",
      "Growl",
      "Quick Attack",
    ]);
    await expect(preview.getByRole("img", { name: "Egg move" })).toBeVisible();
    await page.screenshot({ path: info.outputPath("selection.png"), scale: "css" });
    if (width > height) {
      const panel = await preview.boundingBox();
      const header = await page.locator(".daycare-pick-page .subpage-heading").boundingBox();
      const nav = await page.getByRole("navigation", { name: "Main navigation" }).boundingBox();
      const party = await page.locator(".daycare-pick-page .party-slots").boundingBox();
      expect(panel.x).toBeGreaterThanOrEqual(header.x + header.width);
      expect(panel.y).toBeGreaterThanOrEqual(0);
      expect(panel.y + panel.height).toBeLessThanOrEqual(nav.y);
      expect(panel.x).toBeGreaterThanOrEqual(party.x + party.width);
      const filters = await page.locator(".daycare-pick-page .collection-filters").boundingBox();
      expect(panel.x).toBeGreaterThanOrEqual(filters.x + filters.width);
      expect(filters.y + filters.height).toBeLessThanOrEqual(nav.y);
      expect(party.y + party.height).toBeLessThanOrEqual(nav.y);
      await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
      await expect
        .poll(() => page.evaluate(() => Math.ceil(window.scrollY + window.innerHeight)))
        .toBeGreaterThanOrEqual(await page.evaluate(() => document.documentElement.scrollHeight));
      await page.screenshot({ path: info.outputPath("end.png"), scale: "css" });
      const end = await preview.boundingBox();
      expect(end.y).toBeGreaterThanOrEqual(0);
      expect(end.y + end.height).toBeLessThanOrEqual(nav.y);
      const last = await page.locator(".daycare-pick-page .box-grid .box-slot").last().boundingBox();
      expect(last.y + last.height).toBeLessThanOrEqual(nav.y);
      expect(last.width).toBeGreaterThanOrEqual(44);
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(
        true,
      );
      await page.evaluate(() => window.scrollTo(0, 0));
      await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(0);
    }
    await btn(/Held item:.*Change/).click();
    const sheet = page.getByRole("dialog", { name: /Held item for Eevee/ });
    await sheet.getByRole("button", { name: "Close top" }).click();
    await expect(preview).toContainText("Leftovers");
    await btn(/Held item:.*Change/).click();
    await sheet.getByRole("searchbox").fill("destiny");
    await page.screenshot({ path: info.outputPath("item.png"), scale: "css" });
    // Simulate the visual viewport shrinking under a software keyboard, not a physical iOS keyboard.
    const keyboard = async (open) => {
      await page.evaluate(
        (visible) => {
          const vv = window.visualViewport;
          if (visible) Object.defineProperty(vv, "height", { value: visible, configurable: true });
          else delete vv.height;
          vv.dispatchEvent(new Event("resize"));
        },
        open ? Math.round(height * 0.55) : 0,
      );
      await expect
        .poll(() => page.evaluate(() => document.documentElement.dataset.keyboard === "up"))
        .toBe(open);
    };
    const result = sheet.getByRole("button", { name: /Destiny Knot/ });
    const reachable = async (control) => {
      await expect
        .poll(() =>
          control.evaluate((el) => {
            const r = el.getBoundingClientRect();
            return (
              r.y >= 0 &&
              r.bottom <= window.visualViewport.height &&
              el.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2))
            );
          }),
        )
        .toBe(true);
    };
    if (width > height) {
      await reachable(result);
      await keyboard(true);
      await page.screenshot({ path: info.outputPath("item-focus.png"), scale: "css" });
      await reachable(sheet.getByRole("searchbox"));
      await reachable(result);
      await result.tap();
      await keyboard(false);
    } else {
      await result.tap();
    }
    await expect(preview).toContainText("Destiny Knot");
    await btn("Leave at Day Care").click();
    const replace = btn("Replace Eevee in Slot 2");
    await expect(replace).toBeVisible();
    expect((await save()).party[1].heldItem).toBe("destinyknot");
    await replace.click();
    await btn(/^Tyranitar,/).click();
    await btn("Back to Day Care").click();
    await expect(replace).toBeVisible();
    expect((await save()).daycare.pairs[0]).toMatchObject({ a: "qa-0", b: "qa-1" });
    await replace.click();
    await btn("Next box").click();
    await btn("Previous box").click();
    const search = page.getByRole("searchbox", { name: /Search Pokémon/ });
    await search.fill("Zapdos");
    if (width > height) {
      await keyboard(true);
      await search.evaluate((el) => el.scrollIntoView({ block: "center" }));
      await page.screenshot({ path: info.outputPath("search.png"), scale: "css" });
      await reachable(search);
      await keyboard(false);
    }
    await search.blur();
    await btn(/^Zapdos,/).click();
    await expect(preview).toContainText("Zapdos");
    await page.screenshot({ path: info.outputPath("swap.png"), scale: "css" });
    await btn("Swap into Day Care").click();
    await expect(btn("Replace Zapdos in Slot 2")).toBeVisible();
    expect((await save()).daycare.pairs[0]).toMatchObject({ a: "qa-0", b: "qa-5" });
    expect(errors).toEqual([]);
  });
}
