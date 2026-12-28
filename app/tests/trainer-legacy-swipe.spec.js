import {test, expect} from "@playwright/test";
import {setup} from "../server/test-support/hoenn-journey.js";
import {GUEST_KEY} from "../src/guest.js";
import {recordLegacyClear, recordLegacyPokemon} from "../shared/trainer-legacy.js";
test("Trainer Legacy cancel and complete swipes return to the Trainer ID", async ({page})=>{
  await page.clock.setFixedTime(new Date("2026-12-17T14:18:00-06:00"));
  await page.setViewportSize({width:393,height:852});
  await page.emulateMedia({colorScheme:"dark",reducedMotion:"no-preference"});
  const {store}=setup(),data=JSON.parse(store.getItem(GUEST_KEY)),p=data.player;
  p.regionsOpen=["johto","hoenn"];p.party[1].nickname="Drift";
  recordLegacyPokemon(p,"catch",p.party[1],{region:"johto",label:"dragons-den"},Date.UTC(2026,11,8));
  recordLegacyClear(p,"johto",p.party,Date.UTC(2026,11,15));
  await page.route("**/api/**",route=>route.abort());
  await page.addInitScript(({key,data})=>{
    localStorage.setItem(key,JSON.stringify(data));
    localStorage.setItem("rivals.mode","guest");
    localStorage.setItem("rivals.whats-changed.v1","999.0.0");
  },{key:GUEST_KEY,data});
  await page.goto("/");

  const cdp=await page.context().newCDPSession(page);
  const touch=(type,x)=>cdp.send("Input.dispatchTouchEvent",{type,touchPoints:type==="touchEnd" || type==="touchCancel"?[]:[{x,y:290}]});
  const card=page.getByRole("dialog",{name:"Trainer ID",exact:true});
  for (const label of ["Hall of Fame","Adventure Log","Trophy Room"]) {
    await page.getByRole("button",{name:/Trainer ID\. Press/}).click();
    await page.getByRole("button",{name:label,exact:true}).click();
    await expect(card.getByRole("heading",{name:label,exact:true})).toBeVisible();
    await expect(page.locator("main")).toHaveClass(/screen-home/);
    await card.evaluate(node=>Promise.all(node.getAnimations().map(a=>a.finished.catch(()=>{}))));
    if(label === "Adventure Log" && process.env.RIVALS_SWIPE_FRAMES)
      await page.screenshot({path:process.env.RIVALS_SWIPE_FRAMES+"/01-adventure-log.png"});
    const initial = await card.boundingBox();
    const layer = card.locator(".trainer-id-history-layer");
    for(const complete of [false,true]) {
      await touch("touchStart",4);
      await touch("touchMove",24);
      await touch("touchMove",complete?243:60);
      await page.waitForTimeout(75);
      const peek=page.locator(".trainer-id-layer[data-trainer-underlay]");
      await expect(peek).toHaveCount(1);
      await expect(peek).toContainText("TRAINER ID");
      await expect.poll(()=>layer.evaluate(e=>e.style.transform)).not.toBe("");
      await expect(page.locator(".swipe-peek")).toHaveCount(0);
      await expect(peek).toHaveAttribute("inert","");
      expect(await card.boundingBox()).toEqual(initial);
      expect(await card.evaluate(e=>e.style.transform)).toBe("");
      if (complete && label === "Adventure Log" && process.env.RIVALS_SWIPE_FRAMES){
        await page.screenshot({path:process.env.RIVALS_SWIPE_FRAMES+"/02-under-finger.png"});
      }
      if(!complete && label === "Adventure Log" && process.env.RIVALS_CAPTURE_TRAINER_GESTURE) {
        await page.screenshot({path:process.env.RIVALS_CAPTURE_TRAINER_GESTURE});
      }
      await touch(complete?"touchEnd":"touchCancel");
      if (!complete) {
        await expect(page.getByRole("heading",{name:label,exact:true})).toBeVisible();
        await expect.poll(()=>layer.evaluate(e=>e.style.transform)).toBe("");
      }
    }
    await expect(card.getByRole("button",{name:label,exact:true})).toBeFocused();
    expect(await card.boundingBox()).toEqual(initial);
    await expect(card.locator(".trainer-id-layer[data-active=true]")).toHaveAttribute("data-trainer-layer","0");
    await expect(card.locator("[data-trainer-underlay], [data-trainer-outgoing]")).toHaveCount(0);
    if(label === "Adventure Log" && process.env.RIVALS_SWIPE_FRAMES)
      await page.screenshot({path:process.env.RIVALS_SWIPE_FRAMES+"/03-back.png"});
    await expect(page.locator(".swipe-peek")).toHaveCount(0);
    await card.getByRole("button",{name:label,exact:true}).click();
    await expect(card.getByRole("heading",{name:label,exact:true})).toBeVisible();
    if(process.env.RIVALS_CAPTURE_TRAINER_POPUP && label === "Adventure Log"){
      await page.screenshot({path:process.env.RIVALS_CAPTURE_TRAINER_POPUP,animations:"disabled"});
    }
    await page.getByRole("button",{name:"Close Trainer ID"}).click();
  }
});
