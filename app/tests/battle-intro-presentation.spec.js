import { test, expect } from "@playwright/test";
import { setup } from "../server/test-support/hoenn-journey.js";
import { GUEST_KEY } from "../src/guest.js";
import { regionBadges } from "../shared/region-progress.js";
import { gymTrainersAt, leagueStepsOf, rivalStepsOf, trainersAt } from "../shared/trainers.js";

function cynthiaFixture(elite = false) {
  const data = JSON.parse(setup().store.getItem(GUEST_KEY));
  const steps = leagueStepsOf("sinnoh");
  Object.assign(data.player, {
    name: "Avery", currentRegion: "sinnoh", regionsOpen: ["johto", "hoenn", "sinnoh"],
    regionChampions: ["johto", "hoenn"],
    leagueRun: { active: true, step: elite ? 0 : steps.length - 1, startedAt: Date.now(), region: "sinnoh" },
    trainerBattles: {
      rival: { done: rivalStepsOf("sinnoh").slice(0, rivalStepsOf("sinnoh").findIndex(r => r.id === steps[0].id)).map(r => r.id) },
      trainers: Object.fromEntries(trainersAt("sinnoh-victory-road").map(t => [t.id, { wins: 1 }])),
    },
  });
  data.player.badges.push(...regionBadges("hoenn").map(b => b.id), ...regionBadges("sinnoh").map(b => b.id));
  return data;
}
for (const [demo, reduced, elite, speed] of [[false, true, false, 3], [true, false, false, 1], [true, false, true, 3]]) {
  test(`${elite ? "Aaron" : "Cynthia"} keeps 1× reveal at ${speed}× battle speed (Reduce Motion: ${reduced})`, async ({ page }) => {
    const data = cynthiaFixture(elite);
    await page.clock.setFixedTime(new Date("2026-12-04T15:00:00Z"));
    await page.emulateMedia({ reducedMotion: "reduce", colorScheme: "dark" });
    await page.route("**/api/**", route => route.abort());
    await page.addInitScript(({key, data, speed}) => {
      localStorage.setItem(key, JSON.stringify(data));
      localStorage.setItem(`rivals.finale.v1:${data.player.trainerId}:0`, "1");
      Object.assign(localStorage, {
        "rivals.mode": "guest", "rivals.palette": "rivals",
        "rivals.refreshed-motion.v1": "1",
        "rivals.game-preferences.v1": JSON.stringify({battleSpeed: speed}),
        "rivals.whats-changed.v1": "999.9.9",
        "rivals.tipsSeen.v1": JSON.stringify(["pokemon", "journal", "quests", "research", "friends", "explore", "trainers", "battles", "battle"]),
        "rivals.update-channel.v1": "beta",
        "rivals.beta-access.v1": "synthetic",
      });
    }, { key: GUEST_KEY, data, speed });
    await page.goto("/");
    await page.getByRole("navigation", { name: "Main navigation" }).getByRole("button", { name: /^Expeditions/ }).click();
    await page.getByRole("button", { name: /^Sinnoh/ }).first().click();
    await page.getByRole("button", { name: /Open.*Pokémon League/i }).first().click();
    if (!reduced) await page.emulateMedia({ reducedMotion: "no-preference" });
    await page.getByRole("button", { name: elite ? /Aaron/ : /Cynthia/ }).first().click();
    const reveal = page.locator(elite ? "[data-intro=elite]" : "[data-intro=champion]");
    await expect(reveal).toContainText(elite ? "Aaron" : "Cynthia");
    await expect(reveal).toContainText(elite ? "Bug specialist" : "Sinnoh Champion");
    await expect(reveal).toHaveCSS("pointer-events", "auto");
    expect(await reveal.evaluate(el=>{const r=el.getBoundingClientRect();return [r.x,r.y,r.width,r.height];}))
      .toEqual(await page.evaluate(()=>[0,0,innerWidth,innerHeight]));
    await expect(page.getByRole("heading", { name: "Trainer battle" })).toBeVisible();
    const expected = elite ? "3000ms" : "3500ms";
    await expect(reveal).toHaveCSS("--intro-display", expected);
    if (!reduced) await expect(reveal).toHaveCSS("animation-duration", elite ? "3s" : "3.5s");
    if (reduced) await expect(reveal).toHaveCSS("animation-name", "none");
    const board = page.locator(".cartridge-viewport");
    await expect(board).toHaveCount(0);
    await expect(page.locator(".move-grid button").first()).toBeDisabled();
    if (demo && process.env.RIVALS_PRESENTATION_CAPTURES) {
      await page.waitForTimeout(560);
      await page.screenshot({ path: process.env.RIVALS_PRESENTATION_CAPTURES + (elite ? "/Elite-Four-Intro.png" : "/Champion-Intro.png"), scale: "css" });
    }
    await expect(reveal).toHaveCount(0);
    await expect(page.locator(".battle-canvas")).toHaveAttribute("data-ready", "true", { timeout: 12000 });
    await expect(board).toBeVisible();
    await expect(page.locator(".move-grid button").first()).toBeEnabled({ timeout: 12000 });
  });
}

