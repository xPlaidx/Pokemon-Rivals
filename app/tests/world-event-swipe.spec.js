import { test, expect } from "@playwright/test";
import { setup } from "../server/test-support/hoenn-journey.js";
import { regionBadges } from "../shared/region-progress.js";
import { GUEST_KEY } from "../src/guest.js";
const panel=page=>page.getByRole("region",{name:"World Events",exact:true});
const initial="2026-12-17T14:18:00-06:00";
async function boot(page, date=initial, deviceScope="guest") {
  const data=JSON.parse(setup().store.getItem(GUEST_KEY));
  Object.assign(data.player,{name:"Avery",tzOffset:360,regionChampions:[],currentRegion:"sinnoh"});
  data.player.badges.push(...regionBadges("sinnoh").map(b=>b.id));
  data.player.regionsOpen.push("hoenn","sinnoh");
  await page.clock.setFixedTime(new Date(date));
  await page.emulateMedia({reducedMotion:"reduce",colorScheme:"dark"});
  await page.route("**/api/**",r=>r.abort());
  await page.addInitScript(({data,key,deviceScope})=>{
    if(!localStorage.getItem(key)) localStorage.setItem(key,JSON.stringify(data));
    localStorage.setItem(`rivals.world-events.seen.v1:${data.player.trainerId ? JSON.stringify(["guest",data.player.trainerId]) : "local"}`,JSON.stringify(["snowpoint-lights:2026","winter:2026","first-catch:2027"]));
    Object.assign(localStorage,{"rivals.mode":deviceScope,"rivals.palette":"rivals","rivals.whats-changed.v1":"999.0.0","rivals.tipsSeen.v1":JSON.stringify(["items","journal","research","pokemon","quests","explore"])});
  },{data,key:GUEST_KEY,deviceScope});
  await page.goto("/");
  await expect(page.locator(".dashboard-heading h1")).toBeVisible();
}
async function touchSwipe(page,row,dx,dy=0) {
  const session=await page.context().newCDPSession(page);
  try {
    await row.scrollIntoViewIfNeeded();
    const b=await row.boundingBox();
    const x=Math.round(b.x+b.width*.7), y=Math.round(b.y+b.height*.5);
    await session.send("Input.dispatchTouchEvent",{type:"touchStart",touchPoints:[{x,y}]});
    for(const v of [.25,.5,.75,1])
      await session.send("Input.dispatchTouchEvent",{type:"touchMove",touchPoints:[{x:x+dx*v,y:y+dy*v}]});
    await session.send("Input.dispatchTouchEvent",{type:"touchEnd",touchPoints:[]});
  } finally { await session.detach(); }
}
async function capture(page, name) {
  if (process.env.RIVALS_SWIPE_CAPTURE) await page.screenshot({path:`${process.env.RIVALS_SWIPE_CAPTURE}/${name}.png`,scale:"css",animations:"disabled"});
}
const swarm=page=>panel(page).locator(".world-event-row").filter({hasText:"Pachirisu swarm"});
const visitor=page=>panel(page).locator(".world-event-row").filter({hasText:"Trophy Garden"});
test("a short horizontal swipe reveals one Hide with space beside it; it does not follow the route",async({page})=>{
  await boot(page);
  await expect(swarm(page)).toBeVisible();
  await expect(visitor(page)).toBeVisible();
  await touchSwipe(page,swarm(page),-75);
  const wrapper=page.locator(".world-event-swipe[data-exposed]");
  await expect(wrapper).toHaveCount(1);
  await expect(wrapper.getByRole("button",{name:"Hide",exact:true})).toBeVisible();
  const rowBox = await wrapper.locator(".world-event-row").boundingBox();
  const hideBox = await wrapper.getByRole("button",{name:"Hide",exact:true}).boundingBox();
  expect(hideBox.x - rowBox.x - rowBox.width).toBeCloseTo(8, 0);
  expect(hideBox.width).toBeGreaterThanOrEqual(44);
  await expect(page.locator(".dashboard-heading h1")).toBeVisible();
  await capture(page,"World-Events-Hide");
  await wrapper.getByRole("button",{name:"Hide",exact:true}).tap();
  await expect(swarm(page)).toHaveCount(0);
  await expect(visitor(page)).toBeVisible();
  await capture(page,"World-Event-Undo");
  await panel(page).getByRole("button",{name:"Undo",exact:true}).tap();
  await expect(swarm(page)).toBeVisible();
  const routeName = (await swarm(page).locator("small").first().innerText()).split(" · ").at(-1);
  await swarm(page).tap();
  await expect(page.getByRole("heading",{name:routeName,exact:true})).toBeVisible();
  await expect(page.getByRole("region",{name:"Events at this location"})).toContainText("Pachirisu");
});
test("full swipe hides only that occurrence, remembers it after reload, and clears at rotation",async({page})=>{
  await boot(page);
  const hiddenVisitor=await visitor(page).innerText();
  await touchSwipe(page,visitor(page),-160);
  await expect(visitor(page)).toHaveCount(0);
  await expect(swarm(page)).toBeVisible();
  await page.reload();
  await expect(swarm(page)).toBeVisible();
  await expect(visitor(page)).toHaveCount(0);
  await page.clock.setFixedTime(new Date("2026-12-18T14:18:00-06:00"));
  await page.reload();
  const more=panel(page).getByRole("button",{name:/More events/});
  await expect(more).toBeVisible();
  await more.tap();
  await expect(visitor(page)).toBeVisible();
  await expect(visitor(page)).not.toHaveText(hiddenVisitor);
});
test("vertical swipe scrolls normally, and keyboard dismissal focuses Undo",async({page})=>{
  await page.setViewportSize({width:320,height:568});
  await boot(page);
  await touchSwipe(page,swarm(page),-9,-85);
  await expect(swarm(page)).toHaveCount(1);
  await expect(page.locator(".world-event-swipe[data-exposed]")).toHaveCount(0);
  await visitor(page).focus();
  await page.keyboard.press("Delete");
  await expect(visitor(page)).toHaveCount(0);
  await expect(panel(page).getByRole("button",{name:"Undo"})).toBeFocused();
  await expect(swarm(page)).toBeVisible();
  expect(await panel(page).evaluate(el=>el.scrollWidth<=el.clientWidth)).toBe(true);
  await page.keyboard.press("Enter");
  await expect(visitor(page)).toBeFocused();
});

