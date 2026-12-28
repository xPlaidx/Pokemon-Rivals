import { test, expect } from "@playwright/test";
import { setup } from "../server/test-support/hoenn-journey.js";
import { regionBadges } from "../shared/region-progress.js";
import { GUEST_KEY } from "../src/guest.js";
const started="2027-01-01T21:20:00-06:00";
async function openHome(page, when=started, sinnoh=true) {
  const data=JSON.parse(setup().store.getItem(GUEST_KEY));
  Object.assign(data.player,{name:"Avery",tzOffset:360,regionChampions:[],currentRegion:sinnoh?"sinnoh":"kanto"});
  if(sinnoh){ data.player.badges.push(...regionBadges("sinnoh").map(b=>b.id)); data.player.regionsOpen.push("hoenn","sinnoh"); }
  await page.clock.setFixedTime(new Date(when));
  await page.emulateMedia({reducedMotion:"reduce",colorScheme:"dark"});
  await page.route("**/api/**",r=>r.abort());
  await page.addInitScript(({data,key})=>{
    localStorage.setItem(key,JSON.stringify(data));
    localStorage.setItem(`rivals.world-events.seen.v1:${data.player.trainerId ? JSON.stringify(["guest", data.player.trainerId]) : "local"}`, JSON.stringify(["snowpoint-lights:2026", "first-catch:2027", "winter:2026"]));
    Object.assign(localStorage,{"rivals.mode":"guest","rivals.palette":"rivals","rivals.whats-changed.v1":"999.0.0","rivals.tipsSeen.v1":JSON.stringify(["items","journal","research","pokemon","quests","explore"])});
  },{data,key:GUEST_KEY});
  await page.goto("/");
  await expect(page.locator(".dashboard-heading h1")).toBeVisible();
}
const panel=page=>page.getByRole("region",{name:"World Events",exact:true});
test("Customize Home can hide, restore, move and reset World Events",async({page})=>{
  await page.addInitScript(()=>{if(!localStorage.getItem("rivals.homeLayout.v1"))localStorage.setItem("rivals.homeLayout.v1",JSON.stringify({order:["party","journal","next"],hidden:[],added:[]}));});
  await openHome(page);
  const edit=async()=>{
    await page.getByRole("button",{name:/Press and hold to customize Home/}).click({delay:650});
    await expect(page.getByText("Customize Home",{exact:true})).toBeVisible();
  };
  const tile=page.locator('[data-card="world-events"]');
  await edit();
  await expect(page.locator(".home-edit-tile").first()).toHaveAttribute("data-card","world-events");
  await expect(tile.getByText("Full",{exact:true})).toBeVisible();
  if(process.env.WORLD_CARD_PREVIEW) await page.screenshot({path:process.env.WORLD_CARD_PREVIEW,scale:"css"});
  await tile.getByRole("button",{name:"Hide World Events"}).click();
  await page.getByRole("button",{name:"Done",exact:true}).click();
  await expect(panel(page)).toHaveCount(0);
  await page.reload();
  await expect(panel(page)).toHaveCount(0);
  await edit();
  await page.locator(".home-edit-hidden").getByText("World Events",{exact:true}).locator("..").getByRole("button",{name:"Show",exact:true}).click();
  await expect(tile).toBeVisible();
  await tile.scrollIntoViewIfNeeded();
  await page.evaluate(()=>window.scrollTo(0,0));

  const grip=tile.locator(".home-edit-controls strong");
  const target=await page.locator('[data-card="party"]').boundingBox();
  const source=await grip.boundingBox();
  await page.mouse.move(source.x+source.width/2,source.y+source.height/2);
  await page.mouse.down();
  await page.mouse.move(target.x+target.width/2,target.y+target.height*.76);
  await page.mouse.up();
  await expect.poll(()=>page.evaluate(()=>JSON.parse(localStorage.getItem("rivals.homeLayout.v1")).order.slice(0,3))).toEqual(["party","world-events","journal"]);
  await page.getByRole("button",{name:"Done",exact:true}).click();
  await expect(panel(page)).toBeVisible();
  await page.reload();
  await edit();
  await expect(page.locator(".home-edit-tile").first()).toHaveAttribute("data-card","party");
  await page.getByRole("button",{name:"Reset",exact:true}).click();
  await expect(page.locator(".home-edit-tile").first()).toHaveAttribute("data-card","world-events");
});

test("Home World Events matches the Party inset and keeps touch targets", async ({page}) => {
  const before = process.env.WORLD_CARD_BASELINE, captures = process.env.WORLD_CARD_CAPTURES;
  const narrowHome = async () => {
    await openHome(page, "2026-12-17T14:18:00-06:00");
    await expect(panel(page).getByRole("button",{name:/Pachirisu swarm/})).toBeVisible();
  };
  const sizing=()=>page.evaluate(()=>{
    const card=document.querySelector('.adaptive-home .world-events'), party=document.querySelector('.adaptive-home .home-party-card');
    const box=(el)=>{ const css=getComputedStyle(el);return [css.paddingTop,css.paddingRight,css.paddingBottom,css.paddingLeft]; };
    const centerFromTop=(outer,label)=>{
      const b=outer.querySelector(label).getBoundingClientRect();
      return b.top+b.height/2-outer.getBoundingClientRect().top;
    };
    return { card:box(card),party:box(party), height:card.getBoundingClientRect().height,
      cardLabel:centerFromTop(card,".world-events-toggle > span"),partyLabel:centerFromTop(party,".home-card-label") };
  });
  const shot=async(name)=>{
    if (!captures) return;
    await page.evaluate(async()=>{
      await document.fonts.ready;
      await Promise.all([...document.querySelectorAll(".adaptive-home svg.sprite image")].map(node=>{
        const image=new Image(); image.src=node.getAttribute("href"); return image.decode().catch(()=>{});
      }));
      window.scrollTo(0,0);
    });
    await page.screenshot({path:captures+"/"+name+".png",scale:"css",animations:"disabled"});
  };
  let initial;
  if (before) {
    await page.route("**/*", async (route) => {
      const url=new URL(route.request().url());
      if (url.port === "5464" && !url.pathname.startsWith("/api/")) return route.fulfill({response:await route.fetch({url:before+url.pathname+url.search})});
      return route.fallback();
    });
    await narrowHome();
    initial=await sizing();
    await shot("Before");
    await page.unroute("**/*");
  }
  await narrowHome();
  await shot("After");
  const compact=await sizing();
  expect(compact.card).toEqual(compact.party);
  expect(Math.abs(compact.cardLabel-compact.partyLabel)).toBeLessThanOrEqual(4);
  if(initial) {
    expect(initial.height-compact.height).toBeGreaterThanOrEqual(20);
    console.log(`World Events: ${initial.height.toFixed(0)} → ${compact.height.toFixed(0)} px`);
  }
  for (const viewport of [{width:393,height:852},{width:320,height:568},{width:740,height:390}]) {
    await page.setViewportSize(viewport);
    const card=panel(page), toggle=card.getByRole("button",{name:/^World Events/});
    await expect(toggle).toBeVisible();
    expect((await toggle.boundingBox()).height).toBeGreaterThanOrEqual(44);
    expect((await card.locator(".world-event-row").first().boundingBox()).height).toBeGreaterThanOrEqual(44);
    expect(await card.evaluate(el=>el.scrollWidth<=el.clientWidth)).toBe(true);
    await toggle.click();
    await expect(toggle).toHaveAttribute("aria-expanded","false");
    await expect(card.locator(".world-event-row").first()).toBeHidden();
    await toggle.click();
  }
});
