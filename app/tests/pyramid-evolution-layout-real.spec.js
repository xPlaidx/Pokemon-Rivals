import {test,expect} from "@playwright/test";
import {battleRoomFixture} from "../server/test-support/battle-room-fixture.js";
import {startPyramid,pyramidAction,pyramidBattleSetup,settlePyramidBattle,applyPyramidConditions} from "../shared/battle-pyramid.js";
import {Battle} from "@pkmn/sim";
import {useBasePP} from "../shared/battle.js";
import {catalog} from "../shared/game-data.js";
import {clickPyramidHubAction} from "./support/pyramid-hub.js";
const photo=async(p,k)=>{await p.waitForTimeout(150);if(process.env.PYRAMID_QA)await p.screenshot({path:process.env.PYRAMID_QA+"/"+k+".png",animations:"disabled",scale:"css"});};
const moveName=id=>catalog.moves[id].name;
const row=id=>({id,name:moveName(id),maxpp:catalog.moves[id].pp,pp:Math.min(2,catalog.moves[id].pp)});
const act=(p,r,action,extra={})=>pyramidAction(p,{id:r.id,revision:r.revision,action,...extra});
function stage(p,kind,team=["Mewtwo","Charmander","Squirtle"]){
 p.regionChampions=["kanto","johto","hoenn","sinnoh"];p.regionsOpen=["johto","hoenn","sinnoh"];p.trainerBattles={trainers:{},rival:{done:["champion","champion-johto","champion-hoenn","champion-sinnoh"]}};p.tower={bp:0,symbols:{},run:null,pyramid:{collection:{Mewtwo:{},Eevee:{}}}};
 const r=startPyramid(p,{collectionSpecies:team,rewardDraft:1},13);act(p,r,"boon",{boonId:r.boonOffers[0].id});r.boons=[];r.supplies.ball=1;r.floor=6;r.actFloor=6;
 const base=r.map.nodes.find(n=>n.floor===6&&n.kind===kind)||r.map.nodes.find(n=>n.floor===6),node={...base,kind,label:kind==="wild"?"Wild chamber":"Trainer chamber",description:"Encounter"};
 r.map.nodes=r.map.nodes.map(n=>n.id===node.id?node:n);r.nodes=[node];r.map.current=[node.id];return r;
}
async function open(page){
 if(await page.locator(".pyramid-page").isVisible())return;
 await page.getByRole("navigation",{name:"Main navigation"}).getByRole("button",{name:/^Battles/}).click();
 await page.getByRole("button",{name:"Explore the Frontier"}).click();
 await page.getByRole("region",{name:"Battle Pyramid",exact:true}).getByRole("button").click();await clickPyramidHubAction(page);
}
async function ui(page,f){
 const profile=await f.ok("me",undefined,0);
 await page.clock.setFixedTime(new Date("2026-12-12T16:00:00Z"));await page.emulateMedia({colorScheme:"dark",reducedMotion:"reduce"});
 await page.route("**/api/**",async route=>{const req=route.request(),u=new URL(req.url()),r=await f.call(u.pathname.slice(5)+u.search,req.method()==="GET"?undefined:req.postDataJSON(),undefined,req.headers().authorization?.replace(/^Bearer /,""));if(r.data?.seasonView)r.data.seasonView.announcement=null;if(u.pathname==="/api/frontier/seasons/status"&&r.data)r.data.announcement=null;return route.fulfill(r.status===204?{status:204}:{status:r.status,json:r.data});});
 await page.addInitScript(({token,id})=>{Object.assign(localStorage,{"rivals.token":token,"rivals.token.server":"","rivals.palette":"rivals","rivals.appearance":"dark","rivals.whats-changed.v1":"999.9.9","rivals.refreshed-motion.v1":"0","rivals.game-preferences.v1":JSON.stringify({battleSpeed:3,textSpeed:"instant",muteByDefault:true,visualStyle:"gen3"}),"rivals.tipsSeen.v1":JSON.stringify(["pokemon","research","journal","quests","friends","battle","battle-shortcut","oak-lab","trainers","idle"])});localStorage.setItem("rivals.welcome.v1:"+id,"1");},{token:f.tokens[0],id:profile.trainerId||profile.name});
 await page.addLocatorHandler(page.getByRole("dialog",{name:"Delibird Special Delivery"}).getByRole("button",{name:"Later",exact:true}),b=>b.click(),{noWaitAfter:true});
 await page.addLocatorHandler(page.getByRole("button",{name:"Got it",exact:true}),b=>b.click());
 await page.addLocatorHandler(page.getByRole("dialog").filter({has:page.getByRole("heading",{name:/Champion of Hoenn|Champion of Sinnoh|Grand Champion|Season/})}).getByRole("button",{name:"Continue",exact:true}),b=>b.click(),{noWaitAfter:true});
 await page.goto("/",{waitUntil:"domcontentloaded"});await open(page);return profile;
}
const readRun=f=>f.ok("me",undefined,0).then(p=>p.tower.pyramid.run);
const evo=page=>page.getByRole("dialog",{name:"Evolution move choice",exact:true});

