import test from "node:test";
import assert from "node:assert/strict";
import { Battle } from "@pkmn/sim";
import { armBattleBreakdown, battleBreakdown } from "../shared/battle-breakdown.js";
import { createFfaBattle } from "../shared/ffa.js";
import { createQuadsBattle } from "../shared/quads.js";
const make = (species, moves, others = {}) => ({ species, level:50, moves, ...others });
const ready = (options = {}) => {
  const { observed = true, hpUnit, doubles = false } = options;
  const b = new Battle({ formatid:doubles ? "gen4doublescustomgame" : "gen4customgame", seed:[10,10,7,7] });
  if (observed) armBattleBreakdown(b, { hpUnit });
  b.setPlayer("p1", { name:"Host", team:[
    make("Starmie", ["surf","recover","psychic"], {item:"leftovers", rivalsId:"private-mine"}),
    make("Alakazam", ["psychic","shadowball"], {rivalsId:"private-bench"}),
    ...(doubles ? [make("Gengar",["protect","shadowball"])] : []),
  ] });
  b.setPlayer("p2", { name:"Guest", team:[
    make("Snorlax", ["bodyslam","rest","firepunch"], {item:"lumberry", rivalsId:"private-guest"}),
    make("Charmander", ["tailwhip","flamethrower"], {rivalsId:"private-bench-guest"}),
  ] });
  return b;
};
const turn = (b, a, c) => {
  assert.equal(b.choose("p1", a), true);
  assert.equal(b.choose("p2", c), true);
};
const finish = b => { b.win(b.p1); return battleBreakdown(b); };
test("real turns give exact solo totals, observed move details and no game changes", () => {
  const measured = ready();
  const stock = ready({ observed:false });
  for (const b of [measured, stock]) {
    turn(b,"move 1","move 1");
    turn(b,"move 2","move 1");
    finish(b);
  }
  const withoutStats = b => {
    const state = JSON.parse(JSON.stringify(b.toJSON(), (key, value) => key.startsWith("rivalsBreakdown") ? undefined : value));
    state.log = state.log.filter(line => !line.startsWith("|t:|"));
    return state;
  };
  assert.deepEqual(withoutStats(measured), withoutStats(stock));
  const { teams, hpUnit } = battleBreakdown(measured);
  assert.equal(hpUnit,"hp");
  assert.deepEqual(teams.map(t=>t.pokemon.map(p=>p.species)), [["Starmie"],["Snorlax"]]);
  assert.ok(teams[0].stats.damageDealt > 0);
  assert.equal(teams[0].stats.damageDealt,teams[1].stats.damageTaken);
  assert.ok(teams[0].stats.hpRestored > 0);
  assert.deepEqual(teams[0].pokemon[0].moves.map(m=>m.name),["Surf","Recover"]);
  assert.equal(teams[0].pokemon[0].moves[0].hits,1);
  assert.equal(teams[0].mvp, teams[0].pokemon[0].id);
});
test("resume round-trip preserves the same Pokémon identities and cumulative totals", () => {
  const b = ready({ hpUnit:"percent" });
  turn(b,"move 1","move 1");
  assert.equal(battleBreakdown(b),undefined);
  const restored = armBattleBreakdown(Battle.fromJSON(JSON.parse(JSON.stringify(b.toJSON()))), { restore:true });
  for (const value of [b,restored]) {
    turn(value,"switch 2","move 1");
    turn(value,"move 1","move 1");
    finish(value);
  }
  const report = battleBreakdown(restored);
  assert.deepEqual(report,battleBreakdown(b));
  assert.equal(report.hpUnit,"percent");
  assert.deepEqual(report.teams[0].pokemon.map(p=>p.species),["Starmie","Alakazam"]);
  const json = JSON.stringify(report);
  for (const secret of ["Charmander","Flamethrower","Fire Punch","leftovers","lumberry","private-guest","private-bench","maxhp","pp"])
    assert.ok(!json.includes(secret),secret);
});
test("one hit can credit a knockout once, an Ally hit does not inflate dealt damage", () => {
  const b = ready({ doubles:true });
  const attacker = b.p1.active[0], ally = b.p1.active[1], foe = b.p2.active[0];
  const max = foe.hp;
  b.addMove("move",attacker,"Surf",foe);
  const move = {name:"Surf",effectType:"Move",moveHitData:{[foe.getSlot()]:{crit:true,typeMod:1}}};
  ally.damage(10,attacker,move);
  foe.damage(10000,attacker,move);
  foe.faint(attacker,move);
  const { teams } = finish(b);
  const first = teams[0].pokemon[0];
  assert.equal(first.stats.damageDealt,max);
  assert.equal(teams[0].stats.damageTaken,10);
  assert.equal(first.stats.knockouts,1);
  assert.equal(first.stats.criticalHits,1);
  assert.equal(first.moves[0].superEffective,1);
});
test("three-way ghost excluded; Quads includes all four real lead Pokémon", () => {
  const names = ["A","B","C","D"];
  const trainers = names.map(name=>({name,team:[make("Pikachu",["quickattack","growl"])]}));
  for (const [battle, count] of [[createFfaBattle(trainers.slice(0,3)),3],[createQuadsBattle(trainers),4]]) {
    battle.addMove("move",battle.p1.active[0],"Quick Attack",battle.p2.active[0]);
    battle.p2.active[0].damage(10,battle.p1.active[0],{name:"Quick Attack",effectType:"Move"});
    const data = finish(battle);
    assert.deepEqual(data.teams.map(t=>t.trainer),names.slice(0,count));
  }
});
test("no fabricated report for an old save or forfeit before any action", () => {
  const b = ready({ observed:false });
  const restored = armBattleBreakdown(Battle.fromJSON(b.toJSON()), {restore:true});
  assert.equal(finish(restored),undefined);
  assert.equal(finish(ready()),undefined);
});

