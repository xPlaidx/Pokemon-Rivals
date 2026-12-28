import assert from "node:assert/strict";
import test from "node:test";
import { Battle, Dex } from "@pkmn/sim";
import { GUEST_KEY } from "../src/guest.js";
import { battleRoomFixture } from "./test-support/battle-room-fixture.js";
import { setup, battleChoice } from "./test-support/hoenn-journey.js";
import { recordRibbonBattle, recordRibbonExpedition, readRibbonProgress } from "../shared/ribbon-progress.js";
import { readPokemonLegacy, recordLegacyClear, pruneTrainerLegacy } from "../shared/trainer-legacy.js";
import { settleTowerResult } from "../shared/battle-tower.js";
import { hallRanks, settleFrontierResult } from "../shared/frontier-facilities.js";
import { settleSoloTournament } from "../shared/world-tournament.js";
import { startIdle, settleIdle } from "../shared/idle.js";

const at = Date.UTC(2026, 11, 18, 18);
const player = () => JSON.parse(setup().store.getItem(GUEST_KEY)).player;
const get = (p, ribbon, id = "qa-0") => readRibbonProgress(p, id).find(x => x.id === ribbon);
const earned = (p, id = "qa-0") => readPokemonLegacy(p, id).ribbons;

function win(p, ids = ["qa-0", "qa-1"]) {
  const b = new Battle({ formatid: "gen4customgame" });
  b.setPlayer("p1", { name: p.name, team: ids.map((id, i) => ({
    rivalsId: id, species: i === 0 ? "Mewtwo" : "Dragonite", level: 100, moves: ["Psychic"],
  })) });
  b.setPlayer("p2", { name: "NPC", team: [{ species: "Caterpie", level: 1, moves: ["Tackle"] }] });
  b.p1.active[0].hp = 1;
  b.makeChoices("move 1", "move 1");
  assert.equal(b.winner, p.name);
  assert.equal(b.p1.active[0].hp, 1);
  return b;
}

test("Veteran counts actual major participation across distinct regions, never elapsed time", () => {
  const p = player();
  const b = win(p);
  const e = { battle:b, participants: ["qa-0", "qa-0", "qa-5", "rental"] };
  recordRibbonBattle(p,e,{major:true,region:"kanto"},at);
  recordRibbonBattle(p,e,{major:true,region:"kanto"},at+1);
  recordRibbonBattle(p,e,{major:false,region:"sinnoh"},at+2);
  recordRibbonBattle(p,e,{major:true},at+3);
  recordRibbonBattle(p,e,{major:true,region:"johto"},at+4);
  assert.equal(get(p,"veteran").value,2);
  assert.equal(get(p,"veteran").earned,false);
  recordRibbonBattle(p,e,{major:true,region:"hoenn"},at+5);
  assert.equal(get(p,"veteran").earned,true);
  assert.equal(get(p,"veteran").date,at+5);
  assert.equal(get(p,"battle-master").value,6);
  for (const id of ["qa-1","qa-5"]) assert.equal(get(p,"battle-master",id).value,0);
  assert.equal(earned(p).filter(r => r.id === "veteran").length,1);
});

test("Tower Gold credits the winning owned lineup; only the active one earns Survivor and a win", () => {
  const p = player();
  p.tower = { run: { wins:69, team:[{id:"qa-0"},{id:"qa-1"}], phase:"battle" } };
  const e = { kind:"tower", battle:win(p), participants:["qa-0"] };
  assert.equal(settleTowerResult(p,e,at),true);
  assert.equal(settleTowerResult(p,e,at),false);
  assert.equal(e.result.tower.symbol,"gold");
  assert.equal(get(p,"frontier:tower").earned,true);
  assert.equal(get(p,"frontier:tower","qa-1").earned,true);
  assert.equal(get(p,"frontier:tower","qa-2").earned,false);
  assert.equal(get(p,"survivor").earned,true);
  assert.equal(get(p,"survivor","qa-1").earned,false);
  assert.equal(get(p,"battle-master").value,1);
  assert.equal(get(p,"battle-master","qa-1").value,0);
  assert.equal(get(p,"veteran").value,0);
});

