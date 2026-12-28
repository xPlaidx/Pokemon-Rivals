import { TOWN_MAPS_ENABLED } from "../src/town-map-data.js";
import {test,expect} from "@playwright/test";
import {setup} from "../server/test-support/hoenn-journey.js";

test.skip(!TOWN_MAPS_ENABLED, "Town Map UI is intentionally paused.");

test("Johto list stays default and authentic map locations open actual route details", async({page})=>{
 const data=JSON.parse(setup().store.getItem("rivals.guest.v1"));
 data.player.regionChampions=[];
 await page.addInitScript(data=>{
  localStorage.setItem("rivals.guest.v1",JSON.stringify(data));
  Object.assign(localStorage,{"rivals.mode":"guest","rivals.whats-changed.v1":"999.0.0","rivals.tipsSeen.v1":JSON.stringify(["items","journal","research","pokemon","quests","explore"])});
 },data);
 await page.route("**/api/**",r=>r.abort());
 await page.goto("/");
 await page.getByRole("navigation",{name:"Main navigation"}).getByRole("button",{name:/^Expeditions/}).click();
 await page.locator(".expedition-region").filter({has:page.getByRole("heading",{name:"Johto",exact:true})}).click();
 const map=page.getByRole("button",{name:"Map",exact:true});
 await expect(page.getByRole("button",{name:"List",exact:true})).toHaveAttribute("aria-pressed","true");
 await expect(page.getByRole("searchbox",{name:"Find a location"})).toBeVisible();
 await map.click();
 const art=page.getByRole("img",{name:"Original Pokémon Crystal Johto Town Map"});
 await expect(art).toBeVisible();
 expect(await art.evaluate(img=>[img.naturalWidth,img.naturalHeight])).toEqual([160,144]);
 await page.getByLabel("Find a map location").selectOption("johto-route-38");
 await expect(page.getByRole("button",{name:"Route 38",exact:true})).toHaveAttribute("aria-pressed","true");
 await expect(page.getByLabel("Find a map location").locator("option[value=johto-route-47]")).toHaveCount(0);
 await page.getByRole("button",{name:"Open Route 38",exact:true}).click();
 await expect(page.getByRole("heading",{name:"Route 38",exact:true})).toBeVisible();
});

for (const [name,edition,width,height,areaId,label] of [
  ["Kanto","FireRed",240,160,"route-1","Route 1"],
  ["Hoenn","Emerald",240,160,"hoenn-route-101","Route 101"],
  ["Sinnoh","Platinum",256,192,"sinnoh-route-217","Route 217"],
]) {
  test(`${edition} map keeps original dimensions and navigates to ${label}`,async ({page})=>{
    const data=JSON.parse(setup().store.getItem("rivals.guest.v1"));
    Object.assign(data.player,{regionChampions:[],regionsOpen:["johto","hoenn","sinnoh"]});
    await page.addInitScript(data=>{
      localStorage.setItem("rivals.guest.v1",JSON.stringify(data));
      Object.assign(localStorage,{"rivals.mode":"guest","rivals.whats-changed.v1":"999.0.0","rivals.tipsSeen.v1":JSON.stringify(["items","journal","research","pokemon","quests","explore"])});
    },data);
    await page.route("**/api/**",r=>r.abort());
    await page.goto("/");
    await page.getByRole("navigation",{name:"Main navigation"}).getByRole("button",{name:/^Expeditions/}).click();
    await page.locator(".expedition-region").filter({has:page.getByRole("heading",{name,exact:true})}).click();
    await expect(page.getByRole("button",{name:"List",exact:true})).toHaveAttribute("aria-pressed","true");
    await page.getByRole("button",{name:"Map",exact:true}).click();
    const art=page.getByRole("img",{name:`Original Pokémon ${edition} ${name} Town Map`});
    await expect.poll(()=>art.evaluate(img=>[img.naturalWidth,img.naturalHeight])).toEqual([width,height]);
    await page.getByLabel("Find a map location").selectOption(areaId);
    await expect(page.getByRole("button",{name:label,exact:true})).toHaveAttribute("aria-pressed","true");
    await page.getByRole("button",{name:`Open ${label}`,exact:true}).click();
    await expect(page.getByRole("heading",{name:label,exact:true})).toBeVisible();
    if(name==="Sinnoh") await expect(page.getByRole("button",{name:"Explore Route 217",exact:true})).toHaveCount(0);
  });
}

