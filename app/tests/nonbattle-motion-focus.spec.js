import { expect, test } from "@playwright/test";
import { setup } from "../server/test-support/hoenn-journey.js";
import { GUEST_KEY } from "../src/guest.js";

const nav = page => page.getByRole("navigation", { name: "Main navigation" });
async function open(page, size = { width: 393, height: 852 }) {
  const { store } = setup();
  const save = JSON.parse(store.getItem(GUEST_KEY));
  const [a,b] = save.player.party;
  Object.assign(save.player, {
    currentRegion: "kanto", regionsOpen: [], regionChampions: [],
    daycare: { pairs: [{ a: a.id, b: b.id, eggs: [], last: Date.now() }] },
    items: { ...save.player.items, leftovers: 1, destinyknot: 1 },
  });
  save.player.trainerBattles.rival.done = [];
  await page.setViewportSize(size);
  await page.addInitScript(({ key, save }) => {
    Object.assign(localStorage, {
      [key]: JSON.stringify(save), "rivals.mode": "guest",
      "rivals.update-channel.v1": "beta", "rivals.beta-access.v1": "fixture",
      "rivals.whats-changed.v1": "999.9.9", "rivals.menuPreview.v1": "1",
      "rivals.tipsSeen.v1": JSON.stringify(["eggs","daycare","pokemon","research","journal","friends","goals"]),
    });
    const fake = new EventTarget();
    fake.top = 0; fake.fixed = null; fake.scale = 1;
    Object.defineProperty(fake, "height", {get: () => fake.fixed ?? innerHeight});
    Object.defineProperty(fake, "offsetTop", {get: () => fake.top});
    Object.defineProperty(window, "visualViewport", {value: fake, configurable:true});
    window.setKeyboard = (height, top = 0) => { fake.fixed = height; fake.top = top; fake.dispatchEvent(new Event("resize")); };
    window.pickerArrivals = [];
    const animate = Element.prototype.animate;
    Element.prototype.animate = function (frames, ...rest) {
      if (this.matches(".held-item-sheet")) window.pickerArrivals.push(frames[0]);
      return animate.call(this, frames, ...rest);
    };
  }, { key: GUEST_KEY, save });
  await page.route("**/api/**", r => r.abort());
  await page.route("**/app-update/**", r => r.abort());
  await page.goto("/");
  await expect(page.locator(".opening-animation")).toHaveCount(0);
  await expect(nav(page)).toBeVisible();
}

test("Day Care anchors to a tap, keeps search above a panned keyboard, and restores the tap target", async ({ page }) => {
  await open(page, {width: 320, height: 620});
  await nav(page).getByRole("button",{name:/^Pokémon/}).click();
  await page.getByRole("button",{name:/^Eggs/}).click();
  await page.getByRole("button",{name:/^Day Care/}).click();
  const trigger = page.getByRole("button",{name:/Change held item/}).first();
  // Simulate iOS, on which a tap may not focus the opener before the click.
  await trigger.dispatchEvent("click", {bubbles:true});
  const picker = page.getByRole("dialog",{name:/held item/i});
  await expect(picker.getByRole("button",{name:"Close top"})).toBeFocused();
  expect(await page.evaluate(() => window.pickerArrivals[0]?.translate)).toMatch(/px/);
  const search = picker.getByRole("searchbox");
  await search.fill("destiny");
  await page.evaluate(() => window.setKeyboard(335, 24));
  await expect(page.locator("html")).toHaveAttribute("data-keyboard","up");
  await expect(picker.getByRole("button",{name:/Destiny Knot/})).toBeVisible();
  const box = await search.boundingBox();
  expect(box.y).toBeGreaterThanOrEqual(24);
  expect(box.y + box.height).toBeLessThanOrEqual(359);
  // During the blur → keyboard dismissal gap, a result tap must not reflow
  // the sheet underneath the finger.
  await search.blur();
  await expect(page.locator("html")).toHaveAttribute("data-keyboard","up");
  await page.evaluate(() => window.setKeyboard(null));
  await expect(page.locator("html")).not.toHaveAttribute("data-keyboard");
  expect(await page.evaluate(() => window.pickerArrivals.length)).toBe(1);
  await picker.getByRole("button",{name:"Close top"}).click();
  await expect(picker).toHaveCount(0);
  await expect(trigger).toBeFocused();

  const slot = page.locator('[data-daycare-slot-target="0-a"]');
  await slot.click();
  await expect(page.getByRole("heading",{name:"Replace Pokémon"})).toBeVisible();
  await page.getByRole("button",{name:"Back to Day Care"}).click();
  await expect(slot).toBeFocused();
});

test("an interrupted tab scrub returns the highlight to the active tab without navigating", async ({ page }) => {
  await open(page);
  const tabs = nav(page);
  const active = tabs.locator('[aria-current="page"]');
  const name = await active.getAttribute("data-tab");
  const box = await active.boundingBox();
  const cdp = await page.context().newCDPSession(page);
  const x = box.x + box.width / 2, y = box.y + box.height / 2;
  try {
    await cdp.send("Input.dispatchTouchEvent", { type:"touchStart", touchPoints:[{x,y}] });
    await cdp.send("Input.dispatchTouchEvent", { type:"touchMove", touchPoints:[{x:x + 19,y}] });
    await cdp.send("Input.dispatchTouchEvent", { type:"touchMove", touchPoints:[{x:x + 29,y}] });
    await cdp.send("Input.dispatchTouchEvent", { type:"touchCancel", touchPoints:[] });
  } finally { await cdp.detach(); }
  await expect(active).toHaveAttribute("data-tab",name);
  await expect.poll(() => tabs.locator(".tab-lens").evaluate(lens => {
    const current = lens.parentElement.querySelector('[aria-current="page"]');
    return Math.abs(lens.getBoundingClientRect().left - current.getBoundingClientRect().left);
  })).toBeLessThan(1);
});
