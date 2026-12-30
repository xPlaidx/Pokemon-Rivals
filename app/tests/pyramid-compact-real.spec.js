import {hubOf,clickPyramidHubAction} from "./support/pyramid-hub.js";
import {test,expect} from "@playwright/test";
import {Battle} from "@pkmn/sim";
import {gameDay} from "../shared/reset-clock.js";
import {useBasePP} from "../shared/battle.js";
import {battleRoomFixture} from "../server/test-support/battle-room-fixture.js";
import {startPyramid,pyramidAction,pyramidBattleSetup,settlePyramidBattle,applyPyramidConditions,PYRAMID_START_SUPPLIES} from "../shared/battle-pyramid.js";
const photo=async(page,key)=>{await page.waitForTimeout(250);return process.env.PYRAMID_QA&&page.screenshot({path:process.env.PYRAMID_QA+"/"+key+".png",scale:"css",animations:"disabled"});};
function seed(p,species=["Charizard","Garchomp","Machamp"]){
 p.regionChampions=["kanto","johto","hoenn","sinnoh"];p.regionsOpen=["johto","hoenn","sinnoh"];p.trainerBattles={trainers:{},rival:{done:["champion","champion-johto","champion-hoenn","champion-sinnoh"]}};p.tower={bp:0,symbols:{},run:null};p.tickets=7;
 for(const [i,s] of species.entries())Object.assign(p.party[i],{species:s,level:70,nature:"Modest",ivs:{hp:31,atk:31,def:31,spa:31,spd:31,spe:31},moveIds:[s==="Mewtwo"?"confusion":"tackle"],heldItem:"leftovers",abilitySlot:0});
}
function stage(p,seedId=10,balls=0,practice=false){
 seed(p,["Mewtwo","Machop","Gible"]);if(practice){p.tower.pyramid={dailyEntry:{day:gameDay()}};}
 const r=startPyramid(p,{ids:p.party.slice(0,3).map(m=>m.id),rewardDraft:1},seedId,Date.now());
 pyramidAction(p,{id:r.id,revision:r.revision,action:"boon",boonId:r.boonOffers.find(b=>!["calming","prospector"].includes(b.id)).id});
 r.supplies.ball=balls;
 return r;
}
const act=(p,r,action,extra={})=>pyramidAction(p,{id:r.id,revision:r.revision,action,...extra});
function win(p,r,kind){
 const n=r.nodes.find(n=>n.kind===kind),setup=pyramidBattleSetup(p,r,n.id);
 const b=new Battle({formatid:"gen4customgame",seed:[1,2,3,4]});b.setPlayer("p1",{name:p.name,team:setup.playerTeam});b.setPlayer("p2",{name:"Pyramid CPU",team:setup.opponentTeam});useBasePP(b);applyPyramidConditions(b,r);for(const m of b.p2.pokemon){m.hp=0;m.fainted=true;}b.win("p1");settlePyramidBattle(p,{battle:b});b.destroy();
}
async function ui(page,f){
 const profile=await f.ok("me",undefined,0);await page.clock.setFixedTime(new Date("2026-12-12T16:00:00Z"));await page.emulateMedia({colorScheme:"dark",reducedMotion:"reduce"});
 await page.route("**/api/**",async route=>{const req=route.request(),u=new URL(req.url());const r=await f.call(u.pathname.slice(5)+u.search,req.method()==="GET"?undefined:req.postDataJSON(),undefined,req.headers().authorization?.replace(/^Bearer /,""));if(r.data?.seasonView)r.data.seasonView.announcement=null;if(u.pathname==="/api/frontier/seasons/status"&&r.data)r.data.announcement=null;return route.fulfill(r.status===204?{status:204}:{status:r.status,json:r.data});});
 await page.addInitScript(({token,id})=>{Object.assign(localStorage,{"rivals.token":token,"rivals.token.server":"","rivals.palette":"rivals","rivals.appearance":"dark","rivals.whats-changed.v1":"999.9.9","rivals.refreshed-motion.v1":"0","rivals.game-preferences.v1":JSON.stringify({battleSpeed:3,textSpeed:"instant",muteByDefault:true,visualStyle:"gen3"}),"rivals.tipsSeen.v1":JSON.stringify(["pokemon","research","journal","quests","friends","battle","battle-shortcut","oak-lab","trainers","idle"])});localStorage.setItem("rivals.welcome.v1:"+id,"1");},{token:f.tokens[0],id:profile.trainerId||profile.name});
 await page.addLocatorHandler(page.getByRole("button",{name:"Got it",exact:true}),b=>b.click());
 await page.addLocatorHandler(page.getByRole("dialog").filter({has:page.getByRole("heading",{name:/Champion of Hoenn|Champion of Sinnoh|Grand Champion|Season/})}).getByRole("button",{name:"Continue",exact:true}),b=>b.click(),{noWaitAfter:true});
 await page.goto("/",{waitUntil:"domcontentloaded"});await openPyramid(page);
 return profile;
}
async function openPyramid(page){await page.getByRole("navigation",{name:"Main navigation"}).getByRole("button",{name:/^Battles/}).click();await page.getByRole("button",{name:"Explore the Frontier"}).click();await page.getByRole("region",{name:"Battle Pyramid",exact:true}).getByRole("button").click();await clickPyramidHubAction(page);}
async function combat(page,f,node){
 const map=page.getByRole("region",{name:"Choose your next room"});
 const before=await runOf(f);
 await map.locator(`button[data-node-id="${node.id}"]`).click();
 expect((await runOf(f)).revision).toBe(before.revision);
 await expect(map.locator("path[data-line=selected]")).toHaveCount(node.nextIds.length);
 await map.getByRole("button",{name:/^Enter /}).click();
 const read=()=>f.ok("battle",undefined,0);
 let b=await read(),turns=0;
 while(!b.ended&&turns++<35){
   if(b.request.forceSwitch?.[0]){
     await page.locator(".battle-controls .battle-switch-list button:not([disabled])").first().click();
   }else{
     let preferred=page.locator(".battle-controls .battle-move").filter({hasText:/Confusion|Seismic Toss|Twister/}).first();
     if(!await preferred.count())preferred=page.locator(".battle-controls .battle-move").first();
     await expect(preferred).toBeEnabled({timeout:30000});await preferred.click();
   }
   const before=b.tower.revision;await expect.poll(async()=>{b=await read();return b?.ended||b?.tower.revision>before},{timeout:15000}).toBeTruthy();
 }
 expect(b.ended).toBe(true);expect(b.tower.result.won).toBe(true);
 const result=page.getByRole("region",{name:"Pyramid battle result"});await expect(result).toBeVisible({timeout:30000});
 return {result,b};
}

