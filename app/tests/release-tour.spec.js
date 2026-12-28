import { test, expect } from "@playwright/test";
import { setup } from "../server/test-support/hoenn-journey.js";
import { GUEST_KEY } from "../src/guest.js";

const seed = async (page, seen, reducedMotion) => {
  await page.emulateMedia({ reducedMotion, colorScheme:"dark" });
  const { store } = setup(), data = JSON.parse(store.getItem(GUEST_KEY));
  Object.assign(data.player,{currentRegion:"kanto",regionChampions:[],regionsOpen:[]});
  data.player.trainerBattles.rival.done=[];
  await page.route("**/api/**",r => r.abort());
  await page.addInitScript(({ key, data, seen }) => {
    Object.assign(localStorage,{"rivals.mode":"guest","rivals.palette":"frostlight","rivals.colors":JSON.stringify({bg:"midnight"}),"rivals.whats-changed.v1":seen,"rivals.tipsSeen.v1":JSON.stringify(["items","journal","research","pokemon","quests"])});
    if(!localStorage.getItem(key)) localStorage.setItem(key,JSON.stringify(data));
  },{key:GUEST_KEY,data,seen});
  await page.goto("/");
};

async function history(page) {
  await page.getByRole("navigation", { name: "Main navigation" }).getByRole("button", { name: /^Battles(?:,|$)/ }).click();
  await page.getByRole("button", { name: "Settings", exact: true }).click();
  await page.getByRole("button", { name: /^What's New/ }).click();
}
const imageReady = async (stage) => expect.poll(
  () => stage.locator("img").evaluateAll(img => img.length > 0 && img.every(x => x.complete && x.naturalWidth > 0))
).toBe(true);

test("skipping 3.5.8 still shows its illustrations alongside Welcome Back", async ({ page }) => {
  await seed(page,"3.5.7","no-preference");
  const dialog=page.getByRole("dialog",{name:"What's changed"});
  const launch=dialog.getByRole("button",{name:"See what changed",exact:true});
  await expect(launch).toBeVisible();
  await expect(dialog.getByRole("button",{name:"Got it",exact:true})).toBeVisible();
  await launch.click();
  const stage=dialog.locator(".release-tour-stage"), next=dialog.getByRole("button",{name:/Next/});
  await expect(dialog.getByRole("heading",{name:"Straight to the Destination List",exact:true})).toBeFocused();
  for (const [i,id] of ["expeditions-list-only","home-event-card","route-quiet","hatch-motion","living-lighting","living-events","main-legacy-hall","legacy-memories","legacy-ribbons","merged-adventure","rivals-colors","welcome-back","idle-filters","collection-settings","candy","expedition","restock"].entries()) {
    if(i) await next.click();
    await expect(stage).toHaveAttribute("data-demo",id);
    await imageReady(stage);
  }
  await dialog.getByRole("button",{name:"Back to patch notes",exact:true}).click();
  await expect(launch).toBeFocused();
  await dialog.getByRole("button",{name:"Got it",exact:true}).click();
  await expect(dialog).toHaveCount(0);
});

test("dismissed releases stay replayable from Settings, with the original images and motion", async ({ page }) => {
  await seed(page,"999.9.9","no-preference");
  await history(page);
  const seen = await page.evaluate(()=>localStorage.getItem("rivals.whats-changed.v1"));
  const latest=page.getByRole("button",{name:"See what changed in 3.5.9",exact:true});
  await latest.click();
  const stage=page.locator(".release-tour-stage");
  await expect(stage).toHaveAttribute("data-demo","welcome-back");
  await imageReady(stage);
  await page.getByRole("button",{name:"Back to patch notes",exact:true}).click();
  await expect(latest).toBeFocused();
  const old=page.getByRole("button",{name:"See what changed in 3.5.7",exact:true});
  await old.click();
  await expect(page.getByRole("heading",{name:"Goal Rewards",exact:true})).toBeFocused();
  await expect(stage).toHaveAttribute("data-demo","candy");
  await imageReady(stage);
  await expect(page.getByRole("button",{name:/Previous/})).toBeDisabled();
  const next=page.getByRole("button",{name:/Next/});
  await next.click();
  await expect(stage).toHaveAttribute("data-demo","expedition");
  await expect(stage.locator(".release-tour-demo-scroll img")).toHaveCSS("animation-name","tour-demo-scroll");
  await imageReady(stage);
  await next.click();
  await expect(stage).toHaveAttribute("data-demo","restock");
  await imageReady(stage);
  await page.keyboard.press("Escape");
  await expect(old).toBeFocused();
  expect(await page.evaluate(()=>localStorage.getItem("rivals.whats-changed.v1"))).toBe(seen);
});

test("Reduce Motion shows the photos without animation on a small screen", async ({page}) => {
  await page.setViewportSize({width:320,height:568});
  await seed(page,"3.5.6","reduce");
  await page.evaluate(()=>document.documentElement.dataset.motion="full");
  const dialog=page.getByRole("dialog",{name:"What's changed"});
  const launch=dialog.getByRole("button",{name:"See what changed",exact:true});
  await launch.click();
  const stage=dialog.locator(".release-tour-stage");
  await expect(dialog.getByRole("button",{name:/Previous/})).toBeDisabled();
  await expect(dialog.getByRole("button",{name:/Replay/})).toHaveCount(0);
  await expect(stage.locator(".release-tour-anchored-ring")).toHaveCSS("animation-name","none");
  for (let i=0;i<15;i++) await dialog.getByRole("button",{name:/Next/}).click();
  await expect(stage).toHaveAttribute("data-demo","expedition");
  await expect(stage.locator(".release-tour-demo-scroll img")).toHaveCSS("animation-name","none");
  expect(await dialog.locator(".release-tour-body").evaluate(el=>el.scrollWidth<=el.clientWidth)).toBe(true);
  await page.keyboard.press("Escape");
  await expect(launch).toBeFocused();
});

test("updating from 3.5.9 still offers the restored QoL walkthrough", async ({ page }) => {
  await seed(page,"3.5.9","no-preference");
  const dialog=page.getByRole("dialog",{name:"What's changed"});
  await dialog.getByRole("button",{name:"See what changed",exact:true}).click();
  const stage=dialog.locator(".release-tour-stage");
  for(const [i,id] of ["expeditions-list-only","home-event-card","route-quiet","hatch-motion","living-lighting","living-events","main-legacy-hall","legacy-memories","legacy-ribbons","merged-adventure","rivals-colors","welcome-back","idle-filters","collection-settings","candy","expedition","restock"].entries()) {
    if(i) await dialog.getByRole("button",{name:/Next/}).click();
    await expect(stage).toHaveAttribute("data-demo",id);
    await imageReady(stage);
  }
});

for (const version of ["3.5.0", "3.5.11"]) {
  test(`upgrading from ${version} shows one consolidated icon and intro note`, async ({page}) => {
    await seed(page, version, "reduce");
    const dialog=page.getByRole("dialog",{name:"What's changed"});
    await expect(dialog.getByText("App Icons & Intro",{exact:true})).toHaveCount(1);
    await expect(dialog.getByText(/square-hilt|longer crossed swords|hilts closer|shorter grips/i)).toHaveCount(0);
    await expect(dialog.getByText("Pokémart & Bag",{exact:true})).toBeVisible();
    await expect(dialog.getByRole("button",{name:"See what changed",exact:true})).toBeVisible();
    await dialog.getByRole("button",{name:"Got it",exact:true}).click();
    await history(page);
    await expect(page.getByText("App Icons & Intro",{exact:true})).toHaveCount(1);
    await expect(page.getByText(/square-hilt|longer crossed swords|hilts closer|shorter grips/i)).toHaveCount(0);
  });
}

test("the consolidated Main tour is offered and the original Beta tours remain replayable", async ({page}) => {
  await seed(page,"3.6.1","no-preference");
  const dialog=page.getByRole("dialog",{name:"What's changed"});
  const launch=dialog.getByRole("button",{name:"See what changed",exact:true});
  await expect(launch).toBeVisible();
  await launch.click();
  const stage=dialog.locator(".release-tour-stage");
  for(const [i,id] of ["expeditions-list-only","home-event-card","route-quiet","hatch-motion","living-lighting","living-events","main-legacy-hall","legacy-memories","legacy-ribbons","merged-adventure","rivals-colors"].entries()) {
    if(i) await dialog.getByRole("button",{name:/Next/}).click();
    await expect(stage).toHaveAttribute("data-demo",id);
    await imageReady(stage);
  }
  if (process.env.RIVALS_CAPTURE_TOUR) {
    await page.screenshot({path:process.env.RIVALS_CAPTURE_TOUR, animations:"disabled"});
  }
  await dialog.getByRole("button",{name:"Done",exact:true}).click();
  await expect(dialog).toHaveCount(0);
  await expect(page.locator("main")).toHaveClass(/screen-home/);
  await expect.poll(() => page.evaluate(() => localStorage.getItem("rivals.whats-changed.v1"))).toBe("3.7.5");
  await history(page);
  for(const version of ["3.6.9","3.6.8","3.6.7","3.6.6","3.6.5","3.6.4","3.6.3","3.6.2","3.6.1"]){
    const button=page.getByRole("button",{name:`See what changed in ${version}`,exact:true});
    await button.click();
    const screenshot=page.locator(".release-tour-stage");
    await expect(screenshot).toHaveAttribute("data-demo",version==="3.6.9"?"rivals-colors":version==="3.6.8"?"merged-adventure":version==="3.6.7"?"trainer-history-layout":version==="3.6.6"?"trainer-popup":version==="3.6.5"?"adventure-sprites":version==="3.6.4"?"timeline-return":version==="3.6.3"?"legacy-return":"legacy-hall");
    await imageReady(screenshot);
    await page.getByRole("button",{name:"Back to patch notes",exact:true}).click();
    await expect(button).toBeFocused();
  }
  await page.getByRole("button",{name:"See what changed in 3.6.4",exact:true}).click();
  await page.getByRole("button",{name:"Done",exact:true}).click();
  await expect(page.locator("main")).toHaveClass(/screen-home/);
});

test("upgrading from 3.6.9 shows the walkthrough fix plus consolidated sections and finishes on Home",async({page})=>{
  await seed(page,"3.6.9","no-preference");
  const dialog=page.getByRole("dialog",{name:"What's changed"});
  await expect(dialog.locator(".rn-item strong")).toHaveText(["Expeditions","World Events","Route Screens","Egg Hatching","Time of Day","World Events","Hall of Fame","Pokémon Memories","Champion Ribbons","Adventure Log","Appearance"]);
  await dialog.getByRole("button",{name:"See what changed",exact:true}).click();
  const stage=dialog.locator(".release-tour-stage");
  for (const [i,id] of ["expeditions-list-only","home-event-card","route-quiet","hatch-motion","living-lighting","living-events","main-legacy-hall","legacy-memories","legacy-ribbons","merged-adventure","rivals-colors"].entries()) {
    if(i) await dialog.getByRole("button",{name:/Next/}).click();
    await expect(stage).toHaveAttribute("data-demo",id);
    await imageReady(stage);
  }
  await dialog.getByRole("button",{name:"Done",exact:true}).click();
  await expect(dialog).toHaveCount(0);
  await expect(page.locator("main")).toHaveClass(/screen-home/);
});


for (const [width,height] of [[320,568],[393,852],[852,393]]) {
  test(`Beta tour highlights stay attached to the captured feature at ${width}×${height}`,async({page})=>{
    await page.setViewportSize({width,height});
    await seed(page,"3.7.0","reduce");
    const dialog=page.getByRole("dialog",{name:"What's changed"});
    await dialog.getByRole("button",{name:"See what changed",exact:true}).click();
    const stage=dialog.locator(".release-tour-stage");
    for(let i=0;i<4;i++) await dialog.getByRole("button",{name:/Next/}).click(); // Earlier spotlight geometry remains valid after the newly added slides.
    const rects=[
      ["living-lighting",[16, 46, 377, 266]],
      ["living-events",[37, 46, 356, 203]],
      ["main-legacy-hall",[43,224,350,434]],
      ["legacy-memories",[30,211,363,351]],
      ["legacy-ribbons",[15,277,378,459]],
      ["merged-adventure",[28,128,365,187]],
      ["rivals-colors",[185,219,329,272]],
    ];
    for (const [i,[id,rect]] of rects.entries()){
      if(i) await dialog.getByRole("button",{name:/Next/}).click();
      await expect(stage).toHaveAttribute("data-demo",id);
      await imageReady(stage);
      const g=await stage.evaluate(el=>{
        const image=el.querySelector("img").getBoundingClientRect();
        const ring=el.querySelector("rect").getBoundingClientRect();
        const caption=el.querySelector(".release-tour-label").getBoundingClientRect();
        return {image:[image.x,image.y,image.width,image.height],ring:[ring.x,ring.y,ring.right,ring.bottom],captionTop:caption.top};
      });
      const [x,y,w,h]=g.image;
      for(const [actual,expected] of [[g.ring[0],x+rect[0]*w/393],[g.ring[1],y+rect[1]*h/500],[g.ring[2],x+rect[2]*w/393],[g.ring[3],y+rect[3]*h/500]])
        expect(Math.abs(actual-expected)).toBeLessThan(1);
      expect(g.captionTop).toBeGreaterThanOrEqual(y+h-1);
      if(width===393 && process.env.RIVALS_ANCHORED_PREVIEW)
        await stage.screenshot({path:`${process.env.RIVALS_ANCHORED_PREVIEW}/${i+1}-${id}.png`,scale:"css",animations:"disabled"});
    }
  });
}

for (const [width,height] of [[320,568],[393,852],[852,393]]) {
  test(`Living World controls are highlighted on a 3.7.3 upgrade at ${width}×${height}`,async({page})=>{
    await page.setViewportSize({width,height});
    await seed(page,"3.7.3","reduce");
    const dialog=page.getByRole("dialog",{name:"What's changed"});
    await expect(dialog.locator(".rn-item strong")).toHaveText(["Expeditions","World Events","Route Screens"]);
    await dialog.getByRole("button",{name:"See what changed",exact:true}).click();
    const next=dialog.getByRole("button",{name:/Next/});
    const stage=dialog.locator(".release-tour-stage");
    for (const [i,id] of ["expeditions-list-only","home-event-card","route-quiet"].entries()){
      if(i) await next.click();
      await expect(stage).toHaveAttribute("data-demo",id);
      await imageReady(stage);
      await expect(stage.locator("svg rect")).toBeVisible();
    }
    await dialog.getByRole("button",{name:"Done",exact:true}).click();
    await expect(page.locator("main")).toHaveClass(/screen-home/);
  });
}


test("upgrading from 3.7.4 offers only the list-only walkthrough", async ({ page }) => {
  await seed(page, "3.7.4", "reduce");
  const dialog = page.getByRole("dialog", { name: "What's changed" });
  await expect(dialog.locator(".rn-item strong")).toHaveText(["Expeditions"]);
  await dialog.getByRole("button", { name: "See what changed", exact: true }).click();
  await expect(dialog.locator(".release-tour-stage")).toHaveAttribute("data-demo", "expeditions-list-only");
  await dialog.getByRole("button", { name: "Done", exact: true }).click();
  await expect(dialog).toHaveCount(0);
});

for (const viewport of [{width:320,height:568},{width:852,height:393}]) {
  test(`Frontier and World Tournament walkthrough fits at ${viewport.width}×${viewport.height}`, async ({ page }) => {
    await page.setViewportSize(viewport);
    await seed(page,"3.9.2","reduce");
    const dialog=page.getByRole("dialog",{name:"What's changed"});
    await dialog.getByRole("button",{name:"See what changed",exact:true}).click();
    const stage=dialog.locator(".release-tour-stage");
    const ids=["battle-castle","battle-arcade","frontier-shortcuts","frontier-passport","world-tournament","friends-brackets"];
    for(const [i,id] of ids.entries()) {
      if(i) await dialog.getByRole("button",{name:/Next/}).click();
      await expect(stage).toHaveAttribute("data-demo",id);
      await imageReady(stage);
      const action=dialog.getByRole("button",{name:i===ids.length-1 ? /^Done$/ : /Next/});
      await expect(action).toBeInViewport();
      if(i===1) {
        await dialog.getByRole("button",{name:/Previous/}).click();
        await expect(stage).toHaveAttribute("data-demo",ids[0]);
        await dialog.getByRole("button",{name:/Next/}).click();
      }
    }
    await dialog.getByRole("button",{name:"Done",exact:true}).click();
    await expect(dialog).toHaveCount(0);
  });
}