for (const kind of ["gym","rival"]) {
  test(`${kind} intro uses its one-tap story entry and fades without shifting the arena`, async ({page}) => {
    const data=JSON.parse(setup().store.getItem(GUEST_KEY));
    const p=data.player;
    Object.assign(p,{name:"Avery",currentRegion:"kanto",regionsOpen:[],regionChampions:[],badges:[]});
    p.trainerBattles.rival.done=[];
    if (kind==="gym") p.gymRun={active:true,gym:"pewter-gym",area:"pewter-gym",region:"kanto",step:gymTrainersAt("pewter-gym").length,teamIds:p.teamIds,startedAt:Date.now()};
    await page.clock.setFixedTime(new Date("2026-12-04T15:00:00Z"));
    await page.setViewportSize({width:393,height:852});
    await page.emulateMedia({reducedMotion:"reduce",colorScheme:"dark"});
    await page.route("**/api/**",r=>r.abort());
    await page.addInitScript(({key,data})=>{
      localStorage.setItem(key,JSON.stringify(data));
      Object.assign(localStorage,{"rivals.mode":"guest","rivals.palette":"rivals","rivals.whats-changed.v1":"999.9.9","rivals.tipsSeen.v1":JSON.stringify(["gym","trainers","explore","battle","battle-shortcut"])});
    },{key:GUEST_KEY,data});
    await page.goto("/");
    await page.getByRole("navigation",{name:"Main navigation"}).getByRole("button",{name:/^Expeditions/}).click();
    if(kind==="rival"){
      await page.locator(".expedition-region").filter({hasText:"Kanto"}).click();
      await page.getByRole("button",{name:"Open Route 22",exact:true}).click();
    }
    await page.emulateMedia({reducedMotion:"no-preference"});
    const actor = page.locator(".trainer-row").filter({hasText:kind==="gym"?/Brock/:/Blue/});
    await expect(actor).toBeVisible();
    await actor.getByRole("button").click({timeout:6000});
    const overlay=page.locator(`[data-intro="${kind}"]`);
    await expect(overlay).toContainText(kind==="gym"?"Brock":"Blue");
    await expect(overlay).toHaveCSS("pointer-events","auto");
    await expect(overlay).toHaveCSS("--intro-display","3000ms");
    if(kind==="gym") await expect(overlay.locator(".badge-icon")).toHaveAttribute("src",/boulder-locked/);
    const out=process.env.RIVALS_PRESENTATION_CAPTURES;
    if(out){
      await page.waitForTimeout(420);
      await page.screenshot({path:`${out}/${kind}-intro.png`,scale:"css"});
    }
    await expect(overlay).toHaveCount(0);
    await expect(page.locator(".move-grid button").first()).toBeEnabled({timeout:12000});
  });
}
