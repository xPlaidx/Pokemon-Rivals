import {test,expect} from "@playwright/test";
import {setup} from "../server/test-support/hoenn-journey.js";
import {GUEST_KEY} from "../src/guest.js";
import {PROJECTS} from "../shared/items.js";
import {regionBadges} from "../shared/region-progress.js";
import {specialOrdersView} from "../shared/special-orders.js";
import {MART} from "../shared/mart.js";
const now=Date.parse("2026-12-14T17:00:00Z");
function fixture(){
 const {store}=setup(),save=JSON.parse(store.getItem(GUEST_KEY)),p=save.player;
 Object.assign(p,{money:950000,balls:995,ultra:994,tickets:8,currentRegion:"sinnoh",regionsOpen:["johto","hoenn","sinnoh"],regionChampions:["kanto","johto","hoenn","sinnoh"],specialOrdersVersion:2,martOrderPolicy:1,badges:["kanto","johto","hoenn","sinnoh"].flatMap(r=>regionBadges(r).map(b=>b.id))});
 p.trainerBattles.rival.done=["champion","champion-johto","champion-hoenn","champion-sinnoh"];p.grandChampionAt=1;
 p.pokedex={...p.pokedex,caught:["Bulbasaur","Ivysaur","Venusaur","Charmander","Charmeleon","Charizard","Squirtle","Wartortle","Blastoise","Caterpie","Metapod","Butterfree","Weedle","Kakuna","Beedrill","Pidgey","Pidgeotto","Pidgeot","Rattata","Raticate"]};
 p.oak={projects:Object.fromEntries(PROJECTS.map(g=>[g.id,g.cost])),bonuses:Object.fromEntries(PROJECTS.map(g=>[g.id,true]))};
 Object.assign(p.items,{potion:999,hyperpotion:997,revive:999});
 const offer=specialOrdersView(p,now).offers.find(o=>o.quantity>1&&!["potion","hyperpotion","revive"].includes(o.item));
 p.items[offer.item]=999-1;
 return {save,offer};
}
async function enter(page,save){
 await page.clock.setFixedTime(now);await page.emulateMedia({colorScheme:"dark",reducedMotion:"reduce"});await page.route("**/api/**",r=>r.abort());
 await page.addInitScript(({save,key})=>{const p=save.player;localStorage.setItem("rivals.mode","guest");if(!localStorage.getItem(key))localStorage.setItem(key,JSON.stringify(save));localStorage.setItem("rivals.whats-changed.v1","999.9.9");localStorage.setItem("rivals.menuPreview.v1","1");localStorage.setItem("rivals.tipsSeen.v1",JSON.stringify(["pokemon","research","journal","quests","oak-lab","expeditions","items"]));localStorage.setItem(`rivals.finale.v1:${p.trainerId}:${p.grandChampionAt||0}`,"1");localStorage.setItem("rivals.finale.sinnoh.v1:"+p.trainerId,"1");localStorage.setItem("rivals.palette","rivals");localStorage.setItem("rivals.appearance","dark");localStorage.setItem(`rivals.home-supplies.v1:${p.trainerId||p.name}`,JSON.stringify(["basic","potion","ultra"]));},{save,key:GUEST_KEY});
 await page.goto("/");await expect(page.locator(".opening-animation")).toHaveCount(0);
 await page.getByRole("navigation",{name:"Main navigation"}).getByRole("button",{name:/^Items/}).click();
}
const read=page=>page.evaluate(key=>JSON.parse(localStorage.getItem(key)).player,GUEST_KEY);
test("near-capacity special order and premium crate show actual additions and complete",async({page},info)=>{
 const {save,offer}=fixture();await enter(page,save);
 await page.getByRole("tab",{name:/^Pokémart/}).click();
 const orders=page.getByRole("region",{name:"Special Orders"});
 await orders.getByRole("button",{name:/Special Orders/}).first().click();
 const buy=orders.getByRole("button",{name:new RegExp("Order "+offer.name)});
 await expect(buy).toBeEnabled();await buy.click();
 const order=page.getByRole("dialog",{name:"Confirm special order"});
 await expect(order.getByRole("status")).toContainText("Adds 1 of");
 await page.screenshot({path:info.outputPath("special-order-capped.png"),animations:"disabled",scale:"css"});
 const before=await read(page);
 await order.getByRole("button",{name:"Place order"}).click();await expect(order).toHaveCount(0);
 expect((await read(page)).items[offer.item]).toBe(999);expect((await read(page)).tickets).toBe(before.tickets-offer.tickets);
 const services=page.getByRole("region",{name:"Premium Services",exact:true});await services.getByRole("button",{name:/Premium Services/}).click();
 await services.getByRole("button",{name:/Review Expedition Supply Crate/}).click();
 const crate=page.getByRole("dialog",{name:"Review premium purchase"});
 await expect(crate.getByRole("status")).toContainText("Items above the Bag limit will be lost");
 await expect(crate.getByText("+5",{exact:true})).toBeVisible();await expect(crate.getByText("+0",{exact:true})).toBeVisible();
 await page.screenshot({path:info.outputPath("premium-crate-capped.png"),animations:"disabled",scale:"css"});
 await crate.getByRole("button",{name:"Purchase",exact:true}).click();await expect(crate).toHaveCount(0);
 const after=await read(page);expect(after.ultra).toBe(999);expect(after.items.hyperpotion).toBe(999);expect(after.items.revive).toBe(999);expect(after.money).toBe(before.money-110000);
});
test("restock skips full stacks and charges only what fits",async({page},info)=>{
 const {save}=fixture();await enter(page,save);
 const restock=page.getByRole("region",{name:"Restock favorites"});await restock.getByRole("button",{name:"Restock favorites"}).click();
 await restock.getByRole("textbox",{name:"Poké Ball quantity"}).fill("100");
 await restock.getByRole("textbox",{name:"Potion quantity"}).fill("100");
 await restock.getByRole("textbox",{name:"Ultra Ball quantity"}).fill("100");
 await restock.getByRole("button",{name:"Save quantities & review"}).click();
 const dialog=page.getByRole("dialog",{name:"Review restock"});
 await expect(dialog.getByText(/Skipped · no room or stock/)).toBeVisible();
 await expect(dialog.getByText(/Only 4 fit/)).toBeVisible();
 await expect(dialog.getByRole("textbox",{name:"Poké Ball quantity"})).toHaveValue("4");
 await expect(dialog.getByRole("textbox",{name:"Ultra Ball quantity"})).toHaveValue("5");
 await page.screenshot({path:info.outputPath("restock-capped.png"),animations:"disabled",scale:"css"});
 const before=await read(page);
 await dialog.getByRole("button",{name:/Confirm restock/}).click();await expect(dialog).toHaveCount(0);
 const after=await read(page);expect(after.balls).toBe(999);expect(after.ultra).toBe(999);expect(after.items.potion).toBe(999);expect(after.money).toBe(before.money-4*MART.basic.price-5*MART.ultra.price);
});
test("ordinary Pokémart Max never buys excess",async({page},info)=>{
 const {save}=fixture();await enter(page,save);
 await page.getByRole("tab",{name:/^Pokémart/}).click();
 const mart=page.locator(".mart-menu-preview");
 await mart.getByRole("combobox",{name:"Item category"}).selectOption("balls");
 const ball=mart.locator('li[data-item-id="basic"]');
 await ball.getByRole("button",{name:"Select Poké Ball",exact:true}).click();
 await ball.getByRole("button",{name:"Max",exact:true}).click();
 await expect(ball.getByRole("button",{name:/^Buy 4 now/})).toBeEnabled();
 await page.screenshot({path:info.outputPath("unit-purchase-safe-max.png"),animations:"disabled",scale:"css"});
 const before=await read(page);await ball.getByRole("button",{name:/^Buy 4 now/}).click();
 await expect.poll(async()=>(await read(page)).money).toBe(before.money-4*MART.basic.price);
 expect((await read(page)).balls).toBe(999);
});
