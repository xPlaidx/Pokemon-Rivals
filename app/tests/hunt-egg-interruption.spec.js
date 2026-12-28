import { test, expect } from "@playwright/test";
import { setup } from "../server/test-support/hoenn-journey.js";
import { GUEST_KEY } from "../src/guest.js";
import { catalog } from "../shared/game-data.js";
import { PROJECTS } from "../shared/items.js";
import { addEgg, incubateEgg, TIERS } from "../shared/eggs.js";

const readSave = page => page.evaluate(key => JSON.parse(localStorage.getItem(key)).player, GUEST_KEY);
const eggDialog = page => page.locator(".hatch-popup");

async function enterHunt(page, { refill, idleReport, many = false }) {
  const { store } = setup();
  const data = JSON.parse(store.getItem(GUEST_KEY));
  const p = data.player;
  Object.assign(p, { currentRegion: "kanto", regionsOpen: [], regionChampions: [], master: 2, teamIds: ["qa-0"] });
  p.trainerBattles.rival.done = [];
  if (idleReport) p.idleSummary = { id: "qa-idle-review", acknowledged: false, region: "route-1", encounters: [], party: [] };
  if(many){
    p.oak={projects:Object.fromEntries(PROJECTS.filter(g=>["supplies","incubator1","incubator2"].includes(g.id)).map(g=>[g.id,g.cost])),bonuses:{}};
    p.eggs={list:[],counter:0,breed:{},hatched:[],shinyIncubator:true,incubator:2};
    p.pokedex={caught:Object.keys(catalog.pokemon).slice(0,100),seen:Object.keys(catalog.pokemon).slice(0,100)};
  }
  const egg = addEgg(p, { species: "Caterpie", tier: "common" });
  incubateEgg(p, egg.id);
  egg.winsDone = TIERS.common.winsToHatch - 1;
  const waitingId = refill ? addEgg(p, { species: "Pidgey", tier: "common" }).id : null;
  if(many){
    // Slot 2 is occupied by an egg that will not finish with the first catch.
    const resident = addEgg(p,{tier:"rare",species:"Rattata"});
    incubateEgg(p,resident.id,Date.now(),1);
    for(let i=0;i<11;i++)addEgg(p,{tier:i%4===0?"legendary":i%3===0?"rare":"uncommon"});
  }
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.route("**/api/**", route => route.abort());
  await page.addInitScript(({ data, key }) => {
    localStorage.setItem("rivals.mode", "guest");
    if (!sessionStorage.getItem("hunt-egg-fixture")) {
      localStorage.setItem(key, JSON.stringify(data));
      sessionStorage.setItem("hunt-egg-fixture", "1");
    }
    localStorage.setItem("rivals.whats-changed.v1", "999.9.9");
    localStorage.setItem("rivals.huntMode", "on");
    localStorage.setItem("rivals.appearance","dark");
    localStorage.setItem("rivals.egg-notice.v1:guest:"+data.player.trainerId,"10000");
    localStorage.setItem("rivals.huntIntroSeen", "1");
    const original = crypto.getRandomValues.bind(crypto);
    // Stable non-shiny guest encounters; no changes to the battle or hatch code.
    crypto.getRandomValues = values => {
      if (values instanceof Uint32Array && values.length === 1) {
        values[0] = 123456789;
        return values;
      }
      return original(values);
    };
  }, { data, key: GUEST_KEY });
  await page.goto("/");
  await expect(page.locator(".opening-animation")).toHaveCount(0);
  await page.getByRole("navigation", { name: "Main navigation" }).getByRole("button", { name: /^Expeditions/ }).click();
  await page.locator(".expedition-region").filter({ hasText: "Kanto" }).click();
  await page.getByRole("button", { name: "Open Route 1", exact: true }).click();
  await page.getByRole("button", { name: /Explore Route 1/ }).first().click();
  await expect(page.locator(".battle-canvas")).toHaveAttribute("data-entry-self", "ready", { timeout: 15000 });
  await expect(eggDialog(page)).toHaveCount(0);
  return waitingId;
}

