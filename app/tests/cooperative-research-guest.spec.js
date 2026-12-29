import {test,expect} from "@playwright/test";
import {setup} from "../server/test-support/hoenn-journey.js";
import {GUEST_KEY} from "../src/guest.js";
const out=process.env.COOP_QA;
const STANDARD="2026-12-30T18:00:00Z", MASTER="2027-01-06T18:00:00Z";
async function open(page,{viewport={width:393,height:852},now=STANDARD,coop=true}={}){
 const {store}=setup(),data=JSON.parse(store.getItem(GUEST_KEY)),p=data.player, time=Date.parse(now);
 Object.assign(p,{name:"Preview Trainer",currentRegion:"kanto",regionsOpen:[],regionChampions:[],badges:p.badges.slice(0,8),research:16520});
 p.trainerBattles.rival.done=[];
 p.pokedex.caught="bulbasaur ivysaur venusaur charmander charmeleon charizard squirtle wartortle blastoise caterpie metapod butterfree weedle kakuna beedrill pidgey pidgeotto pidgeot rattata raticate spearow fearow ekans arbok pikachu raichu sandshrew sandslash nidoranf nidorina nidoqueen nidoranm nidorino nidoking clefairy clefable vulpix ninetales jigglypuff wigglytuff".split(" ");
 p.pokedex.seen=[...p.pokedex.caught];p.oak.projects={supplies:600,ultra:450};
 p.oakRequests={counter:2,skipDay:null,slots:[
  {id:"oak-1",type:"typeloc",title:"Type request",text:"Catch a Water-type Pokémon at Route 19.",area:"route-19",ptype:"Water",target:1,value:1,createdAt:time-864e5,expiresAt:time+2*864e5,reward:{research:40,great:3},done:true,claimed:false},
  {id:"oak-2",type:"level",title:"Level request",text:"Defeat a wild Lv. 20+ Grass-type Pokémon.",ptype:"Grass",minLevel:20,target:1,value:0,createdAt:time-1.75*864e5,expiresAt:time+1.25*864e5,reward:{research:45,items:{rarecandy:1}},done:false,claimed:false},
 ]};
 await page.setViewportSize(viewport);
 await page.clock.setFixedTime(new Date(now));
 await page.emulateMedia({colorScheme:"dark",reducedMotion:"reduce"});
 await page.route("**/api/**",r=>r.abort());
 await page.addInitScript(({data,key})=>{
  localStorage.setItem("rivals.mode","guest");localStorage.setItem(key,JSON.stringify(data));
  localStorage.setItem("rivals.menuPreview.v1","1");localStorage.setItem("rivals.whats-changed.v1","999.9.9");localStorage.setItem("rivals.appearance","dark");
  localStorage.setItem("rivals.tipsSeen.v1",JSON.stringify(["pokemon","journal","research","quests","friends","bag","items","oak-lab"]));
 },{data,key:GUEST_KEY});
 await page.addLocatorHandler(page.getByRole("button",{name:"Got it",exact:true}),b=>b.click());
 await page.addLocatorHandler(page.locator(".region-unlock-backdrop"),p=>p.getByRole("button",{name:"Later",exact:true}).click());
 await page.addLocatorHandler(page.getByRole("dialog",{name:"Delibird Special Delivery"}).getByRole("button",{name:"Later",exact:true}),b=>b.click());
 await page.addLocatorHandler(page.getByRole("dialog",{name:/Season countdown|Season welcome|Season ending/}).getByRole("button",{name:"Continue",exact:true}),b=>b.click());
 await page.goto("/");
 await expect(page.locator(".opening-animation")).toHaveCount(0);
 await page.getByRole("button",{name:"Open research",exact:true}).click();
 await expect(page.getByRole("heading",{name:"Research",exact:true})).toBeVisible();
 const tabs=page.getByRole("group",{name:"Research sections"});
 await expect(tabs.getByRole("button")).toHaveCount(4);
 await expect(tabs.getByRole("button",{name:"Requests",exact:true})).toHaveCount(0);
 if(coop){
  await tabs.getByRole("button",{name:"Co-op",exact:true}).click();
  await expect(page.getByRole("region",{name:"Cooperative research"})).toBeVisible();
 }
}
test("Projects overview above active requests, divider above project search, reward/funding preserved",async({page})=>{
 await open(page,{coop:false});
 const requests=page.getByRole("region",{name:"Oak's requests"});
 await expect(requests.getByRole("heading",{name:"Requests"})).toBeVisible();
 await expect(requests.getByRole("timer")).toHaveCount(3);
 await expect(requests.getByRole("button",{name:"Claim",exact:true})).toBeVisible();
 await expect(requests.getByRole("button",{name:"Skip",exact:true})).toBeVisible();
 const projects=page.getByRole("heading",{name:"Projects",exact:true});
 const overview=page.getByRole("region",{name:"Progress overview"});
 expect((await overview.boundingBox()).y).toBeLessThan((await requests.boundingBox()).y);
 expect((await requests.boundingBox()).y).toBeLessThan((await projects.boundingBox()).y);
 expect((await projects.boundingBox()).y).toBeLessThan((await page.getByRole("searchbox",{name:"Search projects"}).boundingBox()).y);
 await expect(page.getByRole("button",{name:"How Oak's Lab works"})).toBeVisible();
 await expect(page.getByText("Daily requests",{exact:true})).toHaveCount(0);
 await expect(page.getByText("Permanent projects",{exact:true})).toHaveCount(0);
 await expect(page.getByText("Claimed requests",{exact:true})).toHaveCount(0);
 if(out)await page.screenshot({path:out+"/Projects reordered.png",scale:"css",animations:"disabled"});
 await projects.evaluate(el=>el.scrollIntoView({block:"start"}));
 if(out)await page.screenshot({path:out+"/Projects divider.png",scale:"css",animations:"disabled"});
 const funded=page.getByRole("region",{name:"Working on"});
 await expect(funded.getByText("Ultra Ball research",{exact:true})).toBeVisible();
 await expect(funded.getByRole("button",{name:"Contribute 50 to Ultra Ball research",exact:true})).toBeEnabled();
 await funded.getByRole("button",{name:"Contribute 50 to Ultra Ball research",exact:true}).click();
 await expect.poll(()=>page.evaluate(key=>JSON.parse(localStorage.getItem(key)).player.oak.projects.ultra,GUEST_KEY)).toBe(500);
 const history=page.locator("details.combined-completed").filter({hasText:"Completed projects"});
 await history.locator("summary").click();
 await expect(history.getByText("Field supply research",{exact:true})).toBeVisible();
 await history.locator("summary").click();
 await requests.getByRole("button",{name:"Claim",exact:true}).click();
 await expect.poll(()=>page.evaluate(key=>JSON.parse(localStorage.getItem(key)).player.oakRequests.slots.find(r=>r.id==="oak-1").claimed,GUEST_KEY)).toBe(true);
 const reward=page.getByRole("dialog");
 // Quest claim retains the original Oak reward popup; dismiss if present.
 if(await reward.isVisible()){const ok=reward.getByRole("button",{name:/^(OK|Done|Continue|Collect)$/i}); if(await ok.count())await ok.first().click();}
 await expect(requests.getByText("Type request",{exact:true})).toHaveCount(0);
 await expect(requests.getByText("Claimed requests",{exact:true})).toHaveCount(0);
});
test("offline guest cannot join co-op",async({page})=>{
 await open(page,{coop:false});
 await page.getByRole("group",{name:"Research sections"}).getByRole("button",{name:"Co-op",exact:true}).click();
 await expect(page.getByText(/Guest and simulation saves cannot contribute/)).toBeVisible();
});

