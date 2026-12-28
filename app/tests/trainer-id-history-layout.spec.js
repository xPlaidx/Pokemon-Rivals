import {test,expect} from "@playwright/test";
import {setup} from "../server/test-support/hoenn-journey.js";
import {GUEST_KEY} from "../src/guest.js";

for (const [width,height,scheme] of [[393,852,"dark"],[320,568,"dark"],[852,393,"light"]]) {
  test(`Trainer ID history fills its frame and uses the standard app surface at ${width}×${height}`,async({page})=>{
    await page.setViewportSize({width,height});
    await page.emulateMedia({colorScheme:scheme,reducedMotion:"reduce"});
    const {store}=setup(), data=JSON.parse(store.getItem(GUEST_KEY));
    Object.assign(data.player,{name:"Avery",regionsOpen:["johto","hoenn"],cosmetics:{owned:{styles:["gold"],backgrounds:["water"]},equipped:{style:"gold",background:"water"}},
      timeline:Array.from({length:65},(_,i)=>({kind:"level",level:135-i,at:Date.UTC(2026,11,15,16)-i*3600_000}))});
    await page.route("**/api/**",r=>r.abort());
    await page.addInitScript(({key,data})=>{
      Object.assign(localStorage,{"rivals.mode":"guest","rivals.whats-changed.v1":"999.0.0","rivals.palette":"frostlight"});
      localStorage.setItem(key,JSON.stringify(data));
    },{key:GUEST_KEY,data});
    await page.goto("/");
    const card=page.getByRole("dialog",{name:"Trainer ID",exact:true});
    await page.getByRole("button",{name:/Trainer ID\. Press/}).click();
    await expect(card).toHaveAttribute("data-card-style","gold");
    const before=await card.locator(".trainer-id-card-layer").evaluate(el=>getComputedStyle(el).backgroundImage);
    const surfaces=new Set();
    for(const name of ["Adventure Log","Hall of Fame"]) {
      await card.getByRole("button",{name,exact:true}).click();
      await expect(card.getByRole("heading",{name,exact:true})).toBeVisible();
      await expect(page.getByRole("dialog")).toHaveCount(1);
      const pane=card.locator(".trainer-id-child:visible");
      const metrics=await pane.evaluate(el=>{
        const frame=el.closest("[data-trainer-panel]"), a=el.getBoundingClientRect(), b=frame.getBoundingClientRect();
        return {bottomGap:b.bottom-a.bottom,scrollHeight:el.scrollHeight,bodyHeight:el.clientHeight,
          over:el.scrollWidth-el.clientWidth,bg:getComputedStyle(el.parentElement).backgroundImage,cap:getComputedStyle(el).maxHeight};
      });
      if(process.env.RIVALS_CAPTURE_HISTORY && name==="Adventure Log" && width===393) await page.screenshot({path:process.env.RIVALS_CAPTURE_HISTORY,animations:"disabled"});
      expect(metrics.bottomGap,`extra blank space below ${name}; cap: ${metrics.cap}`).toBeLessThan(25);
      await expect(card).not.toHaveAttribute("data-card-style","gold");
      await expect(card).not.toHaveAttribute("data-card-bg","water");
      expect(metrics.over).toBeLessThanOrEqual(1);
      expect(metrics.bg).not.toBe(before);
      surfaces.add(metrics.bg);
      if(name !== "Hall of Fame") {
        expect(metrics.scrollHeight).toBeGreaterThan(metrics.bodyHeight);
        const title=card.getByRole("heading",{name,exact:true}), top=(await title.boundingBox()).y;
        const last=pane.locator(".legacy-event").last();
        await pane.evaluate(el=>{el.scrollTop=el.scrollHeight;});
        await expect(last).toBeInViewport();
        const [row,scroller]= await Promise.all([last.boundingBox(),pane.boundingBox()]);
        expect(row.y+row.height).toBeLessThanOrEqual(scroller.y+scroller.height+1);
        expect((await title.boundingBox()).y).toBe(top);
      }
      await card.getByRole("button",{name:"Back",exact:true}).click();
      await expect(card).toHaveAttribute("data-card-style","gold");
      await expect(card).toHaveAttribute("data-card-bg","water");
    }
    expect(surfaces.size).toBe(1);
  });
}
