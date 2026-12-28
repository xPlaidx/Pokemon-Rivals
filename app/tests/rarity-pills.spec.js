import { test, expect } from "@playwright/test";
import { setup } from "../server/test-support/hoenn-journey.js";
import { addEgg } from "../shared/eggs.js";
import { catalog } from "../shared/game-data.js";
import { rodQuestFor } from "../shared/area-quests.js";

const tiers = {
  common: ["Common", "rgb(165, 237, 180)"],
  uncommon: ["Uncommon", "rgb(177, 220, 255)"],
  rare: ["Rare", "rgb(224, 195, 255)"],
  legendary: ["Legendary", "rgb(255, 224, 137)"],
};

async function open(page, customize) {
  const { store } = setup();
  const data = JSON.parse(store.getItem("rivals.guest.v1"));
  const p = data.player;
  Object.assign(p, { currentRegion: "kanto", regionsOpen: [], regionChampions: [], badges: [] });
  p.trainerBattles.rival.done = [];
  customize(p);
  await page.clock.setFixedTime(new Date("2026-12-08T15:00:00Z"));
  await page.emulateMedia({ colorScheme: "dark", reducedMotion: "reduce" });
  await page.addInitScript(data => {
    localStorage.setItem("rivals.mode", "guest");
    localStorage.setItem("rivals.guest.v1", JSON.stringify(data));
    localStorage.setItem("rivals.whats-changed.v1", "999.9.9");
    localStorage.setItem("rivals.eggsIntroSeen", "1");
    localStorage.setItem("rivals.tipsSeen.v1", JSON.stringify(["gym","trainers","research","quests","journal","pokemon","idle","oak-lab","safari"]));
    localStorage.setItem(`rivals.egg-notice.v1:guest:${data.player.trainerId || data.player.name}`, String(data.player.eggs?.receivedCount || 0));
  }, data);
  await page.goto("/");
  await expect(page.locator(".opening-animation")).toHaveCount(0);
}

test("Egg tier labels match the shared palette in the list and detail sheet", async ({ page }) => {
  await open(page, p => {
    p.eggs = { list:[], counter:0, breed:{}, hatched:[] };
    for (const tier of Object.keys(tiers)) addEgg(p, { species:"Pidgey", tier });
  });
  await page.locator("nav [data-tab=collection]").click();
  await page.getByRole("button",{name:/^Eggs waiting:/}).click();
  for (const [tier, [label, color]] of Object.entries(tiers)) {
    const pill = page.locator(`.egg-square[data-tier="${tier}"] .rarity-pill`);
    await expect(pill).toHaveText(label);
    await expect(pill).toHaveCSS("color", color);
  }
  if(process.env.RARITY_SHOTS) await page.locator(".egg-grid").screenshot({path:process.env.RARITY_SHOTS + "/Rarity-colors.png"});
  await page.setViewportSize({width:320,height:740});
  await page.emulateMedia({ colorScheme:"light", reducedMotion:"reduce" });
  expect(await page.locator(".egg-grid").evaluate(el => el.scrollWidth <= el.clientWidth)).toBe(true);
  await page.getByRole("button",{name:/^Rare egg,/}).click();
  const pill = page.getByRole("dialog",{name:"Rare egg",exact:true}).locator(".rarity-pill");
  await expect(pill).toHaveText("Rare");
  await expect(pill).toHaveCSS("color", tiers.rare[1]);
  if(process.env.RARITY_SHOTS) await page.screenshot({path:process.env.RARITY_SHOTS + "/Eggs-rarity-pills.png"});
});

test("Safari finds use the same pills with their existing area odds", async ({ page }) => {
  await open(page, p => {
    Object.assign(p, { regionsOpen:["johto"], currentRegion:"johto", tzOffset:0, badges:["zephyr","hive","plain","fog","storm"], tickets:9 });
    p.trainerBattles.rival.done = ["champion"];
    p.pokedex.seen = Object.keys(catalog.pokemon);
    p.areaQuests.claimed[rodQuestFor("super-rod", "johto").id] = true;
  });
  await page.locator("nav [data-tab=explore]").click();
  await page.locator(".expedition-region").filter({hasText:"Johto"}).click();
  await page.getByRole("searchbox",{name:"Find a location"}).fill("Safari Zone");
  await page.getByRole("button",{name:"Open Safari Zone",exact:true}).click();
  await page.getByRole("button",{name:/Start a run/}).click();
  const rarityPills = page.locator(".safari-finds .rarity-pill");
  await expect(rarityPills.first()).toBeVisible();
  expect(await rarityPills.count()).toBe(await page.locator(".safari-finds li").count());
  for (const pill of await rarityPills.all()) {
    const tier = await pill.getAttribute("data-rarity");
    const [label,color] = tiers[tier];
    await expect(pill).toHaveText(label);
    await expect(pill).toHaveCSS("color", color);
  }
  if(process.env.RARITY_SHOTS) await page.locator(".safari-finds").screenshot({path:process.env.RARITY_SHOTS + "/Safari-rarity-pills.png"});
});