test("the header keeps its left inset and is vertically centered when collapsed",async({page})=>{
  await boot(page);
  const card=panel(page), toggle=card.getByRole("button",{name:/^World Events/});
  const measure=()=>card.evaluate(el=>{
    const box=el.getBoundingClientRect(), title=el.querySelector(".world-events-title").getBoundingClientRect(),
      badge=el.querySelector(".world-event-status").getBoundingClientRect();
    return {left:title.left-box.left, centerY:title.y+title.height/2-(box.y+box.height/2), right:box.right-badge.right};
  });
  for (const width of [320,393]) {
    await page.setViewportSize({width,height:852});
    const expanded=await measure();
    await toggle.tap();
    await expect(toggle).toHaveAttribute("aria-expanded","false");
    const collapsed=await measure();
    expect(Math.abs(collapsed.left-expanded.left)).toBeLessThanOrEqual(1);
    expect(Math.abs(collapsed.right-expanded.right)).toBeLessThanOrEqual(1);
    expect(Math.abs(collapsed.centerY)).toBeLessThanOrEqual(1);
    if(width===393) await capture(page,"World-Events-Left-Aligned");
    else await toggle.tap();
  }
  await page.reload();
  await expect(toggle).toHaveAttribute("aria-expanded","false");
  await toggle.tap();
  await expect(visitor(page)).toBeVisible();
});

test("hiding the last row removes the entire card, preserves Undo and returns on rotation",async({page})=>{
  await boot(page);
  const hideAll=async()=>{
    for(let i=0;i<10 && await panel(page).count();i++){
      const row=panel(page).locator(".world-event-row").first();
      await expect(row).toBeVisible();
      await row.focus();
      await page.keyboard.press("Delete");
    }
    await expect(panel(page)).toHaveCount(0);
  };
  await hideAll();
  await expect(page.locator(".world-event-undo-toast").getByRole("button",{name:"Undo"})).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(panel(page)).toBeVisible();
  await hideAll();
  await capture(page,"World-Events-All-Hidden");
  await page.reload();
  await expect(panel(page)).toHaveCount(0);
  await expect(page.locator(".world-event-undo-toast")).toHaveCount(0);
  await capture(page,"Home-Without-World-Events");
  await page.clock.setFixedTime(new Date("2026-12-18T14:18:00-06:00"));
  await page.evaluate(() => document.dispatchEvent(new Event("visibilitychange")));
  await expect(panel(page)).toBeVisible();
  const more=panel(page).getByRole("button",{name:/More events/});
  if(await more.isVisible()) await more.tap();
  await expect(visitor(page)).toBeVisible();
});
