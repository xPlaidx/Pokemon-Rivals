import {test,expect} from "@playwright/test";
import {setup} from "../server/test-support/hoenn-journey.js";
import {GUEST_KEY} from "../src/guest.js";

test.beforeEach(async ({page}) => {
  await page.emulateMedia({colorScheme:"dark",reducedMotion:"no-preference"});
  const {store}=setup(), data=JSON.parse(store.getItem(GUEST_KEY));
  data.player.name="Avery";
  data.player.regionsOpen=["johto","hoenn"];
  data.player.timeline=[...data.player.timeline,...Array.from({length:24},(_,i)=>({
    kind:"dex",species:"Pikachu",number:25,at:Date.UTC(2026,11,15,18)-i*600_000,
  }))];
  await page.route("**/api/**",r=>r.abort());
  await page.addInitScript(({key,data})=>{
    localStorage.setItem(key,JSON.stringify(data));
    localStorage.setItem("rivals.mode","guest");
    localStorage.setItem("rivals.whats-changed.v1","999.0.0");
  },{key:GUEST_KEY,data});
  await page.goto("/");
});
const cardFor=page=>page.getByRole("dialog",{name:"Trainer ID",exact:true});
const openCard=page=>page.getByRole("button",{name:/Trainer ID\. Press/}).click();
async function drag(page,y=285) {
  const session=await page.context().newCDPSession(page);
  const touch=(type,x)=>session.send("Input.dispatchTouchEvent",{type,touchPoints:x===undefined?[]:[{x,y}]});
  await touch("touchStart",4);
  await page.evaluate(()=>new Promise(requestAnimationFrame));
  await touch("touchMove",26);
  await page.evaluate(()=>new Promise(requestAnimationFrame));
  await touch("touchMove",245);
  await page.evaluate(()=>new Promise(requestAnimationFrame));
  return async complete => {
    await touch(complete?"touchEnd":"touchCancel");
    await session.detach();
  };
}
test("Trainer ID Settings returns to the card over the same tab; nested settings still return to Settings",async({page})=>{
  await openCard(page);
  const card=cardFor(page);
  await card.getByRole("tab",{name:"johto badges",exact:true}).click();
  await expect(card.getByRole("tab",{name:"johto badges",exact:true})).toHaveAttribute("aria-selected","true");
  await card.getByRole("button",{name:"Settings",exact:true}).click();
  const settings=page.getByRole("heading",{name:"Settings",exact:true});
  await expect(settings).toBeVisible();
  const steps=page.getByRole("button",{name:/Walk to hatch/i});
  if(await steps.count()) {
    await steps.click();
    await (await drag(page))(true);
    await expect(settings).toBeVisible();
  }
  let finish=await drag(page);
  await expect(page.locator('.swipe-peek[data-swipe-preview="trainer-id"]')).toHaveCount(1);
  if(process.env.CAPTURE_TRAINER_SWIPE) await page.screenshot({path:process.env.CAPTURE_TRAINER_SWIPE});
  await finish(false);
  await expect(settings).toBeVisible();
  await expect(page.locator(".swipe-peek")).toHaveCount(0);
  finish=await drag(page);
  await expect(page.locator('.swipe-peek[data-swipe-preview="trainer-id"]')).toHaveCount(1);
  await finish(true);
  await expect(card).toBeVisible();
  await expect(card.getByRole("tab",{name:"johto badges",exact:true})).toHaveAttribute("aria-selected","true");
  await card.getByRole("button",{name:"Settings",exact:true}).click();
  await page.getByRole("button",{name:"Back to Trainer ID",exact:true}).click();
  await expect(card).toBeVisible();
  await card.getByRole("button",{name:"Close Trainer ID"}).click();
  await expect(page.locator("main")).toHaveClass(/screen-home/);
  await page.getByRole("navigation",{name:"Main navigation"}).getByRole("button",{name:/^Battles/}).click();
  await page.getByRole("button",{name:"Settings",exact:true}).click();
  await page.locator(".settings-profile").click();
  await expect(card.getByRole("button",{name:"Settings",exact:true})).toHaveCount(0);
  await card.getByRole("button",{name:"Close Trainer ID"}).click();
  await expect(settings).toBeVisible();
});

test("Customize owns its swipe and Escape; dismissing it keeps Trainer ID and the tab",async({page})=>{
  await openCard(page);
  const card=cardFor(page), cosmetics=page.getByRole("dialog",{name:"Trainer ID cosmetics",exact:true});
  const open=()=>card.getByRole("button",{name:"Customize",exact:true}).click();
  await open();
  await expect(cosmetics).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(cosmetics).toHaveCount(0);
  await expect(card).toBeVisible();
  await open();
  await expect(cosmetics).toBeVisible();
  await cosmetics.evaluate(node=>Promise.all(node.getAnimations().map(animation=>animation.finished.catch(()=>{}))));
  let finish=await drag(page);
  await expect.poll(()=>cosmetics.evaluate(node=>node.style.transform)).not.toBe("");
  await finish(false);
  await expect.poll(()=>cosmetics.evaluate(node=>node.style.transform)).toBe("");
  finish=await drag(page);
  await expect.poll(()=>cosmetics.evaluate(node=>node.style.transform)).not.toBe("");
  await finish(true);
  await expect(cosmetics).toHaveCount(0);
  await expect(card).toBeVisible();
  await (await drag(page))(true);
  await expect(card).toHaveCount(0);
  await expect(page.locator("main")).toHaveClass(/screen-home/);
});

