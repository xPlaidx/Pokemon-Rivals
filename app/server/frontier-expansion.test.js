import test from "node:test";
import assert from "node:assert/strict";
import { Battle } from "@pkmn/sim";
import { useBasePP } from "../shared/battle.js";
import { addEgg, incubateEgg } from "../shared/eggs.js";
import { frontierCareerWins } from "../shared/frontier-records.js";
import { bpLeftToday, BP_DAILY_CAP, grantBattlePoints, startTowerRun } from "../shared/battle-tower.js";
import { anyFrontierRun, openFrontierBattle, startFactoryRun, startHallRun, leaveFrontier, settleFrontierResult } from "../shared/frontier-facilities.js";
import { ARCADE_TILES, castleService, expansionEntryProblem, startExpansionRun, stopArcadeBoard } from "../shared/frontier-expansion.js";
import { setup, battleChoice } from "./test-support/hoenn-journey.js";
import { GUEST_KEY } from "../src/guest.js";

const now = Date.UTC(2026, 11, 17, 15);
const ids = ["a", "b", "c"];
const fixture = (extra = {}) => ({
  name: "ExpansionQA", party: ids.map((id, i) => ({ id, species: ["Pikachu", "Bulbasaur", "Squirtle"][i], level: 78, moves: ["tackle"] })),
  tickets: 2, money: 0, trainerBattles: { rival: { done: ["champion"] } }, ...extra,
});
const set = p => ({ rivalsId: p.id, name: p.species, species: p.species, level: p.level, moves: p.moves, item: p.heldItem });
function start(p, facility) {
  return startExpansionRun(p, facility, ids, 131, set, now);
}
function battle(p, facility, lead) {
  const st = openFrontierBattle(p, facility, { arg: { lead }, toSet: set });
  const b = new Battle({ formatid: "gen4customgame" });
  b.setPlayer("p1", { name: p.name, team: st.playerTeam });
  b.setPlayer("p2", { name: st.opponentName, team: st.next.team });
  useBasePP(b);
  st.init(b);
  return { kind: "tower", facility, battle: b, settled: false, setup: st };
}
function finish(p, e, won) {
  e.battle.ended = true;
  for (const m of (won ? e.battle.p2 : e.battle.p1).pokemon) m.fainted = true;
  assert.equal(settleFrontierResult(p, e, now), true);
  assert.equal(settleFrontierResult(p, e, now), false);
  return e.result.tower;
}

test("both facilities enforce distinct Pokémon, individual streaks, tickets and expedition availability", () => {
  const p = fixture({ idleExpedition: { away: ["a"] } });
  assert.match(expansionEntryProblem(p, "castle", ids, now), /idle expedition/);
  p.idleExpedition = { ids: ["a"] };
  assert.match(expansionEntryProblem(p, "arcade", ids, now), /idle expedition/);
  delete p.idleExpedition;
  p.party[1].heldItem = p.party[0].heldItem = "Sitrus Berry";
  assert.throws(() => start(p, "castle"), /same item/);
  assert.equal(p.tower?.castle?.free, undefined);
  delete p.party[1].heldItem;
  start(p, "castle");
  assert.equal(anyFrontierRun(p), "castle");
  assert.equal(p.tickets, 2);
  assert.throws(() => start(p, "arcade"), /Battle Castle/);
  assert.throws(() => startTowerRun(p, ids, 1, now), /Battle Castle/);
  const factory=startFactoryRun(p, 1, now);
  assert.ok(factory);
  assert.throws(()=>startFactoryRun(p,1,now),/already have a streak/);
  leaveFrontier(p,"factory",now);
  assert.throws(() => startHallRun(p, ["a"], 1, now), /Battle Castle/);
  p.idleExpedition = { away: ["a"] };
  assert.throws(()=>battle(p, "castle"), /Bring expedition Pokémon home|no longer available/);
  leaveFrontier(p, "castle", now);
  delete p.idleExpedition;
  start(p, "castle");
  assert.equal(p.tickets, 1);
  leaveFrontier(p, "castle", now);
  start(p, "arcade");
  assert.equal(p.tickets, 1, "Arcade and Castle each get their first run free");
  leaveFrontier(p, "arcade", now);
  const q=fixture();
  startFactoryRun(q, 1, now);
  const concurrent=start(q,"castle");
  assert.ok(concurrent&&q.tower.factory.run);
});

