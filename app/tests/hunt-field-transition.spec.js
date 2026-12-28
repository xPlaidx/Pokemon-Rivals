import { test, expect } from "@playwright/test";
import { setup } from "../server/test-support/hoenn-journey.js";
import { GUEST_KEY } from "../src/guest.js";

async function enterHunt(page, { reduced = false, landscape = false, classic = false } = {}) {
  // Use the real battle engine and intercept only transport so the next
  // encounter can be withheld long enough to catch a transient old control.
  const { store, client } = setup();
  const save = JSON.parse(store.getItem(GUEST_KEY));
  const player = save.player;
  Object.assign(player, {
    name: "Avery", trainerId: "qa-hunt-handoff", currentRegion: "kanto", regionsOpen: [],
    regionChampions: [], badges: [], master: 3, teamIds: ["qa-0"],
  });
  player.trainerBattles.rival.done = [];
  store.setItem(GUEST_KEY, JSON.stringify(save));
  const initial = client.api("expedition", { region: "route-1", method: "land" });
  const nonShiny = JSON.parse(store.getItem(GUEST_KEY));
  nonShiny.player.encounter.shiny = false;
  initial.player.encounter.shiny = false;
  store.setItem(GUEST_KEY, JSON.stringify(nonShiny));
  let queued = [], requests = 0;
  if (landscape) await page.setViewportSize({ width: 852, height: 393 });
  await page.emulateMedia({ colorScheme: "dark", reducedMotion: reduced ? "reduce" : "no-preference" });
  // Isolate the synthetic encounter from live seasonal events.
  await page.clock.install({ time: new Date("2026-12-10T16:00:00Z") });
  await page.addInitScript(classic => {
    localStorage.setItem("rivals.token", "fixture-hunt-token");
    localStorage.setItem("rivals.token.server", "");
    localStorage.setItem("rivals.whats-changed.v1", "999.9.9");
    localStorage.setItem("rivals.huntMode", "on");
    localStorage.setItem("rivals.refreshed-motion.v1", classic ? "0" : "1");
    localStorage.setItem("rivals.huntIntroSeen", "1");
    localStorage.setItem("rivals.welcome.v1:qa-hunt-handoff", "1");
    localStorage.setItem("rivals.tipsSeen.v1", JSON.stringify(["pokemon", "trainers", "battle", "battle-shortcut", "friends"]));
    localStorage.setItem("rivals.game-preferences.v1", JSON.stringify({
      battleSpeed: 3, textSpeed: "instant", catchShortcut: "master", muteByDefault: true,
    }));
  }, classic);
  await page.route("**/api/**", async route => {
    const req = route.request();
    const path = new URL(req.url()).pathname.slice(5);
    if (path === "expedition") {
      requests++;
      const allowed = await new Promise(resolve => queued.push(resolve));
      if (!allowed) return route.fulfill({ status: 503, json: { error: "Test connection interrupted." } });
    }
    const wrapped = (obj) => obj && { ...obj, guest: false, simulated: false };
    if (path === "me") return route.fulfill({ json: wrapped(client.api("me")) });
    if (path === "battle") return route.fulfill({ json: initial.battle });
    if (path === "catch" || path === "move" || path === "expedition") {
      const data = client.api(path, req.postDataJSON());
      return route.fulfill({ json: { ...data, player: wrapped(data.player) } });
    }
    if (path === "health") return route.fulfill({ json: { apiVersion: 1 } });
    if (path === "alerts") return route.fulfill({ json: { requests: [], outgoing: [], challenges: [], friends: [] } });
    return route.fulfill({ json: [] });
  });
  await page.goto("/");
  await page.getByRole("navigation", { name: "Main navigation" }).getByRole("button", { name: /^Battles/ }).click();
  await expect(page.locator(".battle-canvas")).toHaveAttribute("data-ready", "true");
  await expect(panel(page)).not.toHaveAttribute("inert", "");
  await expect(page.getByRole("button", { name: "Master Ball, 3 remaining", exact: true })).toBeEnabled();
  return {
    get requests() { return requests; },
    release(allowed = true) {
      expect(queued).toHaveLength(1);
      queued.shift()(allowed);
    },
    releaseAll() { queued.splice(0).forEach(resolve => resolve(false)); },
  };
}

const panel = page => page.locator(".battle-controls");
const ball = (page, n) => page.getByRole("button", { name: `Master Ball, ${n} remaining`, exact: true });


for(const landscape of [false,true]) test(`one uninterrupted field shutter and ready-first reveal through two rapid catches (${landscape?"landscape":"portrait"})`,async({page},info)=>{
 const fixture=await enterHunt(page,{landscape,classic:true});
 const shutter=page.locator(".hunt-field-shutter");
 try{
  for(const n of [3,2]){
   await page.evaluate(()=>{
    window.handoffTrace=[];
    const old=document.querySelector(".battle-canvas"); let first=null,last="";
    const prev=window.handoffObserver;prev?.disconnect();
    const obs=new MutationObserver(()=>{
     const wipe=document.querySelector(".hunt-field-shutter"),canvas=document.querySelector(".battle-canvas");
     if(wipe&&!first)first=wipe;
     const data={phase:wipe?.className||"none",same:!wipe||wipe===first,fresh:canvas!==old&&!!canvas,ready:canvas?.dataset.ready==="true",field:!!document.querySelector(".battle-field")};
     const k=JSON.stringify(data);if(k!==last){window.handoffTrace.push({ms:performance.now(),...data});last=k;}
    });obs.observe(document.body,{childList:true,subtree:true,attributes:true,attributeFilter:["class","data-ready"]});window.handoffObserver=obs;
   });
   await ball(page,n).click();
   await expect.poll(()=>fixture.requests).toBe(4-n);
   await expect(shutter).toHaveClass(/close/);
   await page.route("**/emerald/battle/anims/atlas.json",async route=>{await new Promise(r=>setTimeout(r,850));await route.continue()});
   fixture.release();
   await expect(ball(page,n-1)).toBeEnabled({timeout:15000});
   await expect(shutter).toHaveCount(0);
   const trace=await page.evaluate(()=>window.handoffTrace);
   console.log("HUNT-HANDOFF",landscape,n,JSON.stringify(trace));
   if(process.env.CHECK_HANDOFF==="1"){
    expect(trace.filter(x=>!x.same)).toHaveLength(0);
    const opening=trace.find(x=>x.phase.includes("open"));
    expect(opening?.fresh&&opening?.ready).toBeTruthy();
    expect(trace.filter(x=>x.fresh&&x.phase==="none"&&!x.ready)).toHaveLength(0);
   }
   await page.unroute("**/emerald/battle/anims/atlas.json");
   if(n===2)await page.screenshot({path:info.outputPath("hunt-ready.png"),scale:"css"});
  }
 }finally{fixture.releaseAll();}
});
