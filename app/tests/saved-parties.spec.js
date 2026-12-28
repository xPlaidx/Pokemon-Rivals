import {expect, test} from "@playwright/test";
import {setup} from "../server/test-support/hoenn-journey.js";
import {GUEST_KEY} from "../src/guest.js";

test("Saved Parties is below the full Party list and use restores exact order", async ({page}) => {
  await page.setViewportSize({width:393, height:852});
  await page.emulateMedia({reducedMotion:"reduce",colorScheme:"dark"});
  const {store} = setup(), data = JSON.parse(store.getItem(GUEST_KEY));
  const p = data.player;
  p.name = "Trainer Demo";
  Object.assign(p,{currentRegion:"kanto", regionChampions:[], regionsOpen:[], badges:[]});
  p.trainerBattles.rival.done=[];
  p.savedParties = [
    {id:"demo-active",name:"Story Team",ids:[...p.teamIds],revision:1},
    {id:"demo-catch",name:"Catching Team",ids:[p.teamIds[5],p.teamIds[2],p.teamIds[0]],revision:1},
    {id:"demo-removed",name:"Leveling Team",ids:[p.teamIds[0],"traded-id"],revision:1},
  ];
  await page.route("**/api/**", r=>r.abort());
  await page.addInitScript(({key,data})=>Object.assign(localStorage,{
    [key]: JSON.stringify(data), "rivals.mode":"guest", "rivals.whats-changed.v1":"999.9.9",
    "rivals.palette":"rivals", "rivals.tipsSeen.v1":JSON.stringify(["pokemon","research","journal","quests","friends"]),
  }),{key:GUEST_KEY,data});
  await page.goto("/");
  await page.getByRole("navigation",{name:"Main navigation"}).getByRole("button",{name:/^Pokémon/}).click();
  const opener = page.getByRole("button",{name:"Saved Parties",exact:true});
  await expect(opener).toBeVisible();
  expect(await opener.evaluate(el=>({preceding:el.previousElementSibling?.className, count:el.previousElementSibling?.children.length}))).toEqual({preceding:"pokemon-list",count:6});
  await opener.scrollIntoViewIfNeeded();
  if (process.env.RIVALS_SAVED_SHOTS) await page.screenshot({path:process.env.RIVALS_SAVED_SHOTS+"/Saved Parties location.png",scale:"css",animations:"disabled"});
  await opener.click();
  const sheet = page.getByRole("dialog",{name:"Saved Parties"});
  await expect(sheet.getByRole("button",{name:"Use Story Team"})).toBeDisabled();
  await expect(sheet.getByRole("button",{name:"Use Catching Team"})).toBeEnabled();
  await expect(sheet.getByRole("button",{name:"Use Leveling Team"})).toBeDisabled();
  await expect(sheet).toContainText("no longer in your Collection");
  if (process.env.RIVALS_SAVED_SHOTS) await page.screenshot({path:process.env.RIVALS_SAVED_SHOTS+"/Saved Parties sheet.png",scale:"css",animations:"disabled"});
  await sheet.getByRole("button",{name:"Use Catching Team"}).click();
  await expect(sheet).toHaveCount(0);
  await expect(page.locator(".pokemon-list .pokemon-name > strong").first()).toContainText("Zapdos");
  await expect(page.locator(".pokemon-list .pokemon-row")).toHaveCount(3);
  await opener.click();
  await sheet.getByRole("button",{name:"Save current party"}).click();
  const create = page.getByRole("dialog",{name:"Save current party"});
  await create.getByRole("textbox",{name:"Party name"}).fill("Short Team");
  await create.getByRole("button",{name:"Save party"}).click();
  await expect(sheet).toContainText("Short Team");
  await sheet.getByRole("button",{name:"Manage Short Team"}).click();
  await sheet.getByRole("button",{name:"Delete",exact:true}).click();
  const confirm=page.getByRole("dialog",{name:"Delete saved party?"});
  await confirm.getByRole("button",{name:"Cancel"}).click();
  await expect(sheet).toContainText("Short Team");
  await page.keyboard.press("Escape");
  await expect(sheet).toHaveCount(0);
  await expect(opener).toBeFocused();
});
