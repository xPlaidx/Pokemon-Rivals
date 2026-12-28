import { test, expect } from "@playwright/test";
import { setup } from "../server/test-support/hoenn-journey.js";
import { GUEST_KEY } from "../src/guest.js";
import { getReleaseTour } from "../src/release-tour-data.js";

const cases = [...getReleaseTour("5.5.4"), ...getReleaseTour("5.5.3"), ...getReleaseTour("5.5.1")];
for (const size of [{width:393,height:852}, {width:320,height:568}, {width:852,height:393}]) {
  test(`real release images and boxes remain registered at ${size.width}×${size.height}`, async ({page}, testInfo) => {
    await page.setViewportSize(size);
    await page.emulateMedia({ reducedMotion:"reduce", colorScheme:"dark" });
    const {store}=setup(), data=JSON.parse(store.getItem(GUEST_KEY));
    await page.route("**/api/**", route=>route.abort());
    await page.addInitScript(({key,data})=>{
      Object.assign(localStorage, {"rivals.mode":"guest","rivals.whats-changed.v1":"5.5.0","rivals.tipsSeen.v1":JSON.stringify(["items","journal","research","pokemon","quests"])});
      localStorage.setItem(key,JSON.stringify(data));
    },{key:GUEST_KEY,data});
    await page.clock.setFixedTime(new Date("2026-12-20T15:00:00Z"));
    await page.goto("/");
    const dialog=page.getByRole("dialog",{name:"What's changed"});
    await dialog.getByRole("button",{name:"See what changed",exact:true}).click();
    const stage=dialog.locator(".release-tour-stage");
    for (const [i,step] of cases.entries()) {
      if(i) await dialog.getByRole("button",{name:/Next/}).click();
      await expect(stage).toHaveAttribute("data-demo",step.id);
      await expect(stage).toHaveAttribute("data-anchored","true");
      await expect.poll(()=>stage.locator("img").evaluate(img=>img.complete&&img.naturalWidth>0)).toBe(true);
      const result=await stage.evaluate((el,h)=>{
        const image=el.querySelector("img"), ib=image.getBoundingClientRect();
        const frame=el.querySelector(".release-tour-coordinate-frame").getBoundingClientRect();
        const label=el.querySelector(".release-tour-label").getBoundingClientRect();
        const rings=[...el.querySelectorAll(".release-tour-anchored-ring")];
        const rects=h.rects||[h.rect];
        const scale=ib.width/h.width;
        const errors=rings.map((node,i)=>{
           const b=node.getBoundingClientRect(), [l,t,r,bot]=rects[i];
           return Math.max(Math.abs(b.left-(ib.left+l*scale)),Math.abs(b.top-(ib.top+t*scale)),
             Math.abs(b.right-(ib.left+r*scale)),Math.abs(b.bottom-(ib.top+bot*scale)));
        });
        return {count:rings.length, source:image.naturalWidth===h.width&&image.naturalHeight===h.height,
          error:Math.max(...errors),inside:rings.every(node=>{
            const b=node.getBoundingClientRect();return b.left>=frame.left-1&&b.right<=frame.right+1&&b.top>=frame.top-1&&b.bottom<=frame.bottom+1;
          }), label:label.top>=frame.bottom-1, fallback:!!el.querySelector(".release-tour-spotlight")};
      },step.highlight);
      expect(result.count).toBe(step.highlight.rects?.length||1);
      expect(result.source).toBe(true);
      expect(result.error).toBeLessThan(1.5);
      expect(result.inside).toBe(true);
      expect(result.label).toBe(true);
      expect(result.fallback).toBe(false);
      if(size.width===393 && ["focus-training","focus-wildlife","focus-resources","away-builds","away-pokemon"].includes(step.id))
        await page.screenshot({path:testInfo.outputPath(step.id+".png"),animations:"disabled",scale:"css"});
    }
    await dialog.getByRole("button",{name:"Done",exact:true}).click();
    await expect(dialog).toHaveCount(0);
  });
}

test("historical screenshots without verified rectangles render without invented highlights", async ({page}) => {
  await page.setViewportSize({width:393,height:852});
  await page.emulateMedia({reducedMotion:"reduce",colorScheme:"dark"});
  const {store}=setup(),data=JSON.parse(store.getItem(GUEST_KEY));
  await page.route("**/api/**",route=>route.abort());
  await page.addInitScript(({key,data})=>{
    Object.assign(localStorage,{"rivals.mode":"guest","rivals.whats-changed.v1":"5.3.2","rivals.tipsSeen.v1":JSON.stringify(["items","journal","research","pokemon","quests"])});
    localStorage.setItem(key,JSON.stringify(data));
  },{key:GUEST_KEY,data});
  await page.clock.setFixedTime(new Date("2026-12-20T15:00:00Z"));
  await page.goto("/");
  const dialog=page.getByRole("dialog",{name:"What's changed"});
  await dialog.getByRole("button",{name:"See what changed",exact:true}).click();
  const stage=dialog.locator(".release-tour-stage");
  for(let i=0;i<20 && await stage.getAttribute("data-demo")!=="recovery";i++){
    await dialog.getByRole("button",{name:/Next/}).click();
  }
  await expect(stage).toHaveAttribute("data-demo","recovery");
  await expect(stage).toHaveAttribute("data-unframed","true");
  await expect.poll(()=>stage.locator("img").evaluate(i=>i.complete&&i.naturalWidth>0)).toBe(true);
  await expect(stage.locator(".release-tour-spotlight,.release-tour-anchored-ring")).toHaveCount(0);
  await expect(stage.locator("img")).toHaveCSS("object-fit","contain");
  await dialog.getByRole("button",{name:"Back to patch notes",exact:true}).click();
  await expect(dialog.getByRole("button",{name:"Got it",exact:true})).toBeVisible();
});
