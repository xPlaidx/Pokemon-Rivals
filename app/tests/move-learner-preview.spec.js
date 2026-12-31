import { test, expect } from "@playwright/test";
import { setup } from "../server/test-support/hoenn-journey.js";
import { GUEST_KEY } from "../src/guest.js";
import { catalog } from "../shared/game-data.js";
import { MART } from "../shared/mart.js";

test.setTimeout(35_000);

async function enterMoves(page, enabled, customize = () => {}) {
  const { store } = setup();
  const data = JSON.parse(store.getItem(GUEST_KEY));
  Object.assign(data.player, { currentRegion: "kanto", regionsOpen: [], regionChampions: [] });
  data.player.trainerBattles.rival.done = [];
  Object.assign(data.player.items, { tm30: 3, hm04: 1 });
  customize(data.player);
  await page.clock.setFixedTime(new Date("2026-12-10T15:00:00Z"));
  await page.emulateMedia({colorScheme:"dark"});
  await page.route("**/api/**", (route) => route.abort());
  await page.addInitScript(({ data, enabled, key }) => {
    if (!localStorage.getItem(key)) {
      localStorage.setItem("rivals.mode", "guest");
      localStorage.setItem(key, JSON.stringify(data));
      localStorage.setItem("rivals.menuPreview.v1", enabled ? "1" : "0");
      localStorage.setItem("rivals.whats-changed.v1", "999.9.9");
      localStorage.setItem("rivals.appearance","dark");
      localStorage.setItem("rivals.tipsSeen.v1", JSON.stringify(["idle","gym","trainers","research","quests","journal","pokemon","oak-lab","friends","items"]));
    }
    const viewport = new EventTarget();
    viewport.fixedHeight = null;
    viewport.offsetTop = 0;
    viewport.scale = 1;
    Object.defineProperty(viewport, "height", { get: () => viewport.fixedHeight ?? innerHeight });
    Object.defineProperty(window, "visualViewport", { value: viewport, configurable: true });
  }, { data, enabled, key: GUEST_KEY });
  await page.addLocatorHandler(page.locator(".world-event-announcement[open]"), async dialog => dialog.getByRole("button", {name:"Got it"}).click());
  await page.goto("/");
  await expect(page.locator(".opening-animation")).toHaveCount(0);
  await page.locator(".home-party-sprites button").first().click();
  const detailBack = await page.locator(".pokemon-detail-page .detail-heading .back-arrow").boundingBox();
  if (data.player.items.tm30 > 0) {
    const learnset = page.locator("details.species-learnset").filter({ hasText: "Unlocked TM Learnset" });
    await learnset.locator("summary").click();
    await expect(learnset.getByRole("button", { name: /Shadow Ball.*TM30/ })).toBeVisible();
    await learnset.locator("summary").click();
  }
  await page.getByRole("button", { name: "Moves", exact: true }).click();
  return detailBack;
}

async function save(page) {
  return page.evaluate((key) => JSON.parse(localStorage.getItem(key)).player, GUEST_KEY);
}

