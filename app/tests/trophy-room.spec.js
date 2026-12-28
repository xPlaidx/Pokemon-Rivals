import {test,expect} from "@playwright/test";
import {setup} from "../server/test-support/hoenn-journey.js";
import {GUEST_KEY} from "../src/guest.js";
import {regionalDex,regionBadges} from "../shared/region-progress.js";

const date = Date.UTC(2026,11,19,1,0);
for (const width of [393,320]) test(`Trophy Room reads the save, links to its winning team and stays inside Trainer ID at ${width}px`,async({page})=>{
  const save = JSON.parse(setup().store.getItem(GUEST_KEY));
  const p = save.player;
  const teamAtClear = p.party.map(({id,species,gender},i)=>({id,species,gender,nickname:i===0?"Comet":undefined,level:48+i}));
  Object.assign(p, {
    name:"Avery",
    regionsOpen:["johto","hoenn","sinnoh"],
    regionChampions:["johto"],
    badges:[...regionBadges("kanto"),...regionBadges("johto"),...regionBadges("hoenn").slice(0,3)].map(b=>b.id),
    cosmetics:{owned:{styles:["gold"]},equipped:{style:"gold"}},
    pokedex:{...p.pokedex,caught:[...regionalDex("kanto")],shiny:["mewtwo","dragonite","lapras"]},
    tower:{best:37,symbols:{silver:true},factory:{best:14,symbols:{}}},
    items:{...p.items,shinycharm:2},
    livingWorldRewards:{"snowpoint-lights:2026":date,"fake-event:2026":date,"valentine:2026":0},
    trainerLegacy:{events:[],hall:[{id:"legacy:hoenn",region:"hoenn",date:date-1000,team:[],historical:true},{id:"league:johto:1",region:"johto",date,team:teamAtClear}],
      champions:{},tournamentTitles:{johto:{title:"Johto Cup Champion",date}}}
  });
  await page.setViewportSize({width,height:width===320?568:852});
  await page.clock.setFixedTime(new Date(date));
  await page.emulateMedia({colorScheme:"dark",reducedMotion:"reduce"});
  await page.route("**/api/**",r=>r.abort());
  await page.addInitScript(({key,save})=>{
    Object.assign(localStorage,{"rivals.mode":"guest","rivals.whats-changed.v1":"999.0.0","rivals.palette":"rivals",
      "rivals.tipsSeen.v1":JSON.stringify(["items","journal","research","pokemon","quests","explore"])});
    localStorage.setItem(key,JSON.stringify(save));
    localStorage.setItem(`rivals.world-events.seen.v1:${save.player.trainerId ? JSON.stringify(["guest",save.player.trainerId]) : "local"}`,JSON.stringify(["snowpoint-lights:2026"]));
  },{key:GUEST_KEY,save});
  await page.goto("/");
  await page.getByRole("button",{name:/Trainer ID\. Press/}).click();
  const dialog=page.getByRole("dialog",{name:"Trainer ID",exact:true});
  const button=dialog.getByRole("button",{name:"Trophy Room",exact:true});
  if (process.env.RIVALS_TROPHY_CAPTURE && width===393) {
    await button.scrollIntoViewIfNeeded();
    await page.screenshot({path:`${process.env.RIVALS_TROPHY_CAPTURE}/Trainer-ID-Trophy-Link.png`,scale:"css",animations:"disabled"});
  }
  await button.click();
  await expect(dialog.getByRole("heading",{name:"Trophy Room",exact:true})).toBeVisible();
  await expect(dialog).toHaveAttribute("data-trainer-panel","trophies");
  await expect(dialog).not.toHaveAttribute("data-card-style","gold");
  await expect(page.getByRole("dialog")).toHaveCount(1);
  const pane=dialog.locator(".trainer-id-layer[data-active='true'] .trainer-id-scroll");
  if(process.env.RIVALS_TROPHY_CAPTURE && width===393) await page.screenshot({path:`${process.env.RIVALS_TROPHY_CAPTURE}/Trophy-Room.png`,scale:"css",animations:"disabled"});
  await expect(pane.getByRole("region",{name:"Regional Badges"})).toContainText("8 / 8");
  await expect(pane.getByRole("region",{name:"Champion Trophies"})).toContainText("Hoenn Champion");
  await expect(pane.getByRole("region",{name:"Champion Trophies"})).toContainText("Johto Cup Champion");
  await expect(pane.getByRole("region",{name:"Frontier Records"})).toContainText("Best streak: 37");
  await expect(pane.getByRole("region",{name:"Pokédex Certificates"})).toContainText("Kanto Pokédex");
  await expect(pane.getByRole("region",{name:"Event Medals"})).toContainText("Snowpoint Lights");
  await expect(pane.getByRole("region",{name:"Event Medals"})).not.toContainText(/fake|Valentine/);
  await expect(pane.getByRole("region",{name:"Rare Keepsakes"})).toContainText("Shiny Charms ×2");
  await expect(pane.getByRole("region",{name:"Personal Records"})).toContainText("Different shiny species registered");
  expect(await pane.evaluate(el=>el.scrollWidth-el.clientWidth)).toBeLessThanOrEqual(1);
  if(process.env.RIVALS_TROPHY_CAPTURE && width===393) {
    await pane.getByRole("region",{name:"Frontier Records"}).evaluate(el=>{
      const scroll=el.closest(".trainer-id-scroll");
      scroll.scrollTop+=el.getBoundingClientRect().top-scroll.getBoundingClientRect().top-3;
    });
    await page.screenshot({path:`${process.env.RIVALS_TROPHY_CAPTURE}/Trophy-Room-Frontier.png`,scale:"css",animations:"disabled"});
  }
  const team=dialog.getByRole("region",{name:"Hall of Fame Teams"});
  await team.scrollIntoViewIfNeeded();
  await expect(team.getByRole("button",{name:"Open Hall of Fame"})).toBeInViewport();
  if(process.env.RIVALS_TROPHY_CAPTURE && width===393) await page.screenshot({path:`${process.env.RIVALS_TROPHY_CAPTURE}/Trophy-Room-Records.png`,scale:"css",animations:"disabled"});
  const winner=pane.getByRole("button",{name:/^Johto Champion/});
  await winner.click();
  await expect(dialog.getByRole("heading",{name:"Hall of Fame",exact:true})).toBeVisible();
  await expect(dialog.getByText("Comet",{exact:true})).toBeVisible();
  await dialog.getByRole("button",{name:"Back",exact:true}).click();
  await expect(winner).toBeFocused();
  await dialog.getByRole("button",{name:"Back",exact:true}).click();
  await expect(button).toBeFocused();
  await expect(dialog).toHaveAttribute("data-card-style","gold");
});
