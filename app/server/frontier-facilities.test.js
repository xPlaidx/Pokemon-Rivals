import { addEgg, incubateEgg } from "../shared/eggs.js";
import test from "node:test";
import assert from "node:assert/strict";
import { Battle, Dex } from "@pkmn/sim";
import "../shared/move-split.js";
import data from "../shared/data/frontier-sets.json" with { type: "json" };
import { towerOf, BP_DAILY_CAP } from "../shared/battle-tower.js";
import { gameDay } from "../shared/reset-clock.js";
import { speciesData } from "../shared/game-data.js";
import { randomTraits } from "../shared/individuals.js";
import {
  factoryOf, hallOf, startFactoryRun, pickFactoryTeam, swapFactoryMon, beginFactoryBattle, factoryBattleSetup, startHallRun, beginHallBattle, hallBattleSetup,
  settleFrontierResult, leaveFrontier, facilityEntryProblem, frontierBattleSet, frontierMonView, frontierTrainer, hallOpponentLevel, hallRanks,
  FACTORY_BP, HALL_BP, HALL_TYPES, BRAIN_BP, CAPPED_MONEY_PER_BP, openFrontierBattle,
} from "../shared/frontier-facilities.js";

const dex = Dex.mod("gen4");
const mon = (id, species, extra = {}) => ({ id, species, level: 50, xp: 0, ...randomTraits(species, (n) => Math.floor(Math.random() * n)), ...extra });
const toSet = (c) => ({ rivalsId: c.id, name: c.species, species: c.species, level: c.level, ability: c.ability, moves: ["tackle"], nature: c.nature, ivs: c.ivs, evs: c.evs, happiness: 100, gender: c.gender });
const champion = (extra = {}) => ({
  name: "T", items: {}, tickets: 5, simulated: false, regionsOpen: [], badges: [], money: 0, trainerBattles: { rival: { done: ["champion"] } },
  party: [mon("a", "Pikachu"), mon("b", "Bulbasaur", { level: 80 }), mon("c", "Squirtle")], ...extra,
});
// A finished battle: the simulator with both teams, the opponent beaten or not.
const ended = (setup, facility, won) => {
  const b = new Battle({ formatid: "gen4customgame" });
  b.setPlayer("p1", { name: "T", team: setup.playerTeam });
  b.setPlayer("p2", { name: "O", team: setup.next.team });
  b.ended = true;
  for (const m of b.p2.pokemon) m.fainted = won;
  return { kind: "tower", facility, battle: b, settled: false };
};
const playFactory = (p, won, swap = null) => {
  const run = beginFactoryBattle(p, false, swap);
  const e = ended(factoryBattleSetup(run), "factory", won);
  settleFrontierResult(p, e);
  return e;
};

test("the Platinum set data is whole and every set is legal in the simulator", () => {
  assert.equal(data.factory.length, 950);
  assert.equal(data.hall.length, 477);
  assert.equal(data.source.repo, "pret/pokeplatinum");
  for (const facility of ["factory", "hall"]) {
    data[facility].forEach((row, i) => {
      if (!row) return;
      const [species, moves, item, nature, flags] = row;
      assert.ok(speciesData(species), `${facility} ${i + 1} ${species}`);
      assert.ok(moves.length >= 1 && moves.length <= 4 && moves.every((id) => dex.moves.get(id).exists), `${facility} ${i + 1}`);
      assert.ok(!item || dex.items.get(item).exists, `${facility} ${i + 1} ${item}`);
      assert.ok(dex.natures.get(nature).exists && flags >= 0 && flags < 64);
    });
  }
  assert.equal(data.hall.filter((r) => !r).length, 2, "only Wormadam's two cloaks are left out");
});