test("move preview follows source filters, fits keyboard and confirms one TM replacement", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 });
  await enterMoves(page, true);
  const learner = page.getByRole("dialog", { name: "Learn a move" });
  await expect(learner).toBeVisible();
  await learner.getByRole("button", { name: "Learned", exact: true }).click();
  await expect(learner.locator(".learner-entry").first()).toBeVisible();
  await expect(learner.locator(".learner-entry").getByText("Learned", { exact: true })).toHaveCount(0);
  await learner.getByRole("button", { name: "HMs", exact: true }).click();
  const strength = learner.getByRole("button", { name: /Strength/ });
  await expect(strength).toBeVisible();
  await expect(learner.getByText("HM04 · Reusable")).toHaveCount(0);
  await strength.click();
  await expect(learner.locator(".learner-description > :first-child")).toHaveText("HM04 · Reusable");
  await strength.click();
  await learner.getByRole("button", { name: "TMs", exact: true }).click();
  const field = learner.getByRole("searchbox", { name: "Search moves" });
  await field.fill("TM30");
  const move = learner.getByRole("button", { name: /Shadow Ball/ });
  await expect(move).toBeVisible();
  await expect(learner.locator(".learner-machine-pill")).toHaveCount(0);
  await expect(learner.getByText("TM30 ×3", { exact: true })).toHaveCount(0);
  await expect(move).toHaveCSS("border-radius", "16px");
  await page.evaluate(() => {
    window.visualViewport.fixedHeight = 283;
    window.visualViewport.dispatchEvent(new Event("resize"));
  });
  const frame = await learner.boundingBox();
  const search = await field.boundingBox();
  const result = await move.boundingBox();
  expect(frame.height).toBeLessThanOrEqual(283);
  expect(search.y + search.height).toBeLessThan(283);
  expect(result.y + result.height).toBeLessThan(283);
  await move.click();
  await page.evaluate(() => {
    window.visualViewport.fixedHeight = null;
    window.visualViewport.dispatchEvent(new Event("resize"));
  });
  await expect(learner.locator(".learner-description > :first-child")).toHaveText("TM30 · Reusable");
  await learner.getByRole("button", { name: "Choose replacement" }).click();
  const replace = page.getByRole("dialog", { name: "Replace a move" });
  await expect(replace.getByText("Unlocked for compatible Pokémon.")).toBeVisible();
  const confirm = replace.getByRole("button", { name: "Replace move", exact: true });
  await expect(confirm).toBeDisabled();
  await replace.getByRole("button", { name: /Thunderbolt/ }).click();
  await expect(replace.getByText("Thunderbolt → Shadow Ball")).toBeVisible();
  expect((await save(page)).items.tm30).toBe(1);
  await confirm.click();
  await expect(replace).toHaveCount(0);
  await expect(page.getByText("Equipped Shadow Ball!", { exact: true })).toBeVisible();
  await expect.poll(async () => (await save(page)).party[0].moveIds).toEqual(["psychic", "shadowball", "icebeam", "flamethrower"]);
  expect((await save(page)).items.tm30 ?? 0).toBe(1);
});

test("All groups matching moves and uses the shared page and action styles", async ({ page }) => {
  await enterMoves(page, true);
  const learner = page.getByRole("dialog", { name: "Learn a move" });
  const header = learner.locator(".subpage-heading");
  await expect(header.getByRole("heading", { level: 1 })).toHaveText("Learn a move");
  await expect(header.getByRole("button", { name: "Back to Pokémon details" })).toHaveClass(/back-arrow/);
  await expect(learner.locator(".learner-group-title")).toHaveText(["Learned", "Tutor", "TMs", "HMs"]);
  await expect(learner.getByRole("region", { name: "TMs", exact: true }).getByRole("button", { name: /Shadow Ball/ })).toBeVisible();
  await expect(learner.getByRole("region", { name: "HMs", exact: true }).getByRole("button", { name: /Strength/ })).toBeVisible();
  await expect(learner.locator(".learner-footer")).toHaveCount(0);

  const search = learner.getByRole("searchbox", { name: "Search moves" });
  await search.fill("tm30");
  await expect(learner.locator(".learner-group-title")).toHaveText(["TMs"]);
  await learner.getByRole("button", { name: /Shadow Ball/ }).click();
  await expect(learner.locator("footer .panel").getByRole("button", { name: "Choose replacement" })).toBeEnabled();
  await learner.getByRole("button", { name: "Choose replacement" }).click();
  const replacement = page.getByRole("dialog", { name: "Replace a move" });
  await expect(replacement.locator("footer .panel").getByRole("button", { name: "Replace move" })).toBeDisabled();
  await replacement.getByRole("button", { name: "Back to available moves" }).click();
  await expect(search).toHaveValue("tm30");
  await search.fill("");
  await learner.getByRole("button", { name: "TMs", exact: true }).click();
  await expect(learner.locator(".learner-group-title")).toHaveCount(0);
  await search.fill("no-such-move");
  await expect(learner.getByText("No moves match these filters.")).toBeVisible();
  await expect(learner.locator(".learner-group-title")).toHaveCount(0);
});

