import {test,expect} from "@playwright/test";
import {setup} from "../server/test-support/hoenn-journey.js";
import {GUEST_KEY} from "../src/guest.js";
const pause=page=>page.waitForTimeout(650);
test.describe.configure({mode:"parallel"});
test.use({deviceScaleFactor:2});
async function boot(page,width,height,champion=false,event=false){
 test.setTimeout(90000);page.setDefaultTimeout(30000);
 await page.clock.setFixedTime(new Date(event?"2026-12-30T18:00:00Z":"2026-12-10T18:00:00Z"));
 await page.setViewportSize({width,height});const {store}=setup();const save=JSON.parse(store.getItem(GUEST_KEY));
 Object.assign(save.player.items,{potion:9,leftovers:1,destinyknot:1});
 if(!champion){Object.assign(save.player,{currentRegion:"kanto",regionsOpen:[],regionChampions:[],badges:[]});save.player.trainerBattles.rival.done=[]}
 await page.route("**/api/**",r=>r.abort());
 await page.addInitScript(({key,save})=>Object.assign(localStorage,{[key]:JSON.stringify(save),"rivals.mode":"guest","rivals.whats-changed.v1":"999.9.9","rivals.tipsSeen.v1":JSON.stringify(["eggs","daycare","pokemon","research","journal","friends","goals","battle","battle-shortcut","oak-lab","trainers","idle"]),"rivals.update-channel.v1":"beta","rivals.beta-access.v1":"fixture","rivals.refreshed-motion.v1":"1","rivals.menuPreview.v1":"1"}),{key:GUEST_KEY,save});
 await page.goto("/",{waitUntil:"domcontentloaded"});const nav=page.getByRole("navigation",{name:"Main navigation"});await expect(nav).toBeVisible({timeout:18000});await expect(page.locator(".opening-animation")).toHaveCount(0,{timeout:15000});
 await pause(page);
 return nav;
}
const click=async(p,name,root=p)=>{await root.getByRole('button',{name,exact:typeof name==="string"}).first().click();await pause(p)};
const snap=async(p,key)=>process.env.PYRAMID_QA&&p.screenshot({path:process.env.PYRAMID_QA+"/"+key+".png",scale:"css"});
for(const [w,h] of [[320,568],[852,393],[393,852]])test("region actions "+w,async({page:p})=>{
 await boot(p,w,h,true);
 for(const step of ["champion","partner"]){
  await snap(p,step+w);
  const actions=p.locator(".region-actions button");
  await expect(actions).toHaveCount(2);
  for(const b of await actions.all())expect(await b.evaluate(el=>{
    const {x,y,width,height}=el.getBoundingClientRect();
    return [2,height/2,height-2].every(i=>el.contains(document.elementFromPoint(x+width/2,y+i)));
  })).toBeTruthy();
  if(step==="champion")await click(p,"Choose your partner");
 }
 await click(p,/Treecko/);await expect(p.getByRole("button",{name:"Take Treecko"})).toBeEnabled();
 await click(p,"Back");await click(p,"Later");
});
test("daycare research and return",async({page:p})=>{
 const nav=await boot(p,393,852);await click(p,/^Pokémon/,nav);await snap(p,"party");
 await click(p,/^Eggs/);await click(p,/^Day Care/);await snap(p,"daycare");
 await click(p,"View Day Care research");await snap(p,"research");
 await expect(p.getByLabel("Required research")).toContainText("Day Care");
 await click(p,/^Back/);await expect(p.locator(".daycare-unlock")).toBeVisible();
});
test("optional events",async({page:p})=>{
 await boot(p,393,852,false,true);await pause(p);await snap(p,"events");
 await expect(p.locator('[aria-modal=true]:visible')).toHaveCount(0);
 await p.locator(".christmas-home-card").click();await expect(p.locator(".christmas-gift")).toBeVisible();
});
test("narrow item filters",async({page:p})=>{
 const nav=await boot(p,320,568);await click(p,/^Items/,nav);await snap(p,"bag");
 const filters=p.locator(".bag-browse-controls select");await expect(filters).toHaveCount(2);
 expect(await filters.evaluateAll(els=>els.every(e=>Math.abs(e.getBoundingClientRect().top-els[0].getBoundingClientRect().top)<2))).toBe(true);
 await p.getByRole('tab',{name:/^Pokémart/}).click();await pause(p);await snap(p,"mart");
 await expect(p.locator(".mart-sell-toggle")).toBeVisible();
});
test("motion settings",async({page:p})=>{
 await p.emulateMedia({reducedMotion:"reduce"});
 const nav=await boot(p,393,852,true);await click(p,"Later");await click(p,/^Battles/,nav);await snap(p,"battle");
 await click(p,"Settings");await click(p,/^Appearance Theme/);
 await p.locator('[aria-label="Allow celebration effects"]').click();await snap(p,"motion");
 await expect(p.locator(".motion-summary")).toContainText("Confetti can still play");
 expect(await p.evaluate(()=>matchMedia("(prefers-reduced-motion: reduce)").matches)).toBe(true);
});
for(const setting of ["device","full"])test("Reduce Motion with "+setting+" celebrations",async({page:p})=>{
 await p.emulateMedia({reducedMotion:"reduce"});
 await p.addInitScript(value=>localStorage.setItem("rivals.motion",value),setting);
 await boot(p,393,852,true);
 await expect(p.locator("html")).toHaveAttribute("data-rivals-motion","reduced");
 await expect(p.locator(".region-title")).toHaveCSS("animation-name","none");
 await expect(p.locator(".confetti-piece").first()).toHaveCSS("animation-name",setting==="full"?"confetti-fall":"none");
});