for (const outcome of ["catch", "defeat"]) {
  test(`Hunt pauses after a ${outcome} hatches an egg, and resumes one encounter on demand`, async ({ page }) => {
    if (outcome === "defeat") await page.setViewportSize({ width: 852, height: 393 });
    const waitingId = await enterHunt(page, { refill: outcome === "catch", idleReport: outcome === "defeat" });
    const controls = page.locator(".battle-command-row").first();
    const opening = await readSave(page);
    expect(opening.encounter).toBeTruthy();
    if (outcome === "catch") {
      await controls.getByRole("button", { name: "Bag", exact: true }).click();
      await page.getByRole("region", { name: "Battle Bag" }).getByRole("button", { name: /^Master Ball/ }).click();
      await page.getByRole("button", { name: "Throw Master Ball", exact: true }).click();
    } else {
      await page.locator(".move-grid").getByRole("button", { name: /Psychic/ }).click();
    }

    const hatch = eggDialog(page);
    await expect(hatch.getByRole("heading", { name: /Caterpie/ })).toBeVisible({ timeout: 15000 });
    await expect(page.locator("html")).not.toHaveAttribute("data-hunt-switch", /./);
    const paused = await readSave(page);
    expect(paused.encounter).toBeNull();
    expect(paused.eggs.hatched).toHaveLength(1);
    expect(paused.hunt.encounters).toBe(opening.hunt.encounters);

    await hatch.getByRole("button", { name: "Continue", exact: true }).click();
    const refill = page.getByRole("dialog", { name: "Hunt paused", exact: true });
    await expect(refill).toBeVisible();
    await expect(hatch).toHaveCount(0);
    if (waitingId) {
      await page.reload();
      await expect(refill).toBeVisible();
      expect((await readSave(page)).encounter).toBeNull();
      await refill.getByRole("button", { name: /^Incubate / }).click();
      await expect.poll(async () => (await readSave(page)).eggs.list.find(egg => egg.id === waitingId)?.since || 0).toBeGreaterThan(0);
    } else {
      await expect(refill.getByRole("status")).toContainText("No eggs waiting.");
    }
    expect((await readSave(page)).encounter).toBeNull();
    await refill.getByRole("button", { name: "Resume Hunt", exact: true }).click();
    await expect(refill).toHaveCount(0);
    await expect.poll(async () => (await readSave(page)).encounter?.id, { timeout: 15000 }).toBeTruthy();
    const next = await readSave(page);
    expect(next.encounter.id).not.toBe(opening.encounter.id);
    expect(next.hunt.encounters).toBe(opening.hunt.encounters + 1);
    expect(next.eggs.hatched).toHaveLength(0);
    if (outcome === "defeat") expect(next.idleSummary?.acknowledged).toBe(false);
    expect(next.master).toBe(opening.master - (outcome === "catch" ? 1 : 0));
    await expect(page.locator("html")).not.toHaveAttribute("data-hunt-switch", /./);
    await expect(controls.getByRole("button", { name: "Fight", exact: true })).toBeEnabled();
    await controls.getByRole("button", { name: "Bag", exact: true }).click();
    await expect(page.getByRole("region", { name: "Battle Bag" }).getByRole("button", { name: /^Master Ball/ })).toBeVisible();
    expect((await readSave(page)).hunt.encounters).toBe(next.hunt.encounters);
  });
}

 test("visual hunt refill chooses a physical empty slot and one egg from a scrollable grid",async({page})=>{
   const id=await enterHunt(page,{refill:true,idleReport:false,many:true});
   const controls=page.locator(".battle-command-row").first();
   await controls.getByRole("button",{name:"Bag",exact:true}).click();
   await page.getByRole("region",{name:"Battle Bag"}).getByRole("button",{name:/^Master Ball/}).click();
   await page.getByRole("button",{name:"Throw Master Ball",exact:true}).click();
   const hatch=eggDialog(page); await expect(hatch.getByRole("heading",{name:/Caterpie/})).toBeVisible({timeout:15000});
   await hatch.getByRole("button",{name:"Continue",exact:true}).click();
   const dialog=page.getByRole("dialog",{name:"Hunt paused",exact:true});
   await expect(dialog).toBeVisible();
   const grid=dialog.getByRole("group",{name:"Available incubators"});
   await expect(grid.getByRole("button")).toHaveCount(4);
   await expect(grid.getByRole("button",{name:/Incubator 2:/})).toBeDisabled();
   const shiny=grid.getByRole("button",{name:/Incubator 4:/}); await shiny.click();
   await expect(shiny).toHaveAttribute("aria-pressed","true");
   await expect(dialog.locator("select")).toHaveCount(0);
   await expect.poll(()=>dialog.locator(".hunt-egg-choice").count()).toBeGreaterThanOrEqual(12);
   await page.screenshot({path:test.info().outputPath("Hunt visual picker.png"),animations:"disabled"});
   await page.setViewportSize({width:320,height:700});
   await expect.poll(()=>dialog.evaluate(e=>e.scrollWidth<=e.clientWidth+2)).toBe(true);
   await expect.poll(()=>dialog.locator(".hunt-egg-choice").evaluateAll(cards=>cards.every(c=>c.scrollWidth<=c.clientWidth+2))).toBe(true);
   await page.screenshot({path:test.info().outputPath("Hunt visual narrow.png"),animations:"disabled"});
   await page.setViewportSize({width:852,height:393});
   await expect.poll(()=>dialog.evaluate(e=>e.scrollWidth<=e.clientWidth+2)).toBe(true);
   await page.screenshot({path:test.info().outputPath("Hunt visual landscape.png"),animations:"disabled"});
   await page.setViewportSize({width:393,height:852});
   await dialog.locator(`[data-waiting-id="${id}"]`).click();
   await expect.poll(async()=>(await readSave(page)).eggs.list.find(e=>e.id===id)?.slot).toBe(3);
   await expect(shiny).toBeDisabled();
   await dialog.getByRole("button",{name:"Resume Hunt",exact:true}).click();
   await expect(dialog).toHaveCount(0);
 });
