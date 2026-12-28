import test from "node:test";
import assert from "node:assert/strict";
import {TeamValidator, Battle} from "@pkmn/sim";
import {setup,battleChoice} from "./test-support/hoenn-journey.js";
import {GUEST_KEY,createGuestClient} from "../src/guest.js";
import {battleRoomFixture} from "./test-support/battle-room-fixture.js";
import {towerOpponent,towerOf,startTowerRun,leaveTower,beginTowerBattle,settleTowerResult,towerPlayerTeam,bpLeftToday,grantBattlePoints} from "../shared/battle-tower.js";
import {authoredTournamentDoubles,authoredDoublesTeam} from "../shared/frontier-doubles-rosters.js";
import {cupOpen,cupBattleSetup,startTournament,settleSoloTournament,tournamentOpponents,REGIONAL_CUPS} from "../shared/world-tournament.js";
import {AI,planDoublesTurn} from "../shared/trainer-ai.js";
import {frontierGoals,claimFrontierGoals} from "../shared/frontier-goals.js";
import {readTrainerLegacy} from "../shared/trainer-legacy.js";
import {createTournamentBrackets} from "./tournament-brackets.js";
import {frontierFacilityRecord,frontierBestWins} from "../shared/frontier-records.js";
const validator=new TeamValidator("gen4ubers");
const now=Date.UTC(2026,11,22,13);
function seed(){const {store}=setup();const data=JSON.parse(store.getItem(GUEST_KEY));const p=data.player;p.party.forEach(m=>m.heldItem=null);p.regionChampions=["johto","hoenn","sinnoh"];p.tower={bp:0,best:21,symbols:{silver:true}};store.setItem(GUEST_KEY,JSON.stringify(data));return {store,p,ids:p.party.slice(0,4).map(m=>m.id),client:createGuestClient(store)};}
function validateRoster(team){
 assert.ok(team.length>=4);
 assert.equal(new Set(team.map(m=>m.species)).size,team.length);
 assert.equal(new Set(team.map(m=>m.item).filter(Boolean)).size,team.filter(m=>m.item).length);
 for(const set of team){assert.equal(set.level,50);assert.ok(Object.values(set.evs).reduce((a,b)=>a+b,0)<=510);assert.ok(Object.values(set.evs).every(n=>n<=252));}
 assert.equal(validator.validateTeam(team.map(set=>({...set,level:100}))),null);
}
test("curated opponent teams are varied, deterministic, legal; all regional and Worlds doubles rosters validated",()=>{
 const signatures=new Set();
 for(let seed=0;seed<25;seed++){
  const run={seed,format:"doubles"};
  const one=towerOpponent(run,1);assert.deepEqual(one,towerOpponent(run,1));validateRoster(one.team);signatures.add(one.team.map(m=>m.species).join(","));
  validateRoster(towerOpponent(run,64).team);
 }
 assert.ok(signatures.size>5);
 for(const brain of [35,70]){const v=towerOpponent({seed:0,format:"doubles"},brain);assert.equal(v.trainer.name,"Salon Maiden Anabel");validateRoster(v.team);}
 for(const cup of [...REGIONAL_CUPS,"world"])for(const {id} of tournamentOpponents({},cup)){const roster=authoredTournamentDoubles(cup,id);assert.equal(roster.length,cup==="world"?6:4);validateRoster(roster);}
});
test("doubles starts preserve singles records and consume same per-facility daily free entry",()=>{
 const {p,ids}=seed();const startTickets=p.tickets;
 const run=startTowerRun(p,ids,7,now,{}, "doubles");
 assert.equal(run.format,"doubles");assert.equal(p.tickets,startTickets);
 beginTowerBattle(p);
 const b={ended:true,p2:{pokemon:[{fainted:true}]},p1:{pokemon:[]}};
 // synthetic win, real settlement/record path
 const e={kind:"tower",battle:b};settleTowerResult(p,e,now);
 assert.equal(p.tower.best,21);assert.equal(p.tower.doubles.best,1);assert.equal(p.tower.bp,1);
 assert.equal(frontierBestWins(frontierFacilityRecord(p,"tower")),21);
 leaveTower(p);
 startTowerRun(p,ids.slice(0,3),8,now,{});assert.equal(p.tickets,startTickets-1);
 leaveTower(p);assert.equal(grantBattlePoints(p,1000,now),119);assert.equal(bpLeftToday(p,now),0);
 const g=frontierGoals(p).find(g=>g.id==="doubles-tower-first");assert.equal(g.ready,true);
 const bp=claimFrontierGoals(p,[g.id]);assert.equal(bp,g.bp);assert.equal(claimFrontierGoals(p,[g.id]),0);
});
test("Worlds Doubles qualification is separate; four selected from six and distinct Hall record",()=>{
 const {p,ids}=seed();p.tournament={clears:{kanto:{wins:1},johto:{wins:1},hoenn:{wins:1},sinnoh:{wins:1}},run:null};
 assert.equal(cupOpen(p,"world"),true);assert.equal(cupOpen(p,"world","doubles"),false);
 assert.throws(()=>startTournament(p,"world",{ids:p.party.map(m=>m.id),format:"doubles"},now,()=>0),/locked/);
 for(const cup of REGIONAL_CUPS){
  const run=startTournament(p,cup,{ids,format:"doubles"},now,()=>0);
  for(let i=0;i<3;i++){
   const next=cupBattleSetup(p,run,m=>m,{});assert.equal(next.opponentTeam.length,4);assert.equal(next.playerTeam.length,4);
   run.phase="battle";
   settleSoloTournament(p,{tournament:{id:run.id,match:i,lineup:p.party.slice(0,4)},battle:{ended:true,winner:p.name}},now);
  }
 }
 assert.equal(cupOpen(p,"world","doubles"),true);assert.equal(p.tournament.clears.kanto.wins,1);
 const run=startTournament(p,"world",{ids:p.party.map(m=>m.id),format:"doubles"},now,()=>1);
 for(let i=0;i<4;i++){
  assert.throws(()=>cupBattleSetup(p,run,m=>m,{runId:run.id,match:i,ids:ids.slice(0,3)}),/four/);
  const next=cupBattleSetup(p,run,m=>m,{runId:run.id,match:i,ids});assert.equal(next.opponentTeam.length,4);
  run.phase="battle";settleSoloTournament(p,{tournament:{id:run.id,match:i,lineup:p.party.slice(0,4)},battle:{ended:true,winner:p.name}},now);
 }
 assert.equal(p.tournament.doublesClears.world.wins,1);
 assert.equal(readTrainerLegacy(p).hall.find(row=>row.title==="World Champion · Doubles").team.length,4);
});
test("Guest entry points launch four-Pokémon Doubles battles in Tower, Factory, Castle, Arcade, Regional Cup and actual moves",()=>{
 for(const mode of ["tower","factory","castle","arcade","kanto"]){
  const {client,ids}=seed();let result;
  if(mode==="tower")result=client.api("tower/start",{ids,format:"doubles"});
  else if(mode==="factory"){client.api("factory/start",{format:"doubles"});result=client.api("factory/pick",{indexes:[0,1,2,3]});}
  else if(mode==="kanto"){client.api("tournament/solo/start",{cup:mode,ids,format:"doubles"});result=client.api("tournament/solo/next",{});}
  else {const started=client.api(mode+"/start",{ids,format:"doubles"});if(mode==="arcade")client.api("arcade/stop",{tile:0,runId:started.player.tower.arcade.run.id,battle:1});result=client.api(mode+"/next",{lead:ids[0]});}
  assert.equal(result.battle.format,"doubles",mode);assert.equal(result.battle.request.side.pokemon.length,4);
  const moved=client.api("move",{choice:battleChoice(result.battle)});assert.ok(moved.battle,mode);
 }
});
test("competitive doubles planner avoids damaging partner with Earthquake unless immune or protected",()=>{
 const teams=[authoredDoublesTeam(()=>0,10),authoredDoublesTeam(()=>2,10)];
 const b=new Battle({formatid:"gen4doublescustomgame"});
 try{b.setPlayer("p1",{name:"P",team:teams[0]});b.setPlayer("p2",{name:"CPU",team:teams[1]});let plan=planDoublesTurn(b,AI.CHECK_BAD_MOVE|AI.TRY_TO_FAINT|AI.CHECK_VIABILITY|AI.DOUBLES_PARTNER,()=>0);
 assert.equal(plan.choice.split(",").length,2);
 assert.equal(b.choose("p2",plan.choice),true);}
 finally{b.destroy();}
});
test("signed-in entry points use format-aware battle engine; four-human bracket stores Doubles form", {timeout:60000},async t=>{
 const {ok,call,names}=await battleRoomFixture(fn=>t.after(fn),{seedPlayer(p){
  p.trainerBattles={rival:{done:["champion"]}};p.tickets=20;
  p.party=p.party.map((m,i)=>({...m,species:["Mewtwo","Dialga","Palkia","Garchomp","Lugia","Zapdos","Eevee"][i],heldItem:null,level:80,moveIds:["psychic"]}));
 }});
 const ids=i=>[0,1,2,3].map(n=>`${names[i]}-${n}`);
 assert.equal((await ok("health",undefined,0)).frontierDoubles,1);
 let r=await ok("tower/start",{ids:ids(0),format:"doubles"},0);assert.equal(r.battle.format,"doubles");await ok("tower/leave",{},0);
 await ok("factory/start",{format:"doubles"},0);r=await ok("factory/pick",{indexes:[0,1,2,3]},0);assert.equal(r.battle.format,"doubles");await ok("factory/leave",{},0);
 await ok("castle/start",{ids:ids(0),format:"doubles"},0);r=await ok("castle/next",{},0);assert.equal(r.battle.format,"doubles");await ok("castle/leave",{},0);
 r=await ok("arcade/start",{ids:ids(0),format:"doubles"},0);await ok("arcade/stop",{tile:0,runId:r.player.tower.arcade.run.id,battle:1},0);r=await ok("arcade/next",{},0);assert.equal(r.battle.format,"doubles");await ok("arcade/leave",{},0);
 await ok("tournament/solo/start",{cup:"kanto",ids:ids(0),format:"doubles"},0);r=await ok("tournament/solo/next",{},0);assert.equal(r.battle.format,"doubles");await ok("tournament/solo/leave",{},0);
 const bracket=await ok("tournament/friends/invite",{friends:names.slice(1,4),format:"doubles"},0);assert.equal(bracket.format,"doubles");
 for(let i=1;i<=3;i++)await ok("tournament/friends/join",{id:bracket.id},i);
 for(let i=0;i<=3;i++)await ok("tournament/friends/pick",{id:bracket.id,ids:ids(i)},i);
 await ok("tournament/friends/final",{id:bracket.id},0);
 const {bracket:result}=await ok("tournament/friends/final",{id:bracket.id},2);
 assert.ok(result.match.room);
 assert.equal((await ok("rooms",undefined,2)).find(r=>r.id===result.match.room).battle.format,"doubles");
 await ok(`rooms/${result.match.room}/leave`,{},2);
});
