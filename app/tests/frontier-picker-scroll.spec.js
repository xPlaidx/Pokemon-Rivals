import {test,expect} from "@playwright/test";
import {setup} from "../server/test-support/hoenn-journey.js";
import {GUEST_KEY,SIMULATED_KEY} from "../src/guest.js";
const names=["Magnezone","Absol","Camerupt","Gengar","Magneton","Octillery","Starmie","Gardevoir","Gyarados","Marowak","Forretress","Tyranitar"];
const buildNames=["Choice Specs","Very Long Competitive Build Name","TR Mixed Attacker","Fast Disruptor","Build","3x Crit Sniper","Def Recover","Current setup","Off Dance","Clobberer"];
const itemIds=["choicespecs","scopelens","lifeorb","focussash","magnet","scopelens","leftovers","choicescarf","lumberry","thickclub"];
async function openFrontier(page,teamCount=5){
 const {store}=setup(),save=JSON.parse(store.getItem(GUEST_KEY)),p=save.player;
 Object.assign(p,{simulated:true,simRegionLock:true,currentRegion:"kanto",regionsOpen:[],regionChampions:[],tower:{bp:40,best:51,symbols:{},run:null,doubles:{best:7,symbols:{}}}});
 p.badges=[];p.trainerBattles.rival.done=[];
 const sample=p.party[0];
 p.party=names.map((species,i)=>({...structuredClone(sample),id:"qa-"+i,species,level:50,nickname:i===0?"8008135":i===5?"Mr. Tentacle":i===7?"Rachel Ray":i===3?"Casper":undefined,shiny:i%3===0,heldItem:null,moveIds:["tackle"],learnedMoveIds:["tackle"]}));
 p.teamIds=p.party.slice(0,6).map(x=>x.id);
 p.builds=Array.from({length:24},(_,i)=>({id:"b"+i,pokemonId:p.party[i%p.party.length].id,name:buildNames[i%buildNames.length],moves:["tackle"],item:itemIds[i%itemIds.length]}));
 p.buildTeams=Array.from({length:teamCount},(_,i)=>({id:"t"+i,name:teamCount===1?"Team":"Singles - Team "+(i+1),slots:Array.from({length:teamCount===1?3:6},(_,n)=>({pokemonId:p.party[(n+i)%12].id,buildId:"b"+((n+i)%12)}))}));
 await page.addInitScript(({save,key})=>{localStorage.setItem("rivals.mode","simulated");localStorage.setItem(key,JSON.stringify(save));localStorage.setItem("rivals.whats-changed.v1","999.9.9");localStorage.setItem("rivals.palette","rivals");localStorage.setItem("rivals.tipsSeen.v1",JSON.stringify(["pokemon","research","journal","quests","friends"]));localStorage.setItem("rivals.egg-notice.v1:simulated:"+(save.player.trainerId||save.player.name),"99");},{save,key:SIMULATED_KEY});
 await page.emulateMedia({colorScheme:"dark",reducedMotion:"reduce"});
 await page.goto("/",{waitUntil:"domcontentloaded"});
 const later=page.getByRole("button",{name:"Later",exact:true});if(await later.isVisible())await later.click();
 await page.getByRole("navigation",{name:"Main navigation"}).getByRole("button",{name:/^Battles/}).click();
 await page.getByRole("button",{name:"Explore the Frontier"}).click();
}
async function pick(page,name){
 await page.getByRole("region",{name,exact:true}).getByRole("button").first().click();
 const dialog=page.getByRole("dialog",{name:"Enter the "+name});
 await dialog.getByRole("tab",{name:"Competitive"}).click();
 await expect(dialog.locator(".ct-build-pick")).toHaveCount(24);
 return dialog;
}
async function geometry(dialog){
 return dialog.evaluate(root=>{
  const scroller=root.querySelector(".tower-setup-scroll"), content=root.querySelector(".ct-competitive"),row=root.querySelector(".ct-team-row"),grid=root.querySelector(".ct-build-grid");
  const sr=scroller.getBoundingClientRect(), cr=content.getBoundingClientRect();
  const spills=[];
  for(const card of root.querySelectorAll(".ct-build-pick,.ct-team-pick")){
   const rect=card.getBoundingClientRect();
   for(const el of card.querySelectorAll("strong,small,.ct-item,.ct-item > span:not(.item-icon),.ct-chip-sprites")){
    const r=el.getBoundingClientRect();
    if(r.left<rect.left-1||r.right>rect.right+1||r.top<rect.top-1||r.bottom>rect.bottom+1||el.scrollWidth>el.clientWidth+2&&getComputedStyle(el).textOverflow!=="ellipsis")spills.push({text:el.textContent,card:card.getAttribute("aria-label"),left:r.left-rect.left,right:r.right-rect.right,scroll:el.scrollWidth-el.clientWidth});
   }
  }
  return {scrollerWidth:sr.width,contentWidth:cr.width,scrollWidth:scroller.scrollWidth,clientWidth:scroller.clientWidth,scrollHeight:scroller.scrollHeight,clientHeight:scroller.clientHeight,teamScroll:row.scrollWidth,teamClient:row.clientWidth,gridWidth:grid.clientWidth,columns:getComputedStyle(grid).gridTemplateColumns,spills};
 });
}
for(const [name,width,height,teams] of [["Battle Tower",315,682,5],["Battle Hall",354,768,1],["Battle Castle",393,852,5],["Battle Arcade",852,393,5]])test(name+" competitive picker scroll and bounds "+width+"x"+height,async({page},info)=>{
 await page.setViewportSize({width,height});await openFrontier(page,teams);
 const dialog=await pick(page,name);
 const g=await geometry(dialog);console.log(JSON.stringify({name,width,height,g}));
 await page.screenshot({path:info.outputPath(name.replaceAll(" ","-")+"-top.png"),animations:"disabled",scale:"css"});
 const scroller=dialog.locator(".tower-setup-scroll");
 await scroller.evaluate(el=>el.scrollTop=el.scrollHeight);
 await page.screenshot({path:info.outputPath(name.replaceAll(" ","-")+"-bottom.png"),animations:"disabled",scale:"css"});
 expect(g.spills).toEqual([]);
 expect(g.scrollWidth).toBeLessThanOrEqual(g.clientWidth+2);
 expect(g.contentWidth).toBeLessThanOrEqual(g.scrollerWidth+2);
 expect(g.scrollHeight).toBeGreaterThan(g.clientHeight);
 await expect(dialog.locator(".ct-build-pick").last()).toBeInViewport();
 const footer=dialog.getByRole("button",{name:/Start/});await expect(footer).toBeInViewport();
});

