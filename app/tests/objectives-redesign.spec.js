import {test,expect} from "@playwright/test";
import {setup} from "../server/test-support/hoenn-journey.js";
import {GUEST_KEY} from "../src/guest.js";
import {regionBadges} from "../shared/region-progress.js";
import {PROJECTS} from "../shared/items.js";
import {catalog} from "../shared/game-data.js";
import {CHAINS,chainViews,ensureResearch,questGoals} from "../shared/research-quests.js";
const at=Date.parse("2026-12-08T15:00:00Z");
async function enter(page,complete=false){
 const {store}=setup(), data=JSON.parse(store.getItem(GUEST_KEY)),p=data.player;
 Object.assign(p,{regionsOpen:["johto","hoenn","sinnoh"],regionChampions:["kanto","johto","hoenn","sinnoh"],currentRegion:"sinnoh",research:19770,money:347816,tickets:18,badges:["kanto","johto","hoenn","sinnoh"].flatMap(r=>regionBadges(r).map(b=>b.id)),specialOrdersVersion:2,martOrderPolicy:1});
 p.trainerBattles.rival.done=["champion","champion-johto","champion-hoenn","champion-sinnoh"];p.grandChampionAt=1;
 p.pokedex={seen:Object.keys(catalog.pokemon).slice(0,380),caught:Object.keys(catalog.pokemon).slice(0,320),shiny:Object.keys(catalog.pokemon).slice(0,12)};
 p.items={...p.items,shinycharm:3};p.bike={rides:100};p.speciesResearch={Bulbasaur:5};p.areaMastery={"route-1":4};
 p.oak={projects:Object.fromEntries(PROJECTS.filter((g,i)=>complete||i%3===0).map(g=>[g.id,g.cost])),bonuses:{}};
 if(!complete){p.oak.projects.parallelidle=4200;p.oak.projects.stm1=1250;} p.oak.bonuses=Object.fromEntries(PROJECTS.filter(g=>(p.oak.projects[g.id]||0)>=g.cost).map(g=>[g.id,true]));
 p.quests={totals:{catches:1645,defeats:3581,idleRuns:72},caughtLegends:["articuno","zapdos","moltres","mewtwo"]};
 const q=ensureResearch(p,at);
 q.daily.picks=["water","defeat","normalfoe","explore"];
 q.daily.stats.byType.Water=1;q.daily.stats.defeats=1;q.daily.stats.defeatByType.Normal=1;q.daily.stats.areas=["route-1"];q.daily.claimed=["explore"];
 q.weekly.picks=["explore","daily","types","defeat"];q.weekly.stats.areas=["route-1","route-2","route-3"];q.weekly.stats.dailyClaims=3;q.weekly.stats.types=["Water","Fire","Grass"];
 for(const id of p.quests.caughtLegends)Object.assign(q.legends[id],{discovered:true,firstClaimed:true,caughtCount:1});q.legends.articuno.chain=13;q.legends.zapdos.chain=6;
 // Keep attained steps historically claimed, except one ready Lifetime Collector tier.
 for(let i=0;i<20;i++){let ready=chainViews(p,at).filter(c=>c.ready&&c.id!=="lcatch");if(!ready.length)break;for(const c of ready)q.chains[c.id]={claimed:c.claimed+1};}
 q.chains.lcatch={claimed:1};
 await page.clock.setFixedTime(new Date(at));await page.emulateMedia({colorScheme:"dark",reducedMotion:"reduce"});
 await page.route("**/api/**",r=>r.abort());
 await page.addInitScript(data=>{const p=data.player;localStorage.setItem("rivals.mode","guest");localStorage.setItem("rivals.guest.v1",JSON.stringify(data));localStorage.setItem("rivals.whats-changed.v1","999.9.9");localStorage.setItem("rivals.menuPreview.v1","1");localStorage.setItem("rivals.legendChainIntroSeen","1");localStorage.setItem("rivals.tipsSeen.v1",JSON.stringify(["pokemon","research","journal","quests","oak-lab","expeditions"]));localStorage.setItem(`rivals.finale.v1:${p.trainerId}:${p.grandChampionAt||0}`,"1");localStorage.setItem(`rivals.finale.sinnoh.v1:${p.trainerId}`,"1");localStorage.setItem("rivals.palette","rivals");localStorage.setItem("rivals.appearance","dark");},data);
 await page.goto("/");await expect(page.locator(".opening-animation")).toHaveCount(0);
}
const shot=async(page,name)=>{await page.evaluate(()=>window.scrollTo(0,0));await page.waitForTimeout(300);await page.screenshot({path:"../qa/"+name+".png",animations:"disabled"});};
const exists=async(page)=>{await expect(page.locator(".objective-redesign")).toBeVisible();await expect.poll(()=>page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth+1)).toBe(true);};
test("Goals: category-specific completed archives and three goal tabs",async({page})=>{
 await enter(page);await page.getByRole("button",{name:"Open goals",exact:true}).click();await exists(page);
 await expect(page.getByRole("article",{name:"Lifetime Collector chain"})).toBeVisible();await shot(page,"01-goals-active");
 await expect(page.locator(".goals-page .progress-search-row")).toHaveCount(0);
 await page.getByRole("button",{name:/^Ready to claim/}).click();await shot(page,"02-goals-sections");
 await page.getByRole("button",{name:/^Long haul/}).click();await expect(page.getByRole("article",{name:"Seasoned Battler chain"})).toBeVisible();
 const activeArchive=page.getByRole("region",{name:"Completed goal chains"}), activeToggle=activeArchive.getByRole("button",{name:/Completed/});
 await expect(activeToggle).toHaveAttribute("aria-expanded","false");await expect(activeArchive.locator(".goals-completed-row")).toHaveCount(0);
 await activeArchive.scrollIntoViewIfNeeded();await page.screenshot({path:"../qa/16-goals-active-completed-collapsed.png",animations:"disabled"});
 await activeToggle.click();await expect(activeArchive.locator(".goals-completed-row").first()).toBeVisible();await activeArchive.locator(".goals-completed-row").first().scrollIntoViewIfNeeded();await page.screenshot({path:"../qa/17-goals-active-completed-expanded.png",animations:"disabled"});
 await page.getByRole("group",{name:"Goal categories"}).getByRole("button",{name:/^Field/}).click();await expect(page.getByText("Species research",{exact:true})).toBeVisible();await shot(page,"03-goals-field");
 const spacing=await page.locator(".field-summary").evaluateAll(els=>els.map(e=>({padding:getComputedStyle(e).padding,top:e.getBoundingClientRect().top,bottom:e.getBoundingClientRect().bottom})));
 expect(spacing[0].padding).toBe("14px 16px");expect(spacing[1].padding).toBe(spacing[0].padding);expect(spacing[1].top-spacing[0].bottom).toBe(10);
 const fieldArchive=page.getByRole("region",{name:"Completed field assignments"}),fieldToggle=fieldArchive.getByRole("button",{name:/Completed/});
 await expect(fieldToggle).toHaveAttribute("aria-expanded","false");await fieldArchive.scrollIntoViewIfNeeded();await page.screenshot({path:"../qa/18-goals-field-completed-collapsed.png",animations:"disabled"});
 await fieldToggle.click();await expect(fieldArchive.getByText("Bulbasaur family",{exact:true})).toBeVisible();await expect(fieldArchive.getByText("Route 1",{exact:true})).toBeVisible();await expect(fieldArchive.getByText(/fisherman’s challenge/)).toBeVisible();
 await fieldArchive.locator(".goals-completed-row").first().scrollIntoViewIfNeeded();await page.screenshot({path:"../qa/19-goals-field-completed-expanded.png",animations:"disabled"});
 await page.getByRole("group",{name:"Goal categories"}).getByRole("button",{name:"Milestones"}).click();await expect(page.locator(".goals-milestone").first()).toBeVisible();await shot(page,"04-goals-milestones");
 const styles=await page.locator(".goals-page .lab-fold-head button").evaluate(e=>({background:getComputedStyle(e).backgroundColor,border:getComputedStyle(e).borderTopWidth}));expect(styles.background).toBe("rgba(0, 0, 0, 0)");expect(styles.border).toBe("0px");
 const milestoneArchive=page.getByRole("region",{name:"Completed milestones"}),milestoneToggle=milestoneArchive.getByRole("button",{name:/Completed/});await expect(milestoneToggle).toHaveAttribute("aria-expanded","false");await expect(page.getByText("First Gym badge",{exact:true})).toHaveCount(0);
 await milestoneToggle.click();await expect(milestoneArchive.getByText("First Gym badge",{exact:true})).toBeVisible();await shot(page,"20-goals-milestones-completed-expanded");
 await expect(page.getByRole("group",{name:"Goal categories"}).getByRole("button")).toHaveCount(3);await expect(page.getByRole("group",{name:"Goal categories"}).getByRole("button",{name:"Contracts"})).toHaveCount(0);
 await page.getByRole("group",{name:"Goal categories"}).getByRole("button",{name:/^Active/}).click();await expect(page.getByRole("region",{name:"Completed goal chains"}).getByRole("button",{name:/Completed/})).toHaveAttribute("aria-expanded","false");
 await page.setViewportSize({width:320,height:740});await exists(page);
});
test("Journal: daily and weekly objectives and legendary filters",async({page})=>{
 await enter(page);await page.getByRole("button",{name:"Open the Journal",exact:true}).click();await exists(page);
 const category=page.getByRole("group",{name:"Research category"});
 await expect(page.getByText("Shoreline catch",{exact:true})).toBeVisible();await expect(page.locator(".journal-reset-countdown")).toHaveText("Resets in 15:00:00");await shot(page,"06-journal-daily");
 await page.clock.setFixedTime(new Date(at+3000));await expect(page.locator(".journal-reset-countdown")).toHaveText("Resets in 14:59:57");
 const centered=async()=>expect(await page.locator(".research-journal .quest-card > .btn").evaluateAll(els=>els.every(e=>{const a=e.getBoundingClientRect(),b=e.parentElement.getBoundingClientRect();return Math.abs((a.x+a.width/2)-(b.x+b.width/2))<2}))).toBe(true);
 await centered();
 await category.getByRole("button",{name:/^Weekly/}).click();await expect(page.locator(".journal-reset-countdown")).toHaveText("Resets in 5d 14:59:57");await shot(page,"07-journal-weekly");
 await category.getByRole("button",{name:/^Legendary/}).click();await page.getByLabel("Legendary region").selectOption("kanto");await page.getByRole("group",{name:"Legendary status"}).getByRole("button",{name:"Caught"}).click();await expect(page.getByRole("article",{name:"Articuno research"})).toBeVisible();await shot(page,"08-journal-legends");
 await centered();
 const pill=page.getByTestId("legend-chain-articuno");await expect(pill).toHaveText("Shiny Chain: 13");
 expect(await pill.evaluate(e=>{const a=e.getBoundingClientRect(),b=e.closest(".quest-card").getBoundingClientRect();return Math.abs(b.right-a.right-13)<3&&Math.abs(a.top-b.top-13)<3})).toBe(true);
 await page.getByRole("searchbox",{name:"Search Pokémon"}).fill("Mewtwo");await expect(page.getByRole("article",{name:"Mewtwo research"})).toBeVisible();await expect(page.getByRole("article",{name:"Articuno research"})).toHaveCount(0);
 await page.setViewportSize({width:320,height:740});await exists(page);await centered();
});
test("Research: filter projects, requests, services and locked exchange",async({page})=>{
 await enter(page);await page.getByRole("button",{name:"Open research",exact:true}).click();await exists(page);
 await expect(page.getByRole("heading",{name:"Parallel expeditions",exact:true})).toBeVisible();await shot(page,"09-research-projects");
 await page.getByRole("searchbox",{name:"Search projects"}).fill("Parallel");await shot(page,"10-research-search");
 await page.getByLabel("Project status").selectOption("locked");await page.getByRole("button",{name:"Clear search"}).click();await shot(page,"11-research-locked");
 const category=page.getByRole("group",{name:"Research sections"});
 await category.getByRole("button",{name:/^Requests/}).click();await shot(page,"12-research-requests");
 await category.getByRole("button",{name:"Exchange"}).click();await expect(page.getByText("Complete Oak’s research",{exact:true})).toBeVisible();await shot(page,"13-research-exchange-locked");
 await category.getByRole("button",{name:"Services"}).click();await expect(page.getByText("Fossil Revival",{exact:true})).toBeVisible();await shot(page,"14-research-services");await page.setViewportSize({width:320,height:740});await exists(page);
});
test("Unlocked RP exchange uses actual purchase choices",async({page})=>{
 await enter(page,true);await page.getByRole("button",{name:"Open research",exact:true}).click();await page.getByRole("group",{name:"Research sections"}).getByRole("button",{name:"Exchange"}).click();await expect(page.getByRole("button",{name:"Exchange for Rare egg, 4,000 RP"})).toBeEnabled();await shot(page,"15-research-exchange");await page.getByRole("button",{name:"Exchange for Rare egg, 4,000 RP"}).click();await expect(page.getByRole("dialog",{name:"Confirm research exchange"})).toBeVisible();
});

