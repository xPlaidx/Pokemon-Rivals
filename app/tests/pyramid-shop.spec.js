import {auditPyramidSpacing} from "./support/pyramid-spacing-audit.js";
import {hubOf,clickPyramidHubAction} from "./support/pyramid-hub.js";
import {test,expect} from "@playwright/test";
import {Battle} from "@pkmn/sim";
import {battleRoomFixture} from "../server/test-support/battle-room-fixture.js";
import {useBasePP} from "../shared/battle.js";
import {startPyramid,pyramidBattleSetup,pyramidAction,applyPyramidConditions,settlePyramidBattle} from "../shared/battle-pyramid.js";
import {formatMoney} from "../shared/money.js";
const now=Date.UTC(2026,11,12,16);
const originalShot=(page,label)=>process.env.PYRAMID_QA&&page.screenshot({path:`${process.env.PYRAMID_QA}/${label}.png`,scale:"css",animations:"disabled"});
const shot=async(page,key)=>{await auditPyramidSpacing(page,key);return originalShot(page,key);};
const descend=(p,r)=>pyramidAction(p,{id:r.id,revision:r.revision,action:"descend"},now);
function win(p,r,kind){
 const selected=pyramidBattleSetup(p,r,r.nodes.find(n=>n.kind===kind).id,undefined,now);
 const b=new Battle({formatid:"gen4customgame",seed:[2,3,4,5]});
 b.setPlayer("p1",{name:p.name,team:selected.playerTeam});b.setPlayer("p2",{name:"Pyramid CPU",team:selected.opponentTeam});
 useBasePP(b);applyPyramidConditions(b,r);if(b.p1.pokemon[0].baseMoveSlots[0].pp>2)b.p1.pokemon[0].baseMoveSlots[0].pp-=2;
 for(const m of b.p2.pokemon){m.hp=0;m.fainted=true;}b.win("p1");settlePyramidBattle(p,{battle:b},now);b.destroy();
}
function clear(p,r){win(p,r,"trainer");descend(p,r);pyramidBattleSetup(p,r,r.nodes.find(n=>["supply","event","recovery"].includes(n.kind)).id,undefined,now);descend(p,r);win(p,r,"guardian");descend(p,r);}
async function open(page,f,p){
 await page.clock.setFixedTime(new Date(now));await page.emulateMedia({colorScheme:"dark",reducedMotion:"reduce"});await page.setViewportSize({width:393,height:852});
 await page.route("**/api/**",async route=>{const req=route.request(),url=new URL(req.url()),r=await f.call(url.pathname.slice(5)+url.search,req.method()==="GET"?undefined:req.postDataJSON(),undefined,req.headers().authorization?.replace(/^Bearer /,""));if(r.data?.seasonView)r.data.seasonView.announcement=null;return route.fulfill(r.status===204?{status:204}:{status:r.status,json:r.data});});
 await page.addInitScript(({token,id})=>{Object.assign(localStorage,{"rivals.token":token,"rivals.token.server":"","rivals.palette":"rivals","rivals.appearance":"dark","rivals.whats-changed.v1":"999.9.9","rivals.refreshed-motion.v1":"0","rivals.tipsSeen.v1":JSON.stringify(["pokemon","research","journal","quests","friends","battle","oak-lab"])});localStorage.setItem("rivals.welcome.v1:"+id,"1");},{token:f.tokens[0],id:p.trainerId||p.name});
 await page.addLocatorHandler(page.getByRole("button",{name:"Got it",exact:true}),b=>b.click());await page.addLocatorHandler(page.getByRole("dialog").filter({has:page.getByRole("heading",{name:/Champion of Hoenn|Champion of Sinnoh|Grand Champion|Season/})}).getByRole("button",{name:"Continue",exact:true}),b=>b.click(),{noWaitAfter:true});
 await page.goto("/",{waitUntil:"domcontentloaded"});await page.getByRole("navigation",{name:"Main navigation"}).getByRole("button",{name:/^Battles/}).click();await page.getByRole("button",{name:"Explore the Frontier"}).click();await page.getByRole("region",{name:"Battle Pyramid",exact:true}).getByRole("button").click();await clickPyramidHubAction(page);
}
for(const floor of [1,3])test(`Actual Supply Shop wallet, limits, stock and familiar detail · floor ${floor}`,async({page})=>{
 test.setTimeout(90000);const cleanup=[];
 try{
 const f=await battleRoomFixture(fn=>cleanup.push(fn),{seedPlayer(p,i){
 if(i!==0)return;
 p.regionChampions=["kanto","johto","hoenn","sinnoh"];p.regionsOpen=["johto","hoenn","sinnoh"];p.trainerBattles={trainers:{},rival:{done:["champion","champion-johto","champion-hoenn","champion-sinnoh"]}};p.tower={bp:0,best:0,symbols:{silver:true},run:null};p.money=950000;p.tickets=7;
 Object.assign(p.party[0],{species:"Machamp",nature:"Adamant",abilitySlot:0,level:70,moveIds:["earthquake"],heldItem:"leftovers",ivs:{hp:31,atk:31,def:31,spa:31,spd:31,spe:31}});
 Object.assign(p.party[1],{species:"Garchomp",nature:"Adamant",abilitySlot:0,level:70,moveIds:["earthquake"],heldItem:"leftovers"});Object.assign(p.party[2],{species:"Rotom",nature:"Timid",abilitySlot:0,level:70,moveIds:["thunderbolt"],heldItem:"leftovers"});
 const r=startPyramid(p,{ids:p.party.slice(0,3).map(m=>m.id)},13,now);if(r.phase==="boon"){const b=r.boonOffers.find(x=>!["merchant","prospector"].includes(x.id));pyramidAction(p,{id:r.id,revision:r.revision,action:"boon",boonId:b.id},now);}
 for(let j=1;j<floor;j++)clear(p,r);win(p,r,"trainer");descend(p,r);
 }});
 const original=await f.ok("me",undefined,0),before=original.tower.pyramid.run;expect(before.floor).toBe(floor);expect(before.room).toBe(2);
 const read=async()=>(await f.ok("me",undefined,0)).tower.pyramid.run;
 await open(page,f,original);
 const route=page.getByRole("region",{name:"Choose your next room"});await expect(route.getByRole("button",{name:/Supply Shop/})).toBeVisible();await shot(page,`floor-${floor}-route`);
 await route.getByRole("button",{name:/Supply Shop/}).click();const shop=page.getByRole("region",{name:"Supply Shop",exact:true});await expect(shop).toBeVisible();await expect(shop).toContainText(formatMoney(before.money));
 let opened=await read();expect(opened.money).toBe(before.money);expect(opened.supplies).toEqual(before.supplies);await shot(page,`floor-${floor}-shop`);
 const ball=opened.reward.shop.items.find(i=>i.id==="ball");
 await shop.getByRole("button",{name:"Select Poké Ball"}).click();
 const ballPanel=shop.getByRole("region",{name:"Buy Poké Ball"});await expect(ballPanel.getByRole("button",{name:"Increase Poké Ball quantity"})).toBeEnabled();await ballPanel.getByRole("button",{name:"Increase Poké Ball quantity"}).click();
 await expect(ballPanel.getByRole("button",{name:"Buy 2 Poké Ball for "+formatMoney(2*ball.price)})).toBeEnabled();await shot(page,`floor-${floor}-quantity`);
 await ballPanel.getByRole("button",{name:"Buy 2 Poké Ball for "+formatMoney(2*ball.price)}).click();
 await expect.poll(async()=>(await read()).money).toBe(opened.money-2*ball.price);
 let bought=await read();expect(bought.supplies.ball).toBe(before.supplies.ball+2);expect(bought.reward.shop.items.find(i=>i.id==="ball").stock).toBe(ball.stock-2);await expect(shop).toContainText(formatMoney(bought.money));
 if(floor===1){
   await expect(ballPanel.getByRole("button",{name:/Buy 1 Poké Ball/})).toBeDisabled();
   await shop.getByRole("button",{name:"Select Revive"}).click();await expect(shop.getByRole("region",{name:"Buy Revive"}).getByRole("button",{name:/Buy 1 Revive/})).toBeDisabled();
   await expect(shop.getByText("Not enough run money",{exact:true})).toBeVisible();
 }else{
   const mint=bought.reward.shop.items.find(i=>i.id==="natureMint");expect(mint?.stock).toBe(1);
   await shop.getByRole("button",{name:"Select Nature Mint"}).click();await expect(shop.getByRole("region",{name:"Buy Nature Mint"}).getByRole("button",{name:"Buy 1 Nature Mint for "+formatMoney(mint.price)})).toBeEnabled();await shot(page,"rare-mint-shop");
   await shop.getByRole("region",{name:"Buy Nature Mint"}).getByRole("button",{name:"Buy 1 Nature Mint for "+formatMoney(mint.price)}).click();await expect.poll(async()=>(await read()).supplies.natureMint).toBe(1);await expect(shop.getByText("Sold out",{exact:true})).toBeVisible();
   const team=page.getByRole("region",{name:"Expedition team"});await team.getByRole("button",{name:"Select Machop for items"}).click();await team.getByRole("button",{name:/View Machop/}).click();
   const dialog=page.getByRole("dialog",{name:/Machop · Pyramid Pokémon/});await expect(dialog.getByText("Fighting",{exact:true}).first()).toBeVisible();
   await expect(dialog.locator("th.nature-up")).toContainText("Attack");await expect(dialog.locator("th.nature-down")).toContainText("Sp. Attack");await expect(dialog.locator("th.nature-up .nature-arrow")).toHaveText("▲");await expect(dialog.locator("th.nature-down .nature-arrow")).toHaveText("▼");
   // Exact color values from the same existing NatureMark styles.
   expect(await dialog.locator("th.nature-up").evaluate(el=>getComputedStyle(el).color)).toBe("rgb(255, 107, 107)");expect(await dialog.locator("th.nature-down").evaluate(el=>getComputedStyle(el).color)).toBe("rgb(111, 168, 255)");
   const m=(await read()).team[0];await expect(dialog).toContainText(m.moves[0].pp+"/"+m.moves[0].maxpp+" PP");await shot(page,"familiar-detail");
   await page.setViewportSize({width:852,height:393});await shot(page,"familiar-detail-landscape");await page.setViewportSize({width:393,height:852});
   await dialog.getByRole("button",{name:/Choose nature:/}).click();const nature=page.getByRole("dialog",{name:"Nature",exact:true});await nature.getByRole("button",{name:/^Jolly/}).click();await shot(page,"familiar-mint");await nature.getByRole("button",{name:"Use Nature Mint"}).click();await expect(dialog.locator("th.nature-up")).toContainText("Speed");await expect(dialog.getByRole("button",{name:/Mint ×0/})).toHaveCount(0);expect((await read()).team[0].nature).toBe("Jolly");await dialog.getByRole("button",{name:"Close Pokémon details"}).click();
 }
 // Pause/resume keeps stock and run wallet, without changing the actual trainer wallet.
 const beforePause=await read();await page.getByRole("button",{name:"Save & pause"}).click();await page.getByRole("region",{name:"Battle Pyramid",exact:true}).getByRole("button").click();await clickPyramidHubAction(page);await expect(shop).toBeVisible();expect(await read()).toEqual(beforePause);
 await page.getByRole("button",{name:"Continue to Room 3"}).click();if(await page.getByRole("dialog",{name:"Continue without rewards?"}).isVisible())await page.getByRole("button",{name:"Continue anyway"}).click();await expect(shop).toHaveCount(0);
 const final=await f.ok("me",undefined,0);expect(final.money).toBe(original.money);expect(final.items).toEqual(original.items);
 const stableParty=party=>party.map(m=>({...m,condition:m.condition&&Object.fromEntries(Object.entries(m.condition).filter(([k])=>k!=="asOf"))}));expect(stableParty(final.party)).toEqual(stableParty(original.party));
 }finally{for(const fn of cleanup.reverse())await fn();}
});

