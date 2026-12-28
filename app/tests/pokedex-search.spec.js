import { expect, test } from "@playwright/test";
import { setup } from "../server/test-support/hoenn-journey.js";
import { GUEST_KEY } from "../src/guest.js";
import { changelog } from "../src/changelog.js";
import { regionalDex } from "../shared/region-progress.js";
const nav=(page,name)=>page.getByRole("navigation",{name:"Main navigation"}).getByRole("button",{name:new RegExp("^"+name+"(?:,|$)")});
const search=page=>page.getByRole("searchbox",{name:"Search Pokédex"});
async function openDex(page,remember=false){
 const { store } = setup(), data=JSON.parse(store.getItem(GUEST_KEY)),p=data.player;
 Object.assign(p,{currentRegion:"johto",regionsOpen:["johto"],regionChampions:[],badges:[]});
 p.trainerBattles.rival.done=["champion"];
 p.pokedex={...p.pokedex,seen:["bulbasaur","charmander","charmeleon","charizard","mr-mime","chikorita"],caught:["charmander","charizard","bulbasaur","chikorita"],shiny:["charizard"]};
 p.items.shinycharm=1;
 await page.clock.setFixedTime(new Date("2026-12-10T15:00:00Z"));
 await page.route("**/api/**", route=>route.abort());
 await page.addInitScript(({data,key,version,remember})=>{
   localStorage.setItem("rivals.mode","guest");
   if(!localStorage.getItem(key)) localStorage.setItem(key,JSON.stringify(data));
   localStorage.setItem("rivals.whats-changed.v1",version);
   localStorage.setItem("rivals.tipsSeen.v1",JSON.stringify(["pokemon","items"]));
   if(remember) localStorage.setItem("rivals.collection.preferences.v1:"+JSON.stringify(["guest",data.player.trainerId]),JSON.stringify({rememberTab:true}));
 },{data,key:GUEST_KEY,version:changelog[0].version,remember});
 await page.goto("/");
 for(const label of ["Got it","Later"]){const b=page.getByRole("button",{name:label,exact:true});if(await b.isVisible())await b.click();}
 await nav(page,"Pokémon").click();
 const tab=page.getByRole("tab",{name:"Pokédex",exact:true});
 if(await tab.getAttribute("aria-selected")!=="true")await tab.click();
}
test("National search matches partial names, exact padded numbers, preserves hidden entries and combines with Seen/Shiny filters",async({page})=>{
 await page.emulateMedia({colorScheme:"dark"});
 await openDex(page);
 const rows=page.locator(".dex-row");
 await search(page).fill("Char");
 await expect(rows).toHaveCount(3);
 if(process.env.RIVALS_DEX_PREVIEW){await search(page).blur();await page.screenshot({path:process.env.RIVALS_DEX_PREVIEW+"/Pokedex search.png",animations:"disabled"});}
 await page.getByRole("button",{name:/^Seen/}).click();
 await expect(rows).toHaveCount(1);
 await expect(rows.first()).toHaveAccessibleName(/Charmeleon/);
 await rows.first().click();
 await page.getByRole("button",{name:"Back to Pokédex"}).click();
 await expect(search(page)).toHaveValue("Char");
 await page.getByRole("button",{name:/^Seen/}).click();
 await search(page).fill("#004");
 await expect(rows).toHaveCount(1);
 await expect(rows.first()).toHaveAccessibleName(/Charmander/);
 await search(page).fill("25");
 await expect(rows).toHaveCount(1);
 await expect(rows.first()).toBeDisabled();
 await expect(rows.first()).toHaveAccessibleName(/unknown/);
 await search(page).fill("Pikachu");
 await expect(rows).toHaveCount(0);
 await expect(page.getByRole("status").filter({hasText:"No Pokémon match your search."})).toBeVisible();
 await page.getByRole("button",{name:"Clear Pokédex search"}).click();
 await expect(search(page)).toHaveValue("");
 expect(await rows.count()).toBeGreaterThan(151);
 await page.getByRole("button",{name:/Switch to the Shiny Dex/}).click();
 await search(page).fill("char");
 await expect(rows).toHaveCount(2);
 await expect(rows.filter({hasText:"Charizard"})).toBeEnabled();
});
test("regional number search is region-specific, preserves search while switching regions, narrow viewport fits",async({page})=>{
 await page.setViewportSize({width:320,height:700});
 await openDex(page);
 await page.getByRole("combobox",{name:"Pokédex region"}).selectOption("johto");
 const chikorita=regionalDex("johto").indexOf("chikorita")+1;
 await search(page).fill(String(chikorita).padStart(3,"0"));
 await expect(page.locator(".dex-row")).toHaveCount(1);
 await expect(page.locator(".dex-row").first()).toHaveAccessibleName(/Chikorita/);
 const bounds=await search(page).boundingBox();expect(bounds.x).toBeGreaterThanOrEqual(0);expect(bounds.x+bounds.width).toBeLessThanOrEqual(320);
 await search(page).fill("char");
 await expect(search(page)).toHaveValue("char");
 await page.getByRole("combobox",{name:"Pokédex region"}).selectOption("all");
 await expect(page.locator(".dex-row")).toHaveCount(3);
});
test("opt-in Pokémon tab memory remembers search across relaunch without affecting Collection",async({page})=>{
 await openDex(page,true);
 await search(page).fill("char");
 await nav(page,"Home").click();
 await nav(page,"Pokémon").click();
 await expect(search(page)).toHaveValue("char");
 await page.reload();await nav(page,"Pokémon").click();
 await expect(search(page)).toHaveValue("char");
 await page.getByRole("tab",{name:"Collection",exact:true}).click();
 await expect(page.getByRole("searchbox",{name:"Search Pokémon"})).toHaveValue("");
 await page.getByRole("tab",{name:"Pokédex",exact:true}).click();
 await expect(search(page)).toHaveValue("char");
});
