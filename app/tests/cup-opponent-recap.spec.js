import { test, expect } from '@playwright/test';
import { setup } from '../server/test-support/hoenn-journey.js';
import { GUEST_KEY } from '../src/guest.js';

test("solo Cup result has a private opponent recap only after the match", async({page})=>{
  const d=JSON.parse(setup().store.getItem(GUEST_KEY)),p=d.player;
  p.teamIds=p.party.slice(0,3).map(c=>c.id);
  p.party.forEach(mon=>{mon.heldItem=null;});
  p.regionChampions=["johto","hoenn","sinnoh"];p.regionsOpen=p.regionChampions;
  p.tournament={clears:{kanto:{wins:1},johto:{wins:1},hoenn:{wins:1}},run:null};
  page.setDefaultTimeout(9000);
  p.party[0].moveIds=["icebeam","earthquake","psychic","recover"];
  p.trainerBattles.rival.done=["champion","champion-johto"];
  await page.setViewportSize({width:393,height:896});
  await page.route("**/api/**",route=>route.abort());
  await page.addInitScript(({d,key})=>{
    localStorage.setItem("rivals.mode","guest");
    localStorage.setItem(key,JSON.stringify(d));
    localStorage.setItem("rivals.whats-changed.v1","999.9.9");
    localStorage.setItem("rivals.palette","rivals");
    localStorage.setItem("rivals.tipsSeen.v1",JSON.stringify(["pokemon","research","journal","quests","friends"]));
    localStorage.setItem(`rivals.finale.v1:${d.player.trainerId}:${d.player.grandChampionAt || 0}`,"1");
    localStorage.setItem(`rivals.finale.sinnoh.v1:${d.player.trainerId}`,"1");
  },{d,key:GUEST_KEY});
  await page.clock.setFixedTime(Date.UTC(2026, 11, 17, 18));
  await page.emulateMedia({colorScheme:"dark",reducedMotion:"reduce"});
  await page.goto("/");
  const later=page.getByRole("button",{name:"Later",exact:true}); if(await later.isVisible()) await later.click();
  await page.getByRole("navigation",{name:"Main navigation"}).getByRole("button",{name:/^Battles/}).click();
  await page.getByRole("button",{name:"View tournaments"}).click();
  await page.getByRole("button",{name:"Sinnoh Cup",exact:true}).click();
  await page.getByRole("button",{name:"Enter cup"}).click();
  const picker=page.getByRole("dialog",{name:"Choose a tournament team"});
  for(const species of ["Mewtwo","Dragonite","Tyranitar"]) await picker.getByRole("region",{name:"Your party"}).getByRole("button",{name:new RegExp(`^${species},`)}).click();
  await picker.getByRole("button",{name:"Lock team"}).click();
  await page.getByRole("button",{name:"Play quarterfinal"}).click();
  await expect(page.getByRole("button",{name:"Fight",exact:true})).toBeVisible();
  await expect(page.getByRole("region",{name:"Battle Breakdown",exact:true})).toHaveCount(0);
  await page.evaluate(key=>{
    const save=JSON.parse(localStorage.getItem(key));
    for(const [i,mon] of save.battle.state.sides[1].pokemon.entries()) mon.hp=1;
    localStorage.setItem(key,JSON.stringify(save));
  },GUEST_KEY);
  const result=page.getByRole("region",{name:"Tournament result",exact:true});
  for(let i=0;i<8&&!await result.isVisible();i++){
    const forced=page.getByRole("heading",{name:"Choose your next partner."});
    if(await forced.isVisible()){
      await page.getByRole("button",{name:/Dragonite.*HP|Tyranitar.*HP/}).filter({visible:true}).first().click();
      continue;
    }
    const move=page.getByRole("button",{name:i===0?/Ice Beam PP/i:/Ice Beam PP|Earthquake PP/i}).first();
    await expect.poll(async()=>await result.isVisible()||(await move.isVisible()&&await move.isEnabled()),{timeout:15000}).toBe(true);
    if(await result.isVisible())break;
    await page.evaluate(key=>{
      const save=JSON.parse(localStorage.getItem(key));
      const mon=save.battle.state.sides[0].pokemon[0];
      mon.status=""; mon.statusState={id:""}; mon.hp=mon.maxhp;
      localStorage.setItem(key,JSON.stringify(save));
    },GUEST_KEY);
    await move.click();
    await page.waitForTimeout(850);
  }
  await expect(result).toBeVisible({timeout:15000});
  await expect(result.getByRole("button",{name:"Play next match"})).toBeEnabled();
  const panel=page.getByRole("region",{name:"Battle Breakdown",exact:true});
  await panel.getByRole("button",{name:/Battle Breakdown/}).click();
  await panel.getByRole("button",{name:"Opponent",exact:true}).click();
  await expect(panel.getByRole("heading",{name:/Volkner/})).toBeVisible();
  const lineup=panel.getByRole("list",{name:"Opponent Pokémon"});
  await expect(lineup.locator(":scope > li")).toHaveCount(3);
  await expect(lineup.getByText("Starting held item").first()).toBeVisible();
  await panel.evaluate(el=>el.scrollIntoView({block:"end",behavior:"instant"}));
  if(process.env.FRONTIER_SHOTS) await page.screenshot({path:`${process.env.FRONTIER_SHOTS}/Sinnoh Cup - Opponent recap.png`,animations:"disabled",scale:"css"});
});
