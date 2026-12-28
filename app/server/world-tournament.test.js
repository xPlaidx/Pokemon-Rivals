import test from "node:test";
import assert from "node:assert/strict";
import { cupOpen, cupBattleSetup, settleSoloTournament, startTournament, tournamentOpponents } from "../shared/world-tournament.js";
import { readPokemonLegacy, readTrainerLegacy } from "../shared/trainer-legacy.js";
import { battleRoomFixture } from "./test-support/battle-room-fixture.js";

const now = 1_790_000_000_000;
const testPlayer = () => ({
  name:"TournamentTester", trainerBattles:{rival:{done:["champion"]}},
  regionChampions:["johto","hoenn","sinnoh"],
  party:["Mewtwo","Arceus","Dialga"].map((species,i)=>({id:String(i),species,level:72})),
});
const finish = (p,run,winner=p.name) => {
  const match = run.wins;
  run.phase = "battle";
  const e = { tournament:{ id:run.id, match, lineup:p.party.map(mon=>({...mon,level:50})) }, battle:{ ended:true,winner }};
  settleSoloTournament(p,e,now);
  const state = structuredClone(p);
  settleSoloTournament(p,e,now);
  assert.deepEqual(p,state);
  return e.tournament.result;
};
test("all regional cups are required for World; exact team ribbons and Hall record; repeat-only shared-cap BP", () => {
  const p = testPlayer(), ids = ["0","1","2"];
  assert.equal(cupOpen(p,"world"),false);
  assert.throws(()=>startTournament(p,"world",{ids},now),/locked/);
  assert.throws(()=>startTournament(p,"kanto",{ids:["0","0","2"]},now),/three|exactly/);
  for (const cup of ["kanto","johto","hoenn","sinnoh","world"]) {
    const run = startTournament(p,cup,{ids},now);
    const opponents = tournamentOpponents(p,cup);
    const entries = opponents.map(()=>{
      const setup = cupBattleSetup(p,run,mon=>mon);
      assert.equal(setup.playerTeam.length,3);
      assert.equal(setup.opponentTeam.length,3);
      assert.ok([...setup.playerTeam,...setup.opponentTeam].every(mon=>mon.level === 50));
      return finish(p,run);
    });
    assert.deepEqual(entries.at(-1),{ won:true,clear:true,first:true,bp:0,cup });
  }
  assert.equal(p.trainerLegacy.tournamentTitles.world.title,"World Champion");
  assert.equal(readTrainerLegacy(p).hall.find(row=>row.title==="World Champion").team.length,3);
  assert.equal(readPokemonLegacy(p,"2").ribbons.filter(row=>row.id.startsWith("tournament")).length,4);
  assert.equal(p.party[2].level,72);
  for (let i=0;i<27;i++) {
    const run = startTournament(p,"kanto",{ids},now+i);
    const last = [0,1,2].map(()=>finish(p,run)).at(-1);
    assert.equal(last.bp,i < 24 ? 5 : 0);
  }
  assert.equal(p.tower.bp,120);
  assert.equal(p.tournament.clears.kanto.wins,28);
  const run = startTournament(p,"kanto",{ids},now+30);
  assert.deepEqual(finish(p,run,"CPU"),{ won:false,clear:false,first:false,bp:0,cup:"kanto" });
  assert.equal(p.tournament.run,null);
});

const requestChoice = b => b.request.forceSwitch?.[0] ? `switch ${b.request.side.pokemon.findIndex(mon=>!mon.active && !/fnt/.test(mon.condition))+1}`
  : `move ${1 + Math.max(0,b.request.active[0].moves.findIndex(m=>m.pp && !m.disabled))}`;

test("real authenticated solo battle reuses simulator and protects active state", {timeout:60000}, async t => {
  const { call, ok, names } = await battleRoomFixture(fn=>t.after(fn),{ seedPlayer(p,i){
    if (i !== 4) p.trainerBattles = { rival:{ done:["champion"] } };
  }});
  const ids = names.map(name=>[0,1,2].map(i=>`${name}-${i}`));
  assert.equal((await call("health",undefined,0)).data.worldTournament,1);
  assert.equal((await call("tournament/solo/start",{cup:"kanto",ids:ids[4]},4)).status,400);
  assert.equal((await call("tournament/solo/start",{cup:"world",ids:ids[0]},0)).status,400);
  await ok("tournament/solo/start",{cup:"kanto",ids:ids[0]},0);
  let { battle } = await ok("tournament/solo/next",{},0);
  assert.equal(battle.tournament.cup,"kanto");
  assert.equal(battle.tower.facility,"world-tournament");
  assert.equal(battle.self.level,50);
  assert.equal(battle.opponent.level,50);
  assert.ok(battle.request.side.pokemon.every(mon=>/L50(?:,|$)/.test(mon.details)));
  assert.deepEqual(await ok("battle",undefined,0),battle);
  assert.equal((await call("tournament/solo/next",{},0)).status,400);
  assert.equal((await call("items/use",{item:"potion"},0)).status,400);
  const start = await ok("move",{choice:requestChoice(battle)},0);
  assert.equal(start.battle.tournament.match,0);
  const left = await ok("flee",{},0);
  assert.equal(left.tournament.run,null);
  assert.equal(left.tower?.bp || 0,0);
});

