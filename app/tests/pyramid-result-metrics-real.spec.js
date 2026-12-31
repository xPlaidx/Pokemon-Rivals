import {test,expect} from "@playwright/test";
import {Battle} from "@pkmn/sim";
import {useBasePP} from "../shared/battle.js";
import {battleRoomFixture} from "../server/test-support/battle-room-fixture.js";
import {gameDay} from "../shared/reset-clock.js";
import {startPyramid,pyramidAction,pyramidBattleSetup,settlePyramidBattle,applyPyramidConditions} from "../shared/battle-pyramid.js";
import {clickPyramidHubAction} from "./support/pyramid-hub.js";

const now=Date.UTC(2026,11,30,21);
function seed(p,repeat=false,six=false){
 p.regionChampions=["kanto","johto","hoenn","sinnoh"];p.regionsOpen=["johto","hoenn","sinnoh"];
 p.trainerBattles={trainers:{},rival:{done:["champion","champion-johto","champion-hoenn","champion-sinnoh"]}};
 p.tickets=7;p.tower={bp:0,symbols:{},run:null,...(repeat?{pyramid:{dailyEntry:{day:gameDay(now)}}}:{})};
 const r=startPyramid(p,{collectionSpecies:["Charmander","Squirtle","Bulbasaur"],rewardDraft:1,expeditionVersion:1},18,now);
 pyramidAction(p,{id:r.id,revision:r.revision,expeditionVersion:1,action:"boon",boonId:r.boonOffers[0].id},now);
 if(six){
  for(const species of ["Pidgey","Rattata","Caterpie"])r.reserve.push({...structuredClone(r.team[0]),species,name:species,id:"qa-"+species,masterySpecies:species});
 }
 r.supplies.ball=0;
 const node=r.nodes.find(n=>n.kind==="trainer")||r.nodes.find(n=>n.kind==="wild");
 expect(node).toBeTruthy();
 const setup=pyramidBattleSetup(p,r,node.id,undefined,now),b=new Battle({formatid:"gen4customgame",seed:[1,2,3,4]});
 b.setPlayer("p1",{name:p.name,team:setup.playerTeam});b.setPlayer("p2",{name:"Pyramid CPU",team:setup.opponentTeam});
 useBasePP(b);applyPyramidConditions(b,r);
 for(const m of b.p2.pokemon){m.hp=0;m.fainted=true;}
 b.win("p1");expect(settlePyramidBattle(p,{battle:b},now)).toBe(true);b.destroy();
 expect(r.cleared).toBe(1);expect(r.rewardEligible).toBe(!repeat);
 expect(r.reward.summary.team).toHaveLength(six?6:3);expect(r.reward.summary.team.filter(m=>m.reserve)).toHaveLength(six?3:0);
}
async function open(page,f){
 const profile=await f.ok("me",undefined,0);
 await page.clock.setFixedTime(new Date(now));await page.emulateMedia({colorScheme:"dark",reducedMotion:"reduce"});
 await page.route("**/api/**",async route=>{
  const req=route.request(),u=new URL(req.url());
  const r=await f.call(u.pathname.slice(5)+u.search,req.method()==="GET"?undefined:req.postDataJSON(),undefined,req.headers().authorization?.replace(/^Bearer /,""));
  if(r.data?.seasonView)r.data.seasonView.announcement=null;
  if(u.pathname==="/api/frontier/seasons/status"&&r.data)r.data.announcement=null;
  return route.fulfill(r.status===204?{status:204}:{status:r.status,json:r.data});
 });
 await page.addInitScript(({token,id})=>{
  Object.assign(localStorage,{"rivals.token":token,"rivals.token.server":"","rivals.palette":"rivals","rivals.appearance":"dark","rivals.whats-changed.v1":"999.9.9","rivals.refreshed-motion.v1":"0","rivals.game-preferences.v1":JSON.stringify({battleSpeed:3,textSpeed:"instant",muteByDefault:true,visualStyle:"gen3"}),"rivals.tipsSeen.v1":JSON.stringify(["pokemon","research","journal","quests","friends","battle","battle-shortcut","oak-lab","trainers","idle"])});
  localStorage.setItem("rivals.welcome.v1:"+id,"1");
 },{token:f.tokens[0],id:profile.trainerId||profile.name});
 await page.addLocatorHandler(page.getByRole("dialog",{name:"Delibird Special Delivery"}).getByRole("button",{name:"Later",exact:true}),b=>b.click(),{noWaitAfter:true});
 await page.addLocatorHandler(page.getByRole("button",{name:"Got it",exact:true}),b=>b.click());
 await page.addLocatorHandler(page.getByRole("dialog").filter({has:page.getByRole("heading",{name:/Champion of Hoenn|Champion of Sinnoh|Grand Champion|Season/})}).getByRole("button",{name:"Continue",exact:true}),b=>b.click(),{noWaitAfter:true});
 await page.goto("/",{waitUntil:"domcontentloaded"});
 await page.getByRole("navigation",{name:"Main navigation"}).getByRole("button",{name:/^Battles/}).click();
 await page.getByRole("button",{name:"Explore the Frontier"}).click();
 await page.getByRole("region",{name:"Battle Pyramid",exact:true}).getByRole("button").click();
 await clickPyramidHubAction(page);
 return profile.tower.pyramid.run.reward?.summary;
}
async function audit(result,count,expectBP){
 const reward=result.getByLabel("Battle rewards"),growth=result.getByRole("region",{name:"Pokémon growth"});
 await expect(reward.locator("[data-reward-tone]")).toHaveCount(3);
 await expect(growth.locator("div>span")).toHaveCount(count);
 const geometry=await result.evaluate((el,{count,expectBP})=>{
  const bounds=e=>{const r=e.getBoundingClientRect();return {top:r.top,bottom:r.bottom,left:r.left,right:r.right,width:r.width,height:r.height}};
  const rows=[...el.querySelectorAll(".pyramid-result-gains>span")];
  const cards=[...el.querySelectorAll(".pyramid-result-team>div>span")];
  return {
   pillColors:rows.map(x=>getComputedStyle(x.querySelector("strong")).color),
   pillBg:rows.map(x=>getComputedStyle(x.querySelector("strong")).backgroundColor),
   bpGradient:getComputedStyle(rows[2].querySelector("strong")).backgroundImage,
   pillRadius:rows.map(x=>Number.parseFloat(getComputedStyle(x.querySelector("strong")).borderRadius)),
   tones:rows.map(x=>x.dataset.rewardTone),
   cardBounds:cards.map(bounds),
   cardsStyled:cards.every(x=>Number.parseFloat(getComputedStyle(x).borderTopWidth)===1&&Number.parseFloat(getComputedStyle(x).borderRadius)>=8&&getComputedStyle(x).boxShadow==="none"),
   contained:[...rows,...cards].every(x=>x.scrollWidth<=x.clientWidth+1&&[...x.children].every(c=>{const a=bounds(c),b=bounds(x);return a.left>=b.left-1&&a.right<=b.right+1&&a.top>=b.top-1&&a.bottom<=b.bottom+1})),
   noPageOverflow:document.documentElement.scrollWidth<=innerWidth,
   shadow:getComputedStyle(el).boxShadow,
  };
 },{count,expectBP});
 expect(new Set(geometry.pillColors).size).toBe(3);
 expect(new Set(geometry.pillBg).size).toBe(3);
 expect(geometry.pillRadius.every(r=>r>=20)).toBe(true);
 expect(geometry.pillColors.slice(0,2)).toEqual(["rgb(255, 224, 155)","rgb(156, 233, 244)"]);
 if(expectBP){expect(geometry.pillColors[2]).toBe("rgb(58, 38, 0)");expect(geometry.bpGradient).toContain("rgb(255, 228, 138)");expect(geometry.bpGradient).toContain("rgb(242, 181, 60)");}else expect(geometry.bpGradient).toBe("none");
 expect(geometry.tones).toEqual(["money","experience",expectBP?"points":"none"]);
 expect(geometry.cardsStyled).toBe(true);expect(geometry.contained).toBe(true);expect(geometry.noPageOverflow).toBe(true);expect(geometry.shadow).toBe("none");
 const cards=geometry.cardBounds;
 for(let i=0;i<cards.length;i++){
   if(i%3!==0){expect(cards[i].left-cards[i-1].right).toBeGreaterThanOrEqual(4);expect(Math.abs(cards[i].top-cards[i-1].top)).toBeLessThan(1);}
   else if(i>=3)expect(cards[i].top-cards[i-3].bottom).toBeGreaterThanOrEqual(4);
   expect(Math.abs(cards[i].width-cards[0].width)).toBeLessThan(1);
 }
}
for(const [label,repeat,six] of [["ranked",false,false],["repeat",true,true]])test(`Pyramid ${label} floor summary shows color-coded metrics and compact growth cards`,async({page},testInfo)=>{
 const cleanup=[];try{
  const f=await battleRoomFixture(fn=>cleanup.push(fn),{seedPlayer(p){seed(p,repeat,six)}});
  const summary=await open(page,f),result=page.getByRole("region",{name:"Pyramid battle result"});
  await expect(result).toBeVisible();await expect(result.getByRole("heading",{name:"Floor 1 complete"})).toBeVisible();await expect(result.locator(".pyramid-result-head [data-floor-glyph=true]")).toHaveCount(1);
  const expectedXP=summary.team.reduce((n,m)=>n+m.xpGained,0);
  await expect(result.locator("[data-reward-tone=money] strong")).toHaveText("+₽"+summary.moneyEarned.toLocaleString());
  await expect(result.locator("[data-reward-tone=experience] strong")).toHaveText("+"+expectedXP.toLocaleString());
  await expect(result.locator(".pyramid-summary-bp strong")).toHaveText(repeat?"-":"+"+summary.bpEarned+" BP");
  await expect(result).not.toContainText(/No BP|practice|BP eligible/i);
  await expect(result.locator(".pyramid-growth-reserve")).toHaveCount(six?3:0);
  for(const [width,height] of [[393,852],[320,568],[852,393]]){
   await page.setViewportSize({width,height});await audit(result,six?6:3,!repeat);
   await result.scrollIntoViewIfNeeded();
   const button=result.getByRole("button",{name:"Continue",exact:true});
   await expect(button).toBeEnabled();await expect(result.getByRole("region",{name:"Pokémon growth"})).toBeVisible();
   await page.screenshot({path:process.env.PYRAMID_QA+"/"+label+"-growth-"+width+".png",scale:"css",animations:"disabled"});
   if(width===393)await result.screenshot({path:process.env.PYRAMID_QA+"/"+label+"-growth-card.png",scale:"css",animations:"disabled"});
   await button.scrollIntoViewIfNeeded();await expect(button).toBeInViewport();
  }
  await result.getByRole("button",{name:"Continue",exact:true}).click();await expect(page.getByRole("dialog",{name:"Encounter reward"})).toBeVisible();
  const after=(await f.ok("me",undefined,0)).tower.pyramid.run.reward.summary;
  expect(after).toEqual(summary);
  await page.getByRole("button",{name:"Skip this reward"}).click();
  await expect(page.getByRole("dialog",{name:"Encounter reward"})).toHaveCount(0);
  await expect(page.getByRole("button",{name:"Ascend to Floor 2"})).toBeEnabled();
  const strip=page.locator(".pyramid-reward-strip");
  if(repeat){await expect(strip).toHaveCount(0);await expect(page.locator(".pyramid-secured-bp")).toHaveCount(0);}else{
   for(const [width,height] of [[393,852],[320,568],[852,393]]){
    await page.setViewportSize({width,height});await expect(strip).toBeVisible();await expect(strip.locator("small")).toHaveText(["Earned","At risk","Next checkpoint"]);await expect(page.locator(".pyramid-hero .pyramid-secured-bp")).toHaveText("Secured0 BP");await expect(strip).toContainText("+2 BP");await expect(page.locator(":is(.pyramid-progress-actions,.pyramid-connected-map[data-advance-mode=true]) + .pyramid-reward-strip + .pyramid-content-grid")).toHaveCount(1);
    const layout=await strip.evaluate(el=>{
     const r=el.getBoundingClientRect(),children=[...el.children],edges=children.map(c=>c.getBoundingClientRect());
     const prev=el.previousElementSibling?.getBoundingClientRect(),next=el.nextElementSibling?.getBoundingClientRect();
     return {paddingY:[edges[0].top-r.top,r.bottom-edges[0].bottom],widths:edges.map(e=>e.width),
       margins:children.map(c=>{let s=getComputedStyle(c);return [s.paddingLeft,s.paddingRight]}),
       overflow:el.scrollWidth>el.clientWidth+1||children.some(c=>c.scrollWidth>c.clientWidth+1),
       before:prev?r.top-prev.bottom:null,after:next?next.top-r.bottom:null};
    });
    expect(Math.abs(layout.paddingY[0]-layout.paddingY[1])).toBeLessThan(1);
    expect(Math.max(...layout.widths)-Math.min(...layout.widths)).toBeLessThan(1);
    expect(layout.margins.every(([l,r])=>l===r)).toBe(true);expect(layout.overflow).toBe(false);
    if(width<640){if(layout.before!==null)expect(layout.before).toBeCloseTo(12,0);if(layout.after!==null)expect(layout.after).toBeCloseTo(12,0);}
    await strip.scrollIntoViewIfNeeded();
    await strip.screenshot({path:process.env.PYRAMID_QA+"/bp-checkpoint-"+width+".png",scale:"css",animations:"disabled"});
    if(width===393)await page.screenshot({path:process.env.PYRAMID_QA+"/bp-checkpoint-page-393.png",scale:"css",animations:"disabled"});
   }
  }
 }finally{for(const fn of cleanup.reverse())await fn()}
});

