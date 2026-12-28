import {test,expect} from "@playwright/test";
import {setup} from "../server/test-support/hoenn-journey.js";
import {GUEST_KEY} from "../src/guest.js";
import {PROJECTS} from "../shared/items.js";
import {regionBadges} from "../shared/region-progress.js";
const now=Date.parse("2026-12-08T15:00:00Z");
function fixture(champion=true,cosmetics=false){
 const {store}=setup(),d=JSON.parse(store.getItem(GUEST_KEY)),p=d.player;
 Object.assign(p,{money:950000,ultra:200,tickets:8,currentRegion:"sinnoh",regionsOpen:["johto","hoenn","sinnoh"],regionChampions:champion?["kanto","johto","hoenn","sinnoh"]:["kanto","johto","hoenn"],specialOrdersVersion:2,martOrderPolicy:1,badges:["kanto","johto","hoenn","sinnoh"].flatMap(r=>regionBadges(r).map(b=>b.id))});
 p.trainerBattles.rival.done=champion?["champion","champion-johto","champion-hoenn","champion-sinnoh"]:["champion","champion-johto","champion-hoenn"];p.grandChampionAt=1;
 p.oak={projects:Object.fromEntries(PROJECTS.map(g=>[g.id,g.cost])),bonuses:Object.fromEntries(PROJECTS.map(g=>[g.id,true]))};
 p.party.push({...structuredClone(p.party[0]),id:"camp-bagon",species:"Bagon",level:21,xp:0,growthVersion:1,nickname:"Bagon",nature:"Adamant",ability:"Rock Head",moveIds:["bite","leer","headbutt","rage"],learnedMoveIds:["bite","leer","headbutt","rage"]});
 p.party.push({...structuredClone(p.party[0]),id:"camp-shinx",species:"Shinx",level:24,xp:0,growthVersion:1,nickname:"Shinx",moveIds:["tackle"],learnedMoveIds:["tackle"]});
 p.party.push({...structuredClone(p.party[0]),id:"camp-dragonite",species:"Dragonite",level:50,xp:0,growthVersion:1,nickname:"Dragonite",moveIds:["tackle"],learnedMoveIds:["tackle"]});
 p.quests={totals:{},caughtLegends:["articuno","zapdos","mewtwo","dialga"]};
 if(cosmetics)p.premiumServices={owned:{"platinum-card":true,"legendary-gallery":true,"hall-of-legends":true},equipped:{"platinum-card":true,"legendary-gallery":true,"hall-of-legends":true}};
 return d;
}
async function enter(page,save){
 await page.clock.setFixedTime(new Date(now));await page.emulateMedia({colorScheme:"dark",reducedMotion:"reduce"});await page.route("**/api/**",r=>r.abort());
 await page.addInitScript(save=>{const p=save.player;localStorage.setItem("rivals.mode","guest");if(!localStorage.getItem("rivals.guest.v1"))localStorage.setItem("rivals.guest.v1",JSON.stringify(save));localStorage.setItem("rivals.whats-changed.v1","999.9.9");localStorage.setItem("rivals.menuPreview.v1","1");localStorage.setItem("rivals.tipsSeen.v1",JSON.stringify(["pokemon","research","journal","quests","oak-lab","expeditions"]));localStorage.setItem(`rivals.finale.v1:${p.trainerId}:${p.grandChampionAt||0}`,"1");localStorage.setItem("rivals.finale.sinnoh.v1:"+p.trainerId,"1");localStorage.setItem("rivals.palette","rivals");localStorage.setItem("rivals.appearance","dark");},save);
 await page.goto("/");await expect(page.locator(".opening-animation")).toHaveCount(0);
}
async function mart(page){
 await page.getByRole("navigation",{name:"Main navigation"}).getByRole("button",{name:/^Items/}).click();
 await page.getByRole("tab",{name:/^Pokémart/}).click();
 return page.getByRole("region",{name:"Premium Services",exact:true});
}
const read=page=>page.evaluate(()=>JSON.parse(localStorage.getItem("rivals.guest.v1")).player);
const shot=async(page,name)=>{await page.waitForTimeout(200);await page.screenshot({path:"../qa/"+name+".png",animations:"disabled"});};
test("Champion-only Premium Services: actual crate purchase and Training Camp selection, reservation, countdown and collect",async({page})=>{
 await enter(page,fixture());const services=await mart(page);await services.getByRole("button",{name:/Premium Services/}).click();
 await expect(services.getByText("Expedition Supply Crate",{exact:true})).toBeVisible();await expect(services.getByText("Legendary Gallery",{exact:true})).toHaveCount(0);await expect(services.getByText("Hall of Legends",{exact:true})).toHaveCount(0);await expect(services.getByText("Platinum trainer-card finish",{exact:true})).toHaveCount(0);await shot(page,"premium-services");
 await services.getByRole("button",{name:/Review Expedition Supply Crate/}).click();const dialog=page.getByRole("dialog",{name:"Review premium purchase"});await expect(dialog.getByText("Ultra Balls",{exact:true})).toBeVisible();await shot(page,"premium-crate-review");
 let before=await read(page);await dialog.getByRole("button",{name:"Purchase",exact:true}).click();await expect(dialog).toHaveCount(0);
 expect((await read(page)).money).toBe(before.money-110000);expect((await read(page)).ultra).toBe(before.ultra+100);
 const campButton=services.getByRole("button",{name:/Review Training Camp/});
 const campPicker=page.getByRole("dialog",{name:"Choose Training Camp Pokémon"});
 await campButton.click();await expect(campPicker).toBeVisible();
 await expect(campPicker.getByRole("searchbox",{name:"Search Pokémon"})).toBeVisible();
 await expect(campPicker.getByRole("button",{name:"Previous box"})).toBeVisible();
 await expect(campPicker.getByRole("button",{name:/Dragonite, level 50/})).toBeDisabled();
 const originalMoney=(await read(page)).money;
 await shot(page,"premium-training-collection");
 for(const viewport of [{width:320,height:680},{width:852,height:393}]){
   await page.setViewportSize(viewport);
   await expect.poll(()=>campPicker.evaluate(el=>el.scrollWidth<=el.clientWidth+1)).toBe(true);
   await expect(campPicker.getByRole("searchbox",{name:"Search Pokémon"})).toBeVisible();
 }
 await page.setViewportSize({width:393,height:852});
 await campPicker.getByRole("button",{name:"Back to Pokémart"}).click();
 await expect(campPicker).toHaveCount(0);expect((await read(page)).money).toBe(originalMoney);
 await campButton.click();
 await campPicker.getByRole("searchbox",{name:"Search Pokémon"}).fill("Shinx");
 await campPicker.getByRole("button",{name:/Shinx, level 24/}).click();
 await expect(dialog.getByLabel("Selected Training Camp Pokémon")).toContainText("Shinx");
 expect((await read(page)).premiumServices?.camp||null).toBeNull();
 await dialog.getByRole("button",{name:"Change",exact:true}).click();
 await expect(campPicker).toBeVisible();
 await campPicker.getByRole("button",{name:"Back to Training Camp review"}).click();
 await expect(dialog.getByLabel("Selected Training Camp Pokémon")).toContainText("Shinx");
 await dialog.getByRole("button",{name:"Change",exact:true}).click();
 await campPicker.getByRole("searchbox",{name:"Search Pokémon"}).fill("Bagon");
 await campPicker.getByRole("button",{name:/Bagon, level 21/}).click();
 await expect(dialog.getByLabel("Selected Training Camp Pokémon")).toContainText("Lv. 21 → Lv. 50");
 expect((await read(page)).money).toBe(originalMoney);
 await shot(page,"premium-training-review");
 before=await read(page);await dialog.getByRole("button",{name:"Purchase",exact:true}).click();await expect(dialog).toHaveCount(0);
 await expect(services.getByRole("button",{name:"Collect Pokémon"})).toBeDisabled();
 await expect(services.getByRole("timer")).toHaveText("Returns in 08:00:00");await shot(page,"premium-camp-active");
 expect((await read(page)).money).toBe(before.money-150000);expect((await read(page)).premiumServices.camp.pokemonId).toBe("camp-bagon");
 await page.clock.setFixedTime(new Date(now+8*3600000));
 await expect(services.getByRole("button",{name:"Collect Pokémon"})).toBeEnabled();await shot(page,"premium-camp-ready");
 await services.getByRole("button",{name:"Collect Pokémon"}).click();
 await expect.poll(async()=>(await read(page)).party.find(c=>c.id==="camp-bagon").level).toBe(50);
 expect((await read(page)).premiumServices.camp).toBeNull();
 await page.setViewportSize({width:320,height:740});await expect.poll(()=>services.evaluate(e=>e.scrollWidth<=e.clientWidth+1)).toBe(true);
});
for(const [id,title,price] of [["platinum-card","Platinum trainer-card finish",250000],["legendary-gallery","Legendary Gallery",500000],["hall-of-legends","Hall of Legends",750000]]){
test(`Trainer ID purchase and toggle: ${title}`,async({page})=>{
 await enter(page,fixture());await page.getByRole("button",{name:/Trainer ID\. Press/}).click();
 const card=page.getByRole("dialog",{name:"Trainer ID",exact:true});
 const cosmetics=card.getByRole("region",{name:"Cosmetics",exact:true});
 await cosmetics.getByRole("button",{name:/Cosmetics/}).click();
 await expect(cosmetics.getByText(title,{exact:true})).toBeVisible();
 await cosmetics.scrollIntoViewIfNeeded();
 if(id==="platinum-card")await shot(page,"trainer-id-cosmetics");
 const review=cosmetics.getByRole("button",{name:new RegExp("Review "+title)});
 await review.click();const dialog=page.getByRole("dialog",{name:"Review premium purchase"});
 await expect(dialog).toBeVisible();
 if(id==="platinum-card"){await shot(page,"trainer-id-cosmetics-confirm");await page.keyboard.press("Escape");await expect(dialog).toHaveCount(0);await expect(card).toBeVisible();await review.click();}
 await dialog.getByRole("button",{name:"Purchase",exact:true}).click();
 await expect(dialog).toHaveCount(0);await expect(card).toBeVisible();
 await expect(cosmetics.getByRole("button",{name:"Remove "+title})).toBeVisible();
 expect((await read(page)).money).toBe(950000-price);
 if(id==="platinum-card"){await expect(page.locator('.trainer-card-popup[data-premium-card="platinum"]')).toBeVisible();await shot(page,"premium-platinum-card");}
 await cosmetics.getByRole("button",{name:"Remove "+title}).click();
 await expect(cosmetics.getByRole("button",{name:"Equip "+title})).toBeVisible();
 expect((await read(page)).premiumServices.equipped[id]).toBe(false);
 if(id==="platinum-card")await expect(page.locator('.trainer-card-popup[data-premium-card="platinum"]')).toHaveCount(0);
 await cosmetics.getByRole("button",{name:"Equip "+title}).click();
 await expect(cosmetics.getByRole("button",{name:"Remove "+title})).toBeVisible();
 expect((await read(page)).premiumServices.equipped[id]).toBe(true);
 expect((await read(page)).money).toBe(950000-price);
});
}
test("Gallery and Hall of Legends are actual caught collection and theme; early accounts see no paid service",async({page})=>{
 await enter(page,fixture(true,true));await page.getByRole("button",{name:/Trainer ID\. Press/}).click();
 const card=page.getByRole("dialog",{name:"Trainer ID",exact:true});await card.getByRole("button",{name:"Trophy Room",exact:true}).click();
 await expect(page.locator('.trophy-room[data-premium-theme="hall-of-legends"]')).toBeVisible();
 await expect(page.getByRole("region",{name:"Legendary Gallery"}).getByText("Articuno",{exact:true})).toBeVisible();await shot(page,"premium-hall-gallery");
});
test("Unqualified player has no Premium Services section",async({page})=>{await enter(page,fixture(false));await mart(page);await expect(page.getByRole("region",{name:"Premium Services",exact:true})).toHaveCount(0);await page.getByRole("navigation",{name:"Main navigation"}).getByRole("button",{name:/^Home/}).click();await page.getByRole("button",{name:/Trainer ID\. Press/}).click();await expect(page.getByRole("region",{name:"Cosmetics",exact:true})).toHaveCount(0);});