test("Factory sets build battle-ready Pokémon at the right level and EVs", () => {
  const set = frontierBattleSet("factory", { set: 1, iv: 12, gender: "M", ability: "Overgrow" }, 50, "r0");
  assert.equal(set.species, "Bulbasaur");
  assert.equal(set.level, 50);
  assert.deepEqual(set.ivs, { hp: 12, atk: 12, def: 12, spa: 12, spd: 12, spe: 12 });
  assert.equal(Object.values(set.evs).reduce((a, b) => a + b, 0), 504); // two stats at 252
  assert.equal(set.item, "Bright Powder");
  assert.equal(frontierTrainer(0).name, "Youngster Jim");
});

test("a Factory run: 6 rentals, choose 3, then opponents that never share your species or items", () => {
  const p = champion();
  assert.equal(facilityEntryProblem(p, "factory", null), null);
  const run = startFactoryRun(p, 4242);
  assert.equal(run.rentals.length, 6);
  assert.equal(new Set(run.rentals.map((m) => frontierMonView("factory", m).species)).size, 6);
  assert.throws(() => pickFactoryTeam(p, [0, 1]), /3 different/);
  assert.throws(() => pickFactoryTeam(p, [0, 0, 1]), /3 different/);
  assert.throws(() => beginFactoryBattle(p), /rentals first/);
  assert.match(facilityEntryProblem(p, "factory", null), /already have a streak/);
  assert.match(facilityEntryProblem(p, "hall", ["a"]), /already have a streak/);
  pickFactoryTeam(p, [5, 0, 3]);
  assert.deepEqual(run.team, [run.rentals[5], run.rentals[0], run.rentals[3]]);
  beginFactoryBattle(p);
  const mine = (m) => frontierMonView("factory", m);
  const taken = new Set([...run.rentals.map((m) => mine(m).species), ...run.rentals.map((m) => mine(m).item)]);
  for (const m of run.opp.mons) {
    assert.ok(!taken.has(mine(m).species), "not one of the 6 rentals");
    assert.ok(!taken.has(mine(m).item));
  }
  assert.equal(new Set(run.opp.mons.map((m) => mine(m).species)).size, 3);
  // The same run always makes the same opponent, so a restarted server rebuilds the battle it had.
  const again = structuredClone(run);
  const setup = factoryBattleSetup(run);
  assert.deepEqual(factoryBattleSetup(again).next.team, setup.next.team);
  const b = new Battle({ formatid: "gen4customgame" });
  b.setPlayer("p1", { name: "T", team: setup.playerTeam });
  b.setPlayer("p2", { name: setup.opponentName, team: setup.next.team });
  assert.equal(b.p1.pokemon.length, 3);
  assert.equal(b.p2.pokemon.length, 3);
  assert.ok(b.p1.pokemon.every((m) => m.level === 50));
});

test("the first free run each day, then a ticket; a loss ends the streak with no Battle Points", () => {
  const p = champion();
  const day1 = Date.UTC(2026, 10, 23, 10);
  startFactoryRun(p, 1, day1);
  assert.equal(p.tickets, 5);
  pickFactoryTeam(p, [0, 1, 2]);
  const lost = playFactory(p, false);
  assert.equal(lost.result.tower.lost, true);
  assert.equal(factoryOf(p).run, null);
  assert.equal(towerOf(p).bp, 0);
  startFactoryRun(p, 2, Date.UTC(2026, 10, 23, 12));
  assert.equal(p.tickets, 4);
  leaveFrontier(p, "factory");
  assert.equal(factoryOf(p).run, null);
  assert.match(facilityEntryProblem(champion({ tickets: 0, tower: { bp: 0, symbols: {}, run: null, factory: { run: null, free: { day: gameDay(Date.UTC(2026, 10, 23, 10)) } } } }), "factory", null, Date.UTC(2026, 10, 23, 12)), /ticket/);
  assert.match(facilityEntryProblem({ ...champion(), trainerBattles: {} }, "factory", null), /Kanto Champion/);
});

