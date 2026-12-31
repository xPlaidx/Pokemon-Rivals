import {auditPyramidSpacing} from "./support/pyramid-spacing-audit.js";
import {hubOf,clickPyramidHubAction} from "./support/pyramid-hub.js";
import {test,expect} from "@playwright/test";
import {Battle} from "@pkmn/sim";
import {useBasePP} from "../shared/battle.js";
import {battleRoomFixture} from "../server/test-support/battle-room-fixture.js";
import {startPyramid,pyramidAction,addPyramidHeldItem,pyramidBattleSetup,settlePyramidBattle,applyPyramidConditions,PYRAMID_START_SUPPLIES,PYRAMID_COLLECTION_START_SUPPLIES} from "../shared/battle-pyramid.js";
const originalPhoto=(page,key)=>process.env.PYRAMID_QA&&page.screenshot({path:process.env.PYRAMID_QA+"/"+key+".png",scale:"css",animations:"disabled"});
const photo=async(page,key)=>{await auditPyramidSpacing(page,key);return originalPhoto(page,key);};
function seed(p,species=["Charizard","Garchomp","Machamp"]){
 p.regionChampions=["kanto","johto","hoenn","sinnoh"];p.regionsOpen=["johto","hoenn","sinnoh"];p.trainerBattles={trainers:{},rival:{done:["champion","champion-johto","champion-hoenn","champion-sinnoh"]}};p.tower={bp:0,symbols:{},run:null};p.tickets=7;
 for(const [i,s] of species.entries())Object.assign(p.party[i],{species:s,level:70,nature:"Modest",ivs:{hp:31,atk:31,def:31,spa:31,spd:31,spe:31},moveIds:[s==="Mewtwo"?"confusion":"tackle"],heldItem:"leftovers",abilitySlot:0});
}
function stage(p,seedId=10,balls=0){
 seed(p,["Mewtwo","Arceus","Rayquaza"]);
 const r=startPyramid(p,{ids:p.party.slice(0,3).map(m=>m.id)},seedId,Date.now());
 pyramidAction(p,{id:r.id,revision:r.revision,action:"boon",boonId:r.boonOffers.find(b=>!["calming","prospector"].includes(b.id)).id});
 r.supplies.ball=balls;
 return r;
}
const act=(p,r,action,extra={})=>pyramidAction(p,{id:r.id,revision:r.revision,expeditionVersion:1,action,...extra});
function win(p,r,kind){
 const n=r.nodes.find(n=>n.kind===kind),setup=pyramidBattleSetup(p,r,n.id);
 const b=new Battle({formatid:"gen4customgame",seed:[1,2,3,4]});b.setPlayer("p1",{name:p.name,team:setup.playerTeam});b.setPlayer("p2",{name:"Pyramid CPU",team:setup.opponentTeam});useBasePP(b);applyPyramidConditions(b,r);for(const m of b.p2.pokemon){m.hp=0;m.fainted=true;}b.win("p1");settlePyramidBattle(p,{battle:b});b.destroy();
}
async function ui(page,f){
 const profile=await f.ok("me",undefined,0);await page.clock.setFixedTime(new Date("2026-12-12T16:00:00Z"));await page.emulateMedia({colorScheme:"dark",reducedMotion:"reduce"});
 await page.route("**/api/**",async route=>{const req=route.request(),u=new URL(req.url());const r=await f.call(u.pathname.slice(5)+u.search,req.method()==="GET"?undefined:req.postDataJSON(),undefined,req.headers().authorization?.replace(/^Bearer /,""));if(r.data?.seasonView)r.data.seasonView.announcement=null;if(u.pathname==="/api/frontier/seasons/status"&&r.data)r.data.announcement=null;return route.fulfill(r.status===204?{status:204}:{status:r.status,json:r.data});});
 await page.addInitScript(({token,id})=>{Object.assign(localStorage,{"rivals.token":token,"rivals.token.server":"","rivals.palette":"rivals","rivals.appearance":"dark","rivals.whats-changed.v1":"999.9.9","rivals.refreshed-motion.v1":"0","rivals.game-preferences.v1":JSON.stringify({battleSpeed:3,textSpeed:"instant",muteByDefault:true,visualStyle:"gen3"}),"rivals.tipsSeen.v1":JSON.stringify(["pokemon","research","journal","quests","friends","battle","battle-shortcut","oak-lab","trainers","idle"])});localStorage.setItem("rivals.welcome.v1:"+id,"1");},{token:f.tokens[0],id:profile.trainerId||profile.name});
 await page.addLocatorHandler(page.getByRole("dialog",{name:"Delibird Special Delivery"}).getByRole("button",{name:"Later",exact:true}),b=>b.click(),{noWaitAfter:true});await page.addLocatorHandler(page.getByRole("button",{name:"Got it",exact:true}),b=>b.click());
 await page.addLocatorHandler(page.getByRole("dialog").filter({has:page.getByRole("heading",{name:/Champion of Hoenn|Champion of Sinnoh|Grand Champion|Season/})}).getByRole("button",{name:"Continue",exact:true}),b=>b.click(),{noWaitAfter:true});
 await page.goto("/",{waitUntil:"domcontentloaded"});await openPyramid(page);
 return profile;
}
async function openPyramid(page){await page.getByRole("navigation",{name:"Main navigation"}).getByRole("button",{name:/^Battles/}).click();await page.getByRole("button",{name:"Explore the Frontier"}).click();await page.getByRole("region",{name:"Battle Pyramid",exact:true}).getByRole("button").click();await clickPyramidHubAction(page);}

