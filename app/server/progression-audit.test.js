import kantoSource from "../shared/data/kanto.json" with { type: "json" };
import test from "node:test";
import assert from "node:assert/strict";
import { areasOf, areaFor, tablesFor } from "../shared/expeditions.js";
import { areaUnlocked, approachBlock, areasUnlockedBetween, trainerThreshold } from "../shared/trainer-progress.js";
import { regionBadges } from "../shared/region-progress.js";
import { AREA_PROGRESSION } from "../shared/area-progression.js";
import { trainerUnlocks } from "../shared/trainer-unlocks.js";
import { trainersAt, trainerList } from "../shared/trainers.js";
import { claimGift, giftsAt } from "../shared/gifts.js";
import { rewardEggSpecies } from "../shared/eggs.js";
import { ensureResearch, legendaryQuestsFor, validateLegendary, consumePermit } from "../shared/research-quests.js";
import { createGuestClient, GUEST_KEY } from "../src/guest.js";
import { setup } from "./test-support/hoenn-journey.js";
const player=(badges=[],regionsOpen=[])=>({name:"Audit",party:[],teamIds:[],badges,regionsOpen,tickets:5,trainer:{xp:trainerThreshold(40)},pokedex:{seen:[],caught:[]}});

test("all 192 represented areas have explicit travel gates independent of display order",()=>{
  const regions=["kanto","johto","hoenn"];
  assert.equal(regions.flatMap(areasOf).length,192);
  for(const region of regions)for(const a of areasOf(region)){
    const gate=AREA_PROGRESSION.regions[region][a.id];assert.ok(gate?.note,a.id);
    assert.ok(Number.isInteger(a.badges)&&a.badges>=0&&a.badges<=8,a.id);
    for(const id of a.requiredBadges||[])assert.ok(regionBadges(region).some(b=>b.id===id),id);
  }
});
test("Diglett's Cave, ship and Route 11 are available before Surge, and optional Gym wins do not block Cut travel",()=>{
  const before=player(["boulder"]),cut=player(["boulder","cascade"]);
  for(const id of ["digletts-cave","route-11","ss-anne"])assert.ok(areaUnlocked(before,id),id);
  for(const id of ["route-9","rock-tunnel","celadon-city","safari-zone","fuchsia-gym","saffron-gym"])assert.ok(areaUnlocked(cut,id),id);
  assert.equal(areaUnlocked(before,"vermilion-gym"),false);
  assert.equal(areaUnlocked(cut,"vermilion-gym"),true);
  assert.equal(areaUnlocked(cut,"route-19"),false);
  const surf=player(["boulder","cascade","soul"]);
  for(const id of ["route-19","power-plant","route-21","cinnabar-island"])assert.ok(areaUnlocked(surf,id),id);
  assert.equal(areaUnlocked(player(["boulder","cascade","thunder","rainbow","marsh"]),"route-19"),false);
  assert.ok(!areasUnlockedBetween(cut,player(["boulder","cascade","thunder"])).some(a=>a.id==="route-19"));
});
test("Johto early routes, Surf branch and Hoenn pre-Flannery/pre-Winona routes follow their field milestones",()=>{
  const early=player([], ["johto"]);
  for(const id of ["johto-dark-cave","johto-route-46"])assert.ok(areaUnlocked(early,id));
  const johto=player(["zephyr","hive","plain","fog"],["johto"]);
  for(const id of ["cianwood-gym","olivine-gym","johto-lake-of-rage","johto-safari-zone"])assert.ok(areaUnlocked(johto,id),id);
  const hoenn=player(["stone","knuckle","dynamo"],["hoenn"]);
  for(const id of ["hoenn-route-113","hoenn-route-114","hoenn-meteor-falls"])assert.ok(areaUnlocked(hoenn,id),id);
  assert.equal(areaUnlocked(hoenn,"hoenn-route-111"),false,"desert land needs Go-Goggles milestone");
  hoenn.badges.push("heat","balance");
  for(const id of ["hoenn-route-111","hoenn-safari-zone","hoenn-lilycove-city","mossdeep-gym","hoenn-new-mauville"])assert.ok(areaUnlocked(hoenn,id),id);
  assert.equal(areaUnlocked(hoenn,"hoenn-sky-pillar"),false);
  hoenn.badges.push("feather","mind");
  for(const id of ["hoenn-sky-pillar","hoenn-cave-of-origin","hoenn-seafloor-cavern"])assert.ok(areaUnlocked(hoenn,id),id);
});
test("Surf needs its named regional badge, and Trainer ID reflects the authoritative locks",()=>{
  const p=player(regionBadges("kanto").map(b=>b.id),["johto","hoenn"]);
  assert.match(approachBlock(p,"surf",{region:"johto"}),/Fog Badge/);
  assert.match(approachBlock(p,"surf",{region:"hoenn"}),/Balance Badge/);
  const before=JSON.stringify(p), locks=trainerUnlocks(p).filter(u=>!u.unlocked);
  assert.ok(locks.some(u=>u.id==="johto:surf"&&/Fog/.test(u.requirement)));
  assert.ok(locks.some(u=>u.id==="hoenn:dive"&&/Mind/.test(u.requirement)));
  assert.equal(JSON.stringify(p),before,"display does not mutate progress");
  p.badges.push("fog","balance");
  assert.equal(approachBlock(p,"surf",{region:"johto"}),null);
  assert.equal(approachBlock(p,"surf",{region:"hoenn"}),null);
  assert.ok(trainerUnlocks(player()).find(u=>u.id==="super-rod").requirement.includes("20"));
});
test("ship has all 16 standard source opponents as well as its rival",()=>{
  const all=trainersAt("ss-anne");assert.equal(all.length,16);assert.equal(new Set(all.map(t=>t.id)).size,16);
  for(const name of ["Ann","Dawn","Dale","Barny","Trevor","Edmond"])assert.ok(all.some(t=>t.name===name),name);
  const p=player(["boulder","cascade"]);p.simulated=true;
  const list=trainerList(p,"ss-anne");assert.ok(list.some(t=>t.kind==="rival"));assert.equal(list.filter(t=>t.kind==="route").length,16);
});
test("Safari-only LeafGreen species remain in Safari instead of synthetic Route 15 slots",()=>{
  const route=tablesFor("route-15","land").flatMap(t=>t.slots.map(s=>s.species));
  assert.ok(!route.includes("Pinsir"));
  const safari=areaFor("safari-zone").tables;assert.ok(kantoSource.areas.find(a=>a.id==="safari-zone").tables.some(t=>t.version==="leafgreen"));
  assert.ok(safari.some(t=>t.slots.some(s=>s.species==="Pinsir")));
});
test("Celadon Eevee gift is fixed-level, once-per-save, safe for storage and never a wild encounter",()=>{
  let calls=0;const p=player(["boulder","cascade"]);p.areaQuests={version:1,legacyGoodRod:true,catches:[],eeveeExpedition:"earned",claimed:{}};p.party=[{id:"a",species:"Pikachu",level:10}];p.teamIds=["a"];
  const make=(species,level)=>{calls++;return{id:"gift",species,level,shiny:true}};
  const received=claimGift(p,"celadon-eevee",make,1234);
  assert.equal(received.species,"Eevee");assert.equal(received.level,25);assert.equal(received.region,"kanto");
  assert.deepEqual(p.teamIds,["a"]);assert.ok(p.pokedex.caught.includes("eevee"));assert.ok(p.pokedex.shiny.includes("eevee"));
  assert.equal(giftsAt(p,"celadon-city")[0].claimed,true);
  const after=JSON.stringify(p);assert.throws(()=>claimGift(p,"celadon-eevee",make),/already received/);assert.equal(calls,1);assert.equal(JSON.stringify(p),after);
  assert.ok(!areasOf("kanto").some(a=>a.tables.some(t=>t.slots.some(s=>s.species==="Eevee"))));
  for(const extra of [{badges:["boulder"]},{gymRun:{active:true}},{leagueRun:{active:true}},{encounter:{species:"Pidgey"}}]){
    const locked={...player(["boulder","cascade"]),...extra};const before=JSON.stringify(locked);assert.throws(()=>claimGift(locked,"celadon-eevee",make));assert.equal(JSON.stringify(locked),before);
  }
});
test("Guest gift survives reload and never spends supplies, changes party or counts as a wild catch",()=>{
  const {store,client}=setup();const raw=JSON.parse(store.getItem(GUEST_KEY));
  raw.player.areaQuests.eeveeExpedition="earned";raw.player.badges=["boulder","cascade"];raw.player.huntTarget="Pikachu";raw.player.huntChain={species:"Pikachu",count:3};store.setItem(GUEST_KEY,JSON.stringify(raw));
  const before=client.api("me"),r=client.api("gifts/claim",{id:"celadon-eevee",species:"Mew",level:100});
  assert.equal(r.pokemon.species,"Eevee");assert.equal(r.pokemon.level,25);assert.deepEqual(r.player.teamIds,before.teamIds);assert.equal(r.player.tickets,before.tickets);assert.equal(r.player.balls,before.balls);assert.equal(r.player.quests.totals.catches,before.quests.totals.catches);assert.deepEqual(r.player.huntChain,before.huntChain);
  const reopened=createGuestClient(store);assert.ok(reopened.api("me").gifts["celadon-eevee"]);assert.throws(()=>reopened.api("gifts/claim",{id:"celadon-eevee"}),/already received/);
});
test("regional starters are obtainable through actual reward pools without leaking unopened regions",()=>{
  for(const[regionsOpen,available,blocked]of [[[],["Bulbasaur","Charmander","Squirtle"],["Chikorita","Treecko"]],[["johto"],["Chikorita","Cyndaquil","Totodile"],["Treecko"]],[["johto","hoenn"],["Treecko","Torchic","Mudkip"],[]]]){
    const pool=["common","uncommon","rare","legendary"].flatMap(t=>rewardEggSpecies({regionsOpen},t));for(const s of available)assert.ok(pool.includes(s),s);for(const s of blocked)assert.ok(!pool.includes(s),s);
  }
});
test("Legendary tab exposes Johto/Hoenn immediately on region unlock but enforces research and regional badges",()=>{
  assert.equal(legendaryQuestsFor(player()).length,5);
  const p=player(regionBadges("kanto").map(b=>b.id),["johto"]);
  assert.equal(legendaryQuestsFor(p).filter(l=>l.region==="johto").length,6);assert.ok(!legendaryQuestsFor(p).some(l=>l.region==="hoenn"));
  ensureResearch(p);Object.assign(p.quests.legends.raikou,{discovered:true,firstClaimed:true,progress:{visits:2,typedDefeats:5,activeClears:1}});
  assert.throws(()=>validateLegendary(p,"raikou"),/3 Johto Gym badges/);assert.throws(()=>validateLegendary(p,"jirachi"),/not found/);
  p.badges.push("zephyr","hive","plain");assert.equal(validateLegendary(p,"raikou").level,40);
  const tickets=p.tickets;consumePermit(p,"raikou");assert.equal(p.tickets,tickets-1);
  p.regionsOpen.push("hoenn");ensureResearch(p);
  const all=legendaryQuestsFor(p);assert.equal(all.length,21);assert.equal(new Set(all.map(l=>l.id)).size,21);assert.equal(all.filter(l=>l.region==="hoenn").length,10);
  assert.ok(all.filter(l=>["Celebi","Jirachi","Deoxys"].includes(l.species)).every(l=>l.eventOnly&&l.adaptation));
});