test("Adventure Log’s linked winning team returns to the log, then to Trainer ID",async({page})=>{
  await openCard(page);
  const card=cardFor(page);
  await card.getByRole("button",{name:"Adventure Log",exact:true}).click();
  const log=page.getByRole("heading",{name:"Adventure Log",exact:true});
  const hall=page.getByRole("heading",{name:"Hall of Fame",exact:true});
  await expect(log).toBeVisible();
  await page.getByRole("button",{name:/Became Johto Champion/}).first().click();
  await expect(hall).toBeVisible();
  let finish=await drag(page);
  await expect(page.locator(".trainer-id-layer[data-trainer-underlay]")).toHaveCount(1);
  await expect(card.getByRole("heading",{name:"Hall of Fame",exact:true})).toBeVisible();
  await finish(true);
  await expect(log).toBeVisible();
  finish=await drag(page);
  await expect(page.locator(".trainer-id-layer[data-trainer-underlay]")).toHaveCount(1);
  await finish(true);
  await expect(card.getByRole("button",{name:"Adventure Log",exact:true})).toBeVisible();
  await expect(page.locator(".swipe-peek")).toHaveCount(0);
});

test("badge swipes stay inside the carousel and Reduce Motion still returns one level",async({page})=>{
  await openCard(page);
  const card=cardFor(page), badges=card.locator(".badge-pages");
  const box=await badges.boundingBox();
  const session=await page.context().newCDPSession(page);
  const y=Math.round(box.y+box.height/2);
  const touch=(type,x)=>session.send("Input.dispatchTouchEvent",{type,touchPoints:x===undefined?[]:[{x,y}]});
  await touch("touchStart",Math.round(box.x+box.width*.8));
  await touch("touchMove",Math.round(box.x+box.width*.55));
  await touch("touchMove",Math.round(box.x+box.width*.2));
  await touch("touchEnd");
  await session.detach();
  await expect(card.getByRole("tab",{name:"johto badges",exact:true})).toHaveAttribute("aria-selected","true");
  await expect(card).toBeVisible();
  await page.emulateMedia({reducedMotion:"reduce"});
  await card.getByRole("button",{name:"Hall of Fame",exact:true}).click();
  const finish=await drag(page);
  await expect(page.locator(".swipe-peek")).toHaveCount(0);
  await finish(true);
  await expect(card.getByRole("tab",{name:"johto badges",exact:true})).toHaveAttribute("aria-selected","true");
});

test("history has a pinned header and Close dismisses the only dialog without changing the tab",async({page})=>{
  await page.setViewportSize({width:320,height:568});
  await openCard(page);
  const card=cardFor(page);
  await card.getByRole("button",{name:"Adventure Log",exact:true}).click();
  const title=card.getByRole("heading",{name:"Adventure Log",exact:true});
  await expect(title).toBeVisible();
  const top=(await title.boundingBox()).y;
  const pane=card.locator(".trainer-id-child:visible");
  expect(await pane.evaluate(e=>e.scrollWidth<=e.clientWidth)).toBe(true);
  expect(await pane.evaluate(e=>e.scrollHeight>e.clientHeight)).toBe(true);
  await pane.evaluate(e=>{e.scrollTop=e.scrollHeight;});
  expect(await pane.evaluate(e=>e.scrollTop)).toBeGreaterThan(0);
  expect((await title.boundingBox()).y).toBe(top);
  await expect(page.getByRole("dialog")).toHaveCount(1);
  await card.getByRole("button",{name:"Close Trainer ID"}).click();
  await expect(card).toHaveCount(0);
  await expect(page.locator("main")).toHaveClass(/screen-home/);
});

test("fast diagonal scrolling on Trainer ID never shifts sideways or dismisses it",async({page})=>{
  await page.setViewportSize({width:320,height:568});
  await openCard(page);
  const card=cardFor(page), scroll=card.locator(".trainer-id-root");
  const b=await scroll.boundingBox();
  const cdp=await page.context().newCDPSession(page);
  const start={x:Math.round(b.x+b.width*.36),y:Math.round(b.y+b.height*.78)};
  const touch=(type,point)=>cdp.send("Input.dispatchTouchEvent",{type,touchPoints:point?[point]:[]});
  await touch("touchStart",start);
  for (const [x,y] of [[4,-18],[24,-48],[60,-110],[80,-210],[89,-340]]) {
    await touch("touchMove",{x:start.x+x,y:start.y+y});
    await page.waitForTimeout(17);
  }
  await touch("touchEnd");
  await cdp.detach();
  await expect(card).toBeVisible();
  await expect.poll(()=>scroll.evaluate(el=>el.scrollTop)).toBeGreaterThan(40);
  expect(await scroll.evaluate(el=>el.scrollLeft)).toBe(0);
  expect(await card.evaluate(el=>el.style.transform)).toBe("");
  expect(await scroll.evaluate(el=>getComputedStyle(el).overflowX)).toBe("hidden");
});