const readSave=page=>page.evaluate(()=>JSON.parse(localStorage.getItem("rivals.guest.v1")).player);
test("Approved Goals: claim a real guest chain reward; no duplicate claim",async({page})=>{
 await enter(page);await page.getByRole("button",{name:"Open goals",exact:true}).click();
 const c=page.getByRole("article",{name:"Lifetime Collector chain"});
 const before=await readSave(page);
 await c.getByRole("button",{name:"Claim reward"}).click();
 await expect.poll(async()=>(await readSave(page)).quests.chains.lcatch.claimed).toBe(before.quests.chains.lcatch.claimed+1);
 await expect(page.getByRole("dialog",{name:"Rewards received"})).toBeVisible();
 await page.getByRole("button",{name:"Close rewards"}).click();
 await expect(c.getByRole("button",{name:"Claim reward"})).toHaveCount(0);
});
test("Approved Journal: claim a guest daily reward and view its receipt",async({page})=>{
 await enter(page);await page.getByRole("button",{name:"Open the Journal",exact:true}).click();
 await page.locator("#journal-goal-daily-water").getByRole("button",{name:"Claim reward"}).click();
 await expect.poll(async()=>(await readSave(page)).quests.daily.claimed.includes("water")).toBe(true);
 await page.getByRole("button",{name:"Close rewards"}).click();
 const claimed=page.locator(".progress-claimed");await claimed.locator("summary").click();
 await expect(claimed.getByText("Shoreline catch",{exact:true})).toBeVisible();
});
test("Approved Research: fund an existing project with exactly 50 RP",async({page})=>{
 await enter(page);await page.getByRole("button",{name:"Open research",exact:true}).click();
 const before=await readSave(page);
 await page.getByRole("button",{name:"Contribute 50 to Parallel expeditions"}).click();
 await expect.poll(async()=>(await readSave(page)).oak.projects.parallelidle).toBe(before.oak.projects.parallelidle+50);
 const after=await readSave(page);expect(after.research).toBe(before.research-50);
});
test("Approved Research: an actual unlocked exchange spends 4,000 RP and grants one egg",async({page})=>{
 await enter(page,true);await page.getByRole("button",{name:"Open research",exact:true}).click();
 await page.getByRole("group",{name:"Research sections"}).getByRole("button",{name:"Exchange"}).click();
 await page.getByRole("button",{name:"Exchange for Rare egg, 4,000 RP"}).click();
 const before=await readSave(page);
 await page.getByRole("dialog",{name:"Confirm research exchange"}).getByRole("button",{name:"Exchange",exact:true}).click();
 await expect.poll(async()=>(await readSave(page)).research).toBe(before.research-4000);
 expect((await readSave(page)).eggs.list.length).toBe(before.eggs.list.length+1);
});
