import {test,expect} from "@playwright/test";
import {battleRoomFixture} from "../server/test-support/battle-room-fixture.js";

test("Pyramid prints appear in Singles Passport and Trophy Room; existing doubles marks unchanged",async({page})=>{
 const cleanup=[];
 try{
 const f=await battleRoomFixture(fn=>cleanup.push(fn),{seedPlayer:p=>{
 p.regionChampions=["kanto","johto","hoenn","sinnoh"];p.regionsOpen=["johto","hoenn","sinnoh"];p.trainerBattles={trainers:{},rival:{done:["champion","champion-johto","champion-hoenn","champion-sinnoh"]}};p.tower={best:35,bp:20,symbols:{silver:true},pyramid:{best:10,bestAct:1,champions:[1],symbols:{silver:true},run:null}};
 }});
 const p=await f.ok("me",undefined,0);
 await page.clock.setFixedTime(new Date("2026-12-12T16:00:00Z"));await page.emulateMedia({reducedMotion:"reduce",colorScheme:"dark"});
 await page.route("**/api/**",async route=>{
 const req=route.request(),url=new URL(req.url()),r=await f.call(url.pathname.slice(5)+url.search,req.method()==="GET"?undefined:req.postDataJSON(),undefined,req.headers().authorization?.replace(/^Bearer /,""));
 if(r.data?.seasonView)r.data.seasonView.announcement=null;return route.fulfill(r.status===204?{status:204}:{status:r.status,json:r.data});
 });
 await page.addInitScript(({token,id})=>{Object.assign(localStorage,{"rivals.token":token,"rivals.token.server":"","rivals.palette":"rivals","rivals.appearance":"dark","rivals.whats-changed.v1":"999.9.9","rivals.refreshed-motion.v1":"0","rivals.tipsSeen.v1":JSON.stringify(["pokemon","research","journal","quests","friends","battle","oak-lab"])});localStorage.setItem("rivals.welcome.v1:"+id,"1");},{token:f.tokens[0],id:p.trainerId||p.name});
 await page.addLocatorHandler(page.getByRole("button",{name:"Got it",exact:true}),b=>b.click());
 await page.addLocatorHandler(page.getByRole("dialog").filter({has:page.getByRole("heading",{name:/Champion of Hoenn|Champion of Sinnoh|Grand Champion|Season/})}).getByRole("button",{name:"Continue",exact:true}),b=>b.click(),{noWaitAfter:true});
 await page.goto("/",{waitUntil:"domcontentloaded"});
 const nav=page.getByRole("navigation",{name:"Main navigation"});
 await nav.getByRole("button",{name:/^Battles/}).click();await page.getByRole("button",{name:"Explore the Frontier"}).click();
 const pyramid=page.getByRole("region",{name:"Battle Pyramid",exact:true});await expect(pyramid).toContainText("Silver Print");await expect(pyramid).not.toContainText("Gold Print");
 const passport=page.getByRole("button",{name:/Frontier Passport/});await expect(passport).toContainText("2/20 marks");await passport.click();
 const pagePassport=page.locator(".passport-page");await expect(pagePassport).toContainText("2 / 12 marks collected");
 const sheet=pagePassport.getByRole("region",{name:"Battle Pyramid",exact:true});await expect(sheet).toContainText("Best floor: 10");await expect(sheet).toContainText("Silver Print");await expect(sheet).toContainText("Defeat Act III Champion · floor 30");await expect(sheet.locator("[data-earned=true]")).toHaveCount(1);
 await sheet.evaluate(el=>el.scrollIntoView({block:"end"}));await page.waitForTimeout(250);if(process.env.PYRAMID_QA)await page.screenshot({path:process.env.PYRAMID_QA+"/passport-marks.png",scale:"css"});
 await pagePassport.getByRole("button",{name:"Doubles",exact:true}).click();await expect(pagePassport).toContainText("0 / 8 marks collected");await expect(sheet).toHaveCount(0);
 await pagePassport.getByRole("button",{name:"Back to Battle Frontier"}).click();
 await nav.getByRole("button",{name:/^Home/}).click();await page.getByRole("button",{name:/Trainer ID\. Press/}).click();
 const dialog=page.getByRole("dialog",{name:"Trainer ID",exact:true});await dialog.getByRole("button",{name:"Trophy Room",exact:true}).click();
 const row=dialog.getByRole("region",{name:"Frontier Records"});await expect(row).toContainText("Battle Pyramid");await expect(row).toContainText("Best floor: 10");await expect(row.locator("[aria-label='silver print']")).toHaveCount(1);await row.scrollIntoViewIfNeeded();
 if(process.env.PYRAMID_QA)await page.screenshot({path:process.env.PYRAMID_QA+"/trophy-marks.png",scale:"css"});
 }finally{for(const fn of cleanup.reverse())await fn();}
});
