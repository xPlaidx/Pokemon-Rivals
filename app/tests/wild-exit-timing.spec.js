import { expect, test } from "@playwright/test";
import { setup } from "../server/test-support/hoenn-journey.js";
import { GUEST_KEY } from "../src/guest.js";

async function scene(page, { main = false, reduced = false, retry = false, hunt = false, legacy = false } = {}) {
  const { store, client } = setup();
  const save = JSON.parse(store.getItem(GUEST_KEY));
  Object.assign(save.player, { currentRegion: "kanto", regionsOpen: [], regionChampions: [], badges: [] });
  save.player.trainerBattles.rival.done = [];
  save.player.huntTarget = "Pidgey";
  save.player.huntChain = { species: "Pidgey", count: 7 };
  save.player.pokedex.caught.push("pidgey");
  if (hunt) save.player.teamIds = ["qa-0"];
  store.setItem(GUEST_KEY, JSON.stringify(save));
  const result = client.api("expedition", { region: "route-1", method: "land" });
  await page.emulateMedia({ reducedMotion: reduced ? "reduce" : "no-preference" });
  await page.addInitScript(({ main, guest, key }) => {
    if (guest) {
      localStorage.setItem("rivals.mode", "guest");
      localStorage.setItem(key, JSON.stringify(guest));
      localStorage.setItem("rivals.huntMode", "on");
      localStorage.setItem("rivals.huntIntroSeen", "1");
    } else {
      localStorage.setItem("rivals.token", "scene-fixture");
      localStorage.setItem("rivals.token.server", "");
    }
    localStorage.setItem("rivals.whats-changed.v1", "999.9.9");
    localStorage.setItem("rivals.update-channel.v1", main ? "main" : "beta");
    localStorage.setItem("rivals.beta-access.v1", "fixture");
    localStorage.setItem("rivals.refreshed-motion.v1", "1");
    localStorage.setItem("rivals.motion", "full");
    localStorage.setItem("rivals.huntMode", "on");
    localStorage.setItem("rivals.huntIntroSeen", "1");
    window.sceneAnimations = [];
    window.routeSweepDurations = [];
    new MutationObserver(() => {
      const root = document.documentElement;
      if (root?.hasAttribute("data-route-sweep")) {
        const value = getComputedStyle(root).getPropertyValue("--route-sweep-duration").trim();
        window.routeSweepDurations.push([root.dataset.routeSweep, parseFloat(value) * (value.endsWith("ms") ? 1 : 1000)]);
      }
    }).observe(document, { subtree:true, attributes:true, attributeFilter:["data-route-sweep"] });
    document.addEventListener("animationstart", event => {
      if (/^(scene-|shutter-|rivals-ball-)/.test(event.animationName)) window.sceneAnimations.push(event.animationName);
    });
  }, { main, guest: hunt ? save : null, key: GUEST_KEY });
  let start, enter, count = 0;
  const exit = [];
  const launch = new Promise(resolve => { start = resolve; });
  const expedition = new Promise(resolve => { enter = resolve; });
  await page.route("**/api/**", async route => {
    if (hunt) { count++; return route.abort(); }
    const api = new URL(route.request().url()).pathname.slice(5);
    if (api === "me") await launch;
    if (api === "expedition") {
      count++;
      await expedition;
      if (retry && count === 1) return route.fulfill({ status: 503, json: { error: "Retry this route." } });
      return route.fulfill({ json: result });
    }
    if (api === "flee" || api === "track") {
      exit.push(api);
      await new Promise(r=>setTimeout(r,240));
      return route.fulfill({json:{...result.player, encounter:null, huntChain:null, huntTarget: legacy && api === "flee" ? "Pidgey" : null}});
    }
    const data = { me: save.player, "locations/seen": save.player, battle: null, rooms: [], friends: {}, alerts: { requests: [], challenges: [] } };
    return route.fulfill({ json: Object.hasOwn(data, api) ? data[api] : [] });
  });
  await page.goto("/", { waitUntil: "domcontentloaded" });
  return { start, enter, exit, count: () => count };
}

async function openRoute(page) {
  await page.getByRole("navigation", { name: "Main navigation" }).getByRole("button", { name: /^Expeditions/ }).tap();
  await page.getByRole("button", { name: /^Kanto/ }).tap();
  await page.getByRole("button", { name: "Open Route 1", exact: true }).tap();
  const explore = page.getByRole("button", { name: /(?:Explore Route 1|Hunt Pidgey at Route 1)/ }).first();
  await explore.tap();
  return explore;
}
for(const legacy of [true,false])
test("tracked Run "+(legacy?"legacy":"atomic"),async({page})=>{
  const fixture=await scene(page,{legacy,reduced:true});
  fixture.start();
  fixture.enter();
  await openRoute(page);
  const run=page.getByRole("button",{name:"Run",exact:true});
  await expect(run).toBeEnabled({timeout:15000});
  await run.tap();
  const confirm=page.getByRole("button",{name:"Leave battle",exact:true});
  await expect(confirm).toBeVisible();
  await confirm.evaluate(button => {
    button.addEventListener("click", () => {
      const start = performance.now();
      const observer = new MutationObserver(() => {
        if (!button.isConnected) {
          window.exitElapsed = Math.round(performance.now() - start);
          observer.disconnect();
        }
      });
      observer.observe(document, {subtree:true,childList:true});
    }, {capture:true,once:true});
  });
  await confirm.tap();
  await expect(confirm).toBeHidden();
  const elapsed = await page.evaluate(()=>window.exitElapsed);
  console.log("EXIT",legacy?"legacy":"atomic",elapsed,JSON.stringify(fixture.exit));
  expect(elapsed).toBeGreaterThanOrEqual(legacy?480:240);
  expect(fixture.exit).toEqual(legacy?["flee","track"]:["flee"]);
  const summary=page.getByRole("dialog",{name:"Hunt summary"});
  await expect(summary).toBeVisible();
  if (!legacy && process.env.RIVALS_EXIT_PREVIEW) await page.screenshot({path:process.env.RIVALS_EXIT_PREVIEW, animations:"disabled",scale:"css"});
});
