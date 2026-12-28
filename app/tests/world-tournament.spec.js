import { test, expect } from "@playwright/test";
import { setup } from "../server/test-support/hoenn-journey.js";
import { GUEST_KEY } from "../src/guest.js";
import { battleRoomFixture } from "../server/test-support/battle-room-fixture.js";

test("World Tournament follows Frontier and opens a real guest cup and battle",async({page})=>{
  const { store } = setup();
  const d = JSON.parse(store.getItem(GUEST_KEY)), p = d.player;
  const base = p.party[0];
  p.party = ["Mewtwo","Dialga","Palkia"].map((species,i)=>({...base,heldItem:null,id:`tour-${i}`,species,level:72,moveIds:[i ? "dragonpulse" : "psychic"]}));
  p.teamIds = p.party.map(mon=>mon.id);
  p.starterPending = p.rivalPending = false;
  p.trainerBattles.rival.done = ["champion"];
  p.regionChampions = ["johto","hoenn","sinnoh"];
  p.regionsOpen = p.regionChampions;
  p.tournament = { clears:{kanto:{wins:1},johto:{wins:1},hoenn:{wins:1}}, run:null };
  await page.addInitScript(({d,key})=>{
    localStorage.setItem("rivals.mode","guest");
    localStorage.setItem(key,JSON.stringify(d));
    localStorage.setItem("rivals.whats-changed.v1","999.9.9");
    localStorage.setItem("rivals.palette","rivals");
    localStorage.setItem("rivals.tipsSeen.v1",JSON.stringify(["pokemon","research","journal","quests","friends"]));
    localStorage.setItem(`rivals.finale.v1:${d.player.trainerId}:${d.player.grandChampionAt || 0}`,"1");
    localStorage.setItem(`rivals.finale.sinnoh.v1:${d.player.trainerId}`,"1");
  },{d,key:GUEST_KEY});
  page.setDefaultTimeout(10000);
  await page.emulateMedia({colorScheme:"dark",reducedMotion:"reduce"});
  await page.goto("/");

  await expect(page.locator(".opening-animation")).toHaveCount(0);
  await page.getByRole("navigation",{name:"Main navigation"}).getByRole("button",{name:/^Battles/}).click();
  const card = page.getByRole("region",{name:"World Tournament"});
  await expect(card).toBeVisible();
  await expect(card.locator(".status-chip")).toHaveCount(0);
  expect(await card.evaluate(el=>el.previousElementSibling?.getAttribute("aria-label"))).toBe("Battle Frontier");
  if (process.env.RIVALS_TOURNAMENT_PREVIEWS) {
    await card.scrollIntoViewIfNeeded();
    await page.screenshot({path:`${process.env.RIVALS_TOURNAMENT_PREVIEWS}/01-battles-entry.png`,animations:"disabled",scale:"css"});
  }
  await card.getByRole("button",{name:"View tournaments"}).click();
  await expect(page.getByRole("heading",{name:"World Tournament",exact:true})).toBeVisible();
  expect(await page.locator(".tournament-page").evaluate(el=>el.scrollWidth <= el.clientWidth)).toBe(true);
  if (process.env.RIVALS_TOURNAMENT_PREVIEWS) await page.screenshot({path:`${process.env.RIVALS_TOURNAMENT_PREVIEWS}/02-solo-cups.png`,animations:"disabled",scale:"css"});
  await expect(page.getByLabel("Regional qualification").locator(".earned")).toHaveCount(3);
  const johto = page.getByRole("button",{name:"Johto Cup",exact:true});
  await expect(johto).toHaveAttribute("aria-expanded","false");
  await johto.click();
  await expect(johto).toHaveAttribute("aria-expanded","true");
  const johtoDetails = page.getByRole("region",{name:"Johto Cup",exact:true});
  await expect(johtoDetails).toContainText("Gym Leader Clair");
  await expect(johtoDetails).toContainText("Up to 5 BP");
  expect(await johtoDetails.evaluate(el=>({
    order:[...el.closest(".tournament-page").querySelectorAll(".tournament-cup-shell")].map(card=>card.dataset.cup),
    inside:el.parentElement.dataset.cup,
    below:el.previousElementSibling.matches(".tournament-cup-heading"),
  }))).toEqual({order:["kanto","johto","hoenn","sinnoh","world"],inside:"johto",below:true});
  if (process.env.RIVALS_TOURNAMENT_PREVIEWS) {
    await johto.evaluate(el=>{
      const kanto = el.closest(".tournament-cup-shell").previousElementSibling;
      kanto.scrollIntoView({block:"start",behavior:"instant"});
    });
    await page.screenshot({path:`${process.env.RIVALS_TOURNAMENT_PREVIEWS}/Johto Cup — inline details.png`,animations:"disabled",scale:"css"});
  }
  await johtoDetails.getByRole("button",{name:"Close details"}).click();
  await expect(johto).toBeFocused();
  await expect(johtoDetails).toHaveCount(0);
  await johto.click();
  await johto.click();
  await expect(johtoDetails).toHaveCount(0);
  await johto.click();
  await page.getByRole("button",{name:/World Championship/}).click();
  await expect(johto).toHaveAttribute("aria-expanded","false");
  await expect(johtoDetails).toHaveCount(0);
  await expect(page.getByRole("button",{name:"Enter cup"})).toBeDisabled();
  const worlds = page.getByRole("region",{name:"World Championship",exact:true});
  await expect(worlds.getByLabel("Cup rewards")).toBeVisible();
  if (process.env.RIVALS_TOURNAMENT_PREVIEWS) await page.screenshot({path:`${process.env.RIVALS_TOURNAMENT_PREVIEWS}/05-world-championship.png`,animations:"disabled",scale:"css"});
  await page.getByRole("button",{name:/Sinnoh Cup/}).click();
  await expect(page.getByText("Champion Cynthia",{exact:true})).toBeVisible();
  await expect(page.getByRole("heading",{name:"Sinnoh Cup",exact:true})).toBeInViewport();
  await expect(page.getByText("Gym Leader Volkner",{exact:true})).toBeInViewport();
  const cup = page.getByRole("region",{name:"Sinnoh Cup",exact:true});
  await expect(cup.getByRole("listitem")).toHaveCount(3);
  await expect(cup).toContainText("Ribbons for your team");
  await expect(cup).toContainText("Up to 5 BP");
  for (const width of [320, 393, 430]) {
    await page.setViewportSize({width,height:852});
    expect(await cup.evaluate(el=>el.scrollWidth <= el.clientWidth + 1)).toBe(true);
  }
  await page.setViewportSize({width:393,height:852});
  if (process.env.RIVALS_TOURNAMENT_PREVIEWS) await page.screenshot({path:`${process.env.RIVALS_TOURNAMENT_PREVIEWS}/03-sinnoh-bracket.png`,animations:"disabled",scale:"css"});
  await page.getByRole("button",{name:"Enter cup"}).click();
  const picker = page.getByRole("dialog",{name:"Choose a tournament team"});
  await expect(picker.getByRole("button",{name:"Lock team"})).toBeDisabled();
  for (const species of ["Mewtwo","Dialga","Palkia"]) await picker.getByRole("region",{name:"Your party"}).getByRole("button",{name:new RegExp(`^${species},`)}).click();
  await picker.getByRole("button",{name:"Lock team"}).click();
  await expect(picker).toHaveCount(0);
  await expect(cup.locator("[aria-current=step]")).toContainText("Gym Leader Volkner");
  await page.getByRole("button",{name:"Play quarterfinal"}).click();
  await expect(page.locator(".has-battle")).toBeVisible();
  await expect(page.getByRole("heading",{name:"World Tournament",exact:true})).toBeVisible();
  await expect(page.getByRole("button",{name:"Fight",exact:true})).toBeVisible();
  await expect(page.getByRole("button",{name:"Bag",exact:true})).toHaveCount(0);
});