test("move pages share the back arrow and swipe back one screen at a time", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 });
  const detailBack = await enterMoves(page, true);
  const browse = page.getByRole("dialog", { name: "Learn a move" });
  const arrow = await browse.getByRole("button", { name: "Back to Pokémon details" }).boundingBox();
  expect(Math.abs(arrow.x - detailBack.x)).toBeLessThanOrEqual(1);
  expect(Math.abs(arrow.y - detailBack.y)).toBeLessThanOrEqual(1);
  const knownButton = browse.getByRole("button", { name: /^Known moves/ });
  const [label, count] = await knownButton.locator(":scope > span").evaluateAll((els) => els.map((el) => {
    const rect = el.getBoundingClientRect();
    return rect.y + rect.height / 2;
  }));
  expect(Math.abs(label - count)).toBeLessThanOrEqual(1);
  await expect(knownButton).toHaveCSS("white-space", "nowrap");

  const cdp = await page.context().newCDPSession(page);
  async function swipe(x, y, dx, dy = 0) {
    await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x, y }] });
    for (let i = 1; i <= 8; i++) {
      await cdp.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [{ x: x + dx * i / 8, y: y + dy * i / 8 }] });
    }
    await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
  }

  await swipe(160, 390, 4, -140);
  await expect(browse).toBeVisible();
  const scroller = browse.locator(".learner-scroll");
  await expect.poll(() => scroller.evaluate((el) => el.scrollTop)).toBeGreaterThan(40);
  const scrollBeforeKnown = await scroller.evaluate((el) => el.scrollTop);
  await knownButton.click();
  await expect(page.getByRole("dialog", { name: "Known moves" })).toBeVisible();
  await swipe(45, 210, 210);
  await expect(browse).toBeVisible();
  await expect.poll(() => scroller.evaluate((el) => el.scrollTop)).toBeGreaterThanOrEqual(scrollBeforeKnown - 3);

  const search = browse.getByRole("searchbox", { name: "Search moves" });
  await search.fill("tm30");
  await browse.getByRole("button", { name: /Shadow Ball/ }).click();
  await browse.getByRole("button", { name: "Choose replacement" }).click();
  const replacement = page.getByRole("dialog", { name: "Replace a move" });
  await expect(replacement).toBeVisible();
  await swipe(45, 260, 190);
  await expect(browse).toBeVisible();
  await expect(search).toHaveValue("tm30");
  await expect(browse.getByText("TM30 · Reusable")).toBeVisible();
  await swipe(10, 292, 230);
  await expect(browse).toHaveCount(0);
  await expect(page.locator(".pokemon-detail-page")).toBeVisible();
  expect((await save(page)).items.tm30).toBe(1);
  await cdp.detach();
});

for (const viewport of [{ width: 393, height: 852 }, { width: 852, height: 393 }]) {
  test(`learner swipe keeps the live Pokémon details in place at ${viewport.width}px`, async ({ page }) => {
    await page.setViewportSize(viewport);
    await enterMoves(page, true);
    const browse = page.getByRole("dialog", { name: "Learn a move" });
    const details = page.locator(".pokemon-detail-page");
    const moves = details.getByRole("button", { name: "Moves", exact: true });
    await page.evaluate(() => {
      window.learnerSwipeTransitions = 0;
      const original = document.startViewTransition?.bind(document);
      if (original) document.startViewTransition = (...args) => {
        window.learnerSwipeTransitions++;
        return original(...args);
      };
    });
    const before = await moves.boundingBox();
    const cdp = await page.context().newCDPSession(page);
    const x = 16, y = Math.round(viewport.height * 0.6);
    const start = () => cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x, y }] });
    const end = () => cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
    const drag = async (dx) => {
      for (let i = 1; i <= 8; i++) {
        await cdp.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [{ x: x + dx * i / 8, y }] });
      }
    };

    // A partially revealed Details page must not accept touches or move.
    await start();
    await drag(58);
    await expect.poll(async () => (await browse.boundingBox()).x).toBeGreaterThan(25);
    const blocked = await page.evaluate(({ x, y }) =>
      document.elementFromPoint(x, y)?.classList.contains("learner-swipe-shield"), { x: 16, y });
    expect(await moves.boundingBox()).toEqual(before);
    // Explicit touch cancellation must return to exactly the starting screen.
    await cdp.send("Input.dispatchTouchEvent", { type: "touchCancel", touchPoints: [] });
    await expect.poll(async () => (await browse.boundingBox()).x).toBe(0);

    await start();
    await drag(Math.round(viewport.width * 0.55));
    await end();
    await expect(browse).toHaveCount(0);
    await expect(details).toBeVisible();
    expect(await page.evaluate(() => window.learnerSwipeTransitions)).toBe(0);
    expect(blocked).toBe(true);
    const after = await moves.boundingBox();
    expect(Math.abs(after.y - before.y)).toBeLessThanOrEqual(1);
    await expect(page.locator(".swipe-peek")).toHaveCount(0);
    await cdp.detach();
  });
}

test("the Move Learner arrow also aligns with the centered landscape detail page", async ({ page }) => {
  await page.setViewportSize({ width: 852, height: 393 });
  const detailBack = await enterMoves(page, true);
  const browse = page.getByRole("dialog", { name: "Learn a move" });
  const arrow = await browse.getByRole("button", { name: "Back to Pokémon details" }).boundingBox();
  expect(Math.abs(arrow.x - detailBack.x)).toBeLessThanOrEqual(1);
  expect(Math.abs(arrow.y - detailBack.y)).toBeLessThanOrEqual(1);
});

