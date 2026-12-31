import { test, expect } from "@playwright/test";
import { setup } from "../server/test-support/hoenn-journey.js";
import { GUEST_KEY, SIMULATED_KEY } from "../src/guest.js";

async function openFrontier(page, { castleAfterWin = false } = {}) {
  const { store } = setup(), d = JSON.parse(store.getItem(GUEST_KEY)), p = d.player;
  Object.assign(p, { simulated: true, simRegionLock: true, currentRegion: "kanto", regionsOpen: [], regionChampions: [] });
  p.trainerBattles.rival.done = []; p.badges = [];
  for (const mon of p.party) mon.heldItem = null;
  p.tower = { bp: 22, best: 38, symbols: { silver: true }, run: null };
  if (castleAfterWin) {
    p.tower.castle = { doubles:{best:1,totalWins:1,symbols:{}}, best:0,totalWins:0,symbols:{}, run: {
      id: "preview-after-one", seed: 818, wins: 1, phase: "ready", startedAt: Date.now(), format:"doubles", cp: 12, scouted: null, loan: null,
      team: p.party.slice(0, 4).map((mon, i) => ({ id: mon.id, state: { hp: i === 0 ? 114 : i===1 ? 0 : 182, maxhp: 182, status: i===1?"fnt":"", pp: i === 0 ? { psychic: 7, thunderbolt: 12 } : {} } })),
    } };
  }
  await page.addInitScript(({ d, key }) => {
    localStorage.setItem("rivals.mode", "simulated");
    localStorage.setItem(key, localStorage.getItem(key) || JSON.stringify(d));
    localStorage.setItem("rivals.whats-changed.v1", "999.9.9");
    localStorage.setItem("rivals.appearance", "dark");
    localStorage.setItem(`rivals.egg-notice.v1:simulated:${d.player.trainerId || d.player.name}`, "999");
  }, { d, key: SIMULATED_KEY });
  await page.goto("/");
  await expect(page.locator(".opening-animation")).toHaveCount(0);
  const close = page.getByRole("button", { name: "Close what's changed" });
  if (await close.isVisible()) await close.click();
  const later = page.getByRole("button", { name: "Later", exact: true });
  if (await later.isVisible()) await later.click();
  await page.getByRole("navigation", { name: "Main navigation" }).getByRole("button", { name: /^Battles/ }).click();
  await page.getByRole("button", { name: "Explore the Frontier" }).click();
}

test("Castle Doubles real service desk explains payout and two heals consume 12 CP", async ({page})=>{
 await page.setViewportSize({width:393,height:852});
 await page.emulateMedia({reducedMotion:"reduce",colorScheme:"dark"});
 await page.addLocatorHandler(page.getByRole("button",{name:"Got it",exact:true}),b=>b.click());
 await openFrontier(page,{castleAfterWin:true});
 const prep=page.getByRole("dialog",{name:"Battle Castle run"}),desk=prep.getByRole("region",{name:"Castle service desk"});
 await expect(desk).toBeVisible();
 await expect(desk).toContainText("12 CP");
 await expect(desk).toContainText("Earn 12 CP each win");
 await page.screenshot({path:"../qa/castle-doubles-desk-393.png",animations:"disabled",scale:"css"});
 await page.setViewportSize({width:320,height:740});
 await expect(desk).toContainText("Earn 12 CP each win");
 expect(await desk.evaluate(e=>e.scrollWidth<=e.clientWidth+1)).toBe(true);
 await page.setViewportSize({width:393,height:852});
 await prep.getByRole("button",{name:"How to play Battle Castle"}).click();
 const guide=page.getByRole("dialog",{name:"How to play Battle Castle"});
 await expect(guide).toContainText("8 Castle Points per Singles win or 12 per Doubles win");
 await page.screenshot({path:"../qa/castle-doubles-guide-393.png",animations:"disabled",scale:"css"});
 await guide.getByRole("button",{name:"Done",exact:true}).click();
 await desk.getByRole("button",{name:"Restore HP 6 CP"}).click();
 await expect(desk.locator(".status-chip")).toHaveText("6 CP");
 await desk.getByRole("combobox").selectOption({label:"Dragonite"});
 await desk.getByRole("button",{name:"Restore HP 6 CP"}).click();
 await expect(desk.locator(".status-chip")).toHaveText("0 CP");
 await expect(desk.getByRole("button",{name:"Restore PP 4 CP"})).toBeDisabled();
});