test("reordered Research on 320px portrait: summary, active requests, divider, filters and tabs",async({page})=>{
 await open(page,{coop:false,viewport:{width:320,height:720}});
 const root=page.locator(".oak-lab");
 const overview=page.getByRole("region",{name:"Progress overview"});
 const requests=page.getByRole("region",{name:"Oak's requests"});
 const divider=page.getByRole("heading",{name:"Projects",exact:true});
 expect((await overview.boundingBox()).y).toBeLessThan((await requests.boundingBox()).y);
 expect((await requests.boundingBox()).y).toBeLessThan((await divider.boundingBox()).y);
 expect(await root.evaluate(e=>e.scrollWidth<=e.clientWidth+2)).toBe(true);
 if(out)await page.screenshot({path:out+"/Projects reordered 320.png",scale:"css",animations:"disabled"});
 const tabs=page.getByRole("group",{name:"Research sections"});
 await tabs.getByRole("button",{name:"Co-op"}).click();
 await expect(page.getByText(/Guest and simulation saves cannot contribute/)).toBeVisible();
 await tabs.getByRole("button",{name:/^Projects/}).click();
 await expect(overview).toBeVisible();await expect(requests).toBeVisible();
 await expect(page.getByText("Claimed requests",{exact:true})).toHaveCount(0);
});