test("Arcade Gold uses the same winning hook", () => {
  const p = player();
  p.tower = { arcade: { best:48, run: { wins:48, team:[{id:"qa-0"},{id:"qa-1"}], phase:"battle", tile:0 } } };
  const e = {kind:"tower",facility:"arcade",battle:win(p),participants:["qa-0"]};
  assert.equal(settleFrontierResult(p,e,at),true);
  assert.equal(get(p,"frontier:arcade").earned,true);
  assert.equal(get(p,"frontier:tower").earned,false);
});

test("Hall Gold credits its single owned Pokémon; Factory Gold cannot credit rentals", () => {
  const p = player();
  p.tower = {
    hall: { best:169, run:{wins:169,team:[{id:"qa-0"}],phase:"battle",ranks:hallRanks(),cur:{mon:{set:1}}} },
    factory: { best:48, run:{wins:48,phase:"battle",opp:{trainer:1,mons:[]}} },
  };
  const hall = {kind:"tower",facility:"hall",battle:win(p,["qa-0"]),participants:["qa-0"]};
  assert.equal(settleFrontierResult(p,hall,at),true);
  assert.equal(hall.result.tower.symbol,"gold");
  assert.equal(get(p,"frontier:hall").earned,true);
  const factory = {kind:"tower",facility:"factory",battle:win(p,["rental0","rental1"]),participants:["rental0"]};
  assert.equal(settleFrontierResult(p,factory,at),true);
  assert.equal(factory.result.tower.symbol,"gold");
  assert.equal(get(p,"battle-master").value,1);
  assert.equal(get(p,"frontier:factory"),undefined);
});

test("regional solo Cups count, but friendly brackets, losses, and simulator do not", () => {
  const p = player();
  p.tournament = {clears:{},run:{id:"r",cup:"johto",wins:0,phase:"battle"}};
  const e = { kind:"tournament", battle:win(p), tournament:{id:"r",match:0,friend:true}, participants:["qa-0"] };
  settleSoloTournament(p,e,at);
  assert.equal(get(p,"battle-master").value,0);
  e.tournament.friend=false;
  settleSoloTournament(p,e,at);
  settleSoloTournament(p,e,at);
  assert.equal(get(p,"battle-master").value,1);
  assert.equal(get(p,"veteran").value,1);
  const loss = win(p);
  loss.winner = loss.p2.name;
  recordRibbonBattle(p,{battle:loss,participants:["qa-0"]},{major:true},at+1);
  assert.equal(get(p,"battle-master").value,1);
  const simulated = {...player(),simulated:true};
  recordRibbonBattle(simulated,e,{major:true},at);
  assert.equal(simulated.trainerLegacy,undefined);
});

test("known Friendship and four verified League wins unlock with no guessed age or teams", () => {
  const p = player();
  p.party[0].friendship = 255;
  const unknown = get(p,"friendship");
  assert.equal(unknown.earned,true);
  assert.equal(unknown.date,undefined);
  pruneTrainerLegacy(p);
  p.party[0].friendship = 200;
  assert.equal(get(p,"friendship").earned,true);
  p.regionChampions = ["kanto","johto","hoenn","sinnoh"];
  assert.equal(get(p,"four-league").value,0);
  for (const [i, region] of p.regionChampions.entries()) {
    p.leagueRun = {startedAt:at+i};
    recordLegacyClear(p,region,[p.party[0]],at+10+i);
  }
  assert.equal(get(p,"four-league").earned,true);
  assert.equal(get(p,"four-league").date,at+13);
  assert.equal(get(p,"four-league","qa-1").value,0);
  assert.equal(earned(p).filter(r => r.id === "four-league").length,1);
  p.party = p.party.slice(1);
  pruneTrainerLegacy(p);
  assert.equal(p.trainerLegacy.ribbonProgress["qa-0"],undefined);
  assert.deepEqual(earned(p),[]);
});