test("two-finger pinch zooms the cartridge map without tapping a pin", async ({page})=>{
 const data=JSON.parse(setup().store.getItem("rivals.guest.v1"));
 data.player.regionChampions=[];
 await page.addInitScript(data=>{
  localStorage.setItem("rivals.guest.v1",JSON.stringify(data));
  Object.assign(localStorage,{"rivals.mode":"guest","rivals.whats-changed.v1":"999.0.0","rivals.tipsSeen.v1":JSON.stringify(["items","journal","research","pokemon","quests","explore"])});
 },data);
 await page.route("**/api/**",r=>r.abort());
 await page.goto("/");
 await page.getByRole("navigation",{name:"Main navigation"}).getByRole("button",{name:/^Expeditions/}).click();
 await page.locator(".expedition-region").filter({has:page.getByRole("heading",{name:"Johto",exact:true})}).click();
 await page.emulateMedia({colorScheme:"dark",reducedMotion:"reduce"});
 const list=page.getByRole("button",{name:"List",exact:true});
 await expect(list).toHaveAttribute("aria-pressed","true");
 if(process.env.MAP_PREVIEW) await page.screenshot({path:process.env.MAP_PREVIEW+"/list.png",animations:"disabled"});
 await page.getByRole("button",{name:"Map",exact:true}).click();
 const map=page.locator(".town-map-art");
 await expect(map).toHaveAttribute("data-zoom","1.00");
 const select=page.getByLabel("Find a map location"), chosen=await select.inputValue();
 const cdp=await page.context().newCDPSession(page), {x,y,width,height}=await map.boundingBox();
 const cx=x+width*.5, cy=y+height*.5;
 const points=(d,dx=0)=>[{x:cx-d+dx,y:cy,id:1},{x:cx+d+dx,y:cy,id:2}];
 await cdp.send("Input.dispatchTouchEvent",{type:"touchStart",touchPoints:points(25)});
 await cdp.send("Input.dispatchTouchEvent",{type:"touchMove",touchPoints:points(54)});
 await cdp.send("Input.dispatchTouchEvent",{type:"touchEnd",touchPoints:[]});
 await expect(map).toHaveAttribute("data-zoom","2.16");
 await expect(select).toHaveValue(chosen);
 if(process.env.MAP_PREVIEW) await page.screenshot({path:process.env.MAP_PREVIEW+"/zoom.png",animations:"disabled"});
 const transform=await map.locator(".town-map-plane").evaluate(el=>el.style.transform);
 await cdp.send("Input.dispatchTouchEvent",{type:"touchStart",touchPoints:[{x:cx,y:cy,id:1}]});
 await cdp.send("Input.dispatchTouchEvent",{type:"touchMove",touchPoints:[{x:cx+24,y:cy+15,id:1}]});
 await cdp.send("Input.dispatchTouchEvent",{type:"touchEnd",touchPoints:[]});
 expect(await map.locator(".town-map-plane").evaluate(el=>el.style.transform)).not.toBe(transform);
 await cdp.send("Input.dispatchTouchEvent",{type:"touchStart",touchPoints:points(54)});
 await cdp.send("Input.dispatchTouchEvent",{type:"touchMove",touchPoints:points(25)});
 await cdp.send("Input.dispatchTouchEvent",{type:"touchEnd",touchPoints:[]});
 await expect(map).toHaveAttribute("data-zoom","1.00");
 await page.getByRole("button",{name:"Zoom in",exact:true}).click();
 await expect(map).toHaveAttribute("data-zoom","1.50");
 await page.setViewportSize({width:852,height:393});
 await expect(map).toHaveAttribute("data-zoom","1.50");
 expect(await map.evaluate(el=>el.scrollLeft+el.scrollTop)).toBe(0);
 const offscreen=map.getByRole("button",{name:"New Bark Town",exact:true});
 await offscreen.focus();
 await expect(offscreen).toBeFocused();
 expect(await map.evaluate(el=>el.scrollLeft+el.scrollTop)).toBe(0);
 await page.getByRole("button",{name:"Reset map zoom"}).click();
 await expect(map).toHaveAttribute("data-zoom","1.00");
});