// Exercise the normal live battle-controls container as well as the saved
// result. Only the test account is seeded; every turn is resolved by the
// production server through the same authenticated fixtures and UI actions.
test("live battle-control summary keeps pills and cards clear of the enclosing board",async({page})=>{
 test.setTimeout(120000);const cleanup=[];
 try{
  const f=await battleRoomFixture(fn=>cleanup.push(fn),{seedPlayer(p){
    p.regionChampions=["kanto","johto","hoenn","sinnoh"];p.regionsOpen=["johto","hoenn","sinnoh"];
    p.trainerBattles={trainers:{},rival:{done:["champion","champion-johto","champion-hoenn","champion-sinnoh"]}};p.tower={bp:0,symbols:{},run:null};p.tickets=7;
    for(const [i,species] of ["Mewtwo","Machop","Gible"].entries())Object.assign(p.party[i],{species,level:70,nature:"Modest",ivs:{hp:31,atk:31,def:31,spa:31,spd:31,spe:31},moveIds:[species==="Mewtwo"?"confusion":"tackle"],heldItem:"leftovers",abilitySlot:0});
    const r=startPyramid(p,{ids:p.party.slice(0,3).map(m=>m.id),rewardDraft:1},18,now);
    pyramidAction(p,{id:r.id,revision:r.revision,action:"boon",boonId:r.boonOffers.find(b=>!["calming","prospector"].includes(b.id)).id},now);r.supplies.ball=0;
  }});
  await open(page,f);
  const run=() => f.ok("me",undefined,0).then(p=>p.tower.pyramid.run);
  const initial=await run(),node=initial.nodes.find(n=>n.kind==="wild")||initial.nodes[0];
  const map=page.getByRole("region",{name:"Choose your next room"});
  await map.locator(`button[data-node-id="${node.id}"]`).click();await map.getByRole("button",{name:/^Enter /}).click();
  const read=()=>f.ok("battle",undefined,0);
  let b=await read(),turns=0;
  while(!b.ended&&turns++<35){
    if(b.request.forceSwitch?.[0])await page.locator(".battle-controls .battle-switch-list button:not([disabled])").first().click();
    else{
      let move=page.locator(".battle-controls .battle-move").filter({hasText:/Confusion|Seismic Toss|Twister/}).first();
      if(!await move.count())move=page.locator(".battle-controls .battle-move").first();
      await expect(move).toBeEnabled({timeout:30000});await move.click();
    }
    const before=b.tower.revision;await expect.poll(async()=>{b=await read();return b?.ended||b?.tower.revision>before},{timeout:15000}).toBeTruthy();
  }
  expect(b.ended).toBe(true);expect(b.tower.result.won).toBe(true);
  const result=page.getByRole("region",{name:"Pyramid battle result"}),controls=page.locator(".battle-controls.panel");
  await expect(result).toBeVisible();await expect(controls.locator(".pyramid-summary-flat")).toHaveCount(1);
  await audit(result,3,true);
  for(const [width,height] of [[393,852],[320,568],[852,393]]){
    await page.setViewportSize({width,height});await audit(result,3,true);
    const button=result.getByRole("button",{name:"Continue",exact:true});await button.scrollIntoViewIfNeeded();await expect(button).toBeInViewport();
    const geometry=await controls.evaluate(el=>{const b=el.getBoundingClientRect(),action=el.querySelector(".pyramid-result-done").getBoundingClientRect();return {padding:getComputedStyle(el).padding,shadow:getComputedStyle(el).boxShadow,gaps:[action.left-b.left,b.right-action.right,action.top-b.top,b.bottom-action.bottom]}});
    expect(geometry.shadow).toBe("none");expect(Math.min(...geometry.gaps)).toBeGreaterThanOrEqual(0);
    await page.screenshot({path:process.env.PYRAMID_QA+"/live-growth-"+width+".png",scale:"css",animations:"disabled"});
  }
  await result.getByRole("button",{name:"Continue",exact:true}).click();await expect(page.getByRole("dialog",{name:"Encounter reward"})).toBeVisible();
 }finally{for(const fn of cleanup.reverse())await fn()}
});