async function assertWords(dialog){
 const layouts=await dialog.locator(".move-card-surface").evaluateAll(cards=>cards.map(card=>{
   const title=card.querySelector(".move-card-title"),heading=card.querySelector(".move-card-heading");
   const type=card.querySelector(".move-card-type"),stats=card.querySelector(".move-stats"),category=heading.querySelector(".move-cat");
   const text=title.firstChild,words=Array.from(text.textContent.matchAll(/[^\s-]+/g)).map(m=>{
      const range=document.createRange();range.setStart(text,m.index);range.setEnd(text,m.index+m[0].length);
      return {word:m[0],rects:Array.from(range.getClientRects()).map(r=>({left:r.left,right:r.right,top:r.top,bottom:r.bottom}))};
   });
   const bounds=card.getBoundingClientRect(),titleBounds=title.getBoundingClientRect(),head=heading.getBoundingClientRect();
   return {name:title.textContent,words,card:{left:bounds.left,right:bounds.right,top:bounds.top,bottom:bounds.bottom},title:{left:titleBounds.left,right:titleBounds.right},heading:{top:head.top,bottom:head.bottom,right:head.right},type:{left:type.getBoundingClientRect().left,right:type.getBoundingClientRect().right},stats:{top:stats.getBoundingClientRect().top,bottom:stats.getBoundingClientRect().bottom},category:category?{left:category.getBoundingClientRect().left}:null,overflow:card.scrollWidth>card.clientWidth+1,fontSize:parseFloat(getComputedStyle(title).fontSize)};
 }));
 if(process.env.PYRAMID_BASELINE==="1"){console.log(JSON.stringify(layouts));return;}
 expect(layouts.length).toBeGreaterThan(0);
 for(const layout of layouts){
  expect(layout.overflow).toBe(false);
  expect(layout.fontSize).toBeGreaterThanOrEqual(13);
  expect(layout.heading.bottom).toBeLessThanOrEqual(layout.stats.top+1);
  expect(layout.heading.right).toBeLessThanOrEqual(layout.type.left+1);
  expect(layout.stats.bottom).toBeLessThanOrEqual(layout.card.bottom+1);
  for(const word of layout.words){
   expect(word.rects,layout.name+" word "+word.word).toHaveLength(1);
   expect(word.rects[0].right).toBeLessThanOrEqual(layout.title.right+1);
   expect(word.rects[0].left).toBeGreaterThanOrEqual(layout.title.left-1);
   if(layout.category)expect(word.rects[0].right).toBeLessThanOrEqual(layout.category.left+1);
  }
 }
}
test("actual Pyramid Wartortle Bite and Withdraw evolution cards preserve words and standard stat rows at all widths",async({page})=>{
 test.setTimeout(120000);
 const cleanup=[];try{
 const f=await battleRoomFixture(fn=>cleanup.push(fn),{seedPlayer(p,i){if(i!==0)return;
 const r=stage(p,"trainer");r.team[0].level=18;r.team[1].level=8;r.team[2].level=15;
 r.team[2].moves=["tackle","tailwhip","bubble","watergun"].map(row);r.team[2].learned=r.team[2].moves.map(x=>x.id);
 const setup=pyramidBattleSetup(p,r,r.nodes[0].id),b=new Battle({formatid:"gen4customgame",seed:[1,2,3,4]});b.setPlayer("p1",{name:p.name,team:setup.playerTeam});b.setPlayer("p2",{name:"CPU",team:setup.opponentTeam});useBasePP(b);applyPyramidConditions(b,r);for(const m of b.p2.pokemon){m.hp=0;m.fainted=true;}b.win("p1");settlePyramidBattle(p,{battle:b});b.destroy();act(p,r,"skipDraft");
 }});
 const saved=await readRun(f),offer=saved.reward.evolutionMoveOffers.find(o=>o.to==="Wartortle");
 expect(offer.moves).toContain("bite");expect(offer.moves).toContain("withdraw");
 await ui(page,f);await expect(evo(page)).toBeVisible();await expect(evo(page)).toContainText("Squirtle → Wartortle");
 await expect(evo(page).getByRole("button",{name:"Choose Bite",exact:true})).toBeVisible();
 await expect(evo(page).getByRole("button",{name:"Choose Withdraw",exact:true})).toBeVisible();
 for(const [width,height] of [[393,852],[320,568],[852,393]]){
   await page.setViewportSize({width,height});
   await assertWords(evo(page));await photo(page,(process.env.PYRAMID_BASELINE==="1"?"before-":"after-")+width);
 }
 if(process.env.PYRAMID_BASELINE==="1")return;
 await evo(page).getByRole("button",{name:"Choose Bite",exact:true}).click();
 await expect(evo(page).getByLabel("Move comparison")).toBeVisible();
 for(const [width,height] of [[393,852],[320,568],[852,393]]){
   await page.setViewportSize({width,height});
   await assertWords(evo(page));await photo(page,"comparison-"+width);
 }
 await evo(page).getByRole("button",{name:"Tail Whip",exact:true}).click();
 await evo(page).getByRole("button",{name:"Replace Tail Whip with Bite",exact:true}).click();
 await expect(evo(page)).toHaveCount(0);
 expect((await readRun(f)).team.find(m=>m.species==="Wartortle").moves.some(m=>m.id==="bite")).toBe(true);
 }finally{await page.close();for(const fn of cleanup.reverse())await fn();}
});