import { battleRoomFixture } from "./test-support/battle-room-fixture.js";
test("signed-in friends see the same sanitized breakdown only after completing each game", { timeout:60000 }, async t => {
  const {ok, names} = await battleRoomFixture(fn => t.after(fn), {seedPlayer: p => p.party.forEach(mon => { mon.moveIds = ["swift"]; })});
  const rooms = i => ok("rooms", undefined, i);
  const roster = i => Array.from({length:6}, (_, j) => `${names[i]}-${j}`);
  const { id:first } = await ok("battle-rooms", {format:"singles", teamPreview:true, bestOf:3},0,201);
  await ok(`battle-rooms/${first}/join`, {seat:1, teamPreview:true, rivalries:true},1);
  for (const i of [0,1]) await ok(`battle-rooms/${first}/preview`, {roster:roster(i)},i);
  const readyGame = async id => {
    for (const i of [0,1]) await ok(`battle-rooms/${id}/ready`, {team:roster(i).slice(0,3), revision:0, source:"collection"},i);
  };
  const play = async (id, loser) => {
    for (const i of [0,1]) await ok(`rooms/${id}/move`, {choice:"move 1"},i);
    for (const i of [0,1]) {
      const room = (await rooms(i)).find(r=>r.id === id);
      assert.ok(!room.battle.breakdown && !room.breakdowns);
    }
    await ok(`rooms/${id}/leave`, {}, loser);
  };
  await readyGame(first);
  await play(first,1);
  const result1 = (await rooms(0)).find(r=>r.id===first);
  const report = result1.battle.breakdown;
  assert.ok(report.teams.every(t => t.stats.damageDealt > 0 && t.pokemon.length === 1));
  assert.equal(report.turns,1);
  assert.deepEqual(report,(await rooms(1)).find(r=>r.id===first).battle.breakdown);
  assert.equal(result1.breakdowns[0].id,first);
  assert.ok(!JSON.stringify(report).includes(roster(1)[0]));
  assert.deepEqual(await rooms(4),[]);
  await ok(`rooms/${first}/rematch`, {accept:true},0);
  const next = (await ok(`rooms/${first}/rematch`, {accept:true},1)).rematch.nextRoomId;
  assert.ok(next);
  await readyGame(next);
  await play(next,1);
  const result2 = (await rooms(0)).find(r=>r.id===next);
  assert.equal(result2.series.complete,true);
  assert.deepEqual(result2.breakdowns.map(b=>b.game),[1,2]);
  assert.deepEqual(result2.breakdowns[0].breakdown,report);
  assert.deepEqual(result2.breakdowns,(await rooms(1)).find(r=>r.id===next).breakdowns);
});