test("winning: after each battle you may swap one Pokémon with one the trainer used; 7 wins pay a round of Battle Points", () => {
  const p = champion();
  const run = startFactoryRun(p, 777);
  pickFactoryTeam(p, [0, 1, 2]);
  const e = playFactory(p, true);
  assert.equal(e.result.tower.won, true);
  assert.equal(run.wins, 1);
  assert.equal(run.phase, "swap");
  assert.equal(towerOf(p).bp, 0, "Battle Points come at the end of a round");
  const before = { team: structuredClone(run.team), prev: structuredClone(run.prev) };
  assert.throws(() => swapFactoryMon(p, 5, 0), /give/);
  const next = beginFactoryBattle(p, false, { give: 1, take: 2 });
  assert.deepEqual(next.team[1], before.prev[2]);
  assert.equal(next.trades, 1);
  assert.equal(factoryOf(p).trades, 1);
  // Nothing on the new team repeats a species or item the next opponent uses.
  const view = (m) => frontierMonView("factory", m);
  const used = new Set(run.team.flatMap((m) => [view(m).species, view(m).item]));
  for (const m of run.opp.mons) assert.ok(!used.has(view(m).species) && !used.has(view(m).item));
  settleFrontierResult(p, ended(factoryBattleSetup(run), "factory", true));
  for (let i = 2; i < 7; i++) playFactory(p, true);
  assert.equal(run.wins, 7);
  assert.equal(towerOf(p).bp, 6);
  assert.equal(factoryOf(p).best, 7);
});

test("the Factory Head Thorton is the 21st and 49th battle: a Print and 22 Battle Points", () => {
  const p = champion();
  const run = startFactoryRun(p, 31);
  pickFactoryTeam(p, [0, 1, 2]);
  run.wins = 20;
  run.phase = "ready";
  assert.equal(frontierTrainer(beginFactoryBattle(p).opp.trainer).name, "Factory Head Thorton");
  const e = ended(factoryBattleSetup(run), "factory", true);
  settleFrontierResult(p, e);
  assert.equal(e.result.tower.symbol, "silver");
  assert.equal(e.result.tower.bp, 22);
  assert.equal(factoryOf(p).symbols.silver, true);
  run.wins = 48;
  run.phase = "ready";
  const gold = playFactory(p, true);
  assert.equal(gold.result.tower.symbol, "gold");
  assert.equal(gold.result.tower.bp, 22);
  run.wins = 55;
  run.phase = "ready";
  assert.equal(playFactory(p, true).result.tower.bp, 10);
});

test("past the daily Battle Point limit a finished round pays Pokédollars instead", () => {
  const p = champion({ tower: { bp: 0, symbols: {}, run: null, daily: { day: gameDay(), bp: BP_DAILY_CAP - 2 } } });
  const run = startFactoryRun(p, 9);
  pickFactoryTeam(p, [0, 1, 2]);
  run.wins = 6;
  run.phase = "ready";
  const e = playFactory(p, true);
  assert.equal(e.result.tower.bp, 2);
  assert.equal(e.result.tower.money, (6 - 2) * CAPPED_MONEY_PER_BP);
  assert.equal(p.money, e.result.tower.money);
  assert.equal(towerOf(p).bp, 2);
});

test("the Hall Pokémon: one, at its own level, not scaled to 50", () => {
  const p = champion();
  assert.match(facilityEntryProblem(p, "hall", ["a", "b"]), /Choose 1/);
  assert.match(facilityEntryProblem(p, "hall", ["zzz"]), /collection/);
  p.party.push(mon("m", "Mewtwo"));
  assert.match(facilityEntryProblem(p, "hall", ["m"]), /may not enter/);
  const run = startHallRun(p, ["b"], 5);
  assert.deepEqual(run.team, [{ id: "b" }]);
  assert.equal(Object.keys(run.ranks).length, 17);
  assert.throws(() => beginHallBattle(p, "Fairy"), /type/);
  beginHallBattle(p, "Fire");
  const setup = hallBattleSetup(p, run, toSet);
  assert.equal(setup.playerTeam.length, 1);
  assert.equal(setup.playerTeam[0].level, 80);
  assert.equal(setup.next.team.length, 1);
  assert.ok(speciesData(setup.next.team[0].species).types.includes("Fire"));
  assert.ok(setup.next.team[0].level < 80, "the challenger starts below your level");
});

