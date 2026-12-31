import {test,expect} from "@playwright/test";
import {battleRoomFixture} from "../server/test-support/battle-room-fixture.js";
import {startPyramid,pyramidAction} from "../shared/battle-pyramid.js";
import {clickPyramidHubAction} from "./support/pyramid-hub.js";
const now=Date.now();
async function open(page,f){
 const profile=await f.ok("me",undefined,0);await page.emulateMedia({colorScheme:"dark",reducedMotion:"no-preference"});
 await page.route("**/api/**",async route=>{const q=route.request(),u=new URL(q.url()),r=await f.call(u.pathname.slice(5)+u.search,q.method()==="GET"?undefined:q.postDataJSON(),undefined,q.headers().authorization?.replace(/^Bearer /,""));if(r.data?.seasonView)r.data.seasonView.announcement=null;if(u.pathname==="/api/frontier/seasons/status"&&r.data)r.data.announcement=null;return route.fulfill(r.status===204?{status:204}:{status:r.status,json:r.data});});
 await page.addInitScript(({token,id})=>{Object.assign(localStorage,{"rivals.token":token,"rivals.token.server":"","rivals.palette":"rivals","rivals.appearance":"dark","rivals.whats-changed.v1":"999.9.9","rivals.refreshed-motion.v1":"0","rivals.game-preferences.v1":JSON.stringify({battleSpeed:3,textSpeed:"instant",muteByDefault:true}),"rivals.tipsSeen.v1":JSON.stringify(["pokemon","research","journal","quests","friends","battle","battle-shortcut","oak-lab","trainers","idle"])});localStorage.setItem("rivals.welcome.v1:"+id,"1");},{token:f.tokens[0],id:profile.trainerId||profile.name});
 await page.addLocatorHandler(page.getByRole("button",{name:"Got it",exact:true}),b=>b.click());await page.addLocatorHandler(page.getByRole("dialog").filter({has:page.getByRole("heading",{name:/Champion of Hoenn|Champion of Sinnoh|Grand Champion|Season/})}).getByRole("button",{name:"Continue",exact:true}),b=>b.click(),{noWaitAfter:true});
 await page.goto("/");await page.getByRole("navigation",{name:"Main navigation"}).getByRole("button",{name:/^Battles/}).click();await page.getByRole("button",{name:"Explore the Frontier"}).click();await page.getByRole("region",{name:"Battle Pyramid",exact:true}).getByRole("button").click();await clickPyramidHubAction(page);return profile;
}
for(const seed of [12,48])test("seeded Champion title, portrait and battle match saved map "+seed,async({page},info)=>{
 const cleanup=[];try{
 const f=await battleRoomFixture(fn=>cleanup.push(fn),{seedPlayer(p,i){if(i!==0)return;p.regionChampions=["kanto","johto","hoenn","sinnoh"];p.regionsOpen=["johto","hoenn","sinnoh"];p.trainerBattles={rival:{done:["champion","champion-johto","champion-hoenn","champion-sinnoh"]},trainers:{}};p.tower={bp:0,symbols:{}};p.tickets=5;const r=startPyramid(p,{collectionSpecies:["Charmander","Squirtle","Bulbasaur"],rewardDraft:1,expeditionVersion:1,lootVersion:1},seed,now);pyramidAction(p,{id:r.id,revision:r.revision,action:"boon",boonId:r.boonOffers[0].id,expeditionVersion:1},now);r.floor=10;r.actFloor=10;r.cleared=9;const node=r.map.nodes.find(n=>n.kind==="champion");r.nodes=[node];r.map.current=[node.id];}});
 const profile=await open(page,f),r=profile.tower.pyramid.run,leader=r.championLineup[0],node=r.nodes[0];expect(node.label).toContain(leader.name);expect(leader.name).not.toBe("Granite");
 const map=page.getByRole("region",{name:"Choose your next room"});await map.locator('button[data-node-id="'+node.id+'"]').click();await page.screenshot({path:info.outputPath("map.png"),scale:"css"});
 await map.getByRole("button",{name:/^Enter /}).click();const intro=page.locator(".battle-intro-presentation[data-intro=champion]");await expect(intro).toContainText(leader.name,{timeout:15000});await expect(intro.locator("img").last()).toBeVisible();await page.screenshot({path:info.outputPath("intro.png"),scale:"css"});const b=await f.ok("battle?expeditionVersion=1",undefined,0);expect(b.trainer.pic).toBe(leader.pic);expect(b.trainer.name).toBe(node.label);
 await expect(page.locator(".battle-controls .battle-move").first()).toBeEnabled({timeout:30000});await page.screenshot({path:info.outputPath("battle.png"),scale:"css"});
 }finally{for(const fn of cleanup.reverse())await fn();}
});
