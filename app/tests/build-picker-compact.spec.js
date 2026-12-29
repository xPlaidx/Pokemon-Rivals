import {test,expect} from "@playwright/test";
import {battleRoomFixture} from "../server/test-support/battle-room-fixture.js";
import {mkdir,writeFile} from "node:fs/promises";
test("compact build grid in the actual roster picker",async({browser,baseURL})=>{
 test.setTimeout(90000);
 const out=process.env.BUILD_COMPARE_QA || test.info().outputPath("compact-picker");
 await mkdir(out,{recursive:true});
 const cleanup=[],group="Singles";
 try {
  const fixture=await battleRoomFixture(fn=>cleanup.push(fn));
  const samples=["Rain support","Bulky lead","Sunlight wall","Fast utility","Status pivot","Dragon counter","Focus Sash scout","Physical tank","Speed control","Mixed attacker","Trick Room support","Competitive lead"];
  for(let i=0;i<samples.length;i++) await fixture.ok("builds/save",{pokemonId:"LobbyHost-"+(i%7),name:samples[i],moves:["tackle"],...(i%2?{item:"liechiberry"}:{})},0);
  await fixture.ok("buildteams/save",{name:"Six Stack",slots:Array.from({length:6},(_,i)=>({pokemonId:"LobbyHost-"+i}))},0);
  const open=async(index,viewport)=>{
    const context=await browser.newContext({baseURL,viewport,isMobile:true,hasTouch:true,colorScheme:"dark",reducedMotion:"reduce"});
    cleanup.push(()=>context.close());
    const page=await context.newPage();
    page.setDefaultTimeout(15000);
    page.on("pageerror",e=>console.log("PAGE ERROR",e.message));
    await page.clock.setFixedTime(new Date("2026-12-12T16:00:00Z"));
    await page.route("**/api/**",async route=>{
      const r=route.request(),url=new URL(r.url()),path=url.pathname.replace("/api/","")+url.search;
      const result=await fixture.call(path,r.method()==="GET"?undefined:r.postDataJSON(),undefined,r.headers().authorization?.replace(/^Bearer /,""));
      await route.fulfill(result.status===204?{status:204}:{status:result.status,json:result.data});
    });
    const profile=await fixture.ok("me",undefined,index);
    await page.addInitScript(({token,id})=>{
      localStorage.setItem("rivals.token",token);localStorage.setItem("rivals.token.server","");
      localStorage.setItem("rivals.whats-changed.v1","999.9.9");localStorage.setItem("rivals.appearance","dark");
      localStorage.setItem("rivals.refreshed-motion.v1","0");localStorage.setItem(`rivals.welcome.v1:${id}`,"1");
      localStorage.setItem("rivals.tipsSeen.v1",JSON.stringify(["pokemon","research","journal","quests","friends"]));
    },{token:fixture.tokens[index],id:profile.trainerId||profile.name});
    await page.addLocatorHandler(page.getByRole("button",{name:"Got it",exact:true}),b=>b.click());
    await page.addLocatorHandler(page.locator(".region-unlock-backdrop"),async popup=>popup.getByRole("button",{name:"Later",exact:true}).click());
    await page.addLocatorHandler(page.getByRole("dialog",{name:"Delibird Special Delivery"}).getByRole("button",{name:"Later",exact:true}),async b=>b.click());
    await page.addLocatorHandler(page.getByRole("dialog",{name:/Season countdown|Season welcome|Season ending/}).getByRole("button",{name:"Continue",exact:true}),async b=>b.click());
    await page.goto("/");
    
    await page.getByRole("navigation",{name:"Main navigation"}).getByRole("button",{name:/^Battles/}).click();
    await expect(page.getByRole("region",{name:"Battle Rooms"}).getByRole("button",{name:group,exact:true})).toBeVisible();
    return page;
  };

  const host=await open(0,{width:393,height:852});
  const rooms=host.getByRole("region",{name:"Battle Rooms"});
  await rooms.getByRole("button",{name:"Singles",exact:true}).click();
  await rooms.getByRole("button",{name:"Open Singles room"}).click();
  const picker=host.getByRole("dialog",{name:"Singles room"});
  const grid=picker.locator(".ct-build-grid");
  await expect(grid.locator(".ct-build-pick")).toHaveCount(samples.length);
  const measures=[];
  const capture=async(name)=>{
    await host.evaluate(()=>document.fonts.ready);
    await picker.locator(".team-setup-body").evaluate(el=>el.scrollTop=0);
    const measure=await grid.evaluate(el=>{
      const body=el.closest(".team-setup-body").getBoundingClientRect();
      const r=[...el.children].map(c=>({height:Math.round(c.getBoundingClientRect().height),top:c.getBoundingClientRect().top,bottom:c.getBoundingClientRect().bottom,width:c.getBoundingClientRect().width,overflow:c.scrollWidth>c.clientWidth+1}));
      return {columns:getComputedStyle(el).gridTemplateColumns,medianHeight:r.map(x=>x.height).sort((a,b)=>a-b)[Math.floor(r.length/2)],totalHeight:Math.round(el.getBoundingClientRect().height),fullyVisible:r.filter(x=>x.top>=body.top&&x.bottom<=body.bottom).length,partlyVisible:r.filter(x=>x.top<body.bottom&&x.bottom>body.top).length,overflow:r.some(x=>x.overflow)};
    });
    measures.push({name,...measure});
    await host.screenshot({path:out+"/"+name+".png",animations:"disabled",scale:"css"});
  };
  await capture("393px - shipped compact");
  await expect(grid.locator("button").first()).toBeEnabled();
  await grid.locator("button").first().click();
  await expect(grid.locator("button").first()).toHaveAttribute("aria-pressed","true");
  await expect(grid.locator(".team-picked-order")).toHaveCount(1);
  await grid.locator("button").first().click();
  await host.setViewportSize({width:320,height:650});
  await capture("320px - shipped compact");
  for(const m of measures){
    expect(m.columns.trim().split(/\s+/)).toHaveLength(2);
    expect(m.overflow).toBe(false);
    expect(m.medianHeight).toBeGreaterThanOrEqual(44);
    expect(m.medianHeight).toBeLessThan(110);
  }
  await host.setViewportSize({width:852,height:393});
  await capture("landscape - unchanged");
  expect(measures[2].overflow).toBe(false);
  await writeFile(out+"/final-measurements.json",JSON.stringify(measures,null,2));
  console.log(JSON.stringify(measures));
 }finally{for(const fn of cleanup.reverse())await fn();}
});