async function touch(page, x,y,dx,dy){
 const cdp=await page.context().newCDPSession(page);
 try {
  await cdp.send("Input.dispatchTouchEvent",{type:"touchStart",touchPoints:[{x,y}]});
  for(let i=1;i<=8;i++){
   await cdp.send("Input.dispatchTouchEvent",{type:"touchMove",touchPoints:[{x:x+dx*i/8,y:y+dy*i/8}]});
   await page.waitForTimeout(25);
  }
  await cdp.send("Input.dispatchTouchEvent",{type:"touchEnd",touchPoints:[]});
 }finally{await cdp.detach();}
 await page.waitForTimeout(350);
}
test("native horizontal swipe scrolls teams and vertical swipe scrolls builds without selecting or closing",async({page},info)=>{
 await page.setViewportSize({width:393,height:852});
 await openFrontier(page,5);
 const dialog=await pick(page,"Battle Tower");
 const row=dialog.locator(".ct-team-row"),scroller=dialog.locator(".tower-setup-scroll");
 // Put the Teams row immediately below the fixed header, not beneath the footer.
 await scroller.evaluate(el=>{const r=el.querySelector(".ct-team-row");el.scrollTop+=r.getBoundingClientRect().top-el.getBoundingClientRect().top-48;});
 const b=await row.boundingBox(), x=b.x+b.width*.78,y=b.y+b.height*.48;
 expect(await row.evaluate(el=>el.scrollWidth-el.clientWidth)).toBeGreaterThan(100);
 await touch(page,x,y,-145,0);
 await expect.poll(()=>row.evaluate(el=>el.scrollLeft)).toBeGreaterThan(40);
 expect(await dialog.locator(".ct-team-pick[aria-pressed=true]").count()).toBe(0);
 const beforeTeam=await scroller.evaluate(el=>el.scrollTop);
 await touch(page,x,y,0,-100);
 await expect.poll(()=>scroller.evaluate(el=>el.scrollTop)).toBeGreaterThan(beforeTeam+25);
 expect(await dialog.locator(".ct-team-pick[aria-pressed=true]").count()).toBe(0);
 await scroller.evaluate(el=>{const r=el.querySelector(".ct-team-row");el.scrollTop+=r.getBoundingClientRect().top-el.getBoundingClientRect().top-48;});
 const before=await scroller.evaluate(el=>el.scrollTop);
 const grid=dialog.locator(".ct-build-grid"), box=await grid.boundingBox(), viewport=await scroller.boundingBox();
 const startY=Math.min(viewport.y+viewport.height-35,box.y+100);
 await touch(page,box.x+box.width*.45,startY,0,-120);
 await expect.poll(()=>scroller.evaluate(el=>el.scrollTop)).toBeGreaterThan(before+35);
 await expect(dialog).toBeVisible();await expect(dialog.getByRole("button",{name:/Start/})).toBeInViewport();
 // Capture actual corrected viewport for design review after returning to the header of the list.
 await scroller.evaluate(el=>{const r=el.querySelector(".ct-team-row");el.scrollTop+=r.getBoundingClientRect().top-el.getBoundingClientRect().top-35;});
 await row.evaluate(el=>el.scrollLeft=0);
 await page.screenshot({path:info.outputPath("Tower-fixed-teams-builds.png"),animations:"disabled",scale:"css"});
 await dialog.locator(".ct-build-pick").first().click();
 await expect(dialog.locator(".ct-build-pick[aria-pressed=true]")).toHaveCount(1);
});
test("three-column Hall at large text size keeps labels and final card inside",async({page},info)=>{
 await page.setViewportSize({width:430,height:932});await openFrontier(page,1);
 const dialog=await pick(page,"Battle Hall");
 await page.evaluate(()=>{const root=document.documentElement;root.style.fontSize=(parseFloat(getComputedStyle(root).fontSize)*1.2)+"px";});
 const scroller=dialog.locator(".tower-setup-scroll");
 await scroller.evaluate(el=>{const grid=el.querySelector(".ct-build-grid");el.scrollTop+=grid.getBoundingClientRect().top-el.getBoundingClientRect().top-36;});
 await page.screenshot({path:info.outputPath("Hall-fixed-builds.png"),animations:"disabled",scale:"css"});
 const g=await geometry(dialog);console.log(JSON.stringify({hallLarge:g}));
 expect(g.spills).toEqual([]);
 expect(g.scrollWidth).toBeLessThanOrEqual(g.clientWidth+2);
 await scroller.evaluate(el=>el.scrollTop=el.scrollHeight);
 await expect(dialog.locator(".ct-build-pick").last()).toBeInViewport();
 await expect(dialog.getByRole("button",{name:/Start/})).toBeInViewport();
});

// This suite exercises subsequent visits; the dedicated guide suite covers the first-read gate.
test.beforeEach(async({page})=>{await page.addLocatorHandler(page.locator(".frontier-guide").getByRole("button",{name:"Continue",exact:true}),button=>button.click());});
