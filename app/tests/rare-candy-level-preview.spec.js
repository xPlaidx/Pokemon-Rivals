import {test,expect} from "@playwright/test";
import {setup} from "../server/test-support/hoenn-journey.js";
import {GUEST_KEY} from "../src/guest.js";
const out=process.env.RIVALS_CANDY_PREVIEWS;
async function open(page,level=5){
 const {store}=setup(),data=JSON.parse(store.getItem(GUEST_KEY)),p=data.player;
 Object.assign(p,{currentRegion:"kanto",regionsOpen:[],regionChampions:[],badges:[],teamIds:["qa-0"]});
 p.trainerBattles.rival.done=[];p.items.rarecandy=817;
 Object.assign(p.party[0],{species:"Treecko",nickname:"Treecko",level,xp:0,shiny:true,heldItem:null,moves:[{id:"tackle"}],moveIds:["tackle"]});
 await page.clock.setFixedTime(new Date("2026-12-10T18:00:00Z"));
 await page.emulateMedia({colorScheme:"dark",reducedMotion:"reduce"});
 await page.route("**/api/**",r=>r.abort());
 await page.addInitScript(({data,key})=>{localStorage.setItem("rivals.mode","guest");localStorage.setItem(key,JSON.stringify(data));localStorage.setItem("rivals.menuPreview.v1","1");localStorage.setItem("rivals.whats-changed.v1","999.9.9");localStorage.setItem("rivals.appearance","dark");localStorage.setItem("rivals.tipsSeen.v1",JSON.stringify(["pokemon","journal","research","quests","friends","bag","items"]));},{data,key:GUEST_KEY});
 await page.goto("/");await expect(page.locator(".opening-animation")).toHaveCount(0);
}
const saved=page=>page.evaluate(key=>JSON.parse(localStorage.getItem(key)).player,GUEST_KEY);
async function verifyQuantity(page,frame,level,initial=1){
 const levelText=frame.locator(".rare-candy-level-preview");
 await expect(levelText).toHaveText(`Lv. ${level} → Lv. ${level+initial}`);
 await frame.getByRole("button",{name:"Increase Rare Candy quantity"}).click();
 await expect(levelText).toHaveText(`Lv. ${level} → Lv. ${level+2}`);
 await frame.getByRole("button",{name:"Decrease Rare Candy quantity"}).click();
 await expect(levelText).toHaveText(`Lv. ${level} → Lv. ${level+1}`);
 await frame.getByRole("button",{name:/^Rare Candy quantity: 1[.]/}).click();
 const input=frame.getByRole("textbox",{name:"Rare Candy quantity"});
 await input.fill("9");
 await expect(levelText).toHaveText(`Lv. ${level} → Lv. ${Math.min(100,level+9)}`);
 await input.press("Enter");
 await expect(frame.getByRole("button",{name:`Use ${Math.min(9,100-level)} Rare Candies`,exact:true})).toBeEnabled();
 expect((await saved(page)).items.rarecandy).toBe(817);
 expect((await saved(page)).party[0].level).toBe(level);
}
test("Inline Bag preview updates on +, − and typing; correct recipient and no premature spend",async({page})=>{
 await open(page);
 await page.getByRole("navigation",{name:"Main navigation"}).getByRole("button",{name:/^Items/}).click();
 const item=page.locator('.compact-item-entry[data-item-id="rarecandy"]');
 await item.getByRole("button",{name:/^Rare Candy/}).click();
 await item.getByRole("button",{name:"Find Pokémon",exact:true}).click();
 await page.getByRole("region",{name:"Choose an item recipient"}).getByRole("button",{name:/Treecko/}).click();
 await verifyQuantity(page,item,5);
 await item.scrollIntoViewIfNeeded();
 if(out)await item.screenshot({path:`${out}/Rare Candy Bag.png`,animations:"disabled"});
 await page.setViewportSize({width:320,height:700});
 const recipient=item.locator(".bag-selected-recipient");await expect.poll(()=>recipient.evaluate(e=>e.scrollWidth<=e.clientWidth+1)).toBe(true);
 await item.getByRole("button",{name:"Use 9 Rare Candies",exact:true}).click();
 await expect.poll(async()=> (await saved(page)).party[0].level).toBe(14);
 expect((await saved(page)).items.rarecandy).toBe(808);
});
test("Direct evolution shortcut preview, quantity cap and cancellation",async({page})=>{
 await open(page,5);await page.getByRole("navigation",{name:"Main navigation"}).getByRole("button",{name:"Pokémon",exact:true}).click();
 await page.locator(".pokemon-row").filter({hasText:"Treecko"}).click();
 await page.getByRole("button",{name:"Rare Candy for Grovyle"}).click();
 const modal=page.getByRole("dialog",{name:"Use Rare Candy"});
 await verifyQuantity(page,modal,5);
 if(out)await modal.screenshot({path:`${out}/Rare Candy popup.png`,animations:"disabled"});
 const qty=modal.getByRole("button",{name:/^Rare Candy quantity: 9[.]/});
 await qty.click();const input=modal.getByRole("textbox",{name:"Rare Candy quantity"});await input.fill("999");
 await expect(modal.locator(".rare-candy-level-preview")).toHaveText("Lv. 5 → Lv. 100");await input.press("Enter");
 await expect(modal.getByRole("button",{name:"Use 95 Rare Candies",exact:true})).toBeEnabled();
 await expect(modal.getByRole("button",{name:"Increase Rare Candy quantity"})).toBeDisabled();
 await page.setViewportSize({width:320,height:700});await expect.poll(()=>modal.evaluate(e=>e.scrollWidth<=e.clientWidth+1)).toBe(true);
 await modal.getByRole("button",{name:"Cancel",exact:true}).click();
 expect((await saved(page)).party[0].level).toBe(5);expect((await saved(page)).items.rarecandy).toBe(817);
});
