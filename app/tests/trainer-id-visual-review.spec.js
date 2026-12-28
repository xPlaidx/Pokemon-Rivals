import {test,expect} from "@playwright/test";
import {setup} from "../server/test-support/hoenn-journey.js";
import {GUEST_KEY} from "../src/guest.js";
import {recordLegacyClear} from "../shared/trainer-legacy.js";

for(const [width,height,scheme] of [[320,568,"light"],[393,852,"dark"],[852,393,"light"]]){
  test(`Trainer ID top to bottom at ${width}×${height} in ${scheme}`,async({page})=>{
    await page.setViewportSize({width,height});
    await page.emulateMedia({colorScheme:scheme,reducedMotion:"reduce"});
    const {store}=setup(),data=JSON.parse(store.getItem(GUEST_KEY)),p=data.player;
    Object.assign(p,{name:"Avery",rivalName:"Blue",regionsOpen:["johto","hoenn","sinnoh"],money:45000,
      cosmetics:{owned:{styles:["gold"],backgrounds:["water"]},equipped:{style:"gold",background:"water"}}});
    recordLegacyClear(p,"johto",p.party,Date.UTC(2026,11,15));
    await page.route("**/api/**",r=>r.abort());
    await page.addInitScript(({key,data})=>{
      Object.assign(localStorage,{"rivals.mode":"guest","rivals.whats-changed.v1":"999.0.0","rivals.palette":"rivals"});
      localStorage.setItem(key,JSON.stringify(data));
    },{key:GUEST_KEY,data});
    await page.goto("/");
    const avatar=page.getByRole("button",{name:/Trainer ID\. Press/});
    await avatar.click();
    const card=page.getByRole("dialog",{name:"Trainer ID",exact:true});
    const root=card.locator(".trainer-id-root");
    const fits=async locator=>expect.soft(await locator.evaluate(e=>e.scrollWidth-e.clientWidth)).toBeLessThanOrEqual(1);
    const shot=async(name)=>{if(process.env.VISUAL_SHOTS) await page.screenshot({path:`${process.env.VISUAL_SHOTS}/${width}-${name}.png`,animations:"disabled"});};
    await fits(root);
    await shot("trainer-id");
    const johto=card.getByRole("tab",{name:"johto badges",exact:true});
    if(!process.env.VISUAL_BASELINE) {
      expect((await johto.boundingBox()).width).toBeGreaterThanOrEqual(44);
      expect((await johto.boundingBox()).height).toBeGreaterThanOrEqual(44);
      const rootColors=await root.locator(".values-facts dd").first().evaluate(el=>({text:getComputedStyle(el).color,bg:getComputedStyle(el.parentElement).backgroundColor}));
      expect(rootColors.text).not.toBe(rootColors.bg);
    }
    await johto.click();
    await expect(johto).toHaveAttribute("aria-selected","true");
    await root.locator(".trainer-profile-data > summary").click();
    const rival=card.getByRole("button",{name:/change your rival's name/});
    await rival.click();
    await card.getByRole("textbox",{name:"Rival name"}).fill("Cancel this");
    await page.keyboard.press("Escape");
    if(!process.env.VISUAL_BASELINE) await expect(rival).toBeFocused();
    await root.locator(".trainer-profile-data > summary").click();
    for(const feature of ["Hall of Fame","Adventure Log"]){
      await card.getByRole("button",{name:feature,exact:true}).click();
      await expect(card.getByRole("heading",{name:feature,exact:true})).toBeVisible();
      await fits(card.locator(".trainer-id-child:visible"));
      if(width===393) await shot(feature.toLowerCase().replaceAll(" ","-"));
      await card.getByRole("button",{name:"Back",exact:true}).click();
    }
    for(const summary of await root.locator("details > summary").all()){
      if(await summary.isVisible()){
        await summary.click();
        await expect(summary.locator("..")).toHaveAttribute("open","");
        await fits(root);
      }
    }
    const customize=card.getByRole("button",{name:"Customize",exact:true});
    await customize.click();
    const cosmetics=page.getByRole("dialog",{name:"Trainer ID cosmetics"});
    for(const label of ["Pictures","Styles","Scenes","Seals"]){
      await cosmetics.getByRole("tab",{name:label,exact:true}).click();
      await fits(cosmetics.locator(".cosmetics-body"));
      if(!process.env.VISUAL_BASELINE) {
        const overlapping = await cosmetics.locator(".cosmetics-list:visible li").evaluateAll(rows=>rows.filter(row=>{
          const copy=row.querySelector(".cosmetic-name"), action=row.querySelector(".btn, .pin-lock-label");
          return copy && action && copy.getBoundingClientRect().right > action.getBoundingClientRect().left+1;
        }).length);
        expect(overlapping).toBe(0);
      }
      if(width===320&&label==="Scenes") await shot("customize");
    }
    await cosmetics.getByRole("button",{name:"Close",exact:true}).click();
    await expect(customize).toBeFocused();
    await card.getByRole("button",{name:"Close Trainer ID",exact:true}).click();
    if(!process.env.VISUAL_BASELINE) await expect(avatar).toBeFocused();
  });
}