function withUnlockedTMs(player, money) {
  player.oak = { projects: { supplies: 600, tm1: 1500, tm2: 2400, tm3: 4000 } };
  player.pokedex = { caught: Object.keys(catalog.pokemon), seen: [] };
  player.items = { tm30: 0, hm04: 1 };
  player.money = money;
}

test("buy an unowned compatible TM in its exact listing and return to the same move", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 });
  await enterMoves(page, true, (player) => withUnlockedTMs(player, 100_000));
  const before = await save(page);
  const browse = page.getByRole("dialog", { name: "Learn a move" });
  const tms = browse.getByRole("button", { name: "TMs", exact: true });
  await tms.click();
  const search = browse.getByRole("searchbox", { name: "Search moves" });
  await search.fill("tm30");
  await browse.getByRole("button", { name: /Shadow Ball/ }).click();
  await expect(browse.locator(".learner-machine-pill")).toHaveText("TM30 · Not unlocked");
  await expect(browse.getByRole("button", { name: "Choose replacement" })).toHaveCount(0);
  const shop = page.getByRole("dialog", { name: "Pokémart", exact: true });
  const link = browse.getByRole("button", { name: "View in Pokémart" });
  await link.click();
  await expect(shop.locator(".mart-card[data-item-id]")).toHaveCount(1);
  await expect(shop.locator('.mart-card[data-item-id="tm30"]')).toBeVisible();
  await expect(shop.getByRole("button", { name: /Unlock TM30 Shadow Ball now/ })).toBeEnabled();
  await shop.getByRole("button", { name: "Back to available moves" }).click();
  await expect(search).toHaveValue("tm30");
  await expect(browse.getByRole("status")).toContainText("All sources");
  expect((await save(page)).money).toBe(before.money);
  expect((await save(page)).items.tm30 || 0).toBe(0);

  await link.click();
  await shop.getByRole("button", { name: /Unlock TM30 Shadow Ball now/ }).click();
  await expect(browse.locator(".learner-machine-pill")).toHaveText("TM30 · Reusable");
  await expect(search).toHaveValue("tm30");
  const bought = await save(page);
  expect(bought.money).toBe(before.money - MART.tm30.price);
  expect(bought.items.tm30).toBe(1);
  expect(bought.party[0].moveIds).toEqual(before.party[0].moveIds);
  await browse.getByRole("button", { name: "Choose replacement" }).click();
  const replace = page.getByRole("dialog", { name: "Replace a move" });
  await replace.getByRole("button", { name: /Thunderbolt/ }).click();
  await replace.getByRole("button", { name: "Replace move", exact: true }).click();
  await expect.poll(async () => (await save(page)).party[0].moveIds).toContain("shadowball");
  expect((await save(page)).items.tm30 || 0).toBe(1);
});

test("an unaffordable unlocked TM still opens its listing, but cannot be bought", async ({ page }) => {
  await enterMoves(page, true, (player) => withUnlockedTMs(player, 1));
  const browse = page.getByRole("dialog", { name: "Learn a move" });
  await browse.getByRole("searchbox", { name: "Search moves" }).fill("tm30");
  await browse.getByRole("button", { name: /Shadow Ball/ }).click();
  await browse.getByRole("button", { name: "View in Pokémart" }).click();
  await expect(page.getByRole("button", { name: /Unlock TM30 Shadow Ball now/ })).toBeDisabled();
  await expect(page.getByText(/more to buy this TM/)).toBeVisible();
  expect((await save(page)).money).toBe(1);
});

test("classic Moves dialog remains available with the preview off", async ({ page }) => {
  await enterMoves(page, false);
  const classic = page.getByRole("dialog", { name: "Moves", exact: true });
  await expect(classic.getByRole("button", { name: /Choose a move to learn/ })).toBeVisible();
  await expect(page.locator(".move-learner-page")).toHaveCount(0);
});