test("the Hall's challenger level climbs with each type's rank, and never passes your level", () => {
  const ranks = hallRanks();
  const at = (rank, battled = 0) => {
    const r = { ...ranks };
    HALL_TYPES.slice(0, battled).forEach((t) => (r[t] = 1));
    return hallOpponentLevel(50, rank, r, "Fire");
  };
  assert.equal(at(0), 29);
  assert.ok(at(5) > at(0) && at(10) > at(5));
  assert.ok(at(10, 17) <= 50);
  // The strongest challenger (every type at rank 10) is a little under a Lv. 100 Pokémon, as in Platinum.
  assert.equal(hallOpponentLevel(100, 10, Object.fromEntries(HALL_TYPES.map((t) => [t, 10])), "Fire"), 98);
  assert.ok(hallOpponentLevel(10, 3, ranks, "Fire") <= 10);
});

test("winning in the Hall raises that type's rank; a round is 10 battles; the Matron is the 50th", () => {
  const p = champion();
  const run = startHallRun(p, ["a"], 11);
  const fight = (type, won = true) => {
    beginHallBattle(p, type);
    const e = ended(hallBattleSetup(p, run, toSet), "hall", won);
    settleFrontierResult(p, e);
    return e;
  };
  const first = fight("Water");
  assert.equal(first.result.tower.rank, 1);
  assert.equal(run.ranks.Water, 1);
  assert.equal(run.wins, 1);
  assert.equal(run.phase, "ready");
  assert.equal(run.faced.length, 1);
  for (let i = 1; i < 9; i++) fight(HALL_TYPES[i]);
  assert.equal(towerOf(p).bp, 0);
  const tenth = fight("Normal");
  assert.equal(tenth.result.tower.roundDone, true);
  assert.equal(tenth.result.tower.bp, HALL_BP[1]);
  assert.equal(towerOf(p).bp, HALL_BP[1]);
  assert.deepEqual(run.faced, []);
  // Battle 50: Hall Matron Argenta at your level, whatever type you chose.
  run.wins = 49;
  beginHallBattle(p, "");
  assert.equal(run.cur.trainer.name, "Hall Matron Argenta");
  assert.equal(run.cur.level, 50);
  const win = ended(hallBattleSetup(p, run, toSet), "hall", true);
  settleFrontierResult(p, win);
  assert.equal(win.result.tower.symbol, "silver");
  assert.equal(win.result.tower.bp, 22);
  assert.equal(hallOf(p).symbols.silver, true);
  const lost = (() => { beginHallBattle(p, "Fire"); const e = ended(hallBattleSetup(p, run, toSet), "hall", false); settleFrontierResult(p, e); return e; })();
  assert.equal(lost.result.tower.lost, true);
  assert.equal(hallOf(p).run, null);
  assert.equal(hallOf(p).best, 50);
});

test("Hall round payouts round to whole BP with no carry and respect the shared daily cap", () => {
  const p = champion();
  const run = startHallRun(p, ["a"], 7);
  const roundWin = (battle) => {
    run.wins = battle - 1;
    beginHallBattle(p, "Fire");
    const e = ended(hallBattleSetup(p, run, toSet), "hall", true);
    settleFrontierResult(p, e);
    return e.result.tower;
  };
  assert.equal(roundWin(10).bp, 1);
  assert.equal(roundWin(20).bp, 1);
  assert.equal(roundWin(120).bp, 7);
  assert.equal(roundWin(180).bp, 13);
  towerOf(p).daily = { day: gameDay(), bp: BP_DAILY_CAP - 2 };
  assert.equal(roundWin(190).bp, 2);
  assert.equal(roundWin(200).bp, 0);
});