test("signed-in four-seat friend bracket is visible on mobile with one CPU",async({page})=>{
  const cleanup=[];
  try {
    const fixture = await battleRoomFixture(fn=>cleanup.push(fn),{seedPlayer(p){p.trainerBattles = {rival:{done:["champion"]}};p.regionsOpen=["johto"];}});
    const {id} = await fixture.ok("tournament/friends/invite",{friends:fixture.names.slice(1,3)},0);
    for(const i of [1,2]) await fixture.ok("tournament/friends/join",{id},i);
    for(const i of [0,1,2]) await fixture.ok("tournament/friends/pick",{id,ids:[0,1,2].map(n=>`${fixture.names[i]}-${n}`)},i);
    await page.route("**/api/**",async route=>{
      const request=route.request(),url=new URL(request.url());
      const response=await fixture.call(url.pathname.slice("/api/".length)+url.search,request.method()==="GET"?undefined:request.postDataJSON(),0);
      await route.fulfill(response.status===204?{status:204}:{status:response.status,json:response.data});
    });
    const profile=await fixture.ok("me",undefined,0);
    await page.addInitScript(({token,trainerId})=>{
      localStorage.setItem("rivals.token",token);
      localStorage.setItem("rivals.token.server","");
      localStorage.setItem("rivals.palette","rivals");
      localStorage.setItem("rivals.whats-changed.v1","999.9.9");
      localStorage.setItem(`rivals.welcome.v1:${trainerId}`,"1");
      localStorage.setItem("rivals.tipsSeen.v1",JSON.stringify(["pokemon","research","journal","quests","friends"]));
    },{token:fixture.tokens[0],trainerId:profile.trainerId || profile.name});
    page.setDefaultTimeout(10000);
    await page.emulateMedia({colorScheme:"dark",reducedMotion:"reduce"});
    await page.goto("/");
    await expect(page.locator(".opening-animation")).toHaveCount(0);
    await page.getByRole("navigation",{name:"Main navigation"}).getByRole("button",{name:/^Battles/}).click();
    await page.getByRole("button",{name:"View tournaments"}).click();
    await page.getByRole("button",{name:"Friends",exact:true}).click();
    const bracket = page.getByRole("region",{name:`Bracket hosted by ${fixture.names[0]}`});
    await expect(bracket).toContainText("Semifinal 1");
    await expect(bracket).toContainText("Semifinal 2");
    await expect(bracket.getByText(/\(CPU\)/)).toHaveCount(1);
    await expect(bracket.getByRole("button",{name:"Ready for the semifinal"})).toBeEnabled();
    if (process.env.RIVALS_TOURNAMENT_PREVIEWS) await page.screenshot({path:`${process.env.RIVALS_TOURNAMENT_PREVIEWS}/04-friends-bracket.png`,animations:"disabled",scale:"css"});
    await bracket.getByRole("button",{name:"Ready for the semifinal"}).click();
    await expect(bracket.getByRole("button",{name:"Waiting for your opponent"})).toBeDisabled();
  } finally {
    for (const fn of cleanup.reverse()) await fn();
  }
});
test("a pending friend invite still badges the tournament card and opens Friends",async({page})=>{
  page.setDefaultTimeout(10000);
  const cleanup=[];
  try {
    const fixture=await battleRoomFixture(fn=>cleanup.push(fn),{seedPlayer(p){p.trainerBattles={rival:{done:["champion"]}};p.regionsOpen=["johto"];} });
    await fixture.ok("tournament/friends/invite",{friends:[fixture.names[1]]},0);
    await page.route("**/api/**",async route=>{
      const req=route.request(),url=new URL(req.url());
      const r=await fixture.call(url.pathname.slice(5)+url.search,req.method()==="GET"?undefined:req.postDataJSON(),1);
      await route.fulfill(r.status===204?{status:204}:{status:r.status,json:r.data});
    });
    await page.addInitScript(token=>{
      localStorage.setItem("rivals.token",token);
      localStorage.setItem("rivals.token.server","");
      localStorage.setItem("rivals.whats-changed.v1","999.9.9");
      localStorage.setItem("rivals.tipsSeen.v1",JSON.stringify(["pokemon","research","journal","quests","friends"]));
    },fixture.tokens[1]);
    await page.emulateMedia({reducedMotion:"reduce"});
    await page.goto("/");
    await page.getByRole("navigation",{name:"Main navigation"}).getByRole("button",{name:/^Battles/}).click();
    const card=page.getByRole("region",{name:"World Tournament",exact:true});
    await expect(card.locator(".status-chip")).toHaveText("1 invite");
    await card.getByRole("button",{name:"View tournaments"}).click();
    await expect(page.getByRole("button",{name:"Friends",exact:true})).toHaveAttribute("aria-pressed","true");
  } finally { for(const fn of cleanup.reverse()) await fn(); }
});

