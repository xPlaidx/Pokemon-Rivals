import {test,expect} from "@playwright/test";
import {battleRoomFixture} from "../server/test-support/battle-room-fixture.js";
import {startPyramid,pyramidAction} from "../shared/battle-pyramid.js";
import {clickPyramidHubAction} from "./support/pyramid-hub.js";
const photo=(p,k)=>process.env.PYRAMID_QA&&p.screenshot({path:process.env.PYRAMID_QA+"/"+k+".png",animations:"disabled",scale:"css"});
const cleanParty=rows=>rows.map(m=>({id:m.id,species:m.species,nickname:m.nickname,nature:m.nature,abilitySlot:m.abilitySlot,ivs:m.ivs,evs:m.evs,heldItem:m.heldItem,moves:m.moveIds}));
async function openPyramid(page){
 if(await page.locator(".pyramid-page").isVisible())return;
 await page.getByRole("navigation",{name:"Main navigation"}).getByRole("button",{name:/^Battles/}).click({timeout:20000});
 await page.getByRole("button",{name:"Explore the Frontier"}).click({timeout:20000});
 await page.getByRole("region",{name:"Battle Pyramid",exact:true}).getByRole("button").click({timeout:20000});
 await clickPyramidHubAction(page);
}

test("Pyramid details: clickable trait pills without items, own family nickname, reload, reset and privacy",async({page})=>{
 test.setTimeout(120000);
 const cleanup=[];
 try{
 const f=await battleRoomFixture(fn=>cleanup.push(fn),{seedPlayer(p,i){
  p.regionChampions=["kanto","johto","hoenn","sinnoh"];p.regionsOpen=["johto","hoenn","sinnoh"];p.trainerBattles={trainers:{},rival:{done:["champion","champion-johto","champion-hoenn","champion-sinnoh"]}};p.tower={bp:0,symbols:{},run:null,pyramid:{collection:{Geodude:{}}}};
  Object.assign(p.party[0],{species:"Geodude",nickname:"Owned only",nature:"Hardy",abilitySlot:0});
  if(i===0){const r=startPyramid(p,{collectionSpecies:["Geodude","Charmander","Squirtle"],rewardDraft:1},10);pyramidAction(p,{id:r.id,revision:r.revision,action:"boon",boonId:r.boonOffers[0].id});r.supplies.natureMint=0;r.supplies.abilityPill=0;}
 }});
 const original=await f.ok("me",undefined,0),before=original.tower.pyramid.run;
 const read=()=>f.ok("me",undefined,0);
 const calls=[];
 await page.route("**/api/**",async route=>{
  const req=route.request(),u=new URL(req.url()),body=req.method()==="GET"?undefined:req.postDataJSON();if(u.pathname==="/api/pyramid/action")calls.push(body);
  const r=await f.call(u.pathname.slice(5)+u.search,body,undefined,req.headers().authorization?.replace(/^Bearer /,""));
  if(r.data?.seasonView)r.data.seasonView.announcement=null;if(u.pathname==="/api/frontier/seasons/status"&&r.data)r.data.announcement=null;
  return route.fulfill(r.status===204?{status:204}:{status:r.status,json:r.data});
 });
 await page.clock.setFixedTime(new Date("2026-12-12T16:00:00Z"));
 await page.emulateMedia({colorScheme:"dark",reducedMotion:"reduce"});
 await page.addInitScript(({token,id})=>{Object.assign(localStorage,{"rivals.token":token,"rivals.token.server":"","rivals.palette":"rivals","rivals.appearance":"dark","rivals.whats-changed.v1":"999.9.9","rivals.refreshed-motion.v1":"0","rivals.game-preferences.v1":JSON.stringify({battleSpeed:3,textSpeed:"instant",muteByDefault:true,visualStyle:"gen3"}),"rivals.tipsSeen.v1":JSON.stringify(["pokemon","research","journal","quests","friends","battle","battle-shortcut","oak-lab","trainers","idle"])});localStorage.setItem("rivals.welcome.v1:"+id,"1");},{token:f.tokens[0],id:original.trainerId||original.name});
 await page.addLocatorHandler(page.getByRole("dialog",{name:"Delibird Special Delivery"}).getByRole("button",{name:"Later",exact:true}),b=>b.click(),{noWaitAfter:true});
 await page.addLocatorHandler(page.getByRole("button",{name:"Got it",exact:true}),b=>b.click());
 await page.addLocatorHandler(page.getByRole("dialog").filter({has:page.getByRole("heading",{name:/Champion of Hoenn|Champion of Sinnoh|Grand Champion|Season/})}).getByRole("button",{name:"Continue",exact:true}),b=>b.click(),{noWaitAfter:true});
 await page.goto("/",{waitUntil:"domcontentloaded"});
 await page.getByRole("navigation",{name:"Main navigation"}).getByRole("button",{name:"Pokémon",exact:true}).click();
 const regularMon=page.getByRole("button",{name:/Owned only/}).first();
 await regularMon.click();
 const regular=page.locator(".pokemon-detail-page");
 await expect(regular).toBeVisible();await photo(page,"regular-details");
 await regular.getByRole("button",{name:"Owned only: change nickname"}).click();
 await expect(regular.getByRole("textbox",{name:"Nickname"})).toBeVisible();await photo(page,"regular-nickname");await regular.getByRole("button",{name:"Cancel",exact:true}).click();
 await regular.getByRole("button",{name:/Choose nature:/}).click();const regularNature=page.getByRole("dialog",{name:"Nature",exact:true});await expect(regularNature).toHaveClass(/active-trait-dialog/);await photo(page,"regular-nature");await regularNature.getByRole("button",{name:"Cancel",exact:true}).click();
 await regular.getByRole("button",{name:/Choose ability:/}).click();const regularAbility=page.getByRole("dialog",{name:"Ability",exact:true});await expect(regularAbility).toHaveClass(/active-trait-dialog/);await photo(page,"regular-ability");await regularAbility.getByRole("button",{name:"Cancel",exact:true}).click();
 await openPyramid(page);
 const team=page.getByRole("region",{name:"Expedition team"});await team.getByRole("button",{name:"Select Geodude for items"}).click();await team.getByRole("button",{name:/View Geodude/}).click();
 const details=page.locator(".pyramid-mon-details");await expect(details).toBeVisible();await expect(details).not.toContainText("RUN COPY");
 await photo(page,"01-pyramid-details");
 const head=await details.locator(".panel-heading").evaluate(el=>({bg:getComputedStyle(el).backgroundColor,shadow:getComputedStyle(el).boxShadow,position:getComputedStyle(el).position}));
 expect(head).toEqual({bg:"rgba(0, 0, 0, 0)",shadow:"none",position:"static"});
 const move=details.getByRole("region",{name:"Current moves"}).getByRole("button").first();
 const label=(await move.getAttribute("aria-label")).split(",")[0];
 await move.scrollIntoViewIfNeeded();
 const point=await move.boundingBox();
 await page.mouse.move(point.x+point.width/2,point.y+point.height/2);await page.mouse.down();await page.waitForTimeout(650);
 const info=page.getByRole("dialog",{name:label+" details",exact:true});await expect(info).toBeVisible();await page.mouse.up();await expect(info).toContainText("Power");await expect(info).toContainText("PP");await expect(info.locator(".move-info-text")).not.toBeEmpty();await photo(page,"pyramid-move-hold");
 await info.getByRole("button",{name:"Close move details"}).click();await expect(info).toHaveCount(0);await expect(details).toBeVisible();
 await move.click();await expect(info).toBeVisible();await page.keyboard.press("Escape");await expect(info).toHaveCount(0);await expect(details).toBeVisible();expect(calls).toHaveLength(0);
 await details.locator(".pyramid-detail-scroll").evaluate(el=>el.scrollTop=0);await photo(page,"pyramid-details-flat");

 // Name begins at the same x as the level and HP content, and no grid overflow.
 const geometry=await details.locator(".pyramid-familiar-hero").evaluate(el=>({name:el.querySelector("h2").getBoundingClientRect().left,level:el.querySelector("p").getBoundingClientRect().left,w:el.scrollWidth,cw:el.clientWidth}));expect(Math.abs(geometry.name-geometry.level)).toBeLessThanOrEqual(1);expect(geometry.w).toBeLessThanOrEqual(geometry.cw+1);
 await details.getByRole("button",{name:/Choose nature:/}).click();const nature=page.getByRole("dialog",{name:"Nature",exact:true});await expect(nature).toContainText("Neutral nature");await expect(nature).toContainText("Find a Nature Mint");await expect(nature).toHaveClass(/active-trait-dialog/);await photo(page,"02-nature");
 await nature.getByRole("button",{name:"Cancel",exact:true}).click();await details.getByRole("button",{name:/Choose ability:/}).click();const ability=page.getByRole("dialog",{name:"Ability",exact:true});await expect(ability).toContainText(before.team[0].ability);await expect(ability).toContainText("Find an Ability Pill");await expect(ability).toHaveClass(/active-trait-dialog/);await photo(page,"03-ability");
 await ability.getByRole("button",{name:"Cancel",exact:true}).click();expect(calls).toHaveLength(0);
 await details.getByRole("button",{name:/Geodude: change nickname/}).click();const field=details.getByRole("textbox",{name:"Nickname"});
 await field.fill("Cancel me");await details.getByRole("button",{name:"Cancel",exact:true}).click();expect(calls).toHaveLength(0);
 await details.getByRole("button",{name:/Geodude: change nickname/}).click();await field.fill("<bad>");await expect(details.getByRole("button",{name:"Save",exact:true})).toBeDisabled();
 await field.fill("Pebble");await photo(page,"04-nickname-edit");await details.getByRole("button",{name:"Save",exact:true}).click();await expect(details.getByRole("button",{name:"Pebble: change nickname"})).toBeVisible();await photo(page,"05-renamed");
 let p=await read();expect(p.tower.pyramid.run.team[0]).toMatchObject({species:"Geodude",name:"Pebble",nickname:"Pebble"});expect(p.tower.pyramid.collection.find(m=>m.species==="Geodude").nickname).toBe("Pebble");
 expect(calls.filter(c=>c.action==="nickname")).toHaveLength(1);expect(p.tower.pyramid.run.supplies).toEqual(before.supplies);expect(cleanParty(p.party)).toEqual(cleanParty(original.party));expect(p.items).toEqual(original.items);
 const r=p.tower.pyramid.run;
 const illegal={id:r.id,revision:r.revision,action:"nickname",targetId:r.team[0].id,nickname:"<script>"};
 expect((await f.call("pyramid/action",illegal,0)).status).toBe(400);
 expect((await f.call("pyramid/action",{...illegal,nickname:"Other",targetId:"LobbyHost-0"},0)).status).toBe(400);
 expect((await f.call("pyramid/action",{...illegal,nickname:"Other"},1)).status).toBe(400);
 expect((await read()).tower.pyramid.run.revision).toBe(r.revision);
 await details.getByRole("button",{name:"Close Pokémon details"}).click();await expect(team.getByRole("button",{name:/View Pebble/})).toBeVisible();
 await page.reload({waitUntil:"domcontentloaded"});await openPyramid(page);await team.getByRole("button",{name:"Select Pebble for items"}).click();await team.getByRole("button",{name:/View Pebble/}).click();await expect(details.getByRole("button",{name:"Pebble: change nickname"})).toBeVisible();
 for(const size of [{width:320,height:568},{width:852,height:393}]){
  await page.setViewportSize(size);await expect(details).toBeVisible();const g=await details.evaluate(el=>({left:el.getBoundingClientRect().left,right:el.getBoundingClientRect().right,width:innerWidth,sw:el.scrollWidth,cw:el.clientWidth}));expect(g.left).toBeGreaterThanOrEqual(0);expect(g.right).toBeLessThanOrEqual(g.width+1);expect(g.sw).toBeLessThanOrEqual(g.cw+1);await photo(page,"06-details-"+size.width);
 }
 await page.setViewportSize({width:393,height:852});await details.getByRole("button",{name:"Close Pokémon details"}).click();
 // Exit and start another real server-authenticated climb; family nickname remains.
 await f.ok("pyramid/action",{id:r.id,revision:r.revision,action:"abandon"},0);
 p=(await f.ok("pyramid/start",{collectionSpecies:["Geodude","Charmander","Squirtle"],rewardDraft:1},0)).player;
 expect(p.tower.pyramid.run.team[0]).toMatchObject({name:"Pebble",nickname:"Pebble",species:"Geodude"});
 const next=p.tower.pyramid.run;await f.ok("pyramid/action",{id:next.id,revision:next.revision,action:"nickname",targetId:next.team[0].id,nickname:"   "},0);
 p=await read();expect(p.tower.pyramid.run.team[0].name).toBe("Geodude");expect(p.tower.pyramid.run.team[0].nickname).toBeUndefined();expect(p.tower.pyramid.collection.find(m=>m.species==="Geodude").nickname).toBeUndefined();
 expect(cleanParty(p.party)).toEqual(cleanParty(original.party));
 }finally{for(const fn of cleanup.reverse())await fn();}
});
