import { test, expect } from "@playwright/test";
import { setup } from "../server/test-support/hoenn-journey.js";
import { GUEST_KEY } from "../src/guest.js";

const seed = async (page, seen, reducedMotion) => {
  await page.emulateMedia({ reducedMotion, colorScheme:"dark" });
  const { store } = setup(), data = JSON.parse(store.getItem(GUEST_KEY));
  Object.assign(data.player,{currentRegion:"kanto",regionChampions:[],regionsOpen:[]});
  data.player.trainerBattles.rival.done=[];
  await page.route("**/api/**",r => r.abort());
  await page.addInitScript(({ key, data, seen }) => {
    Object.assign(localStorage,{"rivals.mode":"guest","rivals.palette":"frostlight","rivals.colors":JSON.stringify({bg:"midnight"}),"rivals.whats-changed.v1":seen,"rivals.tipsSeen.v1":JSON.stringify(["items","journal","research","pokemon","quests"])});
    if(!localStorage.getItem(key)) localStorage.setItem(key,JSON.stringify(data));
  },{key:GUEST_KEY,data,seen});
  await page.goto("/");
};
for (const [width,height,reducedMotion] of [[320,568,"no-preference"],[393,852,"no-preference"],[393,740,"reduce"],[740,390,"no-preference"]]) {
  test(`Rivals Beta upgrade keeps controls visible on every slide (${width}×${height}, ${reducedMotion})`, async ({page}) => {
    await page.setViewportSize({width,height});
    await seed(page,"3.8.0",reducedMotion);
    await page.addStyleTag({content:":root { --safe-top: 44px; --safe-bottom: 34px; }"});
    const wrap=page.getByRole("dialog",{name:"What's changed"});
    await expect(wrap.getByText("Battle Rooms",{exact:true})).toBeVisible();
    await expect(wrap.getByText("Room for Battle Stats",{exact:true})).toHaveCount(0);
    await wrap.getByRole("button",{name:"See what changed",exact:true}).click();
    const stage=wrap.locator(".release-tour-stage");
    const previous=wrap.getByRole("button",{name:/Previous/});
    await expect(previous).toBeDisabled();
    await expect(wrap.getByRole("button",{name:/Replay/})).toHaveCount(0);
    await wrap.getByRole("button",{name:/^Next/}).click();
    await expect(stage).toHaveAttribute("data-demo","room-highlight");
    await expect(previous).toBeEnabled();
    await expect(previous).toBeInViewport({ratio:1});
    if (width === 393 && height === 852 && process.env.RIVALS_PREVIOUS_PREVIEW) {
      await page.screenshot({path:process.env.RIVALS_PREVIOUS_PREVIEW,animations:"disabled",scale:"css"});
    }
    await previous.click();
    await expect(stage).toHaveAttribute("data-demo","tour-previous");
    await expect(previous).toBeDisabled();
    for(const [i,id] of ["tour-previous","room-highlight"].entries()){
      if(i) await wrap.getByRole("button",{name:/^Next/}).click();
      await expect(stage).toHaveAttribute("data-demo",id);
      await expect.poll(()=>stage.locator("img").evaluateAll(xs=>xs.length > 0 && xs.every(x=>x.complete && x.naturalWidth>0))).toBe(true);
      await expect(stage.locator(".release-tour-anchored-ring")).toBeVisible();
      expect(await wrap.evaluate(el => {
        const bounds = el.getBoundingClientRect(), frame = el.querySelector(".release-tour-coordinate-frame").getBoundingClientRect();
        const ring = el.querySelector(".release-tour-anchored-ring").getBoundingClientRect();
        return el.scrollWidth <= el.clientWidth && Math.abs(el.scrollTop) < 1 &&
          ring.top >= frame.top && ring.bottom <= frame.bottom &&
          [...el.querySelectorAll(".release-tour-footer button")].filter(button => button.offsetHeight > 0).every(button => {
            const b = button.getBoundingClientRect();
            return b.top >= bounds.top && b.bottom <= Math.min(bounds.bottom, window.innerHeight) &&
              button.contains(document.elementFromPoint(b.x + b.width / 2, b.y + b.height / 2));
          });
      })).toBe(true);
      if (!i && width === 393 && height === 852 && process.env.RIVALS_LAYOUT_CAPTURE) {
        await page.screenshot({ path: process.env.RIVALS_LAYOUT_CAPTURE + "/Walkthrough.png", animations:"disabled", scale:"css" });
      }
    }
    await wrap.getByRole("button",{name:"Done",exact:true}).click();
    await expect(wrap).toHaveCount(0);
    await expect(page.locator(".dashboard-heading h1")).toBeVisible();
  });
}

test("Settings replay keeps Next and patch notes on screen at 320×568", async ({page}) => {
  await page.setViewportSize({width:320,height:568});
  await seed(page,"999.9.9","no-preference");
  await page.getByRole("navigation",{name:"Main navigation"}).getByRole("button",{name:/^Battles/}).click();
  await page.getByRole("button",{name:"Settings",exact:true}).click();
  await page.getByRole("button",{name:/^What's New/}).click();
  const launch = page.getByRole("button",{name:"See what changed in 3.7.11",exact:true});
  await launch.click();
  const footer = page.locator(".release-tour-footer");
  await expect(footer).toBeInViewport({ratio:1});
  const previous=footer.getByRole("button",{name:/Previous/});
  await expect(previous).toBeDisabled();
  await footer.getByRole("button",{name:/^Next/}).click();
  await expect(previous).toBeEnabled();
  await previous.click();
  await expect(previous).toBeDisabled();
  await expect(footer).toBeInViewport({ratio:1});
  await footer.getByRole("button",{name:"Back to patch notes"}).click();
  await expect(launch).toBeFocused();
});
