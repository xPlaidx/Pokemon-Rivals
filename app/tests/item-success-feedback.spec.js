import {test,expect} from "@playwright/test";
import {setup} from "../server/test-support/hoenn-journey.js";
import {GUEST_KEY} from "../src/guest.js";

const output=process.env.ITEM_RECEIPT_QA;
const saved=page=>page.evaluate(key=>JSON.parse(localStorage.getItem(key)).player,GUEST_KEY);
async function open(page,{off=false}={}){
 const {store}=setup(),data=JSON.parse(store.getItem(GUEST_KEY)),p=data.player;
 Object.assign(p,{currentRegion:"kanto",regionsOpen:[],regionChampions:[],badges:[],teamIds:["qa-0"],pokemonCandies:{Heracross:10}});
 p.trainerBattles.rival.done=[];
 Object.assign(p.items,{naturemint:2,abilitypill:2,leftovers:2,rarecandy:3,rustybottlecap:2});
 Object.assign(p.party[0],{species:"Heracross",nickname:"Heracross",ability:"Swarm",abilitySlot:0,nature:"Hardy",ivs:{hp:31,atk:0,def:20,spa:23,spd:15,spe:31},evs:{hp:10,atk:20,def:0,spa:0,spd:0,spe:0},trainedEvs:{hp:10,atk:20,def:0,spa:0,spd:0,spe:0},level:5,xp:0,shiny:true,heldItem:null,moves:[{id:"tackle"}],moveIds:["tackle"]});
 await page.clock.setFixedTime(new Date("2026-12-10T18:00:00Z"));
 await page.emulateMedia({colorScheme:"dark",reducedMotion:"reduce"});
 await page.route("**/api/**",r=>r.abort());
 await page.addInitScript(({data,key,off})=>{
   localStorage.setItem("rivals.mode","guest");localStorage.setItem(key,JSON.stringify(data));localStorage.setItem("rivals.menuPreview.v1","1");localStorage.setItem("rivals.whats-changed.v1","999.9.9");localStorage.setItem("rivals.appearance","dark");
   localStorage.setItem("rivals.tipsSeen.v1",JSON.stringify(["pokemon","journal","research","quests","friends","bag","items"]));
   localStorage.setItem("rivals.haptics.v1",off?"off":"light");
   localStorage.setItem("rivals.game-preferences.v1",JSON.stringify({inGameNotices:false,generalNotices:false}));
   window.receiptEvents=[];
   window.webkit={messageHandlers:{rivalsHaptic:{postMessage:strength=>window.receiptEvents.push({type:"haptic",strength})}}};
   window.addEventListener("rivals:notice",e=>{if(e.detail.category==="item-feedback")window.receiptEvents.push({type:"receipt",text:e.detail.text});});
 },{data,key:GUEST_KEY,off});
 await page.goto("/");await expect(page.locator(".opening-animation")).toHaveCount(0);
}
async function pick(page,id,label){
 const row=page.locator(`[data-item-id="${id}"].compact-item-entry`);
 if(await row.locator(".compact-item-summary").getAttribute("aria-expanded")!=="true")await row.getByRole("button",{name:new RegExp("^"+label)}).click();
 await row.getByRole("button",{name:"Find Pokémon",exact:true}).click();
 await page.getByRole("region",{name:"Choose an item recipient"}).getByRole("button",{name:/Heracross/}).click();
 return row;
}
const bag=page=>page.getByRole("navigation",{name:"Main navigation"}).getByRole("button",{name:/^Items/}).click();
const toast=page=>page.locator('.game-toast[data-notice-category="item-feedback"]');
const clearEvents=page=>page.evaluate(()=>window.receiptEvents=[]);
const events=page=>page.evaluate(()=>window.receiptEvents);
test("Nature Mint immediately applies, confirms in bottom toast, then emits success haptic",async({page})=>{
 await open(page);await bag(page);
 const item=await pick(page,"naturemint","Nature Mint");
 await item.getByRole("combobox",{name:"New Nature"}).selectOption("Adamant");
 expect((await saved(page)).items.naturemint).toBe(2);
 await expect(toast(page)).toHaveCount(0);await clearEvents(page);
 await item.getByRole("button",{name:"Use 1 Nature Mint"}).click();
 await expect(toast(page)).toContainText("Nature Mint used on Heracross · Adamant.");
 expect((await saved(page)).items.naturemint).toBe(1);expect((await saved(page)).party[0].nature).toBe("Adamant");
 await expect(page.locator("dialog[open]")).toHaveCount(0);
 await expect.poll(async()=>{const log=await events(page);const i=log.findIndex(e=>e.type==="receipt");return i>=0&&log.slice(i+1).some(e=>e.type==="haptic"&&e.strength==="light");}).toBe(true);
 const t=await toast(page).boundingBox();expect(t.y+t.height).toBeGreaterThan(650);await expect(toast(page)).toHaveCSS("pointer-events","none");
 if(output)await page.screenshot({path:`${output}/Nature Mint used.png`,animations:"disabled",scale:"css"});
});
test("Ability Pill shows new ability; free re-switch doesn't falsely say consumed",async({page})=>{
 await open(page);await bag(page);
 let item=await pick(page,"abilitypill","Ability Pill");
 await item.getByRole("button",{name:"Use 1 Ability Pill"}).click();
 await expect(toast(page)).toContainText("Ability Pill used on Heracross · Guts.");
 expect((await saved(page)).items.abilitypill).toBe(1);
 if(output)await page.screenshot({path:`${output}/Ability Pill used.png`,animations:"disabled",scale:"css"});
 await expect(toast(page)).toHaveCount(0,{timeout:4000});
 item=await pick(page,"abilitypill","Ability Pill");
 await item.getByRole("button",{name:"Use 1 Ability Pill"}).click();
 await expect(toast(page)).toContainText("Heracross: Swarm · No item consumed.");
 expect((await saved(page)).items.abilitypill).toBe(1);
});
test("Held item gives directly; haptics off still shows receipt",async({page})=>{
 await open(page,{off:true});await bag(page);
 const item=await pick(page,"leftovers","Leftovers");
 await clearEvents(page);await item.getByRole("button",{name:"Give item"}).click();
 await expect(toast(page)).toContainText("Heracross is holding Leftovers.");
 expect((await saved(page)).party[0].heldItem).toBe("leftovers");
 expect((await saved(page)).items.leftovers).toBe(1);
 expect((await events(page)).filter(e=>e.type==="haptic")).toHaveLength(0);
 if(output)await page.screenshot({path:`${output}/Held item given.png`,animations:"disabled",scale:"css"});
});
test("family candy remains one tap and shows precise EV gain",async({page})=>{
 await open(page);
 await page.locator(".home-party-sprites button").first().click();
 await page.getByRole("button",{name:/Candies/}).click();
 const panel=page.getByRole("region",{name:"Candy EV training"});
 await panel.getByRole("button",{name:"Increase candy quantity"}).click();
 await panel.getByRole("button",{name:"Use 2 candies · +8 EVs"}).click();
 await expect(toast(page)).toContainText("Heracross: +8 HP EVs · 2 candies used.");
 expect((await saved(page)).pokemonCandies.Heracross).toBe(8);
 expect((await saved(page)).party[0].trainedEvs.hp).toBe(18);
 if(output)await page.screenshot({path:`${output}/Family candy used.png`,animations:"disabled",scale:"css"});
});