test("global search crosses browsing sources, includes tutor and daycare, restores selected filter", async ({page}) => {
  await page.setViewportSize({width:393,height:852});
  await enterMoves(page,true,p => {
    p.party[0].learnedMoveIds = ["tackle"];
    p.party[0].daycareMoveIds = ["tackle"];
  });
  const learner=page.getByRole("dialog",{name:"Learn a move"});
  const filter=learner.getByRole("button",{name:"HMs",exact:true});
  await filter.click();
  const search=learner.getByRole("searchbox",{name:"Search moves"});
  await search.fill("Aqua Tail");
  await expect(learner.getByRole("region",{name:"Tutor",exact:true}).getByRole("button",{name:/Aqua Tail/})).toBeVisible();
  await expect(learner.getByRole("status")).toContainText("All sources");
  await search.fill("tackle");
  const egg=learner.getByRole("region",{name:"Tutor",exact:true}).getByRole("button",{name:/Tackle/});
  await egg.click();
  await expect(learner.getByText("Day Care egg move",{exact:true})).toBeVisible();
  await search.fill("tm30");
  await expect(learner.getByRole("region",{name:"TMs",exact:true}).getByRole("button",{name:/Shadow Ball/})).toBeVisible();
  await search.fill("hm04");
  await expect(learner.getByRole("region",{name:"HMs",exact:true}).getByRole("button",{name:/Strength/})).toBeVisible();
  await search.fill("no-such-move");
  await expect(learner.getByText("No moves match these filters.")).toBeVisible();
  await learner.getByRole("button",{name:"Clear",exact:true}).click();
  await expect(filter).toHaveAttribute("aria-pressed","true");
  await expect(learner.getByRole("button",{name:/Strength/})).toBeVisible();
  await search.fill("Aqua Tail");
  await page.evaluate(()=>document.activeElement?.blur());
  if(process.env.RIVALS_LEARNER_PREVIEW) await page.screenshot({path:process.env.RIVALS_LEARNER_PREVIEW,scale:"css"});
});

for (const {width,height,keyboardHeight,top,safe} of [
  {width:393,height:852,keyboardHeight:510,top:0,safe:59},
  {width:393,height:852,keyboardHeight:470,top:64,safe:59},
  {width:852,height:393,keyboardHeight:245,top:32,safe:0},
]) test(`search header stays inside keyboard viewport ${width}x${height}, offset ${top}`, async ({page})=>{
  await page.setViewportSize({width,height});
  await enterMoves(page,true);
  const learner=page.getByRole("dialog",{name:"Learn a move"});
  const search=learner.getByRole("searchbox",{name:"Search moves"});
  await search.fill("Aqua Tail");
  await page.evaluate(({keyboardHeight,top,safe})=>{
    const root=document.documentElement;
    root.style.setProperty("--safe-top",safe+"px");
    root.dataset.rivalsNativeKeyboard="up";
    root.dataset.rivalsNativeKeyboardHeight=String(keyboardHeight);
    window.visualViewport.fixedHeight=keyboardHeight;
    window.visualViewport.offsetTop=top;
    window.dispatchEvent(new Event("rivals:native-keyboard"));
    window.visualViewport.dispatchEvent(new Event("resize"));
    window.visualViewport.dispatchEvent(new Event("scroll"));
  },{keyboardHeight,top,safe});
  await expect(learner).toHaveAttribute("data-learner-keyboard","up");
  const header=await learner.locator(".learner-top").boundingBox();
  const field=await search.boundingBox();
  const back=await learner.getByRole("button",{name:"Back to Pokémon details"}).boundingBox();
  expect(header.y).toBeGreaterThanOrEqual(Math.max(top,safe)-1);
  expect(back.y).toBeGreaterThanOrEqual(top);
  expect(field.y+field.height).toBeLessThanOrEqual(top+keyboardHeight);
  await expect(learner.getByRole("button",{name:/Aqua Tail/})).toBeVisible();
  if(process.env.RIVALS_LEARNER_KEYBOARD && width===393 && top===0) await page.screenshot({path:process.env.RIVALS_LEARNER_KEYBOARD,scale:"css",clip:{x:0,y:0,width,height:keyboardHeight}});
  await page.evaluate(()=>{
    document.activeElement?.blur();
    const root=document.documentElement;
    root.dataset.rivalsNativeKeyboard="down";
    window.visualViewport.fixedHeight=null;
    window.visualViewport.offsetTop=0;
    window.dispatchEvent(new Event("rivals:native-keyboard"));
    window.visualViewport.dispatchEvent(new Event("resize"));
  });
  await expect(learner).toHaveAttribute("data-learner-keyboard","down");
  await expect(search).toHaveValue("Aqua Tail");
  await learner.getByRole("button",{name:"Back to Pokémon details"}).click();
  await expect(learner).toHaveCount(0);
});