test("when every Hall type reaches the top rank they all drop back one", () => {
  const p = champion();
  const run = startHallRun(p, ["a"], 3);
  for (const t of HALL_TYPES) run.ranks[t] = 10;
  run.wins = 9;
  beginHallBattle(p, "Fire");
  settleFrontierResult(p, ended(hallBattleSetup(p, run, toSet), "hall", true));
  assert.ok(HALL_TYPES.every((t) => run.ranks[t] === 9));
});

test("Hall battle Points table matches Platinum and a mid-battle restart brings the same challenger back", () => {
  assert.deepEqual(HALL_BP, [0, 1, 1, 1, 2, 2, 2, 3, 3, 3, 4, 4, 6, 6, 8, 8, 10, 10, 12]);
  assert.deepEqual(FACTORY_BP, [0, 5, 5, 5, 5, 7, 7, 8, 9]);
  const p = champion();
  const run = startHallRun(p, ["a"], 8);
  beginHallBattle(p, "Grass");
  const first = hallBattleSetup(p, run, toSet).next.team;
  run.phase = "battle";
  beginHallBattle(p, "Grass", false);
  assert.deepEqual(hallBattleSetup(p, run, toSet).next.team, first);
  assert.throws(() => beginHallBattle(p, "Grass", true), /Finish your current battle/);
});

test("openFrontierBattle gives the engines a battle for either facility, and the Tower stays separate", () => {
  const p = champion();
  startFactoryRun(p, 2);
  pickFactoryTeam(p, [0, 1, 2]);
  const s = openFrontierBattle(p, "factory", { toSet });
  assert.equal(s.environment.location, "Battle Factory");
  assert.equal(s.next.battle, 1);
  assert.throws(() => openFrontierBattle(p, "tower", { toSet }), /not a Battle Frontier facility/);
  leaveFrontier(p, "factory");
  startHallRun(p, ["c"], 2);
  assert.equal(openFrontierBattle(p, "hall", { arg: { type: "Water" }, toSet }).environment.location, "Battle Hall");
});

import { createGuestClient, GUEST_KEY } from "../src/guest.js";
const playOut = (client, d) => {
  for (let turn = 0; turn < 400 && !d.battle.ended; turn++) {
    let r = null;
    for (const choice of ["move 1", "move 2", "move 3", "move 4", "switch 1", "switch 2", "switch 3"]) {
      try { r = client.api("move", { choice }); break; } catch {}
    }
    assert.ok(r, "some choice is always legal");
    d = r;
  }
  assert.ok(d.battle.ended, "the battle finishes");
  return d;
};
const localGame = () => {
  const m = new Map(), storage = { getItem: (k) => m.get(k) || null, setItem: (k, v) => m.set(k, v) };
  const client = createGuestClient(storage);
  client.start("Bulbasaur");
  const save = JSON.parse(m.get(GUEST_KEY));
  const base = save.player.party[0];
  save.player.trainerBattles = { rival: { done: ["champion"] } };
  save.player.tickets = 9;
  const egg = addEgg(save.player, { species: "Pidgey", tier: "common" });
  incubateEgg(save.player, egg.id);
  m.set(GUEST_KEY, JSON.stringify(save));
  return { client, base, egg };
};
test("the Local engine plays a Battle Factory battle: start, pick, fight, swap or leave", () => {
  const { client, egg } = localGame();
  let d = client.api("factory/start", {});
  assert.equal(d.battle, null);
  const run = d.player.tower.factory.run;
  assert.equal(run.phase, "pick");
  assert.equal(run.rentals.length, 6);
  assert.throws(() => client.api("factory/start", {}), /already have a streak/);
  assert.throws(() => client.api("factory/pick", { indexes: [0, 1] }), /3 different/);
  d = client.api("factory/pick", { indexes: [0, 2, 4] });
  assert.equal(d.battle.kind, "trainer");
  assert.equal(d.battle.tower.facility, "factory");
  assert.equal(d.battle.tower.battle, 1);
  assert.equal(d.battle.party.length, 3);
  assert.throws(() => client.api("items/use", { item: "potion", id: "rental0" }), /No items/);
  d = playOut(client, d);
  assert.equal(d.player.eggs.list.find((e) => e.id === egg.id).winsDone, 1);
  assert.ok(d.battle.tower.result);
  if (d.battle.tower.result.lost) assert.equal(d.player.tower.factory.run, null);
  else {
    assert.equal(d.player.tower.factory.run.phase, "swap");
    d = client.api("factory/next", { swap: { give: 0, take: 1 } });
    assert.equal(d.battle.tower.battle, 2);
    assert.equal(d.player.tower.factory.run.trades, 1);
  }
  const after = client.api("factory/leave", {});
  assert.equal(after.tower.factory.run, null);
  assert.ok(after.tower.factory.best >= 0);
});