test("Castle freezes sets across restarts and preserves depleted PP, HP, sleep and fainted reserves by ID with a different lead", () => {
  const p = fixture();
  const run = start(p, "castle");
  const e = battle(p, "castle", "c");
  const byId = id => e.battle.p1.pokemon.find(m => m.set.rivalsId === id);
  assert.equal(e.battle.p1.active[0].set.rivalsId, "c");
  assert.equal(e.battle.p1.active[0].level, 50);
  byId("a").hp -= 23;
  byId("a").status = "tox";
  byId("c").hp -= 7;
  byId("c").status = "slp";
  byId("c").deductPP("tackle", 9);
  byId("b").hp = 0;
  byId("b").fainted = true;
  byId("b").status = "fnt";
  const out = finish(p, e, true);
  assert.equal(out.bp, 1);
  assert.equal(out.cp, 8);
  assert.equal(run.cp, 8);
  assert.equal(run.phase, "ready");
  assert.equal(run.team[2].state.pp.tackle, 26);
  p.party[2].moves = ["surf"];
  const reloaded = structuredClone(p);
  assert.throws(() => battle(reloaded, "castle", "b"), /healthy/);
  const next = battle(reloaded, "castle", "a");
  const newMon = id => next.battle.p1.pokemon.find(m => m.set.rivalsId === id);
  assert.equal(next.battle.p1.active[0].set.rivalsId, "a");
  assert.equal(next.battle.p1.active[0].hp, byId("a").hp);
  assert.equal(newMon("a").status, "tox");
  assert.equal(newMon("a").statusState.stage, 1);
  assert.equal(newMon("b").fainted, true);
  assert.equal(newMon("c").status, "slp");
  assert.equal(newMon("c").statusState.time, 2);
  assert.equal(newMon("c").moveSlots[0].id, "tackle");
  assert.equal(newMon("c").moveSlots[0].pp, 26);
  assert.equal(next.battle.p1.pokemonLeft, 2);
});

test("Castle services charge CP once and never change Bag or held items", () => {
  const p = fixture({ items: { sitrusberry: 3 } });
  const run = start(p, "castle");
  const e = battle(p, "castle");
  const foe = e.battle.p1.pokemon[1];
  foe.hp = 0; foe.fainted = true; foe.status = "fnt";
  foe.deductPP("tackle", 6);
  finish(p, e, true);
  run.cp = 25;
  const use = (action, id) => castleService(p, action, id, 2, run.id, set);
  assert.throws(() => castleService(p, "heal", "b", 1, run.id, set), /between battles/);
  use("scout", "a");
  assert.equal(run.scouted.length, 3);
  assert.throws(() => use("scout", "a"), /already scouted/);
  use("heal", "b");
  assert.throws(() => use("heal", "b"), /already healthy/);
  use("pp", "b");
  assert.throws(() => use("pp", "b"), /full PP/);
  use("borrow", "b");
  assert.throws(() => use("borrow", "c"), /Only one/);
  assert.equal(run.cp, 8);
  const next = battle(p, "castle", "b");
  assert.equal(next.battle.p1.active[0].hp, next.battle.p1.active[0].maxhp);
  assert.equal(next.battle.p1.active[0].moveSlots[0].pp, 35);
  assert.equal(next.battle.p1.active[0].item, "sitrusberry");
  finish(p, next, true);
  assert.equal(run.loan, null);
  assert.equal(run.scouted, null);
  const after = battle(p, "castle", "b");
  assert.equal(after.battle.p1.active[0].item, "");
  assert.equal(p.party[1].heldItem, undefined);
  assert.equal(p.items.sitrusberry, 3);
  assert.equal(finish(p, after, false).bp, 0);
  assert.equal(p.tower.castle.run, null);
});

