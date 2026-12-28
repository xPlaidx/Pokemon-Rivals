import { expect, test } from "@playwright/test";
import {setup} from "../server/test-support/hoenn-journey.js";
import {GUEST_KEY} from "../src/guest.js";

test("typed restock: normalize quantities and quantities, preserve stepper and require confirmation", async ({page}) => {
  await page.setViewportSize({width:320,height:650});
  const {store}=setup(), data=JSON.parse(store.getItem(GUEST_KEY));
  Object.assign(data.player,{money:2450, balls:1, items:{potion:1}, currentRegion:"kanto", regionsOpen:[], regionChampions:[]});
  await page.route("**/api/**", route=>route.abort());
  await page.emulateMedia({reducedMotion:"reduce",colorScheme:"dark"});
  await page.addInitScript(({key,data})=>{
    if (!localStorage.getItem(key)) localStorage.setItem(key,JSON.stringify(data));
    localStorage.setItem("rivals.colors", JSON.stringify({bg:"midnight"}));
    localStorage.setItem("rivals.palette", "frostlight");
    Object.assign(localStorage,{"rivals.mode":"guest","rivals.whats-changed.v1":"999.9.9","rivals.tipsSeen.v1":JSON.stringify(["items","journal","research"])});
    localStorage.setItem(`rivals.home-supplies.v1:${data.player.trainerId || data.player.name}`,JSON.stringify(["basic","potion"]));
  },{key:GUEST_KEY,data});
  await page.goto("/");
  await page.locator(".opening-animation").waitFor({state:"detached"});
  const itemsTab = page.getByRole("navigation",{name:"Main navigation"}).getByRole("button",{name:"Items",exact:true});
  for (let i=0;i<5;i++) {
    const dismiss=page.locator(".modal-backdrop").getByRole("button",{name:/^(Got it|Later)$/}).first();
    if (await dismiss.isVisible()) { await dismiss.click(); continue; }
    try { await itemsTab.click({trial:true, timeout:1400}); break; } catch {}
  }
  page.setDefaultTimeout(9000);
  await page.getByRole("navigation",{name:"Main navigation"}).getByRole("button",{name:"Items",exact:true}).click();
  await page.getByRole("button",{name:"Review",exact:true}).click();
  const d=page.locator(".bag-restock-modal");
  await expect(d).toBeVisible();
  const ballTarget = d.getByRole("textbox",{name:"Poké Ball quantity",exact:true});
  const potionTarget = d.getByRole("textbox",{name:"Potion quantity",exact:true});
  await ballTarget.fill("1000");
  await expect(ballTarget).toHaveValue("999");
  await ballTarget.fill("15");
  await potionTarget.fill("6");
  await expect(ballTarget).toHaveValue("15");
  await d.getByRole("button",{name:"Save quantities & review"}).click();
  const confirm=d.getByRole("button",{name:/Confirm restock/});
  await expect(confirm).toBeDisabled();
  await expect(d.getByRole("status").last()).toContainText("Nothing has been purchased");
  const qty = d.getByRole("textbox",{name:"Poké Ball quantity",exact:true});
  await qty.fill("8");
  await qty.press("Enter");
  await d.getByRole("button",{name:"Increase Poké Ball",exact:true}).click();
  await expect(qty).toHaveValue("9");
  await d.getByRole("button",{name:"Decrease Poké Ball",exact:true}).click();
  await expect(qty).toHaveValue("8");
  await d.getByRole("button",{name:"Skip",exact:true}).last().click();
  await expect(confirm).toBeEnabled();
  await expect(confirm).toContainText("1,600");
  expect(await d.evaluate(el => el.scrollWidth <= el.clientWidth)).toBe(true);
  await confirm.click();
  await expect(d).toHaveCount(0);
  const save=await page.evaluate(key=>JSON.parse(localStorage.getItem(key)).player,GUEST_KEY);
  expect(save).toMatchObject({balls:9,money:850,items:{potion:1}});
  await page.getByRole("button",{name:"Review",exact:true}).click();
  await expect(d.getByRole("textbox",{name:"Poké Ball quantity",exact:true})).toHaveValue("15");
});