test("Run Bag tiles apply supplies and move reusable held items across the expedition",async({page})=>{
 test.setTimeout(90000);
 const cleanup=[];
 try {
 const f=await battleRoomFixture(fn=>cleanup.push(fn),{seedPlayer(p,i){if(i!==0)return;
 seed(p);const r=startPyramid(p,{collectionSpecies:["Charmander","Squirtle","Bulbasaur"],rewardDraft:1,expeditionVersion:1},24);
 act(p,r,"boon",{boonId:r.boonOffers[0].id});r.team[0].item="blackbelt";r.team[1].item="leftovers";
 r.team[1].hp-=8;r.team[0].moves[0].pp-=5;addPyramidHeldItem(r,"silkscarf",1);
 r.reserve=[{...structuredClone(r.team[2]),id:"reserve-fixture",species:"Pidgey",name:"Pidgey",item:null}];r.supplies.ball=2;
 }});
 const before=await ui(page,f),bag=page.getByRole("region",{name:"Pyramid run-only supplies"});
 const read=()=>f.ok("me",undefined,0).then(p=>p.tower.pyramid.run);
 await expect(bag.getByRole("button",{name:"Open bag"})).toHaveCount(0);
 await expect(bag.getByLabel("Run held items")).toBeVisible();
 await bag.scrollIntoViewIfNeeded();await photo(page,"held-bag-before");
 await bag.getByRole("button",{name:"Use Potion",exact:true}).click();
 await page.getByRole("dialog",{name:"Choose a Pokémon for Potion"}).getByRole("button",{name:"Squirtle",exact:true}).click();
 await expect.poll(async()=> (await read()).team[1].hp).toBeGreaterThan(before.tower.pyramid.run.team[1].hp);
 await bag.getByRole("button",{name:"Equip Silk Scarf on Squirtle",exact:true}).click();
 await expect.poll(async()=> (await read()).team[1].item).toBe("silkscarf");
 await expect(bag.getByRole("button",{name:"Equip Leftovers on Squirtle",exact:true})).toBeVisible();
 await page.getByRole("button",{name:"Select Pidgey for items"}).click();
 await bag.getByRole("button",{name:"Transfer Black Belt from Charmander to Pidgey",exact:true}).click();
 await expect.poll(async()=> (await read()).reserve[0].item).toBe("blackbelt");
 await bag.getByRole("button",{name:"Unequip Black Belt from Pidgey",exact:true}).click();
 await expect.poll(async()=> (await read()).reserve[0].item).toBe(null);
 await expect(bag.getByRole("button",{name:"Equip Black Belt on Pidgey",exact:true})).toBeVisible();
 for(const width of [393,320]){await page.setViewportSize({width,height:852});await bag.scrollIntoViewIfNeeded();await page.screenshot({path:process.env.PYRAMID_QA+"/held-bag-"+width+".png",scale:"css",animations:"disabled"});expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);}
 const saved=await f.ok("me",undefined,0);expect(saved.tower.pyramid.run.heldStash).toEqual({leftovers:1,blackbelt:1});expect(saved.items).toEqual(before.items);expect(saved.money).toBe(before.money);
 }finally{for(const fn of cleanup.reverse())await fn();}
});

test("An encounter held reward can be saved to Bag instead of equipped",async({page})=>{
 test.setTimeout(90000);const cleanup=[];
 try{
 const f=await battleRoomFixture(fn=>cleanup.push(fn),{seedPlayer(p,i){if(i!==0)return;seed(p);
 const r=startPyramid(p,{collectionSpecies:["Charmander","Squirtle","Bulbasaur"],rewardDraft:1},24);
 act(p,r,"boon",{boonId:r.boonOffers[0].id});r.supplies.ball=0;
 const n=r.nodes.find(x=>x.kind==="trainer")||r.nodes[0];n.kind="trainer";r.nodes=[n];r.map.current=[n.id];win(p,r,"trainer");
 r.reward.draftOffers=[{kind:"held",id:"belt-choice",item:"blackbelt",targets:r.team.map(m=>m.id),label:"Black Belt",description:"Equip one run Pokémon.",rarity:"common"}];
 r.reward.draftPending=false;
 }});
 const before=await ui(page,f);
 const summary=page.getByRole("region",{name:"Pyramid battle result"});await summary.getByRole("button",{name:"Continue",exact:true}).click();
 const draft=page.getByRole("region",{name:"Choose one encounter reward"});
 await draft.getByRole("button",{name:"Choose Black Belt",exact:true}).click();
 const stash=draft.getByRole("button",{name:/Save.*Bag/});await expect(stash).toBeVisible();await page.screenshot({path:process.env.PYRAMID_QA+"/held-reward-stash.png",scale:"css",animations:"disabled"});
 await stash.click();const after=await f.ok("me",undefined,0);
 expect(after.tower.pyramid.run.heldStash).toEqual({blackbelt:1});expect(after.tower.pyramid.run.team.every(m=>!m.item)).toBeTruthy();expect(after.items).toEqual(before.items);
 await expect(page.getByRole("region",{name:"Run held items"}).getByRole("button",{name:"Equip Black Belt",exact:true})).toBeVisible();
 }finally{for(const fn of cleanup.reverse())await fn();}
});
