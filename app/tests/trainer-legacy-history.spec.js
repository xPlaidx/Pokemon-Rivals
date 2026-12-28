import { test, expect } from "@playwright/test";
import { setup } from "../server/test-support/hoenn-journey.js";
import { GUEST_KEY } from "../src/guest.js";

test("Trainer Legacy displays provable historical milestones without assigning the current team to an old win", async ({page}) => {
  await page.setViewportSize({width:393,height:852});
  await page.emulateMedia({colorScheme:"dark",reducedMotion:"reduce"});
  const {store}=setup(), data=JSON.parse(store.getItem(GUEST_KEY)), p=data.player;
  Object.assign(p,{
    name:"Avery", regionsOpen:["johto","hoenn"], regionChampions:["kanto","johto"],
    timeline:[
      {kind:"badge", at:Date.UTC(2026,11,4,15), badge:"rising", name:"Rising Badge", leader:"Clair"},
      {kind:"champion", at:Date.UTC(2026,11,6,15), region:"johto"},
      {kind:"shiny", at:Date.UTC(2026,11,9,15), species:"Mareep"},
      {kind:"trade", at:Date.UTC(2026,11,10,15), with:"OtherTrainer", gave:"Abra", got:"Pidgey"},
    ],
  });
  delete p.trainerLegacy;
  await page.route("**/api/**", route=>route.abort());
  await page.addInitScript(({key,data})=>{
    localStorage.setItem(key,JSON.stringify(data));
    localStorage.setItem("rivals.mode","guest");
    localStorage.setItem("rivals.whats-changed.v1","999.0.0");
  },{key:GUEST_KEY,data});
  await page.goto("/");
  await page.getByRole("button",{name:/Trainer ID\. Press/}).click();
  const id=page.getByRole("dialog",{name:"Trainer ID"});
  await expect(id.getByRole("button",{name:"Adventure Log",exact:true})).toBeVisible();
  if(process.env.CAPTURE_LEGACY_HISTORY) {
    const box=await id.locator(".trainer-card-hero").boundingBox();
    await page.screenshot({path:"public/whats-new/3.6.3/Trainer-ID.png",clip:{x:0,y:Math.max(0,Math.round(box.y)-65),width:393,height:500},scale:"device",animations:"disabled"});
  }
  await id.getByRole("button",{name:"Adventure Log",exact:true}).click();
  await expect(page.getByText(/Johto Champion/)).toBeVisible();
  await expect(page.getByText(/Rising Badge/)).toBeVisible();
  await expect(page.getByText(/shiny Mareep/i)).toBeVisible();
  await expect(page.getByText("OtherTrainer")).toHaveCount(0);
  if(process.env.CAPTURE_LEGACY_HISTORY)
    await page.screenshot({path:"public/whats-new/3.6.3/Past-Milestones.png",clip:{x:0,y:0,width:393,height:500},scale:"device",animations:"disabled"});
  await page.getByRole("button",{name:"Back",exact:true}).click();
  await id.getByRole("button",{name:"Hall of Fame",exact:true}).click();
  const johto=page.locator(".legacy-panels .panel").filter({has:page.getByRole("heading",{name:"Johto Champion",exact:true})});
  await expect(johto).toContainText("Dec 6, 2026");
  await expect(johto).toContainText("Team not recorded");
  await expect(johto.locator(".legacy-snapshot")).toHaveCount(0);
});
