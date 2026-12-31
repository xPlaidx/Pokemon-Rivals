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
async function combat(page,f){
 const start=await readRun(f),map=page.getByRole("region",{name:"Choose your next room"});await map.locator(`button[data-node-id="${start.nodes[0].id}"]`).click();await map.getByRole("button",{name:/^Enter /}).click();let b=await f.ok("battle",undefined,0),turns=0;
 while(!b.ended&&turns++<30){
   if(b.request.forceSwitch?.[0])await page.locator(".battle-controls .battle-switch-list button:not([disabled])").first().click();
   else {const move=page.locator(".battle-controls .battle-move").filter({hasText:/Confusion/}).first();await expect(move).toBeEnabled({timeout:30000});await move.click();}
   const rev=b.tower.revision;await expect.poll(async()=>{b=await f.ok("battle",undefined,0);return b.ended||b.tower.revision>rev},{timeout:15000}).toBeTruthy();
 }
 expect(b.tower.result.won).toBe(true);
 return page.getByRole("region",{name:"Pyramid battle result"});
}
test("Live Pyramid victory: catch decision, normal reward, evolution move per member, reload and explicit replacement",async({page})=>{
 test.setTimeout(120000);
 const cleanup=[];try{
 const f=await battleRoomFixture(fn=>cleanup.push(fn),{seedPlayer(p,i){if(i!==0)return;const r=stage(p,"wild");r.team[0].level=18;r.team[0].hp=r.team[0].maxhp=55;r.team[1].level=r.team[2].level=15;r.team[1].moves=["scratch","growl","ember","smokescreen"].map(row);r.team[1].learned=r.team[1].moves.map(m=>m.id);}});
 await ui(page,f);const result=await combat(page,f);
 await expect(result).toBeVisible();await expect(result.getByRole("region",{name:"Pokémon evolved"})).toContainText("Charmander → Charmeleon");await expect(evo(page)).toHaveCount(0);
 await expect(result.getByText("Secured now",{exact:true})).toHaveCount(0);
 await expect(result.getByText("Loot & growth choices",{exact:true})).toHaveCount(0);
 const stats=result.getByLabel("Stat increases",{exact:true});await expect(stats).toHaveCount(2);
 for(const size of [{width:393,height:852},{width:320,height:568},{width:852,height:393}]){
  await page.setViewportSize(size);
  expect(await stats.evaluateAll(els=>els.every(e=>e.scrollWidth<=e.clientWidth+1&&[...e.children].every(c=>c.scrollWidth<=c.clientWidth+1)))).toBe(true);
  if(size.width===393&&process.env.PYRAMID_QA)await result.getByRole("region",{name:"Pokémon evolved"}).screenshot({path:process.env.PYRAMID_QA+"/evolution-summary-grid.png",scale:"css",animations:"disabled"});
 }
 await page.setViewportSize({width:393,height:852});

 const start=await readRun(f);expect(start.reward.evolutionMoveOffers).toHaveLength(2);
 await expect(result.getByRole("button",{name:"Continue",exact:true})).toBeDisabled();
 await result.getByRole("button",{name:"Leave wild Pokémon"}).click();
 await result.getByRole("button",{name:"Continue",exact:true}).click();
 const ordinary=page.getByRole("dialog",{name:"Encounter reward",exact:true});await expect(ordinary).toBeVisible();await expect(ordinary.locator(".pyramid-draft-offer")).toHaveCount(3);await photo(page,"ordinary-reward");
 await ordinary.getByRole("button",{name:"Skip this reward"}).click();
 await expect(evo(page)).toBeVisible();await expect(evo(page)).toContainText("Charmander → Charmeleon");await expect(evo(page)).not.toContainText("Pokémon remaining");await expect(evo(page)).not.toContainText("Choose one move or skip.");const geometry=await evo(page).locator(".pyramid-evolution-choice-hero").evaluate(el=>({sprites:el.querySelector(".pyramid-evolution-sprites").getBoundingClientRect().bottom,name:el.querySelector(".pyramid-evolution-name").getBoundingClientRect().top}));expect(geometry.name).toBeGreaterThanOrEqual(geometry.sprites);await photo(page,"evolution-moves");
 const before=await readRun(f),first=before.reward.evolutionMoveOffers[0],move=first.moves[0],mon=before.team.find(x=>x.id===first.targetId);
 expect(before.reward.draftSkipped).toBe(true);await expect(evo(page).locator("button.pyramid-evolution-move")).toHaveCount(first.moves.length);
 for(const size of [{width:320,height:568},{width:852,height:393}]){await page.setViewportSize(size);await expect(evo(page)).toBeVisible();const g=await evo(page).evaluate(el=>({left:el.getBoundingClientRect().left,right:el.getBoundingClientRect().right,width:innerWidth,sw:el.scrollWidth,cw:el.clientWidth}));expect(g.left).toBeGreaterThanOrEqual(0);expect(g.right).toBeLessThanOrEqual(g.width+1);expect(g.sw).toBeLessThanOrEqual(g.cw+1);await photo(page,"evolution-"+size.width);}
 await page.setViewportSize({width:393,height:852});
 // Reload after the ordinary reward. The persisted evolution offer resumes
 // from the growth screen without replaying either the catch or draft.
 await page.reload({waitUntil:"domcontentloaded"});await open(page);
 await expect(evo(page)).toBeVisible({timeout:20000});expect((await readRun(f)).reward.evolutionMoveOffers).toEqual(before.reward.evolutionMoveOffers);
 await evo(page).getByRole("button",{name:"Choose "+moveName(move),exact:true}).click();await expect(evo(page)).toContainText("Replace one move");const comparison=evo(page).getByLabel("Move comparison");
 await expect(comparison.locator(".move-card-surface .move-card-heading")).toHaveCount(5);
 await expect(comparison.locator(".move-card-type")).toHaveCount(5);
 await expect(comparison.locator(".move-stats")).toHaveCount(5);
 for(const [width,height] of [[320,568],[852,393],[393,852]]){
  await page.setViewportSize({width,height});
  expect(await comparison.evaluate(el=>[el,...el.querySelectorAll(".move-card-surface")].every(n=>n.scrollWidth<=n.clientWidth+1))).toBe(true);
  await photo(page,width===393?"evolution-replacement":"evolution-replacement-"+width);
 }
 await evo(page).getByRole("button",{name:moveName(mon.moves[1].id),exact:true}).click();
 await expect(evo(page).getByLabel("Move comparison")).toContainText("Current");
 await evo(page).getByRole("button",{name:"Replace "+moveName(mon.moves[1].id)+" with "+moveName(move),exact:true}).click();
 await expect(evo(page)).toContainText("Squirtle → Wartortle");await photo(page,"evolution-second-member");
 await evo(page).getByRole("button",{name:"Skip evolution move"}).click();await expect(evo(page)).toHaveCount(0);
 const after=await readRun(f),learned=after.team.find(m=>m.id===mon.id);expect(learned.moves[1].id).toBe(move);expect([learned.moves[0],...learned.moves.slice(2)]).toEqual([mon.moves[0],...mon.moves.slice(2)]);expect(after.reward.draftSkipped).toBe(true);expect(after.reward.evolutionMoveReceipts).toHaveLength(2);expect(after.bankedBP+after.unbankedBP).toBe(before.bankedBP+before.unbankedBP);expect(after.money).toBe(before.money);
 await expect(page.getByRole("button",{name:/Ascend to Floor 7/})).toBeEnabled();
 }finally{for(const fn of cleanup.reverse())await fn()}
});
test("Manual evolution using a shard reopens independent move dialog and preserves ordinary reward",async({page})=>{
 const cleanup=[];try{
 const f=await battleRoomFixture(fn=>cleanup.push(fn),{seedPlayer(p,i){if(i!==0)return;const r=stage(p,"trainer",["Mewtwo","Eevee","Squirtle"]);r.team[0].level=18;r.team[1].level=15;r.team[1].moves=["tackle","tailwhip"].map(row);r.team[1].learned=r.team[1].moves.map(x=>x.id);r.supplies.evolutionToken=2;
 const setup=pyramidBattleSetup(p,r,r.nodes[0].id),b=new Battle({formatid:"gen4customgame",seed:[1,2,3,4]});b.setPlayer("p1",{name:p.name,team:setup.playerTeam});b.setPlayer("p2",{name:"CPU",team:setup.opponentTeam});useBasePP(b);applyPyramidConditions(b,r);for(const m of b.p2.pokemon){m.hp=0;m.fainted=true;}b.win("p1");settlePyramidBattle(p,{battle:b});b.destroy();act(p,r,"skipDraft");}});
 await ui(page,f);
 const before=await readRun(f);
 const choices=page.locator(".pyramid-growth[data-priority-action=true]");await expect(choices).toContainText("Growth choices");
 expect(await choices.evaluate(el=>{const next=document.querySelector(".pyramid-progress-actions,.pyramid-connected-map");return !!next&&Boolean(el.compareDocumentPosition(next)&Node.DOCUMENT_POSITION_FOLLOWING);})).toBe(true);
 await photo(page,"growth-before-map");
 await page.getByRole("button",{name:/Eevee → Vaporeon/}).click();
 await expect(evo(page)).toBeVisible();await expect(evo(page)).toContainText("Vaporeon");await photo(page,"manual-evolution-choice");
 const r=await readRun(f),o=r.reward.evolutionMoveOffers[0],move=o.moves[0];expect(r.supplies.evolutionToken).toBe(before.supplies.evolutionToken-1);
 await evo(page).getByRole("button",{name:"Choose "+moveName(move),exact:true}).click();await expect(evo(page).getByRole("button",{name:"Learn "+moveName(move),exact:true})).toBeVisible();await photo(page,"manual-evolution-empty-slot");
 await evo(page).getByRole("button",{name:"Learn "+moveName(move),exact:true}).click();
 await expect(evo(page)).toHaveCount(0);const after=await readRun(f);expect(after.team[1].moves).toHaveLength(3);expect(after.reward.draftSkipped).toBe(true);
 }finally{for(const fn of cleanup.reverse())await fn()}
});
