import {test, expect} from "@playwright/test";
import {setup} from "../server/test-support/hoenn-journey.js";
import {GUEST_KEY, SIMULATED_KEY} from "../src/guest.js";

async function openFrontier(page, facility, origin = "") {
  const {store} = setup(), save = JSON.parse(store.getItem(GUEST_KEY)), p = save.player;
  Object.assign(p, {simulated:true, simRegionLock:true,currentRegion:"kanto",regionsOpen:[],regionChampions:[],badges:[]});
  p.trainerBattles.rival.done = [];
  const team = p.party.slice(0,3).map(mon => ({id:mon.id}));
  p.tower = {bp:39,best:24,symbols:{},factory:{best:4,trades:1},hall:{best:26}};
  const run = {id:"spacing-test",seed:123,wins:8,phase:"ready",team,cp:8,startedAt:Date.now()};
  if (facility === "tower") p.tower.run = run;
  else if (facility) p.tower[facility] = {...p.tower[facility],run:{...run,...(facility === "hall" ? {team:team.slice(0,1),ranks:{}} : {})}};
  await page.addInitScript(({save,key}) => {
    localStorage.setItem(key, JSON.stringify(save));
    localStorage.setItem("rivals.mode","simulated");
    localStorage.setItem("rivals.whats-changed.v1","999.9.9");
    localStorage.setItem("rivals.appearance","dark");
    localStorage.setItem(`rivals.egg-notice.v1:simulated:${save.player.trainerId || save.player.name}`,"999");
  },{save,key:SIMULATED_KEY});
  await page.emulateMedia({reducedMotion:"reduce"});
  await page.goto(origin || "/");
  await expect(page.locator(".opening-animation")).toHaveCount(0);
  await page.getByRole("navigation",{name:"Main navigation"}).getByRole("button",{name:/^Battles/}).click();
  await page.getByRole("button",{name:"Explore the Frontier"}).click();
  await expect(page.getByRole("heading",{name:"Battle Frontier",exact:true})).toBeVisible();
}

const names = ["tower","factory","hall","castle","arcade"];
for (const facility of names) {
  test(`Retire is in the ${facility} card and gaps are equal`, async ({page}) => {
    await openFrontier(page,facility);
    const cards = page.locator(".frontier-facilities > .frontier-location-card");
    await expect(cards).toHaveCount(5);
    const retire = page.getByRole("button",{name:/^Retire from /});
    await expect(retire).toHaveCount(1);
    await expect(cards.filter({has:retire})).toHaveAttribute("data-facility",facility);
    const card = cards.filter({has:retire});
    await expect(card.locator("button button")).toHaveCount(0);
    for (const [width,height] of [[320,740],[393,852],[852,393]]) {
      await page.setViewportSize({width,height});
      expect(await cards.evaluateAll(nodes => {
        const bounds=nodes.map(n=>n.getBoundingClientRect());
        return bounds.every((r,i)=>bounds.slice(i+1).every(b=>{
          const verticalOverlap=Math.min(r.bottom,b.bottom)-Math.max(r.top,b.top);
          const horizontalOverlap=Math.min(r.right,b.right)-Math.max(r.left,b.left);
          return verticalOverlap>1?horizontalOverlap<=-9:horizontalOverlap>1?verticalOverlap<=-9:true;
        }));
      })).toBe(true);
      expect(await retire.evaluate(el=>el.getBoundingClientRect().height)).toBeGreaterThanOrEqual(44);
    }
    if (facility === "castle" || facility === "arcade") {
      await card.locator(".frontier-location-open").click();
      await expect(card.locator(".frontier-expansion-prep")).toHaveCount(0);
      await expect(retire).toBeVisible();
    }
    await retire.click();
    await expect(retire).toHaveCount(0);
    await expect(page.getByRole("heading",{name:"Battle Frontier",exact:true})).toBeVisible();
    await expect(page.locator(".frontier-facility-bp")).toHaveText("39 BP");
  });
}

test("capture current Beta alongside the draft", async ({browser}) => {
  test.skip(!process.env.FRONTIER_SHOTS);
  for (const [label,origin] of [["Current Beta","http://127.0.0.1:5487/"],["Proposed","http://127.0.0.1:5488/"]]) {
    const page = await browser.newPage({viewport:{width:393,height:932},isMobile:true,hasTouch:true});
    await openFrontier(page,"tower",origin);
    const title = page.getByRole("button",{name:/Battle Tower.*Current streak/});
    await title.evaluate(el=>{
      const y = el.getBoundingClientRect().top;
      let scroll = el.parentElement;
      while(scroll && !(scroll.scrollHeight > scroll.clientHeight && /auto|scroll/.test(getComputedStyle(scroll).overflowY))) scroll=scroll.parentElement;
      if(scroll) scroll.scrollTop += y - 94; else window.scrollBy(0,y-94);
    });
    await page.screenshot({path:`${process.env.FRONTIER_SHOTS}/${label}.png`,animations:"disabled",scale:"css"});
    await page.close();
  }
});
