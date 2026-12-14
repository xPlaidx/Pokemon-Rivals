import { test, expect } from "@playwright/test";
import { setup } from "../server/test-support/hoenn-journey.js";
import { GUEST_KEY } from "../src/guest.js";
import { gameDay } from "../shared/reset-clock.js";
import { BP_DAILY_CAP } from "../shared/battle-tower.js";

test("Trainer ID shows Frontier progress and keeps daily BP separate from the wallet", async ({ page }) => {
  const { store } = setup();
  const data = JSON.parse(store.getItem(GUEST_KEY));
  const p = data.player;
  Object.assign(p, { currentRegion:"kanto", regionsOpen:["johto"], regionChampions:[] });
  p.trainerBattles.rival.done = ["champion"];
  p.tower = {bp:917,best:35,totalWins:146,symbols:{silver:true},
    daily:{day:gameDay(Date.now()),bp:BP_DAILY_CAP},
    goalClaims:{"tower-first":true},
    factory:{best:49,totalWins:94,symbols:{silver:true,gold:true}},
    hall:{best:24,totalWins:81,symbols:{}},
  };
  await page.setViewportSize({width:320,height:568});
  await page.emulateMedia({reducedMotion:"reduce"});
  await page.route("**/api/**", route => route.abort());
  await page.addInitScript(({data,key}) => {
    if (!localStorage.getItem(key)) localStorage.setItem(key,JSON.stringify(data));
    localStorage.setItem("rivals.mode","guest");
    localStorage.setItem("rivals.whats-changed.v1","999.9.9");
    localStorage.setItem("rivals.tipsSeen.v1",JSON.stringify(["pokemon","research","journal","goals"]));
  },{data,key:GUEST_KEY});
  await page.goto("/");
  const show = () => page.getByRole("button",{name:/^Trainer ID/}).click();
  await show();
  const card = page.getByRole("dialog",{name:"Trainer ID",exact:true});
  const frontier = card.locator(".trainer-frontier-stats");
  const summary = frontier.locator("summary");
  await expect(summary).toContainText("3/6 Symbols");
  await expect(frontier).not.toHaveAttribute("open");
  await summary.click();
  const stats = card.getByRole("region",{name:"Battle Frontier stats"});
  const fact = (area, label) => area.locator("dl > div").filter({has:page.getByText(label,{exact:true})}).locator("dd");
  const overview = stats.locator(".trainer-frontier-overview");
  await expect(fact(stats,"BP balance")).toHaveText("917 BP");
  await expect(fact(stats,"Battle BP today")).toHaveText(`${BP_DAILY_CAP} / ${BP_DAILY_CAP}`);
  await expect(fact(stats,"Goals claimed")).toHaveText("1 / 62");
  await expect(overview.locator("div").filter({hasText:"Recorded wins"}).locator("dd")).toHaveText("321");
  for(const [name,best,wins] of [["Battle Tower",35,146],["Battle Factory",49,94],["Battle Hall",24,81]]) {
    const row = stats.getByRole("listitem",{name,exact:true});
    await expect(fact(row,"Best streak")).toHaveText(String(best));
    await expect(fact(row,"Recorded wins")).toHaveText(String(wins));
  }
  await expect(stats.getByRole("listitem",{name:"Battle Factory"}).getByText("Gold",{exact:true})).toBeVisible();
  await expect(stats.getByRole("listitem",{name:"Battle Hall"}).getByText("No Symbols yet")).toBeVisible();
  for(const [width,height] of [[320,568],[393,852],[852,393]]) {
    await page.setViewportSize({width,height});
    await expect.poll(() => card.evaluate(el => el.scrollWidth <= el.clientWidth)).toBe(true);
    await stats.getByRole("listitem",{name:"Battle Hall"}).scrollIntoViewIfNeeded();
    await expect(stats.getByRole("listitem",{name:"Battle Hall"})).toBeInViewport();
  }
  // Older saves with no Frontier access keep the card compact.
  await page.evaluate(key => {
    const d = JSON.parse(localStorage.getItem(key));
    delete d.player.tower;
    d.player.trainerBattles.rival.done = [];
    localStorage.setItem(key,JSON.stringify(d));
  },GUEST_KEY);
  await page.reload();
  await show();
  await expect(card).toBeVisible();
  await expect(frontier).toHaveCount(0);
});
