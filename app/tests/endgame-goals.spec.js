import { test, expect } from "@playwright/test";
import { setup } from "../server/test-support/hoenn-journey.js";
import { GUEST_KEY } from "../src/guest.js";
import { CHAINS, legendaryQuestsFor } from "../shared/research-quests.js";
import { regionBadges } from "../shared/region-progress.js";
import { catalog } from "../shared/game-data.js";

async function open(page,champion=true) {
 const {store}=setup(),save=JSON.parse(store.getItem(GUEST_KEY)),p=save.player;
 Object.assign(p,{regionsOpen:["johto","hoenn","sinnoh"],regionChampions:["kanto","johto","hoenn",...(champion?["sinnoh"]:[])],currentRegion:"sinnoh",research:0,money:0,tickets:0,
  badges:["kanto","johto","hoenn","sinnoh"].flatMap(r=>regionBadges(r).map(b=>b.id)),items:{rarecandy:1}});
 p.trainerBattles.rival.done=["champion","champion-johto","champion-hoenn",...(champion?["champion-sinnoh"]:[])];
 p.grandChampionAt=1;
 p.oak={...p.oak,projects:{...p.oak?.projects,ultra:1000,supplies:600}};
 p.eggs={...p.eggs,hatchedTotal:125,hatchedRare:35};
 p.pokedex={seen:[],caught:Object.keys(catalog.pokemon).slice(0,475)};
 p.quests={totals:{catches:7500,defeats:11000,idleRuns:85},caughtLegends:legendaryQuestsFor(p).slice(0,32).map(l=>l.id),
  chains:Object.fromEntries(CHAINS.map(c=>[c.id,{claimed:c.steps.filter(s=>!s.endgame).length}]))};
 await page.clock.setFixedTime(new Date("2026-12-08T15:00:00Z"));
 await page.route("**/api/**",r=>r.abort());
 await page.addInitScript(save=>{
  const p=save.player;
  localStorage.setItem("rivals.mode","guest");localStorage.setItem("rivals.guest.v1",JSON.stringify(save));
  localStorage.setItem("rivals.whats-changed.v1","999.9.9");localStorage.setItem("rivals.tipsSeen.v1",JSON.stringify(["pokemon","research","journal","quests","oak-lab","expeditions"]));
  localStorage.setItem(`rivals.finale.v1:${p.trainerId}:${p.grandChampionAt||0}`,"1");
  localStorage.setItem(`rivals.finale.sinnoh.v1:${p.trainerId}`,"1");
  localStorage.setItem("rivals.palette","rivals");localStorage.setItem("rivals.appearance","dark");
 },save);
 await page.emulateMedia({colorScheme:"dark",reducedMotion:"reduce"});
 await page.goto("/");
 await expect(page.locator(".opening-animation")).toHaveCount(0);
 await page.getByRole("button",{name:"Open goals",exact:true}).click();
 return {read:()=>page.evaluate(key=>JSON.parse(localStorage.getItem(key)).player,GUEST_KEY)};
}
test("champion sees ready endgame rewards and a permanent future milestone; claim keeps old receipt count",async({page})=>{
 const {read}=await open(page);
 const ready=page.getByRole("article",{name:"Lifetime Collector chain"});
 await expect(ready.getByText("Catch 7,500 wild Pokémon.")).toBeVisible();
 await expect(ready.getByRole("button",{name:"Claim reward"})).toBeEnabled();
 await expect(ready.getByLabel("4,000 research points",{exact:true})).toBeVisible();
 await expect(ready.getByLabel("500,000 Pokédollars",{exact:true})).toBeVisible();
 await ready.scrollIntoViewIfNeeded();await page.screenshot({path:"../qa/endgame-goal-ready.png",animations:"disabled"});
 await expect(page.getByRole("region",{name:"Endgame",exact:true})).toHaveCount(0);
 const long=page.getByRole("region",{name:"Long haul",exact:true});
 const heading=long.getByRole("button",{name:/^Long haul/});await heading.click();
 await heading.scrollIntoViewIfNeeded();
 await page.screenshot({path:"../qa/endgame-goal-section.png",animations:"disabled"});
 const withWaiting=long.getByRole("article",{name:"Seasoned Battler chain"});
 await expect(withWaiting.getByText("Defeat 12,000 Pokémon.")).toBeVisible();
 for(const width of [320,393]){await page.setViewportSize({width,height:852});expect(await withWaiting.evaluate(e=>e.scrollWidth<=e.clientWidth+1)).toBe(true)}
 await withWaiting.evaluate(el=>window.scrollBy(0,el.getBoundingClientRect().top-118));await page.screenshot({path:"../qa/endgame-goal-waiting.png",animations:"disabled"});
 const old=await read();await ready.getByRole("button",{name:"Claim reward"}).click();
 await expect.poll(async()=>(await read()).quests.chains.lcatch.claimed).toBe(4);
 const p=await read();expect(p.research-old.research).toBe(4000);expect(p.money-old.money).toBe(500000);expect(p.items.rarecandy-old.items.rarecandy).toBe(20);
 // A reward dialog may be shown, but the persisted next tier is not claimable.
 expect(p.quests.chains.lcatch.claimed).toBe(4);
 await page.getByRole("button",{name:"Close rewards"}).click();
 await expect(long.getByRole("article",{name:"Lifetime Collector chain"})).toBeVisible();
 await expect(long.getByText("Catch 12,500 wild Pokémon.",{exact:true})).toBeVisible();
});
test("players before Sinnoh Champion retain completed old ladders without new endgame steps",async({page})=>{
 await open(page,false);
 await expect(page.getByRole("button",{name:/^Endgame/})).toHaveCount(0);
 await expect(page.getByText("Catch 7,500 wild Pokémon.",{exact:true})).toHaveCount(0);
});