for (const lastSeen of ["4.0.0","4.0.1"]) test(`4.0.3 walkthrough fits and returns Home from ${lastSeen}`,async({page})=>{
  await page.setViewportSize({width:320,height:568});
  await page.emulateMedia({reducedMotion:"reduce"});
  const {store}=setup(),data=JSON.parse(store.getItem(GUEST_KEY));
  Object.assign(data.player,{currentRegion:"kanto",regionChampions:[],regionsOpen:[],badges:[]});
  data.player.trainerBattles.rival.done=[];
  await page.addInitScript(({key,data,lastSeen})=>{
    localStorage.setItem("rivals.mode","guest");
    localStorage.setItem("rivals.whats-changed.v1",lastSeen);
    localStorage.setItem(key,JSON.stringify(data));
  },{key:GUEST_KEY,data,lastSeen});
  await page.goto("/");
  const modal=page.getByRole("dialog",{name:"What's changed"});
  await modal.getByRole("button",{name:"See what changed",exact:true}).click();
  const stages=[];
  for(let i=0;i<10;i++){
    const stage=modal.locator(".release-tour-stage");
    await expect(stage).toBeInViewport();
    const demo=await stage.getAttribute("data-demo");
    stages.push(demo);
    await expect.poll(()=>stage.locator("img").evaluate(img=>img.complete && img.naturalWidth>0)).toBe(true);
    const next=modal.getByRole("button",{name:/^Next/});
    if (!await next.isVisible()) break;
    await expect(next).toBeInViewport();
    await next.click();
    await expect(stage).not.toHaveAttribute("data-demo",demo);
  }
  expect(stages).toEqual(["competitive-regional-cups","competitive-worlds-preview","compare-level-50","dex-where-to-find","day-care-partner-filters","saved-adventure-parties","evolution-checklist","shiny-safeguards",...(lastSeen==="4.0.0"?["tournament-card"]:[])]);
  const done=modal.getByRole("button",{name:"Done",exact:true});
  await expect(done).toBeInViewport();
  await done.click();
  await expect(modal).toHaveCount(0);
  await expect(page.getByRole("navigation",{name:"Main navigation"}).getByRole("button",{name:/^Home/})).toHaveClass(/active/);
});