test("real private friend bracket: outsider blocked, one CPU semifinal per friend, final records with no BP", {timeout:60000}, async t => {
  const { call, ok, names } = await battleRoomFixture(fn=>t.after(fn),{ seedPlayer(p){
    p.trainerBattles = { rival:{ done:["champion"] } };
    p.party = p.party.map((mon,i)=> ({ ...mon, species:["Mewtwo","Dialga","Palkia","Pidgey","Caterpie","Eevee","Oddish"][i], level:80,moveIds:[i === 0 ? "psychic" : "dragonpulse"],iv:{},nature:"Modest" }));
  }});
  const path = (action) => `tournament/friends/${action}`;
  const { id } = await ok(path("invite"),{friend:names[1]},0);
  assert.deepEqual(await ok("tournament/friends",undefined,2),[]);
  assert.equal((await call(path("join"),{id},2)).status,400);
  await ok(path("join"),{id},1);
  const team = p=>({id,ids:[0,1,2].map(i=>`${names[p]}-${i}`)});
  await ok(path("pick"),team(0),0);
  assert.equal((await call(path("next"),{id},0)).status,400);
  await ok(path("pick"),team(1),1);
  let {battle} = await ok(path("next"),{id},0);
  assert.equal(battle.tournament.friend,true);
  assert.equal((await call(path("pick"),team(1),1)).status,400,"rosters lock once the first semifinal starts");
  for (let n=0; n<2; n++) {
    if(n===1) ({battle} = await ok(path("next"),{id},n));
    for(let turn=0; turn<150 && !battle.ended; turn++) ({battle}=await ok("move",{choice:requestChoice(battle)},n));
    assert.equal(battle.ended,true);
    assert.equal(battle.tournament.result.won,true);
  }
  assert.equal((await ok(path("final"),{id},0)).bracket.finalId,undefined);
  const { bracket } = await ok(path("final"),{id},1);
  const room = bracket.finalId;
  assert.ok(room);
  assert.equal((await call(`spectate/${room}`,undefined,2)).status,404);
  assert.equal((await call(`rooms/${room}/item`,{item:"potion"},0)).status,400);
  assert.equal((await ok("rooms",undefined,0)).find(r=>r.id===room).battle.tournament.final,true);
  await ok(`rooms/${room}/leave`,{},1);
  for (let n=0;n<2;n++) {
    const p = await ok("me",undefined,n);
    assert.equal(p.tournament.friendResults[0].outcome,n===0?"win":"loss");
    assert.equal(p.tower?.bp || 0,0);
  }
});

test("four humans play two real semifinals and a final; a three-human bracket fills just its vacant seat", {timeout:60000}, async t => {
  const { call, ok, names } = await battleRoomFixture(fn=>t.after(fn),{ seedPlayer(p){ p.trainerBattles = { rival:{ done:["champion"] } }; } });
  const action = (name,body,which)=>ok(`tournament/friends/${name}`,body,which);
  const ids = p=>[0,1,2].map(i=>`${names[p]}-${i}`);
  const {id} = await action("invite",{friends:names.slice(1,4)},0);
  assert.deepEqual(await ok("tournament/friends",undefined,4),[]);
  for (let i=1;i<=3;i++) await action("join",{id},i);
  for (let i=0;i<=3;i++) await action("pick",{id,ids:ids(i)},i);
  assert.equal((await call("tournament/friends/next",{id},0)).status,400,"a human seat cannot be silently replaced by a CPU");
  for (const [a,b] of [[0,2],[1,3]]) {
    await action("final",{id},a);
    const { match } = (await action("final",{id},b)).bracket;
    assert.ok(match?.room);
    assert.equal(match.final,false);
    assert.equal((await ok("rooms",undefined,b)).find(r=>r.id===match.room).battle.tournament.final,false);
    await ok(`rooms/${match.room}/leave`,{},b);
  }
  await action("final",{id},0);
  const { match } = (await action("final",{id},1)).bracket;
  assert.ok(match?.room);
  assert.equal(match.final,true);
  await ok(`rooms/${match.room}/leave`,{},1);
  for (let i=0;i<=3;i++) {
    const p = await ok("me",undefined,i);
    assert.deepEqual(p.tournament.friendResults.map(r=>r.outcome),[i===0?"win":"loss"]);
    assert.equal(p.tower?.bp || 0,0);
  }
  const three = await action("invite",{friends:names.slice(1,3)},0);
  assert.equal(three.matches.flatMap(m=>m.seats).filter(s=>s.cpu).length,1);
  assert.equal(three.matches.length,2);
});
