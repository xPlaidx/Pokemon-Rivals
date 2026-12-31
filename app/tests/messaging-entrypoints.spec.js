import { test, expect } from "@playwright/test";
import { setup } from "../server/test-support/hoenn-journey.js";
import { GUEST_KEY } from "../src/guest.js";
const nav = page => page.getByRole("navigation", {name:"Main navigation"});
const qa = process.env.RIVALS_MESSAGES_QA;
const snap = async(page,name)=>{if(qa) await page.screenshot({path:qa+"/"+name+".png",scale:"css",animations:"disabled"});};
async function open(page,kind,{addMessages=true}={}) {
 const {store,client}=setup();
 const save=JSON.parse(store.getItem(GUEST_KEY)); const p=save.player;
 Object.assign(p,{name:"PreviewTrainer",trainerId:"qa-entrypoints",currentRegion:"kanto",regionsOpen:["johto"],regionChampions:["kanto"],teamIds:p.party.slice(0,6).map(c=>c.id),balls:50,great:80,ultra:90,tower:{bp:57,best:29,symbols:{},run:null}});
 p.trainerBattles.rival.done=["champion"]; p.party.forEach(c=>c.heldItem=null);
 store.setItem(GUEST_KEY,JSON.stringify(save));
 const state=kind==="wild"?client.api("expedition",{region:"route-1",method:"land"}):kind==="tower"?client.api("tower/start",{ids:p.teamIds.slice(0,3),format:"singles"}):save;
 await page.clock.setFixedTime(new Date("2026-12-15T15:00:00Z"));
 await page.emulateMedia({reducedMotion:"reduce",colorScheme:"dark"});
 await page.addInitScript(addMessages=>{
    localStorage.setItem("rivals.token","qa-msg-entrypoints");
    localStorage.setItem("rivals.token.server","");
    localStorage.setItem("rivals.whats-changed.v1","999.9.9");
    localStorage.setItem("rivals.tipsSeen.v1",JSON.stringify(["pokemon","journal","quests","research","friends","daycare","gym","trainers","idle"]));
    localStorage.setItem("rivals.homeLayout.v1",JSON.stringify({order:["messages","friends","journal"],hidden:["ready","next","party","idle","research","goals","chain","bag","eggs","world-events"],added:addMessages?["messages"]:[],sizes:{messages:"half",friends:"half"}}));
 },addMessages);
 const writes=[];
 await page.route("**/api/**",route=>{
    const req=route.request(), endpoint=new URL(req.url()).pathname.slice(5);
    if(req.method()==="POST") writes.push(endpoint);
    const data={health:{ok:true,apiVersion:1,battleRoomPreview:1,friendRivalries:1,frontierExpansion:1,frontierSeasons:1,parallelIdleVersion:1,idleSpecialBallsVersion:1},me:state.player,battle:state.battle??null,rooms:[],"battle-rooms":[],friends:{friends:[{name:"Trainer Friend",online:true}],incoming:[],outgoing:[],loaded:true},alerts:{requests:["Other Trainer"],outgoing:[],friends:[],challenges:[],messages:[{friend:"Trainer Friend",count:2,lastId:3}],groupMessages:[{group:"group-1",name:"Team chat",count:3,lastId:5}]},messages:{messages:[{id:1,sender:"Trainer Friend",text:"Want to battle?",sentAt:Date.now()}],hasOlder:false,typing:false},groups:{groups:[]},trades:{trades:[]},"rivals/stats":{}};
    return route.fulfill({json:Object.hasOwn(data,endpoint)?data[endpoint]:{}});
 });
 await page.goto("/");
 await expect(nav(page)).toBeVisible();
 await expect(page.locator(".opening-animation")).toHaveCount(0);
 return {writes};
}
test("Home Messages card and Battles badge open the inbox and show the same unread count",async({page})=>{
 await open(page,"home",{addMessages:false});
 await expect(page.getByRole("button",{name:"Messages, 5 unread",exact:true})).toHaveCount(0);
 await page.getByRole("button",{name:/Press and hold to customize Home/}).click({delay:650});
 await page.locator(".home-edit-hidden").getByText("Messages",{exact:true}).locator("..").getByRole("button",{name:"Show",exact:true}).click();
 await page.getByRole("button",{name:"Done",exact:true}).click();
 const tab=nav(page).getByRole("button",{name:/Battles/});
 await expect(tab).toHaveAccessibleName(/5 unread messages/);
 await expect(tab.locator(".tab-message-count")).toHaveText("5");
 await expect(tab.locator(".tab-badge-secondary")).toBeVisible();
 const home=page.getByRole("button",{name:"Messages, 5 unread",exact:true});
 await expect(home).toBeVisible();
 await expect(home.locator(".message-count-badge")).toHaveText("5");
 await snap(page,"Messages-Home");
 await home.click(); await expect(page.getByRole("dialog",{name:"Messages",exact:true})).toBeVisible(); 
 await page.getByRole("button",{name:"Back",exact:true}).click();
 await tab.click();
 const card=page.locator(".friends-panel"),inbox=card.getByRole("button",{name:"Messages and groups, 5 unread"});
 await expect(inbox).toBeVisible();await expect(inbox.locator(".message-count-badge")).toHaveText("5");
 await expect(page.locator(".battles-heading").getByRole("button",{name:/Messages and groups/})).toHaveCount(0);
 await card.getByRole("button",{name:/Friends, .*online/}).click();
 await expect(inbox).toBeVisible();
 await inbox.click();await expect(page.getByRole("dialog",{name:"Messages",exact:true})).toBeVisible();
 await page.getByRole("button",{name:"Back",exact:true}).click();
});
for (const kind of ["wild","tower"]) test(`Inbox access and safe resume in ${kind} battle in both orientations`,async({page})=>{
 const {writes}=await open(page,kind);
 await page.evaluate(()=>window.dispatchEvent(new Event("rivals:open-battle")));
 await expect(page.locator(".battle-layout")).toBeVisible();
 const messages=page.locator(".battle-heading-actions").getByRole("button",{name:"Messages, 5 unread",exact:true});
 await expect(messages).toBeVisible(); await expect(messages.locator(".message-count-badge")).toHaveText("5");
 const move=page.locator(".battle-move").first();
 await expect(move).toBeVisible();
 await expect(move).toHaveAttribute("aria-disabled","false");
 const moveName=await move.getAttribute("aria-label");
 for(const [width,height] of [[393,852],[320,568],[852,393]]){
   await page.setViewportSize({width,height});
   await expect(messages).toBeInViewport();
   const box=await messages.boundingBox();
   expect(box.x).toBeGreaterThanOrEqual(0);
   expect(box.x+box.width).toBeLessThanOrEqual(width);
   await snap(page,`Messages-${kind}-${width}`);
   await messages.click(); await expect(page.getByRole("dialog",{name:"Messages",exact:true})).toBeVisible();
   await page.getByRole("button",{name:"Back",exact:true}).click();
   await expect(move).toHaveAttribute("aria-label",moveName);
   await expect(page.locator(".battle-layout")).toBeVisible();
 }
 if (kind==="wild"){await page.setViewportSize({width:393,height:852}); await expect(page.locator(".battle-shortcut:visible").first()).toBeVisible();}
 expect(writes.filter(x=>/^(expedition|flee|battle|tower\/move|tower\/next)$/.test(x))).toEqual([]);
});
