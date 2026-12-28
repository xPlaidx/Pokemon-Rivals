import {test,expect} from "@playwright/test";
import {setup} from "../server/test-support/hoenn-journey.js";
import {GUEST_KEY} from "../src/guest.js";
test.beforeEach(async ({page})=>page.clock.setFixedTime(new Date("2026-12-08T15:00:00Z")));
async function open(page){
 const {store}=setup(),save=JSON.parse(store.getItem(GUEST_KEY)),p=save.player;
 Object.assign(p,{currentRegion:"kanto",regionsOpen:[],regionChampions:[],badges:[]});p.trainerBattles.rival.done=[];
 Object.assign(p.party[0],{nickname:"Écho",shiny:true,favorite:true});
 Object.assign(p.party[1],{nickname:"Wing",shiny:false,favorite:false});
 Object.assign(p.party[2],{favorite:true,shiny:false});
 Object.assign(p.party[3],{shiny:true,favorite:false});
 p.builds=[
  {id:"mind",pokemonId:"qa-0",name:"Mind lead",moves:["psychic"],item:"leftovers"},
  {id:"ice",pokemonId:"qa-0",name:"Ice support",moves:["icebeam"],item:null},
  {id:"dragon",pokemonId:"qa-1",name:"Dragon dance",moves:["earthquake"],item:"choiceband"},
  {id:"rock",pokemonId:"qa-2",name:"Rock pressure",moves:["rockslide"],item:null},
  {id:"sky",pokemonId:"qa-3",name:"Sky guardian",moves:["psychic"],item:"leftovers"},
 ];
 await page.route("**/api/**",r=>r.abort());
 await page.addInitScript(save=>{
   localStorage.setItem("rivals.mode","guest");localStorage.setItem("rivals.guest.v1",JSON.stringify(save));
   localStorage.setItem("rivals.whats-changed.v1","999.9.9");localStorage.setItem("rivals.tipsSeen.v1",JSON.stringify(["pokemon","journal","quests","research","friends"]));
   localStorage.setItem("rivals.palette","rivals");localStorage.setItem("rivals.appearance","dark");
 },save);
 await page.emulateMedia({colorScheme:"dark",reducedMotion:"reduce"});await page.goto("/");
 const button=name=>page.getByRole("button",{name,exact:true});
 await button("Battles").tap();await button("Competitive Teams").tap();await button("Builds").tap();
 return {p,bar:page.getByRole("region",{name:"Filter builds"}),cards:page.locator(".ct-build-card")};
}
test("build search matches names, species, nicknames, moves, items, and combined terms",async({page})=>{
 const {p,bar,cards}=await open(page),search=bar.getByRole("searchbox",{name:"Search builds"});
 await expect(cards).toHaveCount(5);
 await page.screenshot({path:"../qa/build-filters-default.png",animations:"disabled"});
 for(const [query,count] of [["Mewtwo",2],["echo",2],["Mind lead",1],["echo ice",1],["leftovers",2],["no item",2],["rock slide",1],["Wing",1],["unknown preset",0]]){
  await search.fill(query);await expect(cards).toHaveCount(count);
 }
 await expect(page.getByText("No builds match your filters.",{exact:true})).toBeVisible();
 await bar.getByRole("button",{name:"Clear build search"}).click();await expect(cards).toHaveCount(5);
 await search.fill("Mewtwo ice");await expect(cards).toHaveCount(1);
 await expect(cards.first()).toHaveAttribute("aria-label","Build Ice support");
 await search.blur();await page.screenshot({path:"../qa/build-filters-search.png",animations:"disabled"});
 await bar.getByRole("button",{name:"Reset filters"}).click();await expect(cards).toHaveCount(5);
 const preserved=await page.evaluate(key=>JSON.parse(localStorage.getItem(key)).player.builds,GUEST_KEY);expect(preserved).toEqual(p.builds);
});
test("search and type share one row, combine, and reset; removed controls stay absent",async({page})=>{
 const {bar,cards}=await open(page),search=bar.getByRole("searchbox",{name:"Search builds"}),type=bar.getByLabel("Pokémon type");
 for(const name of ["Shiny Pokémon only","Favorite Pokémon only"]) await expect(bar.getByRole("button",{name})).toHaveCount(0);
 await expect(bar.getByLabel("Held item")).toHaveCount(0);
 await type.selectOption("Psychic");await expect(cards).toHaveCount(3);
 await search.fill("Mewtwo ice");await expect(cards).toHaveCount(1);
 await expect(cards.first()).toHaveAttribute("aria-label","Build Ice support");
 await expect(bar.getByRole("status")).toHaveText("1 of 5 builds");
 await search.blur();await page.screenshot({path:"../qa/build-filters-combined.png",animations:"disabled"});
 for(const size of [{width:320,height:568},{width:393,height:852},{width:852,height:393}]){
   await page.setViewportSize(size);expect(await bar.evaluate(e=>e.scrollWidth<=e.clientWidth+1)).toBe(true);
   const [s,t]=await Promise.all([search.boundingBox(),type.boundingBox()]);
   expect(s.x+s.width).toBeLessThanOrEqual(t.x);expect(Math.abs(s.y+s.height/2-t.y-t.height/2)).toBeLessThan(3);
   expect(t.x+t.width).toBeLessThanOrEqual(size.width+1);
 }
 await bar.getByRole("button",{name:"Reset filters"}).click();await expect(cards).toHaveCount(5);
 await type.selectOption("Flying");await expect(cards).toHaveCount(2);
 await search.fill("Wing");await expect(cards).toHaveCount(1);
 await bar.getByRole("button",{name:"Clear build search"}).click();await expect(cards).toHaveCount(2);
 await type.selectOption("");await expect(cards).toHaveCount(5);
});
