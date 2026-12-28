import {test,expect} from "@playwright/test";
import {setup} from "../server/test-support/hoenn-journey.js";
import {GUEST_KEY} from "../src/guest.js";
import {seasonView} from "../shared/frontier-seasons.js";
test("unclaimed Christmas gift does not suppress opening-day season welcome",async({page})=>{
 const now=Date.UTC(2027,0,1,15);
 const {store}=setup(),d=JSON.parse(store.getItem(GUEST_KEY));
 Object.assign(d.player,{money:450000,simulated:false,starterPending:false,rivalPending:false,regionChampions:[],regionsOpen:["johto","hoenn"]});
 d.player.trainerBattles.rival.done=[];d.player.badges=[];
 d.player.seasonView=seasonView(d.player,now);
 expect(d.player.seasonView.announcement.kind).toBe("welcome");
 await page.clock.setFixedTime(new Date(now));
 await page.route("**/api/**",r=>r.abort());
 await page.addInitScript(({d,key})=>{
   localStorage.setItem("rivals.mode","guest");localStorage.setItem(key,JSON.stringify(d));
   localStorage.setItem("rivals.whats-changed.v1","999.9.9");
   localStorage.setItem("rivals.tipsSeen.v1",JSON.stringify(["items","journal","research","pokemon","quests"]));
 },{d,key:GUEST_KEY});
 await page.goto("/");
 const gift=page.getByRole("dialog",{name:"Delibird Special Delivery"});
 await expect(gift).toBeVisible();
 await gift.getByRole("button",{name:"Later"}).click();
 await expect(gift).toHaveCount(0);
 await expect(page.getByRole("dialog",{name:"Season welcome"})).toContainText("WELCOME TO SEASON 1");
 await expect(page.locator(".christmas-home-card")).toBeVisible();
 await expect(page.locator(".christmas-season")).toHaveCount(0);
});