test("all eight new legendary/mythical paths can be caught through the real Guest engine once",()=>{
  const {store,client}=setup();const data=JSON.parse(store.getItem(GUEST_KEY));
  const p=data.player;Object.assign(p,{regionsOpen:["johto","hoenn"],regionChampions:["johto","hoenn"],badges:["kanto","johto","hoenn"].flatMap(r=>regionBadges(r).map(b=>b.id)),tickets:9,master:8});
  ensureResearch(p);const ids=["raikou","entei","suicune","lugia","hooh","celebi","jirachi","deoxys"];
  for(const id of ids)Object.assign(p.quests.legends[id],{discovered:true,firstClaimed:true,lastAttemptAt:0,progress:{visits:2,typedDefeats:5,activeClears:1}});
  store.setItem(GUEST_KEY,JSON.stringify(data));
  for(const id of ids){const def=legendaryQuestsFor(p).find(l=>l.id===id),started=client.api("quests/encounter",{id});assert.equal(started.battle.opponent.species,def.species);const result=client.api("catch",{ball:"master"});assert.ok(result.player.party.some(c=>c.species===def.species),id);assert.ok(result.player.quests.caughtLegends.includes(id));assert.throws(()=>client.api("quests/encounter",{id}),/already caught/);}
  assert.equal(client.api("me").master,0);
});

test("skipping optional Brawly or Winona does not impose a synthetic travel badge count",()=>{
  const p=player(["stone","dynamo"],["hoenn"]);
  assert.ok(areaUnlocked(p,"hoenn-route-113"));p.badges.push("heat");assert.ok(areaUnlocked(p,"hoenn-route-111"));
  p.badges.push("knuckle","balance","mind");assert.ok(areaUnlocked(p,"hoenn-sky-pillar"));assert.ok(areaUnlocked(p,"sootopolis-gym"));
  p.badges.push("rain");assert.ok(areaUnlocked(p,"hoenn-victory-road"));assert.ok(!areaUnlocked(p,"hoenn-pokemon-league"));
  const johto=player(["zephyr","hive","plain","fog","glacier"],["johto"]);assert.ok(areaUnlocked(johto,"johto-whirl-islands"));
});
