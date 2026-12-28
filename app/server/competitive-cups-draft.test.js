import test from "node:test";
import assert from "node:assert/strict";
import { AI } from "../shared/trainer-ai.js";
import { battleRoomFixture } from "./test-support/battle-room-fixture.js";
import { GUEST_KEY } from "../src/guest.js";
import { setup } from "./test-support/hoenn-journey.js";
import { cupBattleSetup, settleSoloTournament, startTournament, tournamentBattleSetup, tournamentOpponents, worldMatchPreview, TOURNAMENT_COMPETITIVE_RULES as rules } from "../shared/world-tournament.js";

const p0 = () => ({
  name:"TournamentTester", trainerBattles:{rival:{done:["champion"]}}, regionChampions:["johto","hoenn","sinnoh"],
  party:["Mewtwo","Arceus","Dialga","Dragonite","Zapdos","Kyogre"].map((species,i)=>({id:String(i),species,level:72})),
  tournament:{clears:Object.fromEntries(["kanto","johto","hoenn","sinnoh"].map(c=>[c,{wins:1}])),run:null}
});

test("opt-in changes only new solo runs; old and friend battles keep the cartridge roster path",()=>{
  const p=p0(),ids=["0","1","2"];
  const run=startTournament(p,"kanto",{ids});
  const old = cupBattleSetup(p,run,m=>m);
  assert.equal(old.ai & AI.TOWER_MATCHUP, 0);
  assert.deepEqual(old.opponentTeam.map(m=>m.species),["Arcanine","Growlithe","Ponyta"]);
  p.tournament.run=null;
  const competitive=startTournament(p,"kanto",{ids,rules});
  const harder = cupBattleSetup(p,competitive,m=>m);
  assert.notDeepEqual(harder.opponentTeam.map(m=>m.species),old.opponentTeam.map(m=>m.species));
  competitive.wins=2;
  assert.ok(cupBattleSetup(p,competitive,m=>m).ai & AI.TOWER_MATCHUP);
  assert.deepEqual(tournamentBattleSetup(p,run,tournamentOpponents(p,"kanto")[0],m=>m).opponentTeam,old.opponentTeam);
});

test("World preview only has species; CPU lineup is independent, stable, and private; Hall of Fame records final three",()=>{
  const p=p0();
  const ids=p.party.map(m=>m.id);
  assert.throws(()=>startTournament(p,"world",{ids:ids.slice(0,3),rules},123,()=>0),/six/);
  const choices=[0,1,0,1];
  const run=startTournament(p,"world",{ids,rules},123,()=>choices.shift());
  let finalLineup;
  for (let i=0;i<4;i++) {
    const preview=worldMatchPreview(p);
    assert.equal(preview.match,i);
    assert.equal(preview.roster.length,6);
    assert.ok(preview.roster.every(m=>Object.keys(m).join()==="species"));
    assert.throws(()=>cupBattleSetup(p,run,m=>m,{runId:run.id,match:i,ids:["0","1","8"]}),/registered/);
    assert.throws(()=>cupBattleSetup(p,run,m=>m,{runId:run.id,match:i-1,ids:ids.slice(0,3)}),/current team preview/);
    const open=pick=>cupBattleSetup(p,run,m=>m,{runId:run.id,match:i,ids:pick});
    const match=open(ids.slice(0,3));
    const alt=open(ids.slice(3).reverse());
    assert.deepEqual(alt.opponentTeam,match.opponentTeam);
    assert.ok([...alt.playerTeam,...alt.opponentTeam].every(m=>m.level===50));
    assert.deepEqual(alt.lineup.map(m=>m.id),ids.slice(3).reverse());
    finalLineup=alt.lineup.map(m=>({...p.party.find(c=>c.id===m.id),level:50}));
    run.phase="battle";
    const e={tournament:{ id:run.id, match:i, lineup:finalLineup },battle:{ended:true,winner:p.name}};
    settleSoloTournament(p,e,456);
  }
  assert.equal(p.tournament.run,null);
  assert.equal(p.tournamentPrivate,undefined);
  assert.deepEqual(p.trainerLegacy.tournamentHall.team.map(m=>m.id),finalLineup.map(m=>m.id));
});

test("real authenticated and local Worlds use trusted roster validation and privacy projection", {timeout:60000},async t=>{
  const {call,ok,names}=await battleRoomFixture(fn=>t.after(fn),{seedPlayer(p){
    const seed=p0();
    p.trainerBattles=seed.trainerBattles;
    p.tournament=seed.tournament;
    p.party=p.party.map((m,i)=>({...m,species:["Mewtwo","Dialga","Palkia","Pidgey","Caterpie","Eevee","Oddish"][i],heldItem:null}));
  }});
  const {store,client}=setup(),local=JSON.parse(store.getItem(GUEST_KEY));
  local.player.tournament=p0().tournament;
  for(const m of local.player.party)m.heldItem=null;
  store.setItem(GUEST_KEY,JSON.stringify(local));
  for (const guest of [false,true]) {
    const doCall=(path,body)=>guest ? Promise.resolve(client.api(path,body)) : ok(path,body,0);
    const doBad=async(path,body)=>guest ? assert.throws(()=>client.api(path,body)) : assert.equal((await call(path,body,0)).status,400);
    const ids=guest ? local.player.party.map(m=>m.id) : Array.from({length:6},(_,i)=>`${names[0]}-${i}`);
    assert.equal((await doCall("me")).worldTournamentCompetitive,1);
    const {player}=await doCall("tournament/solo/start",{cup:"world",ids,rules});
    assert.equal(player.tournamentPrivate,undefined);
    assert.equal(player.tournamentMatchPreview.roster.length,6);
    assert.ok(player.tournamentMatchPreview.roster.every(m=>Object.keys(m).join()==="species"));
    const match={runId:player.tournament.run.id,match:0};
    await doBad("tournament/solo/next",{...match,ids:[ids[0],ids[0],ids[1]]});
    assert.deepEqual((await doCall("me")).tournamentMatchPreview,player.tournamentMatchPreview);
    const {battle,player:next}=await doCall("tournament/solo/next",{...match,ids:[ids[2],ids[1],ids[0]]});
    assert.equal(battle.request.side.pokemon.length,3);
    assert.match(battle.request.side.pokemon[0].details,guest ? /Tyranitar/ : /Palkia/);
    assert.equal(next.tournamentMatchPreview,null);
    await doBad("items/use",{item:"potion"});
  }
});