for (const [i, tile] of ARCADE_TILES.entries()) {
  test(`Arcade tile ${i}: ${tile.label} is locked, survives restart and matches battle weather`, () => {
    const p = fixture();
    const run = start(p, "arcade");
    assert.throws(() => battle(p, "arcade", "a"), /Stop/);
    assert.throws(() => stopArcadeBoard(p, 100, 1, run.id), /tile/);
    stopArcadeBoard(p, i, 1, run.id);
    const reloaded = structuredClone(p);
    stopArcadeBoard(reloaded, (i + 1) % ARCADE_TILES.length, 1, run.id);
    assert.equal(reloaded.tower.arcade.run.tile, i);
    const e = battle(reloaded, "arcade", "c");
    assert.equal(e.battle.p1.active[0].set.rivalsId, "c");
    assert.equal(e.battle.field.weather, tile.weather);
    if (tile.weather) assert.equal(e.battle.field.weatherState.duration, 5);
    const resume = battle(reloaded, "arcade", "b");
    assert.equal(resume.battle.p1.active[0].set.rivalsId, "c");
    assert.equal(resume.battle.field.weather, tile.weather);
    const result = finish(reloaded, resume, true);
    assert.equal(result.bp, 1);
    assert.equal(result.condition, tile.label);
    assert.equal(reloaded.tower.arcade.run.phase, "board");
    assert.throws(() => stopArcadeBoard(reloaded, i, 1, run.id), /board has already changed/);
  });
}

test("round bonuses respect the shared BP cap; both facilities record actual prints and incubating progress", () => {
  const p = fixture();
  const egg = addEgg(p, { species: "Pidgey", tier: "common", now });
  incubateEgg(p, egg.id, now);
  const castle = start(p, "castle");
  castle.wins = 6;
  grantBattlePoints(p, BP_DAILY_CAP - 2, now);
  const win = finish(p, battle(p, "castle"), true);
  assert.equal(win.bp, 2);
  assert.equal(win.roundDone, true);
  assert.equal(bpLeftToday(p, now), 0);
  assert.equal(frontierCareerWins(p, "castle"), 7);
  assert.equal(egg.winsDone, 1);
  leaveFrontier(p, "castle", now);
  const arcade = start(p, "arcade");
  arcade.wins = 20;
  stopArcadeBoard(p, 0, 21, arcade.id);
  const e = battle(p, "arcade");
  assert.equal(e.setup.opponentName, "Arcade Star Dahlia");
  assert.equal(finish(p, e, true).symbol, "silver");
  assert.equal(p.tower.arcade.symbols.silver, true);
  assert.equal(bpLeftToday(p, now), 0);
  assert.equal(egg.winsDone, 2);
  stopArcadeBoard(p, 0, 22, arcade.id);
  assert.equal(finish(p, battle(p, "arcade"), false).lost, true);
  assert.equal(egg.winsDone, 3);
});

test("the Local engine runs Castle and Arcade from picker setup through a full battle", async () => {
  for (const facility of ["castle", "arcade"]) {
    const { store, client } = setup();
    const d = JSON.parse(store.getItem(GUEST_KEY));
    for (const mon of d.player.party) mon.heldItem = null;
    store.setItem(GUEST_KEY, JSON.stringify(d));
    const opening = await client.api(`${facility}/start`, { ids: ["qa-0", "qa-1", "qa-2"] });
    const run = opening.player.tower[facility].run;
    if (facility === "arcade") await client.api("arcade/stop", { tile: 1, battle: 1, runId: run.id });
    let state = await client.api(`${facility}/next`, { lead: "qa-0" });
    for (let i = 0; !state.battle.ended && i < 100; i++) state = await client.api("move", { choice: battleChoice(state.battle) });
    assert.ok(state.battle.ended);
    assert.equal(state.battle.tower.result.facility, facility);
    assert.equal(state.battle.tower.result.bp, 1);
  }
});
