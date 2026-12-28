import { expect, test } from "@playwright/test";
import { setup } from "../server/test-support/hoenn-journey.js";
import { GUEST_KEY } from "../src/guest.js";
import { encodeBuildCode } from "../src/build-codes.js";

const button = (scope, name) => scope.getByRole("button", { name, exact: true });
const codeField = scope => scope.getByRole("textbox", { name: "Build code" });

async function openBuilds(page, details = false) {
  const save = JSON.parse(setup().store.getItem(GUEST_KEY));
  Object.assign(save.player, { currentRegion: "kanto", regionsOpen: [], regionChampions: [], badges: [] });
  save.player.trainerBattles.rival.done = [];
  const mon = save.player.party[0];
  Object.assign(mon, {species:"Heracross", ability:"Swarm", abilitySlot:0, nature:"Adamant",trainedAbilities:["Swarm","Guts"],trainedNatures:["Adamant","Jolly"],trainedEvs:{hp:252,atk:252,def:252,spa:252,spd:252,spe:252}, evs:{hp:252,atk:252,def:0,spa:0,spd:4,spe:0}, moveIds:["closecombat","megahorn","stoneedge","swordsdance"]});
  save.player.items.choiceband = 0;
  for (const c of save.player.party) if (c.heldItem === "choiceband") c.heldItem = null;
  save.player.builds = [{ id: "local-build", pokemonId: mon.id, name: "Singles breaker", item: null, moves: mon.moveIds }];
  await page.route("**/api/**", route => route.abort());
  await page.addInitScript(({ key, save }) => {
    if (!localStorage.getItem(key)) localStorage.setItem(key, JSON.stringify(save));
    localStorage.setItem("rivals.mode", "guest");
    localStorage.setItem("rivals.whats-changed.v1", "999.9.9");
    localStorage.setItem("rivals.tipsSeen.v1", JSON.stringify(["friends", "journal", "research"]));
  }, { key: GUEST_KEY, save });
  await page.emulateMedia({ colorScheme: "dark", reducedMotion: "reduce" });
  await page.clock.setFixedTime(Date.UTC(2026,11,17,18));
  await page.goto("/");
  await expect(page.locator(".opening-animation")).toHaveCount(0,{timeout:15000});
  const seasonal=page.locator(".world-event-announcement").getByRole("button",{name:"Got it"});
  if(await seasonal.isVisible())await seasonal.click();
  if(details){await page.locator(".home-party-sprites button").first().tap();return mon;}
  await button(page, "Battles").tap();
  await button(page, "Competitive Teams").tap();
  await button(page, "Builds").tap();
  return mon;
}


test("current Rivals editor can pick the sample Pokémon’s earned training",async({page})=>{
  await openBuilds(page);
  await button(page,"Edit Singles breaker").tap();
  const panel=page.getByRole("region",{name:"Build training"});
  await button(panel,"Build training").tap();
  await expect(panel.getByRole("combobox",{name:"Build ability"}).locator("option")).toHaveText(["Guts","Swarm"]);
  await panel.getByRole("combobox",{name:"Build ability"}).selectOption("Guts");
  await panel.getByRole("combobox",{name:"Build nature"}).selectOption("Jolly");
  await panel.getByRole("button",{name:"HP spread"}).tap();
  await panel.getByRole("spinbutton",{name:"HP build EVs"}).fill("0");
  await panel.getByRole("button",{name:"Speed spread"}).evaluate(el=>el.scrollIntoView({block:"center",behavior:"instant"}));
  await panel.getByRole("button",{name:"Speed spread"}).tap();
  await panel.getByRole("spinbutton",{name:"Speed build EVs"}).fill("252");
  await expect(panel.getByText("508 / 510 EVs")).toBeVisible();
  await expect(panel.getByRole("button",{name:"Attack spread"})).toContainText("252");
  await expect(panel.getByRole("button",{name:"Increase build EVs"})).toBeDisabled();
  const spacing = await panel.evaluate(el => {
    const card = el.getBoundingClientRect();
    const item = el.previousElementSibling.getBoundingClientRect();
    const moves = el.nextElementSibling.getBoundingClientRect();
    const {paddingTop, paddingRight, paddingBottom, paddingLeft} = getComputedStyle(el);
    return { above: card.top-item.bottom, below: moves.top-card.bottom,
      left: card.left-item.left, right: card.right-item.right,
      padding: [paddingTop,paddingRight,paddingBottom,paddingLeft] };
  });
  expect(spacing).toEqual({above:12,below:12,left:0,right:0,padding:Array(4).fill("12px")});
  await panel.evaluate(el=>el.scrollIntoView({block:"center",behavior:"instant"}));
  await page.evaluate(()=>document.activeElement?.blur());
  await page.screenshot({path:"../Build-training.png",animations:"disabled",scale:"css"});
  await button(page,"Save build").tap();
  await expect.poll(()=>page.evaluate(k=>JSON.parse(localStorage.getItem(k)).player.builds[0].training?.ability,GUEST_KEY)).toBe("Guts");
  const p=await page.evaluate(k=>JSON.parse(localStorage.getItem(k)).player,GUEST_KEY);
  expect(p.party[0].nature).toBe("Adamant");
  expect(p.party[0].evs.hp).toBe(252);
  expect(p.builds[0].training.nature).toBe("Jolly");
  expect(p.builds[0].training.evs.spe).toBe(252);
});

test("Pokémon Details reallocates active EVs without changing trained EVs or builds", async ({page})=>{
  await openBuilds(page, true);
  const buttonEV=button(page,"EV Spread");
  const candies=page.getByRole("button",{name:/Candies/});
  await expect(buttonEV).toBeVisible();
  await expect(candies).toBeVisible();
  const evBounds=await buttonEV.boundingBox(), candyBounds=await candies.boundingBox();
  expect(evBounds.x+evBounds.width).toBeLessThanOrEqual(candyBounds.x+1);
  await buttonEV.evaluate(el=>el.scrollIntoView({block:"center",behavior:"instant"}));
  await page.screenshot({path:"../EV-Spread-Button.png",animations:"disabled",scale:"css"});
  await buttonEV.tap();
  await expect(page.getByRole("dialog",{name:"EV Spread",exact:true})).toBeVisible();
  const panel=page.getByRole("region",{name:"Active EV spread"});
  await panel.getByRole("button",{name:"HP spread"}).tap();
  await panel.getByRole("spinbutton",{name:"HP active EVs"}).fill("250");
  await panel.getByRole("button",{name:"Speed spread"}).evaluate(el=>el.scrollIntoView({block:"center",behavior:"instant"}));
  await panel.getByRole("button",{name:"Speed spread"}).tap();
  await panel.getByRole("spinbutton",{name:"Speed active EVs"}).fill("252");
  await expect(panel.getByText("510 / 510 EVs")).toBeVisible();
  await panel.evaluate(el=>el.scrollIntoView({block:"center",behavior:"instant"}));
  await page.evaluate(()=>document.activeElement?.blur());
  await page.screenshot({path:"../Active-EV-Allocation.png",animations:"disabled",scale:"css"});
  await button(page,"Save active EVs").tap();
  await expect(panel).toHaveCount(0);
  const p=await page.evaluate(k=>JSON.parse(localStorage.getItem(k)).player,GUEST_KEY);
  expect(p.party[0].evs).toEqual({hp:250,atk:252,def:0,spa:0,spd:4,spe:4});
  expect(p.party[0].trainedEvs).toEqual({hp:252,atk:252,def:252,spa:252,spd:252,spe:252});
  expect(p.builds[0].training).toBeUndefined();
});
