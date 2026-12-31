import {test,expect} from "@playwright/test";
import {setup} from "../server/test-support/hoenn-journey.js";
import {GUEST_KEY,SIMULATED_KEY} from "../src/guest.js";
test("format appears only in supported pickers, with four slots and separate records",async({page},info)=>{
 const {store}=setup(),save=JSON.parse(store.getItem(GUEST_KEY));
 Object.assign(save.player,{simulated:true,simRegionLock:true,currentRegion:"kanto",regionsOpen:[],regionChampions:[]});
 save.player.badges=[];save.player.trainerBattles.rival.done=[];
 save.player.tower={bp:40,best:14,symbols:{},run:null,doubles:{best:7,symbols:{}}};
 await page.addInitScript(({save,key})=>{
  localStorage.setItem("rivals.mode","simulated");localStorage.setItem(key,JSON.stringify(save));
  localStorage.setItem("rivals.whats-changed.v1","999.9.9");localStorage.setItem("rivals.palette","rivals");localStorage.setItem("rivals.tipsSeen.v1",JSON.stringify(["pokemon","research","journal","quests","friends"]));
  localStorage.setItem("rivals.egg-notice.v1:simulated:"+(save.player.trainerId||save.player.name),"99");
 },{save,key:SIMULATED_KEY});
 await page.emulateMedia({colorScheme:"dark",reducedMotion:"reduce"});
 await page.goto("/",{waitUntil:"domcontentloaded"});
 const close=page.getByRole("button",{name:"Close what's changed"});if(await close.isVisible())await close.click();
 const later=page.getByRole("button",{name:"Later",exact:true});if(await later.isVisible())await later.click();
 await page.getByRole("navigation",{name:"Main navigation"}).getByRole("button",{name:/^Battles/}).click();
 await page.getByRole("button",{name:"Explore the Frontier"}).click();
 await expect(page.getByRole("group",{name:"Battle format"})).toHaveCount(0);
 for(const name of ["Battle Tower","Battle Castle","Battle Arcade"]){
  await page.getByRole("region",{name,exact:true}).getByRole("button").first().click();
  const picker=page.getByRole("dialog",{name:"Enter the "+name});
  await expect(picker.getByRole("button",{name:"Singles"})).toBeVisible();
  await picker.getByRole("button",{name:"Doubles"}).click();
  await expect(picker.locator(".ix-slot")).toHaveCount(4);
  await expect(picker.getByText("Reserves",{exact:true})).toBeVisible();
  if(name==="Battle Tower"){await expect(picker.getByText(/Doubles best streak: 7/)).toBeVisible();await page.screenshot({path:info.outputPath("doubles-tower-picker.png"),animations:"disabled",scale:"css"});}
  await picker.getByRole("button",{name:"Singles"}).click();
  await expect(picker.locator(".ix-slot")).toHaveCount(3);
  await picker.getByRole("button",{name:"Close",exact:true}).click();
 }
 await page.getByRole("region",{name:"Battle Hall",exact:true}).getByRole("button").first().click();
 const hall=page.getByRole("dialog",{name:"Enter the Battle Hall"});
 await expect(hall.getByRole("group",{name:"Battle format"})).toHaveCount(0);
 await hall.getByRole("button",{name:"Close",exact:true}).click();
 await page.getByRole("button",{name:"Back to Battles"}).click();
 await page.getByRole("button",{name:"View tournaments"}).click();
 await expect(page.getByRole("group",{name:"Battle format"})).toHaveCount(0);
 await page.getByRole("button",{name:/Kanto Cup/}).click();
 await page.getByRole("button",{name:"Enter cup"}).click();
 const cup=page.getByRole("dialog",{name:"Choose a tournament team"});
 await cup.getByRole("button",{name:"Doubles"}).click();
 await expect(cup.locator(".ix-slot")).toHaveCount(4);
 await page.screenshot({path:info.outputPath("doubles-cup-picker.png"),animations:"disabled",scale:"css"});
 await cup.getByRole("button",{name:"Close team picker"}).click();
 await page.getByRole("button",{name:"Back to Battles"}).click();
 await page.getByRole("button",{name:"Explore the Frontier"}).click();
 await page.getByRole("region",{name:"Battle Factory",exact:true}).getByRole("button").first().click();
 await page.getByRole("dialog",{name:"Choose your rental format"}).getByRole("button",{name:"Doubles"}).click();
 await expect(page.getByText(/Four rentals/)).toBeVisible();
 await page.getByRole("button",{name:"Choose rentals"}).click();
 await expect(page.getByText(/Pick 4 of these 6/)).toBeVisible();
});

// This suite exercises subsequent visits; the dedicated guide suite covers the first-read gate.
test.beforeEach(async({page})=>{await page.addLocatorHandler(page.locator(".frontier-guide").getByRole("button",{name:"Continue",exact:true}),button=>button.click());});
