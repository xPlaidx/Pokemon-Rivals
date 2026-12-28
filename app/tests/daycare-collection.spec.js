import { test, expect } from "@playwright/test";
import { setup } from "../server/test-support/hoenn-journey.js";
import { GUEST_KEY } from "../src/guest.js";
import { changelog } from "../src/changelog.js";
const data=()=> {
 const {store}=setup(),save=JSON.parse(store.getItem(GUEST_KEY)),p=save.player,base=p.party[0],now=Date.now();
 Object.assign(p,{currentRegion:"kanto",regionsOpen:[],regionChampions:[],badges:[]});
 p.trainerBattles.rival.done=[];
 p.party=[{...base,id:"lead",species:"Blaziken",level:50},{...base,id:"day",species:"Mr. Mime",nickname:"Mr. Bubbles",level:50,shiny:true},{...base,id:"day2",species:"Cleffa",level:18,shiny:false},{...base,id:"normal",species:"Mr. Mime",level:29,shiny:false},{...base,id:"other",species:"Gengar",level:50,shiny:false}];
 p.teamIds=["lead"];p.boxSlots=Array(720).fill(null);p.boxSlots[0]="other";p.boxSlots[1]="day";p.boxSlots[2]="normal";p.boxSlots[3]="day2";
 p.daycare={pairs:[{a:"day",b:"day2",last:now,expAt:now}]};
 return save;
};
test("locked Day Care Pokémon keep their slots and cannot be selected or included in Select box", async ({page}, info)=>{
 await page.setViewportSize({width:Number(process.env.DAYCARE_VIEWPORT)||393,height:852});
 await page.emulateMedia({colorScheme:"dark",reducedMotion:"reduce"});
 await page.route("**/api/**",r=>r.abort());
 await page.addInitScript(({key,save,version})=>{
   if(!localStorage.getItem(key)) localStorage.setItem(key,JSON.stringify(save));
   localStorage.setItem("rivals.mode","guest");localStorage.setItem("rivals.whats-changed.v1",version);
   localStorage.setItem("rivals.tipsSeen.v1",JSON.stringify(["pokemon","eggs","daycare"]));
 },{key:GUEST_KEY,save:data(),version:changelog[0].version});
 await page.goto("/");
 await expect(page.locator(".opening-animation")).toHaveCount(0);
 for(const name of ["Got it","Later"]){const b=page.getByRole("button",{name,exact:true});if(await b.isVisible())await b.click();}
 await page.getByRole("navigation",{name:"Main navigation"}).getByRole("button",{name:"Pokémon",exact:true}).click();
 await page.getByRole("tab",{name:"Collection",exact:true}).click();
 const day=page.getByRole("button",{name:/Mr\. Mime, level 50, stored.*Day Care/});
 const normal=page.getByRole("button",{name:/Mr\. Mime, level 29, stored/});
 await expect(day).toBeVisible();await expect(day).toBeDisabled();await expect(day).toHaveAttribute("data-storage-index","1");
 await expect(day).toContainText("Day Care");await expect(normal).toBeEnabled();
 await page.screenshot({path:info.outputPath("Collection - Day Care.png"),animations:"disabled"});
 const label=day.locator(".daycare-collection-tag");
 expect(await label.evaluate(e=>e.scrollWidth<=e.clientWidth)).toBe(true);
 await page.getByRole("button",{name:"Select",exact:true}).click();
 await page.getByRole("button",{name:"Select box",exact:true}).click();
 await expect(page.locator(".release-count")).toHaveText("2 selected");
 await expect(day).toHaveAttribute("aria-pressed","false");
 await page.getByRole("button",{name:"Done",exact:true}).click();
 await page.getByRole("searchbox").fill("Mr. Bubbles");
 await expect(day).toBeVisible();await expect(normal).toHaveCount(0);
 await page.screenshot({path:info.outputPath("Search - Day Care.png"),animations:"disabled"});
 const save=await page.evaluate(key=>JSON.parse(localStorage.getItem(key)).player,GUEST_KEY);
 expect(save.boxSlots[1]).toBe("day");expect(save.daycare.pairs[0].a).toBe("day");
});
