import {test, expect} from "@playwright/test";
import {setup} from "../server/test-support/hoenn-journey.js";
import {GUEST_KEY} from "../src/guest.js";
import {recordLegacyClear} from "../shared/trainer-legacy.js";

for (const [width, height] of [[393, 852], [320, 568]]) {
  test(`Pokémon Ribbons keeps original Hall links and shows playable goals at ${width}px`, async ({page})=>{
    const {store}=setup(), data=JSON.parse(store.getItem(GUEST_KEY));
    const p=data.player;
    p.name="Avery";
    p.regionsOpen=["johto","hoenn"];

    p.party[1].nickname="Drift";
    p.party[1].friendship=255;
    recordLegacyClear(p,"johto",p.party,Date.UTC(2026,11,15));
    await page.clock.setFixedTime(new Date("2026-12-17T14:18:00-06:00"));
    await page.setViewportSize({width,height});
    await page.emulateMedia({reducedMotion:"reduce",colorScheme:"dark"});
    await page.route("**/api/**",r=>r.abort());
    await page.addInitScript(({data,key})=>{
      localStorage.setItem(key,JSON.stringify(data));
      localStorage.setItem("rivals.mode","guest");
      localStorage.setItem("rivals.palette","rivals");
      localStorage.setItem("rivals.whats-changed.v1","999.0.0");
    },{data,key:GUEST_KEY});
    await page.goto("/");
    await page.getByRole("button",{name:/Drift, level/}).click();
    await page.getByRole("button",{name:"Ribbons",exact:true}).click();
    const title=page.getByRole("heading",{name:"Ribbons",exact:true});
    await expect(title).toBeVisible();
    await expect(page.getByRole("heading",{name:"Johto Champion Ribbon",exact:true})).toBeVisible();
    await expect(page.getByRole("heading",{name:"Friendship Ribbon",exact:true})).toBeVisible();
    await expect(page.getByRole("heading",{name:"Veteran Ribbon",exact:true})).not.toBeVisible();
    const goals=page.getByRole("button",{name:/Ribbon goals/});
    await goals.click();
    await expect(goals).toHaveAttribute("aria-expanded","true");
    const veteran=page.getByRole("heading",{name:"Veteran Ribbon",exact:true});
    await expect(veteran).toBeVisible();
    const veteranProgress=page.getByRole("progressbar",{name:"Veteran Ribbon progress",exact:true});
    await expect(veteranProgress).toHaveAttribute("max","3");
    expect(await page.locator(".trainer-legacy-page").evaluate(el=>el.scrollWidth<=el.clientWidth)).toBe(true);
    if (process.env.RIVALS_RIBBON_CAPTURE && width===393) {
      await page.evaluate(()=>window.scrollTo(0,0));
      await page.screenshot({path:`${process.env.RIVALS_RIBBON_CAPTURE}/Ribbons.png`,scale:"css",animations:"disabled"});
      await veteran.scrollIntoViewIfNeeded();
      await page.screenshot({path:`${process.env.RIVALS_RIBBON_CAPTURE}/Veteran-Ribbon.png`,scale:"css",animations:"disabled"});
    }
    await page.getByRole("button",{name:"View winning team",exact:true}).click();
    await expect(page.getByRole("heading",{name:"Johto Champion",exact:true}).first()).toBeVisible();
    await page.getByRole("button",{name:"Back",exact:true}).click();
    await expect(title).toBeVisible();
  });
}
