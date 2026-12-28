import { test, expect } from "@playwright/test";
import { setup } from "../server/test-support/hoenn-journey.js";
import { GUEST_KEY } from "../src/guest.js";
import { addLegacyEvent, recordLegacyClear, recordLegacyPokemon } from "../shared/trainer-legacy.js";

test("Adventure Log uses recorded Pokémon and badge sprites, with no guessed historical forms", async ({page})=>{
  await page.setViewportSize({width:393,height:852});
  await page.emulateMedia({colorScheme:"dark",reducedMotion:"reduce"});
  const {store}=setup(), data=JSON.parse(store.getItem(GUEST_KEY)), p=data.player;
  p.name="Avery"; p.trainer.xp=22840; p.regionsOpen=["johto","hoenn","sinnoh"];
  const when=Date.UTC(2026,11,15,18);
  p.timeline=[
    {kind:"shiny",species:"Rotom",at:when-60_000},
    {kind:"dex",species:"Pikachu",number:25,at:when-120_000},
    {kind:"trade",gave:"Abra",got:"Machoke",evolved:"Machamp",with:"SyntheticFriend",at:when-180_000},
    {kind:"level",level:103,at:when+240_000},
  ];
  recordLegacyClear(p,"johto",p.party,when);
  recordLegacyPokemon(p,"catch",{id:"synthetic-shellos",species:"Shellos",form:1,gender:"F",shiny:true},{region:"sinnoh",label:"sinnoh-route-213"},when+60_000);
  recordLegacyPokemon(p,"hatch",{id:"synthetic-togepi",species:"Togepi",shiny:false},{region:"johto"},when+120_000);
  addLegacyEvent(p,"badge",{label:"Rising Badge",region:"johto"},when+180_000);
  await page.route("**/api/**",r=>r.abort());
  await page.addInitScript(({data,key})=>{
    localStorage.setItem(key,JSON.stringify(data));localStorage.setItem("rivals.mode","guest");
    localStorage.setItem("rivals.whats-changed.v1","999.0.0");localStorage.setItem("rivals.palette","frostlight");
    localStorage.setItem("rivals.colors",JSON.stringify({bg:"midnight"}));localStorage.setItem("rivals.avatar","leaf");
  },{data,key:GUEST_KEY});
  await page.goto("/");
  await page.getByRole("button",{name:/Trainer ID\. Press/}).click();
  await page.getByRole("button",{name:"Adventure Log",exact:true}).click();
  const row=text=>page.locator(".legacy-event").filter({hasText:text});
  await expect(row("Caught a shiny Shellos").getByRole("img",{name:/Shiny Shellos.*East Sea/i})).toBeVisible();
  await expect(row("Hatched Togepi").getByRole("img",{name:"Togepi"})).toBeVisible();
  await expect(row("Reached Trainer Lv. 103").locator(".trainer-portrait image")).toHaveAttribute("href",/leaf-portrait\.png$/);
  await expect(row("Registered Pikachu").getByRole("img",{name:"Pikachu"})).toBeVisible();
  await expect(row("Traded Abra for Machoke").getByRole("img",{name:"Machamp"})).toBeVisible();
  await expect(page.getByText("SyntheticFriend")).toHaveCount(0);
  await expect(row("Rising Badge").locator("img.badge-icon")).toBeVisible();
  await expect(row("Caught a shiny Rotom").getByRole("img",{name:"Rotom species sprite; form not recorded"})).toBeVisible();
  await expect(row("Caught a shiny Rotom").getByText("Form not recorded",{exact:true})).toBeVisible();
  await expect(row("Became Johto Champion").first().locator(".legacy-glyph svg")).toBeVisible();
  await expect.poll(()=>page.locator(".legacy-events img").evaluateAll(images=>images.every(x=>x.complete&&x.naturalWidth>0))).toBe(true);
  if (process.env.RIVALS_CAPTURE_ADVENTURE) await page.screenshot({path:process.env.RIVALS_CAPTURE_ADVENTURE,animations:"disabled"});
});
