import { expect, test } from "@playwright/test";
import { setup } from "../server/test-support/hoenn-journey.js";
import { GUEST_KEY } from "../src/guest.js";
import { day } from "../shared/economy.js";

async function openFossil(page, tickets) {
  await page.emulateMedia({ reducedMotion: "reduce", colorScheme: "dark" });
  const { store } = setup(), data = JSON.parse(store.getItem(GUEST_KEY));
  const p = data.player;
  Object.assign(p, { name:"Trainer Demo", currentRegion:"kanto", regionsOpen:[], regionChampions:[],
    day:day(), tickets, money:700, research:900,
    fossils:{ found:["helixfossil"], held:["helixfossil"], revived:[], project:null },
  });
  p.trainerBattles.rival.done = [];
  const api = [];
  await page.route("**/api/**", r => { api.push(r.request().url()); return r.abort(); });
  await page.addInitScript(({ key, data }) => {
    localStorage.setItem("rivals.mode", "guest");
    if (!localStorage.getItem(key)) localStorage.setItem(key, JSON.stringify(data));
    localStorage.setItem("rivals.whats-changed.v1", "999.9.9");
    localStorage.setItem("rivals.tipsSeen.v1", JSON.stringify(["research","journal","quests","oak-lab"]));
  }, { key:GUEST_KEY, data });
  await page.goto("/");
  await page.getByRole("button", { name:"Open research", exact:true }).click();
  const fold = page.getByRole("region", { name:"Fossil Revival" });
  await expect(fold).toBeVisible();
  return { fold, api };
}
for (const tickets of [0, 1]) test(`Oak's Lab fossil revival with ${tickets} tickets`, async ({ page }) => {
  const { fold, api } = await openFossil(page, tickets);
  const start = fold.getByRole("button", { name:"Revive · 1 ticket", exact:true });
  await start.scrollIntoViewIfNeeded();
  if (process.env.RIVALS_FOSSIL_SHOTS)
    await page.screenshot({ path:`${process.env.RIVALS_FOSSIL_SHOTS}/Fossil Revival ${tickets} tickets.png`,scale:"css",animations:"disabled" });
  if (tickets) {
    await expect(start).toBeEnabled();
    await start.click();
    await expect(fold.getByRole("button", { name:"Collect egg" })).toBeDisabled();
    const stored = await page.evaluate(key => JSON.parse(localStorage.getItem(key)).player, GUEST_KEY);
    expect(stored.tickets).toBe(0);
    expect(stored.research).toBe(900);
    expect(stored.money).toBe(700);
    expect(stored.fossils.project.fossil).toBe("helixfossil");
  } else {
    await expect(start).toBeDisabled();
    await expect(fold).toContainText("You need 1 Expedition Ticket");
  }
  expect(api).toEqual([]);
});
