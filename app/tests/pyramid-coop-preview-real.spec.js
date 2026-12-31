import {DatabaseSync} from "node:sqlite";
import {join} from "node:path";
import {Battle} from "@pkmn/sim";
import {armQuads,chooseQuadsAction,chooseQuadsSendOut} from "../shared/quads.js";
import {test,expect} from "@playwright/test";
import {battleRoomFixture} from "../server/test-support/battle-room-fixture.js";

const path="pyramid/coop";
const starterNames=["Charmander","Squirtle","Bulbasaur"];
function seed(p){p.regionChampions=["kanto","johto","hoenn","sinnoh"];p.regionsOpen=["johto","hoenn","sinnoh"];p.trainerBattles={trainers:{},rival:{done:["champion","champion-johto","champion-hoenn","champion-sinnoh"]}};p.tower={bp:13,pyramid:{best:4,lastStarterTeam:{species:starterNames}},symbols:{},run:null};p.tickets=5;}
async function open(page,f,i,stayOnBattles=false){
 const profile=await f.ok("me",undefined,i);
 await page.emulateMedia({colorScheme:"dark",reducedMotion:"reduce"});
 await page.clock.setFixedTime(new Date("2026-12-12T16:00:00Z"));
 await page.route("**/api/**",async route=>{
  const req=route.request(),url=new URL(req.url());const r=await f.call(url.pathname.slice(5)+url.search,req.method()==="GET"?undefined:req.postDataJSON(),undefined,req.headers().authorization?.replace(/^Bearer /,""));
  if(r.data?.seasonView)r.data.seasonView.announcement=null;
  if(url.pathname==="/api/frontier/seasons/status"&&r.data)r.data.announcement=null;
  return route.fulfill(r.status===204?{status:204}:{status:r.status,json:r.data});
 });
 await page.addInitScript(({token,id})=>{Object.assign(localStorage,{"rivals.token":token,"rivals.token.server":"","rivals.palette":"rivals","rivals.appearance":"dark","rivals.whats-changed.v1":"999.9.9","rivals.game-preferences.v1":JSON.stringify({battleSpeed:3,textSpeed:"instant",muteByDefault:true}),"rivals.tipsSeen.v1":JSON.stringify(["pokemon","research","journal","quests","friends","battle","battle-shortcut","oak-lab"])});localStorage.setItem("rivals.welcome.v1:"+id,"1");}, {token:f.tokens[i],id:profile.trainerId||profile.name});
 await page.addLocatorHandler(page.getByRole("button",{name:"Got it",exact:true}),b=>b.click());
 await page.addLocatorHandler(page.getByRole("dialog",{name:"Delibird Special Delivery"}).getByRole("button",{name:"Later",exact:true}),b=>b.click(),{noWaitAfter:true});
 await page.addLocatorHandler(page.getByRole("dialog").filter({has:page.getByRole("heading",{name:/Champion of Hoenn|Champion of Sinnoh|Grand Champion|Season/})}).getByRole("button",{name:"Continue",exact:true}),b=>b.click(),{noWaitAfter:true});
 await page.goto("/");
 await page.getByRole("navigation",{name:"Main navigation"}).getByRole("button",{name:/^Battles/}).click();
 if(stayOnBattles)return;
 await page.getByRole("button",{name:"Explore the Frontier"}).click();
 await page.getByRole("region",{name:"Battle Pyramid",exact:true}).getByRole("button").click();
 await page.getByRole("button",{name:/Doubles co-op|Co-op invitation/}).click();
 return page.getByRole("dialog",{name:/Co-op Pyramid preview|Battle Pyramid Doubles/});
}
const progress=p=>({tickets:p.tickets,bp:p.tower.bp,pyramid:{run:p.tower.pyramid.run||null,best:p.tower.pyramid.best,ascensions:p.tower.pyramid.ascensions||{}},party:p.party.map(m=>{
 const mon=structuredClone(m);
 // The public condition view includes the request timestamp, not saved progress.
 if(mon.condition)delete mon.condition.asOf;
 return mon;
}),money:p.money,friendRecords:p.friendRecords});
test("two authenticated friends invite, lock own starter teams, agree a shared route, play genuine battle turns, settle canonical personal rewards and ascend, pause/resume, preserve solo progress",async({browser,baseURL},info)=>{
 test.setTimeout(240000);const cleanup=[];
 try{
  const f=await battleRoomFixture(fn=>cleanup.push(fn),{seedPlayer:seed,processEnv:{RIVALS_PYRAMID_COOP_PREVIEW:"1",RIVALS_PYRAMID_COOP_ACCOUNT_TEST:"1",RIVALS_PYRAMID_COOP_TEST_SEED:"1337"}});
  const before=await Promise.all([0,1].map(async i=>progress(await f.ok("me",undefined,i))));
  const pages=[];
  for(const i of [0,1]){
    const page=await browser.newPage({baseURL,viewport:{width:393,height:852},isMobile:true,hasTouch:true});
    cleanup.push(async()=>{await page.unrouteAll({behavior:"wait"});await page.close();});
    pages.push(page);
  }
  const [a,b]=pages;
  const [host]=await Promise.all([open(a,f,0),open(b,f,1,true)]);
  await host.getByRole("button",{name:f.names[1],exact:true}).click();
  await host.getByRole("button",{name:"Invite "+f.names[1],exact:true}).click();
  const invite=b.getByRole("button",{name:"View invite"});await expect(invite).toBeVisible({timeout:30000});
  await b.screenshot({path:info.outputPath("coop-invite-alert.png"),scale:"css"});
  await invite.click();
  const guest=b.getByRole("dialog",{name:/Co-op Pyramid preview|Battle Pyramid Doubles/});
  await expect(guest.getByRole("button",{name:"Accept invitation"})).toBeVisible({timeout:10000});
  await guest.getByRole("button",{name:"Accept invitation"}).click();
  for(const [i,d] of [host,guest].entries()){
   await d.getByRole("button",{name:"Select team",exact:true}).click();
   const picker=pages[i].getByRole("dialog",{name:"Enter the Battle Pyramid"});
   await expect(picker.getByRole("button",{name:"Move Charmander, Lead"})).toBeVisible();
   if(i===1){await picker.getByRole("button",{name:"Move Charmander, Lead"}).click();await picker.getByRole("button",{name:"Move Bulbasaur, Slot 3"}).click();}
   await pages[i].screenshot({path:info.outputPath("coop-picker-"+i+".png"),scale:"css"});
   await picker.getByRole("button",{name:"Start Climb"}).click();
   await expect(d.getByRole("heading",{name:"Choose your boon"})).toBeVisible();
   await d.locator(".pyramid-boon-choice").first().click();
   await d.locator(".pyramid-boons-offered").getByRole("button",{name:/^Choose /}).last().click();
  }
  await expect(host.getByRole("heading",{name:"Choose your path"})).toBeVisible({timeout:10000});
  await expect.poll(async()=>(await f.ok(path,undefined,0)).room.phase).toBe("route");
  await expect(host.locator(".coop-shared-run[data-coop-phase=route] .pyramid-hero + .pyramid-reward-strip")).toHaveCount(1);
  const rosterStatus=host.locator(".coop-shared-run .pyramid-hero + .pyramid-reward-strip + .coop-pyramid-members.is-compact");await expect(rosterStatus).toHaveCount(1);await expect(host.getByLabel("Co-op trainers")).toHaveCount(1);
  await expect(rosterStatus.getByText("Choosing path",{exact:true})).toHaveCount(2);
  for(const size of [{width:393,height:852},{width:320,height:568}]){await a.setViewportSize(size);await rosterStatus.scrollIntoViewIfNeeded();expect(await rosterStatus.evaluate(el=>el.scrollWidth<=el.clientWidth+1&&[...el.children].every(c=>c.scrollWidth<=c.clientWidth+1&&c.getBoundingClientRect().height<=60))).toBe(true);await a.screenshot({path:info.outputPath("coop-compact-"+size.width+".png"),scale:"css"});}
  await a.setViewportSize({width:393,height:852});
  await host.locator(".coop-shared-run[data-coop-phase=route]").getByRole("region",{name:"Choose your next room"}).scrollIntoViewIfNeeded();
  await a.screenshot({path:info.outputPath("coop-route.png"),scale:"css"});
  const room=(await f.ok(path,undefined,0)).room,node=room.route.find(x=>x.kind==="wild")||room.route[0];
  const vote=async(d,node)=>{await d.locator(`button[data-node-id="${node.id}"]`).click();await d.getByRole("button",{name:"Enter "+node.label}).click();};
  await vote(host,node);
  await expect(guest.getByText(f.names[0]+" selected "+node.label)).toBeVisible({timeout:10000});
  expect((await f.ok(path,undefined,0)).room.phase).toBe("route");
  await vote(guest,node);
  const battleA=host.getByRole("region",{name:"Co-op Pyramid battle"}),battleB=guest.getByRole("region",{name:"Co-op Pyramid battle"});
  for(const battle of [battleA,battleB]){
    await expect(battle.locator(".battle-canvas")).toHaveAttribute("data-ready","true",{timeout:30000});
    await expect(battle.locator(".doubles-hud")).toHaveCount(4);
  }
  const ra=(await f.ok(path,undefined,0)).room,rb=(await f.ok(path,undefined,1)).room;
  expect(ra.battle.side).toBe("p1");expect(rb.battle.side).toBe("p3");
  expect(ra.battle.party.map(m=>m.species)).toEqual(starterNames);
  expect(rb.battle.party.map(m=>m.species)).toEqual([...starterNames].reverse());
  expect((await f.ok(path,undefined,4)).room).toBeNull();
  await a.screenshot({path:info.outputPath("coop-host-battle.png"),scale:"css"});
  const panel=host.locator(".coop-pyramid-content");
  const geometry=await panel.evaluate(el=>({bottom:el.getBoundingClientRect().bottom,footer:el.nextElementSibling.getBoundingClientRect().bottom,viewport:innerHeight}));
  expect(Math.abs(geometry.footer-geometry.viewport)).toBeLessThan(6);
  await b.screenshot({path:info.outputPath("coop-guest-battle.png"),scale:"css"});
  async function choose(d){
   const move=d.locator(".move-grid button").first();await expect(move).toBeEnabled({timeout:20000});await move.click();
   const target=d.locator(".target-button").first();if(await target.isVisible())await target.click();
  }
  await choose(battleA);
  await expect.poll(async()=>(await f.ok(path,undefined,0)).room.battle.waiting).toBe(true);
  expect((await f.ok(path,undefined,1)).room.battle.turn).toBe(1);
  // Guest closes and reopens the preview; their unsubmitted choice and
  // teammate's already locked choice survive in the persistent battle row.
  await guest.getByRole("button",{name:"Save & pause",exact:true}).click();
  await b.getByRole("button",{name:/Doubles co-op|Co-op invitation/}).click();
  const resumed=b.getByRole("dialog",{name:/Co-op Pyramid preview|Battle Pyramid Doubles/});
  await expect(resumed.getByRole("region",{name:"Co-op Pyramid battle"}).locator(".battle-canvas")).toHaveAttribute("data-ready","true",{timeout:20000});
  expect((await f.ok(path,undefined,1)).room.id).toBe(ra.id);
  await resumed.getByRole("button",{name:"Resume shared climb"}).click();
  await choose(resumed);
  await expect.poll(async()=>(await f.ok(path,undefined,0)).room.battle.turn,{timeout:10000}).toBeGreaterThan(1);
  expect((await f.ok(path,undefined,1)).room.battle.turn).toBe((await f.ok(path,undefined,0)).room.battle.turn);
  const db=new DatabaseSync(join(f.dataDir,"game.sqlite"),{readOnly:true});
  cleanup.push(()=>db.close());
  const inspect=()=>JSON.parse(db.prepare("SELECT payload FROM pyramid_coop_account_preview WHERE id=?").get(ra.id).payload);
  // Play real legal API choices to finish the encounter; no manufactured win.
  for(let i=0;i<180&&inspect().phase==="battle";i++){
    const b=armQuads(Battle.fromJSON(inspect().battleData));
    try{
      for(const [player,side] of [[0,"p1"],[1,"p3"]]){
        if(inspect().phase!=="battle")break;
        const req=b[side].activeRequest;
        if(!req||req.wait||b[side].choice.actions.length||!b[side].pokemonLeft)continue;
        const choice=req.forceSwitch?.some(Boolean)?`switch ${chooseQuadsSendOut(b,side)}`:chooseQuadsAction(b,side);
        if(choice)await f.ok(path,{id:ra.id,action:"move",choice,choiceVersion:b.rivalsQuads.commits},player);
      }
    }finally{b.destroy();}
  }
  expect(inspect().phase).toBe("reward");
  const nextNode=inspect().rosters[f.names[0]].run.map.nodes.find(n=>n.floor===2&&inspect().rosters[f.names[0]].run.map.nodes.find(x=>x.id===inspect().nodeId).nextIds.includes(n.id));
  for(const [i,d] of [host,resumed].entries()){
    await d.getByRole("button",{name:"Review floor results"}).click({timeout:70000});
    const summary=d.getByRole("region",{name:"Pyramid battle result"});
    await expect(summary.getByRole("heading",{name:"Floor 1 complete"})).toBeVisible();
    await pages[i].screenshot({path:info.outputPath("coop-personal-rewards-"+i+".png"),scale:"css"});
    let current=(await f.ok(path,undefined,i)).room;
    if(current.reward.draftPending){
      await summary.getByRole("button",{name:"Leave wild Pokémon"}).click();
      await expect.poll(async()=>(await f.ok(path,undefined,i)).room.reward.draftPending).toBe(false);
    }
    current=(await f.ok(path,undefined,i)).room;
    const needs=current.reward.draftOffers?.length||current.reward.relicOffers?.length||current.reward.evolutionMoveOffers?.length;
    await summary.locator(".pyramid-result-done").click();
    if(needs){
      const page=pages[i];
      const picker=page.getByRole("dialog",{name:"Encounter reward"});
      if(current.reward.draftOffers?.length){
        await expect(picker).toBeVisible();
        await page.screenshot({path:info.outputPath("coop-reward-picker-"+i+".png"),scale:"css"});
        await picker.getByRole("button",{name:"Skip this reward"}).click();
      }
      if(current.reward.relicOffers?.length)await page.getByRole("button",{name:"Skip this relic"}).click();
      for(const o of current.reward.evolutionMoveOffers||[])await page.getByRole("button",{name:"Skip evolution move"}).first().click();
    }
    const map=d.getByRole("region",{name:"Choose your next room"});
    await expect(map).toBeVisible({timeout:20000});
    await pages[i].screenshot({path:info.outputPath("coop-next-map-"+i+".png"),scale:"css"});
    await map.locator(`button[data-node-id="${nextNode.id}"]`).click();
    await map.getByRole("button",{name:/Ascend to Floor 2/}).click();
    if(i===0)await expect(d.getByText(/Ready · Waiting for/)).toBeVisible();
  }
  await expect.poll(async()=>(await f.ok(path,undefined,0)).room.floor).toBe(2);
  expect((await f.ok(path,undefined,1)).room.floor).toBe(2);
  await a.screenshot({path:info.outputPath("coop-floor-two.png"),scale:"css"});
  expect(inspect().floor).toBe(2);
  const after=await Promise.all([0,1].map(async i=>progress(await f.ok("me",undefined,i))));
  expect(after).toEqual(before.map(p=>({...p,tickets:p.tickets-1})));
 }finally{for(const fn of cleanup.reverse())await fn();}
});