test("Current shop keeps inventory, floor BP and mastery but hides redundant receipts",async({page})=>{
 const cleanup=[];try{
  const f=await battleRoomFixture(fn=>cleanup.push(fn),{seedPlayer(p,i){
   if(i!==0)return;
   p.regionChampions=["kanto","johto","hoenn","sinnoh"];p.regionsOpen=["johto","hoenn","sinnoh"];p.trainerBattles={trainers:{},rival:{done:["champion","champion-johto","champion-hoenn","champion-sinnoh"]}};p.tower={bp:0,symbols:{},run:null};p.tickets=7;
   const r=startPyramid(p,{collectionSpecies:["Charmander","Squirtle","Bulbasaur"],rewardDraft:1,expeditionVersion:1},18,now);
   pyramidAction(p,{id:r.id,revision:r.revision,expeditionVersion:1,action:"boon",boonId:r.boonOffers[0].id},now);
   r.floor=4;r.actFloor=4;r.money=500;r.bankedBP=6;p.tower.bp=6;
   const node={id:"4-1-lane-0",kind:"supply",floor:4,room:1,column:0,nextIds:[]};
   r.nodes=[node];r.map.current=[node.id];pyramidBattleSetup(p,r,node.id,undefined,now);
   r.reward.starterTechniqueUnlocks=[{species:"Charmander",kind:"starterTechnique",label:"Ember"}];
  }});
  const p=await f.ok("me",undefined,0);await open(page,f,p);
  const shop=page.getByRole("region",{name:"Supply Shop",exact:true}),growth=page.getByRole("region",{name:"Growth rewards",exact:true});
  await expect(shop).toBeVisible();await expect(shop.locator(".compact-item-row")).toHaveCount(p.tower.pyramid.run.reward.shop.items.length);
  await expect(growth).not.toContainText(/Stock is limited|Unspent money stays|Starting moves unlocked|Ember/);
  await expect(growth.getByLabel("Permanent mastery unlocks")).toHaveCount(0);
  const cleared=p.tower.pyramid.run;
  expect(cleared.reward.floorAward.bpEarned).toBeGreaterThan(0);
  expect(cleared.unbankedBP).toBeGreaterThan(0);
  await expect(growth).not.toContainText(/\bBP\b/);
  await expect(page.locator(".pyramid-reward-strip")).toContainText("+"+cleared.reward.floorAward.bpEarned+" BP");
  await expect(page.locator(".pyramid-reward-strip")).toContainText(cleared.unbankedBP+" BP");
  await expect(page.locator(".pyramid-reward-strip .pyramid-secured-bp")).toHaveText("Secured6 BP");
  await expect(page.locator(".pyramid-hero-art [data-pyramid-door]")).toHaveCount(0);
  await expect(page.locator(".pyramid-hero")).not.toContainText("Secured");
  await expect(page.locator(".pyramid-reward-strip small")).toHaveText(["Earned","At risk","Secured","Next checkpoint"]);
  await expect(page.locator(".pyramid-hero + .pyramid-reward-strip")).toHaveCount(1);
  const map=page.getByRole("region",{name:"Choose your next room"});await expect(map).toBeVisible();
  await expect(shop.getByRole("button",{name:"Done shopping"})).toHaveCount(0);
  expect(await shop.evaluate(el=>Boolean(el.compareDocumentPosition(document.querySelector(".pyramid-connected-map"))&Node.DOCUMENT_POSITION_FOLLOWING))).toBe(true);
  await page.setViewportSize({width:393,height:852});await page.locator(".pyramid-hero").scrollIntoViewIfNeeded();await originalShot(page,"shop-before-map-393");
  const done=growth.getByRole("button",{name:"Done shopping"});await done.click();await expect(shop).toHaveCount(0);
  const reopen=page.getByRole("button",{name:/Supply Shop Reopen/});await expect(reopen).toBeVisible();expect(await map.evaluate(el=>Boolean(el.compareDocumentPosition(document.querySelector(".pyramid-shop-reopen"))&Node.DOCUMENT_POSITION_FOLLOWING))).toBe(true);
  await page.locator(".pyramid-hero").scrollIntoViewIfNeeded();await originalShot(page,"shop-done-map-priority");
  const snapshot=await f.ok("me",undefined,0);await reopen.click();await expect(shop).toBeVisible();expect((await f.ok("me",undefined,0)).tower.pyramid.run.reward.shop).toEqual(snapshot.tower.pyramid.run.reward.shop);

  await expect(growth.locator(".pyramid-room-cleared [data-floor-glyph=true]")).toHaveCount(1);
  await expect(page.locator(".pyramid-hero [data-floor-glyph=true]")).toHaveCount(1);
  await expect(page.locator(":is(.pyramid-progress-actions,.pyramid-connected-map[data-advance-mode=true]) button.btn.primary [data-floor-glyph=true]")).toHaveCount(1);
  for(const [width,height] of [[393,852],[320,568],[852,393]]){
   await page.setViewportSize({width,height});await shop.scrollIntoViewIfNeeded();
   expect(await shop.evaluate(el=>el.scrollWidth<=el.clientWidth+1)).toBe(true);
   expect(await page.locator(".pyramid-hero").evaluate(el=>el.scrollWidth<=el.clientWidth+1)).toBe(true);
   await expect(page.locator(".pyramid-hero-foot")).toHaveCount(0);
   const contained=await page.locator(".pyramid-reward-strip").evaluate(el=>{const a=el.getBoundingClientRect();return [...el.children].every(c=>{const b=c.getBoundingClientRect();return b.left>=a.left-1&&b.right<=a.right+1&&b.top>=a.top-1&&b.bottom<=a.bottom+1})});
   expect(contained).toBe(true);
   await originalShot(page,"clean-shop-"+width);
  }
  if(process.env.PYRAMID_QA){await page.setViewportSize({width:393,height:1100});await growth.scrollIntoViewIfNeeded();await growth.screenshot({path:process.env.PYRAMID_QA+"/clean-shop-card.png",scale:"css",animations:"disabled"});}
  await page.setViewportSize({width:393,height:852});await page.reload({waitUntil:"domcontentloaded"});if(!await shop.isVisible())await openPyramidForShop(page);
  const after=await f.ok("me",undefined,0);
  expect(after.tower.pyramid.run.reward.starterTechniqueUnlocks).toEqual(p.tower.pyramid.run.reward.starterTechniqueUnlocks);
  expect(after.tower.pyramid.run.reward.shop.items).toEqual(p.tower.pyramid.run.reward.shop.items);
 }finally{for(const fn of cleanup.reverse())await fn()}
});
async function openPyramidForShop(page){
 await page.getByRole("navigation",{name:"Main navigation"}).getByRole("button",{name:/^Battles/}).click();
 await page.getByRole("button",{name:"Explore the Frontier"}).click();await page.getByRole("region",{name:"Battle Pyramid",exact:true}).getByRole("button").click();await clickPyramidHubAction(page);
}
