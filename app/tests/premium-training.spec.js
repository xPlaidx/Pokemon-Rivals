import {test,expect} from "@playwright/test";
import {setup} from "../server/test-support/hoenn-journey.js";
import {GUEST_KEY} from "../src/guest.js";
const out=process.env.RIVALS_TRAINING_PREVIEWS;
async function open(page,level=5){
 const {store}=setup(),data=JSON.parse(store.getItem(GUEST_KEY)),p=data.player;
 Object.assign(p,{currentRegion:"kanto",regionsOpen:[],regionChampions:[],badges:[],teamIds:["qa-0"]});
 p.trainerBattles.rival.done=[];p.items.rarecandy=817; p.items.rustybottlecap=2; p.items.mastertrainingcandy=2; p.items.competitivetrainingkit=2;
 Object.assign(p.party[0],{species:"Heracross",nickname:"Heracross",ability:"Swarm",abilitySlot:0,nature:"Hardy",ivs:{hp:31,atk:0,def:20,spa:23,spd:15,spe:31},evs:{hp:10,atk:20,def:0,spa:0,spd:0,spe:0},trainedEvs:{hp:10,atk:20,def:0,spa:0,spd:0,spe:0},level,xp:0,shiny:true,heldItem:null,moves:[{id:"tackle"}],moveIds:["tackle"]});
 await page.clock.setFixedTime(new Date("2026-12-10T18:00:00Z"));
 await page.emulateMedia({colorScheme:"dark",reducedMotion:"reduce"});
 await page.route("**/api/**",r=>r.abort());
 await page.addInitScript(({data,key})=>{localStorage.setItem("rivals.mode","guest");localStorage.setItem(key,JSON.stringify(data));localStorage.setItem("rivals.menuPreview.v1","1");localStorage.setItem("rivals.whats-changed.v1","999.9.9");localStorage.setItem("rivals.appearance","dark");localStorage.setItem("rivals.tipsSeen.v1",JSON.stringify(["pokemon","journal","research","quests","friends","bag","items"]));},{data,key:GUEST_KEY});
 await page.goto("/");await expect(page.locator(".opening-animation")).toHaveCount(0);
}
const saved=page=>page.evaluate(key=>JSON.parse(localStorage.getItem(key)).player,GUEST_KEY);
async function pick(page,id,name){
 await open(page,5);
 await page.getByRole("navigation",{name:"Main navigation"}).getByRole("button",{name:/^Items/}).click();
 const item=page.locator(`[data-item-id="${id}"].compact-item-entry`);
 await item.getByRole("button",{name:new RegExp("^"+name)}).click();
 await item.getByRole("button",{name:"Find Pokémon",exact:true}).click();
 await page.getByRole("region",{name:"Choose an item recipient"}).getByRole("button",{name:/Heracross/}).click();
 return item;
}
test("Rusty Cap shows selected IV, prevents zero and cancellation, and lowers only Speed",async({page})=>{
 const item=await pick(page,"rustybottlecap","Rusty Bottle Cap");
 const choose=item.getByRole("combobox",{name:"Stat to set to 0 IV"});
 const use=item.getByRole("button",{name:"Use 1 Rusty Bottle Cap"});
 await expect(use).toBeDisabled();await expect(choose.locator('option[value="atk"]')).toHaveAttribute("disabled","");
 await choose.selectOption("spe");await expect(item).toContainText("Speed IV: 31 → 0");
 if(out) {await page.setViewportSize({width:393,height:1400});await item.screenshot({path:`${out}/Rusty Bottle Cap.png`,animations:"disabled"});}
 const before=await saved(page);
 await use.click();await expect.poll(async()=> (await saved(page)).party[0].ivs.spe).toBe(0);
 const after=await saved(page);expect(after.items.rustybottlecap).toBe(before.items.rustybottlecap-1);expect(after.party[0].ivs).toEqual({...before.party[0].ivs,spe:0});expect(after.party[0].evs).toEqual(before.party[0].evs);
});
test("Master Training Candy previews bank gain, fills all six and preserves active EVs",async({page})=>{
 const item=await pick(page,"mastertrainingcandy","Master Training Candy");
 await expect(item).toContainText("30/1512 → 1512 earned EVs");
 if(out) {await page.setViewportSize({width:393,height:1400});await item.screenshot({path:`${out}/Master Training Candy.png`,animations:"disabled"});}
 const before=await saved(page);await item.getByRole("button",{name:"Use 1 Master Training Candy"}).click();
 await expect.poll(async()=>Object.values((await saved(page)).party[0].trainedEvs).reduce((a,b)=>a+b,0)).toBe(1512);
 const after=await saved(page);expect(after.items.mastertrainingcandy).toBe(before.items.mastertrainingcandy-1);expect(after.party[0].evs).toEqual(before.party[0].evs);
});
test("Competitive Training Kit selects IV, nature, ability, allocation and level",async({page})=>{
 const item=await pick(page,"competitivetrainingkit","Competitive Training Kit");
 const config=item.getByRole("region",{name:"Competitive training choices"});
 await expect(config).toContainText("Lv. 5 → Lv. 50");
 await config.getByRole("button",{name:"Speed IV 0",exact:true}).click();
 await config.getByRole("button",{name:"Attack IV 31",exact:true}).click();
 await config.getByRole("combobox",{name:"Nature",exact:true}).selectOption("Brave");
 await config.getByRole("combobox",{name:"Active ability",exact:true}).selectOption("Guts");
 await config.getByRole("spinbutton",{name:"HP active EV",exact:true}).fill("252");
 await config.getByRole("spinbutton",{name:"Attack active EV",exact:true}).fill("252");
 await config.getByRole("spinbutton",{name:"Sp. Def active EV",exact:true}).fill("6");
 await expect(config).toContainText("510/510 active EVs");
 await page.setViewportSize({width:320,height:800});
 expect(await config.evaluate(el=>el.scrollWidth<=el.clientWidth+1)).toBe(true);
 await page.setViewportSize({width:393,height:1450});
 await page.evaluate(()=>document.activeElement?.blur());
 if(out){await item.screenshot({path:`${out}/Competitive Training Kit.png`,animations:"disabled"});}
 const before=await saved(page);await item.getByRole("button",{name:"Use 1 Competitive Training Kit"}).click();
 await expect.poll(async()=> (await saved(page)).party[0].level).toBe(50);
 const after=await saved(page);const c=after.party[0];
 expect(after.items.competitivetrainingkit).toBe(before.items.competitivetrainingkit-1);
 expect(c.ivs.spe).toBe(0);expect(c.ivs.atk).toBe(31);expect(c.evs).toEqual({hp:252,atk:252,def:0,spa:0,spd:6,spe:0});expect(c.nature).toBe("Brave");expect(c.ability).toBe("Guts");expect(c.species).toBe(before.party[0].species);expect(c.moveIds).toEqual(before.party[0].moveIds);
});
