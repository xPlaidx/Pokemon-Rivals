import { expect, test } from "@playwright/test";
import { mkdir } from "node:fs/promises";
import { join } from "node:path";
import { setup } from "../server/test-support/hoenn-journey.js";
import { GUEST_KEY } from "../src/guest.js";

const result = page => page.getByRole("region", { name: "Battle Tower result" });

async function playBattle(page, { frontier = true, receipt = false, missing = false, failNext = false, motion = false } = {}) {
  const { store, client } = setup();
  const save = JSON.parse(store.getItem(GUEST_KEY)), p = save.player;
  Object.assign(p, { currentRegion: "kanto", regionsOpen: ["johto"], regionChampions: ["kanto"], teamIds: ["qa-0", "qa-1", "qa-2"] });
  p.trainerBattles.rival.done = ["champion"];
  p.tower = { bp: 29, best: 3, symbols: {}, run: { id: "streak", seed: 123, wins: 3, team: p.teamIds.map(id => ({ id })), phase: "ready" } };
  const trainer = p.name;
  store.setItem(GUEST_KEY, JSON.stringify(save));
  let openings = 0;
  let final, snapshot = null;
  const read = () => JSON.parse(store.getItem(GUEST_KEY));
  await page.emulateMedia({ reducedMotion: motion ? "no-preference" : "reduce" });
  await page.setViewportSize({ width: 393, height: 852 });
  await page.addInitScript(() => {
    localStorage.setItem("rivals.token", "battle-result-test");
    localStorage.setItem("rivals.token.server", "");
    localStorage.setItem("rivals.whats-changed.v1", "999.9.9");
    localStorage.setItem("rivals.tipsSeen.v1", JSON.stringify(["pokemon", "journal", "quests", "research", "friends"]));
  });
  await page.route("**/api/**", async route => {
    const path = new URL(route.request().url()).pathname.slice(5);
    if (path === "tower/next" || path === "expedition") {
      openings++;
      if (failNext && openings === 2) return route.fulfill({ status: 503, json: { error: "Tower temporarily unavailable." } });
      const data = client.api(path, path === "expedition" ? { region: "route-1", method: "land" } : {});
      snapshot = data.battle;
      const live = read();
      for (const mon of live.battle.state.sides[1].pokemon) mon.hp = 1;
      store.setItem(GUEST_KEY, JSON.stringify(live));
      return route.fulfill({ json: data });
    }
    if (path === "move") {
      const data = client.api(path, route.request().postDataJSON());
      snapshot = data.battle;
      if (data.battle.ended) {
        if (receipt) {
          const live = read();
          live.player.idleSummary = { id: "deferred-idle-report", acknowledged: false, region: "route-2", encounters: [], party: [] };
          live.player.party[0].pendingMoves = ["recover"];
          store.setItem(GUEST_KEY, JSON.stringify(live));
          data.player.idleSummary = live.player.idleSummary;
          data.player.party[0].pendingMoves = ["recover"];
        }
        if (missing) delete data.battle.tower.result;
        final = data;
      }
      return route.fulfill({ json: data });
    }
    if (path === "me") return route.fulfill({ json: client.api("me") });
    if (path === "battle") return route.fulfill({ body: JSON.stringify(snapshot), contentType: "application/json" });
    const responses = {
      rooms: [], friends: { friends: [], incoming: [], outgoing: [] },
      alerts: { requests: [], challenges: [] },
    };
    return route.fulfill({ json: responses[path] ?? [] });
  });

  await page.addLocatorHandler(page.getByRole("button", { name: "Got it", exact: true }).first(), b => b.click());
  await page.addLocatorHandler(page.getByRole("button", { name: "Later", exact: true }).first(), b => b.click());
  await page.goto("/");
  const nav = page.getByRole("navigation", { name: "Main navigation" });
  if (frontier) {
    await nav.getByRole("button", { name: /^Battles/ }).click({ timeout: 8000 });
    await page.getByRole("button", { name: "Explore the Frontier" }).click({ timeout: 8000 });
    await page.getByRole("button", { name: /Battle Tower.*Current streak/ }).click();
  } else {
    await nav.getByRole("button", { name: /^Expeditions/ }).click();
    await page.getByRole("button", { name: /^Kanto/ }).click();
    await page.getByRole("button", { name: "Open Route 1", exact: true }).click();
    await page.getByRole("button", { name: /Explore Route 1/ }).first().click();
  }
  // Use real battle turns and settlement, with weakened enemies to keep the regression focused.
  for (let i = 0; i < (frontier ? 3 : 1); i++) {
    const move = page.locator(".move-grid").getByRole("button", { name: /Psychic/ });
    await expect(move).toBeEnabled({ timeout: 15000 });
    await Promise.all([page.waitForResponse(r => new URL(r.url()).pathname === "/api/move"), move.click()]);
  }
  await expect.poll(() => final?.battle.winner).toBe(trainer);
  await expect(page.locator(".battle-message")).toContainText(/won the battle/i);
  return { final: () => final, openings: () => openings };
}


test("next Tower battle handoff keeps the cover until the new stage is ready", async ({ page },info) => {
  const state=await playBattle(page,{motion:true});
  const next=result(page).getByRole("button",{name:"Continue to next battle"});
  await expect(next).toBeEnabled();
  await page.evaluate(()=>{
    const old=document.querySelector(".battle-canvas");
    window.phaseTrace=[];
    let last="";
    const obs=new MutationObserver(()=> {
      const c=document.querySelector(".battle-canvas"),sw=document.querySelector(".battle-swoosh"),intro=document.querySelector(".battle-intro-presentation"),field=document.querySelector(".battle-field");
      const phase=sw?.className||"none", ready=c?.dataset.ready==="true", current=c!==old && !!c;
      const value={phase,ready,current,intro:!!intro,field:!!field};
      const key=JSON.stringify(value);
      if(key!==last){window.phaseTrace.push({ms:performance.now(),...value});last=key;}
    });
    obs.observe(document.body,{subtree:true,attributes:true,childList:true,attributeFilter:["class","data-ready"]});
  });
  // Simulate a delayed texture decode/fetch for the newly mounted scene.
  await page.route("**/emerald/battle/anims/atlas.json",async route=>{await new Promise(r=>setTimeout(r,2600));await route.continue()});
  await next.click();
  await expect(page.locator(".battle-tower-progress")).toContainText("Floor 5 · 30 BP");
  await expect(page.locator(".battle-canvas[data-ready=true]")).toBeVisible({timeout:15000});
  await expect(page.locator(".battle-swoosh")).toHaveCount(0,{timeout:10000});
  await page.screenshot({path:info.outputPath("next-battle.png"),scale:"css"});
  const trace=await page.evaluate(()=>window.phaseTrace);
  console.log("HANDOFF",JSON.stringify(trace));
  await info.attach("handoff.json",{body:JSON.stringify(trace,null,2),contentType:"application/json"});
  expect(state.openings()).toBe(2);
  if(process.env.CHECK_HANDOFF==="1"){
    const open=trace.find(x=>x.phase.includes("open"));
    expect(open).toBeTruthy();
    expect(open.current && open.ready || open.intro).toBeTruthy();
  }
});

// This suite exercises subsequent visits; the dedicated guide suite covers the first-read gate.
test.beforeEach(async({page})=>{await page.addLocatorHandler(page.locator(".frontier-guide").getByRole("button",{name:"Continue",exact:true}),button=>button.click());});