test("expedition settlement credits only the full run's actual team once; progress is bounded", () => {
  const p = player();
  const engine = { Battle, dex:Dex.mod("gen4") };
  assert.equal(get(p,"expedition").value,0);
  startIdle(p,{region:"forest",balls:0},at,"ribbon-idle",1922,engine.dex);
  const ids = p.idleExpedition.team.map(mon => mon.id);
  const done = p.idleExpedition.endsAt;
  for (let i=0;i<99;i++) recordRibbonExpedition(p,[p.party[0],p.party[0]],{fullTime:true,encounters:1},at);
  recordRibbonExpedition(p,[p.party[0]],{fullTime:false,encounters:9},at);
  assert.equal(get(p,"expedition").value,99);
  assert.equal(settleIdle(p,engine,done),true);
  assert.equal(settleIdle(p,engine,done+3000),false);
  assert.ok(ids.includes("qa-0"));
  assert.equal(get(p,"expedition").earned,true);
  assert.equal(get(p,"expedition").date,done);
  const bench = p.party.find(m=>!ids.includes(m.id));
  if (bench) assert.equal(get(p,"expedition",bench.id).value,0);
  recordRibbonExpedition(p,[p.party[0]],{fullTime:true,encounters:1},done+1);
  assert.equal(p.trainerLegacy.ribbonProgress["qa-0"].expeditions,100);
  assert.equal(get(p,"expedition").date,done);
});

test("guest engine records a trainer victory through the normal battle entry point", async () => {
  const { client, store } = setup();
  const rules = JSON.parse(store.getItem(GUEST_KEY));
  rules.player.currentRegion = "kanto";
  rules.player.trainerBattles.trainers = {};
  rules.player.budget = {};
  store.setItem(GUEST_KEY, JSON.stringify(rules));
  const starter = await client.api("trainer/battle",{id:"bug-catcher-doug"});
  let result = starter;
  for(let i=0; i<35 && !result.battle.ended; i++)
    result = await client.api("move",{choice:battleChoice(result.battle)});
  assert.ok(result.battle.ended);
  assert.equal(result.player.ribbonProgress,1);
  assert.ok(result.player.trainerLegacy?.ribbonProgress);
  assert.ok(Object.values(result.player.trainerLegacy.ribbonProgress).some(row=>row.wins === 1));
});

test("signed-in trainer result is persisted once and ignores submitted ribbon values", { timeout: 40000 }, async t => {
  const f = await battleRoomFixture(fn=>t.after(fn), { seedPlayer(p, i) {
    if (i !== 0) return;
    const source = player();
    Object.assign(p, { party:source.party, teamIds:source.teamIds, badges:source.badges,
      trainer:source.trainer, trainerBattles:source.trainerBattles, currentRegion:"kanto",
      trainerLegacy:{ hall:[], events:[], champions:{}, ribbonProgress:{"qa-0":{ wins:99 }} } });
  } });
  assert.equal((await f.ok("health")).ribbonProgress,1);
  let result = await f.ok("trainer/battle",{id:"bug-catcher-doug",ribbonProgress:{ "qa-1":{wins:100} }},0);
  for (let i=0; i<35 && !result.battle.ended; i++)
    result = await f.ok("move",{choice:battleChoice(result.battle),trainerLegacy:{ribbonProgress:{"qa-1":{wins:100}}}},0);
  assert.equal(result.battle.winner,f.names[0]);
  const reloaded = await f.ok("me",undefined,0);
  assert.equal(reloaded.ribbonProgress,1);
  assert.equal(get(reloaded,"battle-master").earned,true);
  assert.equal(get(reloaded,"battle-master","qa-1").value,0);
  assert.equal(reloaded.trainerLegacy.ribbonProgress["qa-0"].wins,100);
  assert.equal((await f.ok("me",undefined,1)).trainerLegacy?.ribbonProgress?.["qa-0"],undefined);
});
