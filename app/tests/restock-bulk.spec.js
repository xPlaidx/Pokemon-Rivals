import { expect, test } from "@playwright/test";
import {setup} from "../server/test-support/hoenn-journey.js";
import {trainerThreshold} from "../shared/trainer-progress.js";
import {MART} from "../shared/mart.js";
import {GUEST_KEY} from "../src/guest.js";

test("buy 500 more Ultra Balls while already owning 200", async ({page}) => {
  await page.setViewportSize({width:393,height:852});
  const {store}=setup(), data=JSON.parse(store.getItem(GUEST_KEY));
  Object.assign(data.player,{money:999999, ultra:190, currentRegion:"kanto", regionsOpen:[], regionChampions:[]});
  data.player.trainer.xp=trainerThreshold(10);
  data.player.oak.projects.ultra=1000;
  data.player.pokedex.caught=["Bulbasaur","Ivysaur","Venusaur","Charmander","Charmeleon","Charizard","Squirtle","Wartortle","Blastoise","Caterpie","Metapod","Butterfree","Weedle","Kakuna","Beedrill","Pidgey","Pidgeotto","Pidgeot","Rattata","Raticate"];
  await page.route("**/api/**", route=>route.abort());
  await page.emulateMedia({reducedMotion:"reduce",colorScheme:"dark"});
  await page.addInitScript(({key,data})=>{
    if (!localStorage.getItem(key)) localStorage.setItem(key,JSON.stringify(data));
    localStorage.setItem("rivals.colors", JSON.stringify({bg:"midnight"}));
    localStorage.setItem("rivals.palette", "frostlight");
    Object.assign(localStorage,{"rivals.mode":"guest","rivals.whats-changed.v1":"999.9.9","rivals.tipsSeen.v1":JSON.stringify(["items","journal","research"])});
    localStorage.setItem(`rivals.home-supplies.v1:${data.player.trainerId || data.player.name}`,JSON.stringify(["ultra"]));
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
  const qty=d.getByRole("textbox",{name:"Ultra Ball quantity"});
  await qty.fill("500");
  await d.getByRole("button",{name:"Save quantities & review"}).click();
  await expect(qty).toHaveValue("500");
  await expect(d).toContainText("200 owned · 700 after");
  const confirm=d.getByRole("button",{name:/Confirm restock/});
  await expect(confirm).toBeEnabled();
  if(process.env.RIVALS_RESTOCK_PREVIEW) await page.screenshot({path:process.env.RIVALS_RESTOCK_PREVIEW,animations:"disabled"});
  await confirm.click();
  await expect(d).toHaveCount(0);
  const save=await page.evaluate(key=>JSON.parse(localStorage.getItem(key)).player,GUEST_KEY);
  expect(save).toMatchObject({ultra:700,money:999999-500*MART.ultra.price});
});