const runOf=f=>f.ok("me",undefined,0).then(p=>p.tower.pyramid.run);
const draftRegion=page=>page.getByRole("region",{name:"Choose one encounter reward"});
const nextNodeOf=r=>r.nodes.find(n=>n.kind==="wild")||r.nodes[0];

test("actual compact Pyramid turns reconcile full 1000-Pokémon collection and settle normally",async({page})=>{
 test.setTimeout(180000);const cleanup=[];try{
 const f=await battleRoomFixture(fn=>cleanup.push(fn),{seedPlayer(p,i){
  for(let seedId=1;seedId<100;seedId++){
   const q=structuredClone(p),r=stage(q,seedId,0),node=r.nodes.find(n=>n.kind==="wild"||n.kind==="trainer");
   win(q,r,node.kind);act(q,r,"skipDraft");act(q,r,"descend");
   if(r.nodes.some(n=>n.kind==="elite")){Object.assign(p,q);break;}
  }
  if(!i)for(let j=7;j<1000;j++)p.party.push({...structuredClone(p.party[j%7]),id:"audit-"+j,box:1});
 }});
 const before=await ui(page,f),start=before.tower.pyramid.run;
 expect(before.party).toHaveLength(1000);
 const moves=[];
 page.on("response",async res=>{const u=new URL(res.url());if(u.pathname==="/api/move"&&res.ok()){const data=await res.json();moves.push({revision:u.searchParams.get("collectionRevision"),compact:data.player?.partyUnchanged,partyCount:data.player?.party?.length,ended:data.battle?.ended,bytes:JSON.stringify(data).length});}});
 expect(start.floor).toBe(2);const {result}=await combat(page,f,start.nodes.find(n=>n.kind==="elite"));await expect(result).toBeVisible();await expect.poll(()=>moves.length).toBeGreaterThan(0);
 console.log("compact browser responses",JSON.stringify(moves));
 // Elite has two opponents; an actual nonterminal compact response must occur.
 expect(moves.some(m=>!m.ended&&m.compact)).toBe(true);
 expect(moves.at(-1).ended).toBe(true);expect(moves.at(-1).partyCount).toBe(1000);
 for(const m of moves.filter(m=>!m.ended)){expect(m.revision).toMatch(/^[a-f0-9]{64}$/);expect(m.compact).toBe(true);expect(m.partyCount).toBeUndefined();}
 await result.getByRole("button",{name:"Continue",exact:true}).click();await draftRegion(page).getByRole("button",{name:"Skip this reward"}).click();
 await expect(page.getByRole("button",{name:"Descend to Floor 3"})).toBeEnabled();
 const after=await f.ok("me",undefined,0);expect(after.party).toHaveLength(1000);expect(after.tower.pyramid.run.reward.draftSkipped).toBe(true);expect(after.money).toBe(before.money);expect(after.items).toEqual(before.items);
 }finally{for(const fn of cleanup.reverse())await fn()}
});