test("the Local engine plays a Battle Hall battle: start, pick a type, fight, leave", () => {
  const { client, base, egg } = localGame();
  assert.throws(() => client.api("hall/start", { ids: [] }), /Choose 1/);
  let d = client.api("hall/start", { ids: [base.id] });
  assert.equal(d.battle, null);
  assert.equal(d.player.tower.hall.run.phase, "ready");
  assert.throws(() => client.api("hall/next", { type: "Fairy" }), /type/);
  d = client.api("hall/next", { type: "Fire" });
  assert.equal(d.battle.tower.facility, "hall");
  assert.equal(d.battle.party.length, 1);
  d = playOut(client, d);
  assert.equal(d.player.eggs.list.find((e) => e.id === egg.id).winsDone, 1);
  const result = d.battle.tower.result;
  assert.ok(result);
  if (!result.lost) assert.equal(result.rank, 1);
  const after = client.api("hall/leave", {});
  assert.equal(after.tower.hall.run, null);
});

test("an account plays the Factory and the Hall through the server", async (t) => {
  const { spawn } = await import("node:child_process");
  const { DatabaseSync } = await import("node:sqlite");
  const { mkdtemp, rm } = await import("node:fs/promises");
  const { tmpdir } = await import("node:os");
  const { join } = await import("node:path");
  const { once } = await import("node:events");
  const dir = await mkdtemp(join(tmpdir(), "rivals-frontier-"));
  const child = spawn(process.execPath, ["server/index.js"], {
    env: { ...process.env, NODE_ENV: "test", PORT: "0", RIVALS_HOST: "127.0.0.1", RIVALS_DATA_DIR: dir, RIVALS_TRUSTED_PROXY_IPS: "", RIVALS_TEST_REGISTRATION: "1" },
    stdio: ["ignore", "pipe", "pipe"],
  });
  t.after(async () => {
    if (child.exitCode === null) { child.kill(); await once(child, "exit"); }
    await rm(dir, { recursive: true, force: true });
  });
  const base = await new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(Error("Server startup timed out")), 15000);
    child.once("error", reject);
    child.stdout.on("data", (d) => { const m = String(d).match(/127\.0\.0\.1:(\d+)/); if (m) { clearTimeout(timer); resolve(`http://127.0.0.1:${m[1]}/api/`); } });
  });
  let token;
  const call = async (path, body) => {
    const r = await fetch(base + path, { method: body === undefined ? "GET" : "POST", headers: { "Content-Type": "application/json", ...(token ? { Authorization: `Bearer ${token}` } : {}) }, body: body === undefined ? undefined : JSON.stringify(body) });
    return { status: r.status, data: await r.json() };
  };
  token = (await call("auth", { name: "FrontierQA", email: "frontier@example.test", password: "testing-password-123", register: true })).data.token;
  assert.ok(token);
  const db = new DatabaseSync(join(dir, "game.sqlite"));
  t.after(() => db.close());
  const stored = JSON.parse(db.prepare("SELECT data FROM users WHERE name=?").get("FrontierQA").data);
  const traits = (sp) => randomTraits(sp, (n) => Math.floor(Math.random() * n));
  stored.party = ["Tyranitar", "Salamence", "Metagross"].map((species, i) => ({ id: `s${i}`, species, level: 100, xp: 0, ...traits(species) }));
  stored.teamIds = stored.party.map((c) => c.id);
  stored.starterPending = false;
  stored.rivalPending = false;
  stored.tickets = 9;
  stored.trainerBattles = { rival: { done: ["champion"] } };
  const egg = addEgg(stored, { species: "Pidgey", tier: "common" });
  incubateEgg(stored, egg.id);
  db.prepare("UPDATE users SET data=? WHERE name=?").run(JSON.stringify(stored), "FrontierQA");
  const play = async (d) => {
    for (let turn = 0; turn < 400 && !d.battle.ended; turn++) {
      let m = null;
      for (const choice of ["move 1", "move 2", "move 3", "move 4", "switch 1", "switch 2", "switch 3"]) {
        const x = await call("move", { choice });
        if (x.status === 200) { m = x; break; }
      }
      assert.ok(m, "some choice is always legal");
      d = m.data;
    }
    assert.ok(d.battle.ended);
    return d;
  };

  assert.equal((await call("factory/next", {})).status, 400);
  let r = await call("factory/start", {});
  assert.equal(r.status, 200);
  assert.equal(r.data.battle, null);
  assert.equal(r.data.player.tower.factory.run.rentals.length, 6);
  assert.equal((await call("factory/start", {})).status, 400);
  assert.equal((await call("hall/start", { ids: ["s0"] })).status, 400, "one streak at a time");
  assert.equal((await call("factory/pick", { indexes: [0, 1] })).status, 400);
  r = await call("factory/pick", { indexes: [1, 3, 5] });
  assert.equal(r.status, 200);
  assert.equal(r.data.battle.tower.facility, "factory");
  assert.equal(r.data.battle.tower.battle, 1);
  assert.equal((await call("items/use", { item: "potion", id: "rental0" })).status, 400);
  let d = await play(r.data);
  assert.ok(d.battle.tower.result);
  assert.equal(d.player.eggs.list.find((e) => e.id === egg.id).winsDone, 1);
  if (!d.battle.tower.result.lost) {
    assert.equal(d.player.tower.factory.run.phase, "swap");
    r = await call("factory/next", { swap: { give: 0, take: 2 } });
    assert.equal(r.status, 200);
    assert.equal(r.data.battle.tower.battle, 2);
  }
  const left = await call("factory/leave", {});
  assert.equal(left.status, 200);
  assert.equal(left.data.tower.factory.run, null);

  r = await call("hall/start", { ids: ["s0"] });
  assert.equal(r.status, 200);
  assert.equal(r.data.battle, null);
  assert.equal((await call("hall/next", { type: "Fairy" })).status, 400);
  r = await call("hall/next", { type: "Water" });
  assert.equal(r.status, 200);
  assert.equal(r.data.battle.tower.facility, "hall");
  assert.equal(r.data.battle.party.length, 1);
  d = await play(r.data);
  assert.ok(d.battle.tower.result);
  assert.equal(d.player.eggs.list.find((e) => e.id === egg.id).winsDone, 2);
  assert.equal((await call("me")).data.eggs.list.find((e) => e.id === egg.id).winsDone, 2);
  const leftHall = await call("hall/leave", {});
  assert.equal(leftHall.status, 200);
  assert.equal(leftHall.data.tower.hall.run, null);
  const row = JSON.parse(db.prepare("SELECT data FROM users WHERE name=?").get("FrontierQA").data);
  assert.equal(row.tower.hall.run, null);
  assert.equal(row.tower.factory.run, null);
});
