import { test, expect } from "@playwright/test";
import { setup } from "../server/test-support/hoenn-journey.js";
import { GUEST_KEY } from "../src/guest.js";

async function openPartner(page, donor, viewport = { width:393, height:852 }) {
  const { store } = setup(), save = JSON.parse(store.getItem(GUEST_KEY)), p = save.player;
  Object.assign(p, {name:"Trainer Demo", currentRegion:"kanto", regionsOpen:["johto"], regionChampions:[], badges:[], teamIds:["qa-4","qa-5"], daycare:{pairs:[{a:"qa-0",b:null,eggs:[]}]}});
  p.trainerBattles.rival.done = [];
  const sets = [
    donor === "Snorlax" ? ["Snorlax","M",["bellydrum"]] : ["Pelipper","M",["roost"]],
    ["Azumarill","F",["tackle"]],
    ["Snorlax","F",["tackle"]],
    ["Crobat","F",["bite"]],
  ];
  sets.forEach(([species,gender,moveIds],i)=>Object.assign(p.party[i],{species,gender,moveIds,learnedMoveIds:[],heldItem:null,level:45}));
  await page.setViewportSize(viewport);
  await page.emulateMedia({reducedMotion:"reduce",colorScheme:"dark"});
  await page.route("**/api/**",r=>r.abort());
  await page.addInitScript(({key,save})=>Object.assign(localStorage,{
    [key]:JSON.stringify(save),"rivals.palette":"rivals","rivals.mode":"guest","rivals.whats-changed.v1":"999.9.9",
    "rivals.tipsSeen.v1":JSON.stringify(["eggs","daycare","pokemon","research","quests","journal"]),
  }),{key:GUEST_KEY,save});
  await page.goto("/");
  await page.getByRole("navigation",{name:"Main navigation"}).getByRole("button",{name:/^Pokémon/}).click();
  await page.getByRole("button",{name:/^Eggs/}).click();
  await page.getByRole("button",{name:/^Day Care/}).click();
  await page.getByRole("button",{name:/Slot 2.*Add Pokémon/}).click();
}

test("breeding and equipped move filtering are independent, preview does not deposit", async ({page})=>{
  await openPartner(page,"Snorlax");
  const tabs=page.getByRole("group",{name:"Partner compatibility"});
  const az=page.getByRole("button",{name:/^Azumarill,/});
  const sn=page.getByRole("button",{name:/^Snorlax, female/});
  await expect(tabs.getByRole("button",{name:"All",exact:true})).toHaveAttribute("aria-pressed","true");
  await tabs.getByRole("button",{name:"Can breed",exact:true}).click();
  await expect(az).toBeDisabled();
  await expect(sn).toBeEnabled();
  await sn.click();
  const preview=page.getByRole("region",{name:"Partner preview"});
  await expect(preview).toContainText("Snorlax egg");
  await tabs.getByRole("button",{name:"Can share moves",exact:true}).click();
  await expect(sn).toBeDisabled();
  await expect(az).toBeEnabled();
  await az.click();
  await expect(preview).toContainText("Can train moves · No egg together");
  await expect(preview.getByRole("listitem")).toHaveText(["Snorlax → AzumarillBelly Drum"]);
  const data=()=>page.evaluate(key=>JSON.parse(localStorage.getItem(key)).player.daycare.pairs[0],GUEST_KEY);
  expect((await data()).b).toBeNull();
  if(process.env.RIVALS_DAYCARE_SHOTS) await page.screenshot({path:process.env.RIVALS_DAYCARE_SHOTS+"/Day Care partner finder.png",scale:"css",animations:"disabled"});
  await page.getByRole("button",{name:"Leave at Day Care"}).click();
  await expect(page.getByRole("button",{name:"Replace Azumarill in Slot 2"})).toBeVisible();
  expect((await data()).b).toBe("qa-1");
});

test("TM-only Roost does not make Crobat a match for Pelipper", async ({page})=>{
  await openPartner(page,"Pelipper",{width:320,height:568});
  await page.getByRole("button",{name:"Can share moves",exact:true}).click();
  const crobat=page.getByRole("button",{name:/^Crobat,/});
  await expect(crobat).toBeDisabled();
  await page.getByRole("button",{name:"All",exact:true}).click();
  await crobat.click();
  const preview=page.getByRole("region",{name:"Partner preview"});
  await expect(preview).toContainText("No egg moves to share");
  await expect(preview.getByRole("list",{name:"Moves this pair can pass"})).toHaveCount(0);
});
