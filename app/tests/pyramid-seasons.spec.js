import {hubOf,clickPyramidHubAction} from "./support/pyramid-hub.js";
import {test,expect} from "@playwright/test";
import {pyramidSeasonFixture} from "../server/test-support/pyramid-season-fixture.js";
const out=process.env.PYRAMID_SEASON_QA;
test("actual Seasons: separate daily Pyramid card, private ranking scope, unchanged featured goals and real entry",async({browser,baseURL})=>{
 test.setTimeout(90000);
 const clean=[];
 try{
  const s=await pyramidSeasonFixture(f=>clean.push(f));
  for(let i=0;i<3;i++){const p=s.raw(i);p.frontierSeasons={records:{"2027-01":{boards:{featured:i===0?7:0,pyramid:[12,18,22][i]},claimed:{},side:i===0?3:0,participants:[]}},welcomed:{"2027-01":true}};s.write(i,p);}
  const ctx=await browser.newContext({baseURL,viewport:{width:393,height:852},hasTouch:true,isMobile:true,colorScheme:"dark",reducedMotion:"reduce"});clean.push(()=>ctx.close());const page=await ctx.newPage();
  await page.clock.setFixedTime(s.now);
  const errors=[];page.setDefaultTimeout(12000);page.on("pageerror",e=>{errors.push(e.message);console.log("PAGE ERROR",e.message)});
  await page.route("**/api/**",async route=>{const r=route.request(),url=new URL(r.url());const reply=await s.call(url.pathname.replace("/api/","")+url.search,r.method()==="GET"?undefined:r.postDataJSON(),undefined,r.headers().authorization?.replace(/^Bearer /,""));await route.fulfill(reply.status===204?{status:204}:{status:reply.status,json:reply.data});});
  const p=await s.ok("me",undefined,0);
  await page.addInitScript(({token,id})=>{localStorage.setItem("rivals.token",token);localStorage.setItem("rivals.token.server","");localStorage.setItem("rivals.whats-changed.v1","999.9.9");localStorage.setItem("rivals.appearance","dark");localStorage.setItem("rivals.refreshed-motion.v1","0");localStorage.setItem(`rivals.welcome.v1:${id}`,"1");localStorage.setItem(`rivals.finale.v1:${id}:0`,"1");localStorage.setItem(`rivals.finale.sinnoh.v1:${id}`,"1");localStorage.setItem("rivals.tipsSeen.v1",JSON.stringify(["pokemon","research","journal","quests","friends","oak-lab"]));},{token:s.tokens[0],id:p.trainerId});
  await page.addLocatorHandler(page.getByRole("button",{name:"Got it",exact:true}),b=>b.click());
  await page.addLocatorHandler(page.locator(".region-unlock-backdrop:not(.grand-champion-backdrop)"),pop=>pop.getByRole("button",{name:"Later",exact:true}).click());
  await page.addLocatorHandler(page.locator(".grand-champion-backdrop").getByRole("button",{name:"Continue",exact:true}),b=>b.click(),{noWaitAfter:true});

  await page.addLocatorHandler(page.getByRole("dialog",{name:"Delibird Special Delivery"}).getByRole("button",{name:"Later",exact:true}),b=>b.click());
  await page.addLocatorHandler(page.getByRole("dialog",{name:/Season countdown|Season welcome|Season ending/}).getByRole("button",{name:"Continue",exact:true}),b=>b.click());
  await page.goto("/",{waitUntil:"domcontentloaded"});console.log("Loaded actual app");
  await page.getByRole("navigation",{name:"Main navigation"}).getByRole("button",{name:/^Battles/}).click();console.log("Battles");if(out)await page.screenshot({path:out+"/Navigation QA.png",scale:"css"});
  await page.getByRole("button",{name:"Explore the Frontier"}).click();console.log("Frontier");
  await page.locator(".season-tile").click();console.log("Seasons");
  await expect(page.getByRole("heading",{name:"Opening Bell"})).toBeVisible();
  const side=page.getByRole("region",{name:"Pyramid side challenge"});
  await expect(side.getByText("12 / 30",{exact:true})).toBeVisible();
  await expect(page.getByRole("button",{name:"Enter ranked challenge",exact:true})).toBeEnabled();
  await expect(side.getByRole("button",{name:"Enter daily Pyramid",exact:true})).toBeEnabled();
  await side.evaluate(e=>e.scrollIntoView({block:"center"}));
  if(out)await page.screenshot({path:out+"/Season Pyramid side challenge.png",scale:"css",animations:"disabled"});
  const tabs=page.getByRole("group",{name:"Season sections"});
  await tabs.getByRole("button",{name:"Goals",exact:true}).click();
  await expect(page.getByText("Beyond the Tower",{exact:true})).toBeVisible();
  await expect(page.getByText(/BP-eligible daily Pyramid expedition also count/)).toBeVisible();
  await page.getByText("Beyond the Tower",{exact:true}).evaluate(e=>e.scrollIntoView({block:"center"}));
  if(out)await page.screenshot({path:out+"/Season side goal.png",scale:"css",animations:"disabled"});
  await tabs.getByRole("button",{name:"Overview",exact:true}).click();
  await side.getByRole("button",{name:"View Pyramid rankings",exact:true}).click();
  await expect(page.getByRole("combobox",{name:"Leaderboard"})).toHaveValue("pyramid");
  await expect(page.getByRole("heading",{name:"Daily Pyramid",exact:true})).toBeVisible();
  const leaderboard=page.getByRole("combobox",{name:"Leaderboard"});
  // The board uses the shared Rivals selector rather than an unstyled native pill.
  for(const viewport of [{width:393,height:852},{width:320,height:568},{width:852,height:393}]){
    await page.setViewportSize(viewport);
    const bounds=await leaderboard.boundingBox();
    const appearance=await leaderboard.evaluate(el=>({appearance:getComputedStyle(el).appearance,border:getComputedStyle(el).borderTopStyle,background:getComputedStyle(el).backgroundColor,icon:!!el.closest(".app-select-control")?.querySelector("svg")}));
    expect(appearance.appearance).toBe("none");expect(appearance.border).toBe("solid");expect(appearance.background).not.toBe("rgba(0, 0, 0, 0)");expect(appearance.icon).toBe(true);
    expect(bounds.height).toBeGreaterThanOrEqual(44);expect(bounds.x).toBeGreaterThanOrEqual(0);expect(bounds.x+bounds.width).toBeLessThanOrEqual(viewport.width+1);
    await leaderboard.selectOption("featured");await expect(page.getByRole("heading",{name:"Opening Bell",exact:true})).toBeVisible();
    if(out)await page.screenshot({path:out+"/Featured rankings "+viewport.width+".png",scale:"css",animations:"disabled"});
    await leaderboard.selectOption("annual");await expect(page.getByRole("heading",{name:"2027 standings",exact:true})).toBeVisible();
    await leaderboard.selectOption("tower:singles");await expect(page.getByRole("heading",{name:"Ordinary Frontier",exact:true})).toBeVisible();
    await leaderboard.selectOption("pyramid");await expect(page.getByRole("heading",{name:"Daily Pyramid",exact:true})).toBeVisible();
  }
  await page.setViewportSize({width:393,height:852});
  await expect(page.getByText("PyramidFriend",{exact:true})).toBeVisible();
  await expect(page.getByText("PyramidOther",{exact:true})).toHaveCount(0);
  if(out)await page.screenshot({path:out+"/Season Pyramid rankings.png",scale:"css",animations:"disabled"});
  await page.getByRole("button",{name:"All trainers",exact:true}).click();
  await expect(page.getByText("PyramidOther",{exact:true})).toBeVisible();
  await expect(page.getByText("Season Champion",{exact:true})).toHaveCount(0);
  await tabs.getByRole("button",{name:"Overview",exact:true}).click();
  await side.getByRole("button",{name:"Enter daily Pyramid",exact:true}).click();
  await expect(hubOf(page)).toBeVisible();await hubOf(page).getByRole("button",{name:"Back to Frontier Seasons"}).click();await expect(side).toBeVisible();await side.getByRole("button",{name:"Enter daily Pyramid",exact:true}).click();await clickPyramidHubAction(page);
  const picker=page.getByRole("dialog",{name:"Enter the Battle Pyramid"});
  await expect(picker).toBeVisible();
  await expect(picker.getByRole("region",{name:"Your Pyramid team"})).toContainText("3/3 selected");
  const start=picker.getByRole("button",{name:"Start Climb",exact:true});await expect(start).toBeEnabled();
  if(out)await page.screenshot({path:out+"/Season Pyramid entry picker.png",scale:"css",animations:"disabled"});
  await start.click();
  await expect(page.getByRole("heading",{name:"Choose your boon"})).toBeVisible();
  const after=await s.ok("me",undefined,0);
  expect(after.tower.pyramid.run.rewardEligible).toBe(true);
  expect(after.seasonView.entryUsed).toBe(false);
  expect(after.tickets).toBe(0);
  expect(after.seasonView.active.facility).toBe("pyramid");
  expect(errors).toEqual([]);
 }finally{for(const f of clean.reverse())await f();}
});
