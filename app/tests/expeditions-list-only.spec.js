import { test, expect } from "@playwright/test";
import { setup } from "../server/test-support/hoenn-journey.js";
import { regionBadges } from "../shared/region-progress.js";
import { getReleaseTour } from "../src/release-tour-data.js";
import { changelog } from "../src/changelog.js";
import { TOWN_MAPS_ENABLED } from "../src/town-map-data.js";

test.skip(TOWN_MAPS_ENABLED, "List-only checks cover the temporary Town Map pause.");
for (const [region, route] of [["Kanto","Route 1"],["Johto","Route 38"],["Hoenn","Route 101"],["Sinnoh","Route 217"]]) {
  test(`${region} opens its destination list without a Map control`, async ({page}) => {
    const data=JSON.parse(setup().store.getItem("rivals.guest.v1"));
    Object.assign(data.player,{regionChampions:[],regionsOpen:["johto","hoenn","sinnoh"]});
    if(region==="Sinnoh") data.player.badges.push(...regionBadges("sinnoh").map(b=>b.id));
    await page.emulateMedia({colorScheme:"dark",reducedMotion:"reduce"});
    await page.addInitScript(data=>{
      localStorage.setItem("rivals.guest.v1",JSON.stringify(data));
      Object.assign(localStorage,{"rivals.mode":"guest","rivals.palette":"rivals","rivals.whats-changed.v1":"999.0.0","rivals.tipsSeen.v1":JSON.stringify(["items","journal","research","pokemon","quests","explore"])});
    },data);
    await page.route("**/api/**",r=>r.abort());
    await page.goto("/");
    await page.getByRole("navigation",{name:"Main navigation"}).getByRole("button",{name:/^Expeditions/}).click();
    await page.locator(".expedition-region").filter({has:page.getByRole("heading",{name:region,exact:true})}).click();
    await expect(page.getByRole("group",{name:"Destinations view"})).toHaveCount(0);
    await expect(page.getByRole("button",{name:"Map",exact:true})).toHaveCount(0);
    await expect(page.getByRole("button",{name:"List",exact:true})).toHaveCount(0);
    await expect(page.getByRole("tab",{name:"List",exact:true})).toHaveCount(0);
    const search=page.getByRole("searchbox",{name:"Find a location"});
    await expect(search).toBeVisible();
    if (region==="Johto" && process.env.RIVALS_LIST_PREVIEW)
      await page.screenshot({path:process.env.RIVALS_LIST_PREVIEW,animations:"disabled",scale:"css"});
    await search.fill(route);
    const open=page.getByRole("button",{name:`Open ${route}`,exact:true}).first();
    await open.click();
    await page.getByRole("button",{name:"Got it",exact:true}).isVisible().then(visible=>visible && page.getByRole("button",{name:"Got it",exact:true}).click());
    await expect(page.getByRole("heading",{name:route,exact:true})).toBeVisible();
    await page.getByRole("button",{name:`Back to ${region}`,exact:true}).click();
    await expect(search).toBeVisible();
    await expect(page.getByRole("button",{name:"Map",exact:true})).toHaveCount(0);
    await expect(page.getByRole("button",{name:"List",exact:true})).toHaveCount(0);
    await expect(page.getByRole("tab",{name:"List",exact:true})).toHaveCount(0);
  });
}

test("older walkthroughs and release notes don't advertise the paused map", () => {
  for (const version of ["3.7.2","3.7.4"]) {
    expect(getReleaseTour(version)?.length).toBeGreaterThan(0);
    expect(getReleaseTour(version).map(s=>s.id)).not.toContain("living-maps");
    expect(getReleaseTour(version).map(s=>s.id)).not.toContain("map-controls");
    expect(changelog.find(c=>c.version===version).items.some(item=>item.startsWith("Town Maps:"))).toBe(false);
  }
});
