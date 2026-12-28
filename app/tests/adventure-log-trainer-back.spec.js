import {test,expect} from "@playwright/test";
import {setup} from "../server/test-support/hoenn-journey.js";
import {GUEST_KEY} from "../src/guest.js";

test("Adventure Log swipes back to Trainer ID, retaining the originating tab", async ({page})=>{
  await page.setViewportSize({width:393,height:852});
  await page.emulateMedia({colorScheme:"dark",reducedMotion:"no-preference"});
  const {store}=setup(),data=JSON.parse(store.getItem(GUEST_KEY));
  data.player.name="Avery";data.player.regionsOpen=["johto","hoenn"];data.player.trainer.xp=22840;
  data.player.timeline=[{kind:"badge",badge:"rising",name:"Rising Badge",leader:"Clair",at:Date.UTC(2026,11,10,15)},
    {kind:"champion",region:"johto",at:Date.UTC(2026,11,14,15)}];
  await page.route("**/api/**", route=>route.abort());
  await page.addInitScript(({key,data})=>{
    localStorage.setItem(key,JSON.stringify(data));
    localStorage.setItem("rivals.mode","guest");
    localStorage.setItem("rivals.whats-changed.v1","999.0.0");
  },{key:GUEST_KEY,data});
  await page.goto("/");
  const trainer=page.getByRole("dialog",{name:"Trainer ID"});
  const log=page.getByRole("heading",{name:"Adventure Log",exact:true});
  const open=async()=>{
    await page.getByRole("button",{name:/Trainer ID\. Press/}).click();
    await trainer.getByRole("button",{name:"Adventure Log",exact:true}).click();
    await expect(log).toBeVisible();
  };
  await open();
  await expect(trainer.getByRole("button",{name:"Timeline",exact:true,includeHidden:true})).toHaveCount(0);
  const stick=await page.context().newCDPSession(page);
  const touch=(type,x)=>stick.send("Input.dispatchTouchEvent",{type,touchPoints:type==="touchEnd"||type==="touchCancel"?[]:[{x,y:295}]});
  for (const complete of [false,true]) {
    await touch("touchStart",4);
    await touch("touchMove",26);
    await touch("touchMove",complete?248:60);
    await page.waitForTimeout(85);
    await expect(page.locator(".trainer-id-layer[data-trainer-underlay]")).toHaveCount(1);
    await touch(complete?"touchEnd":"touchCancel");
    if(!complete){
      await expect(log).toBeVisible();
      await expect(trainer.locator("[data-trainer-underlay], [data-trainer-outgoing]")).toHaveCount(0);
    }
  }
  await expect(trainer.getByRole("button",{name:"Adventure Log",exact:true})).toBeFocused();
  await expect(trainer.getByRole("button",{name:"Adventure Log",exact:true})).toBeInViewport();
  await expect(log).toHaveCount(0);
  await trainer.getByRole("button",{name:"Close Trainer ID"}).click();
  await expect(page.getByRole("button",{name:"Open party",exact:true})).toBeVisible();
  const battles=page.getByRole("navigation",{name:"Main navigation"}).getByRole("button",{name:/^Battles/});
  await battles.click();
  await expect(page.locator("main")).toHaveClass(/screen-friends/);
  await page.getByRole("button",{name:"Settings",exact:true}).click();
  await page.locator(".settings-profile").click();
  await trainer.getByRole("button",{name:"Adventure Log",exact:true}).click();
  await expect(log).toBeVisible();
  await page.getByRole("button",{name:"Back",exact:true}).click();
  await expect(trainer).toBeVisible();
  await trainer.getByRole("button",{name:"Close Trainer ID"}).click();
  await expect(page.locator("main")).toHaveClass(/screen-account/);
});
