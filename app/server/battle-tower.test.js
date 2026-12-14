import { gameDay } from "../shared/reset-clock.js";
import test from "node:test";
import assert from "node:assert/strict";
import { Battle, Dex } from "@pkmn/sim";
import "../shared/move-split.js";
import {
  towerOpen, towerEntryProblem, startTowerRun, towerOpponent, towerNext, towerPlayerTeam, applyTowerState, beginTowerBattle,
  settleTowerResult, leaveTower, buyTowerItem, towerOf, TOWER_SHOP, BATTLES_PER_ROUND, bpLeftToday,
} from "../shared/battle-tower.js";
import { speciesData } from "../shared/game-data.js";
import { randomTraits } from "../shared/individuals.js";

const dex = Dex.mod("gen4");
const mon = (id, species, extra = {}) => ({ id, species, level: 30, xp: 0, ...randomTraits(species, (n) => Math.floor(Math.random() * n)), ...extra });
const toSet = (c) => ({ rivalsId: c.id, name: c.species, species: c.species, level: c.level, ability: c.ability, moves: ["tackle"], nature: c.nature, ivs: c.ivs, evs: c.evs, happiness: 100, gender: c.gender });
const champion = (extra = {}) => ({
  name: "T", items: {}, tickets: 5, simulated: false, regionsOpen: [], badges: [], money: 0,
  trainerBattles: { rival: { done: ["champion"] } },
  party: [mon("a", "Pikachu"), mon("b", "Bulbasaur"), mon("c", "Squirtle"), mon("d", "Pikachu")], ...extra,
});
const entry = (p, won, run = towerOf(p).run) => {
  const b = new Battle({ formatid: "gen4customgame" });
  b.setPlayer("p1", { name: "T", team: towerPlayerTeam(p, run, toSet) });
  const opp = towerOpponent(run, run.wins + 1);
  b.setPlayer("p2", { name: "O", team: opp.team });
  applyTowerState(b, run);
  b.ended = true;
  for (const m of b.p2.pokemon) m.fainted = won;
  return { kind: "tower", battle: b, settled: false };
};

test("while the Tower is locked only the simulator can use it", () => {
  process.env.RIVALS_TOWER_LIVE = "0";
  try {
    assert.equal(towerOpen(champion()), false);
    assert.match(towerEntryProblem(champion(), ["a", "b", "c"]), /not open yet/);
    assert.throws(() => startTowerRun(champion(), ["a", "b", "c"], 1), /not open yet/);
    assert.throws(() => buyTowerItem(champion({ tower: { bp: 500, symbols: {}, run: null } }), "naturemint"), /not open yet/);
    const sim = champion({ simulated: true });
    assert.equal(towerOpen(sim), true);
    assert.equal(towerEntryProblem(sim, ["a", "b", "c"]), null);
  } finally {
    process.env.RIVALS_TOWER_LIVE = "1";
  }
});

test("a streak saved by an older version loses its leftover HP and fainted state and starts the next battle healthy", () => {
  const p = champion();
  startTowerRun(p, ["a", "b", "c"], 1);
  const run = towerOf(p).run;
  run.team[0].state = { hp: 0, maxhp: 100, status: null };
  run.team[1].state = { hp: 12, maxhp: 100, status: "par" };
  assert.equal(towerOf(p).run.team.some((m) => m.state), false);
  const b = entry(p, true).battle;
  applyTowerState(b, towerOf(p).run);
  assert.equal(b.p1.pokemon.every((m) => !m.fainted && m.hp === m.maxhp && !m.status), true);
});
test("the Tower opens for a Kanto Champion", () => {
  assert.equal(towerOpen({ trainerBattles: { rival: { done: [] } } }), false);
  assert.equal(towerOpen(champion()), true);
  assert.match(towerEntryProblem({ trainerBattles: {}, party: [] }, []), /Kanto Champion/);
});

test("a team is three different species and different held items", () => {
  const p = champion();
  assert.match(towerEntryProblem(p, ["a", "b"]), /3/);
  assert.match(towerEntryProblem(p, ["a", "d", "b"]), /species/);
  p.party[1].heldItem = p.party[2].heldItem = "leftovers";
  assert.match(towerEntryProblem(p, ["a", "b", "c"]), /item/);
  assert.equal(towerEntryProblem(champion(), ["a", "b", "c"]), null);
});

test("the first run each day is free, the next costs tickets, and a streak blocks a second", () => {
  const p = champion();
  startTowerRun(p, ["a", "b", "c"], 1, Date.UTC(2026, 10, 23, 10));
  assert.equal(p.tickets, 5);
  assert.match(towerEntryProblem(p, ["a", "b", "c"], Date.UTC(2026, 10, 23, 11)), /already/);
  leaveTower(p);
  startTowerRun(p, ["a", "b", "c"], 2, Date.UTC(2026, 10, 23, 12));
  assert.equal(p.tickets, 4);
  leaveTower(p);
  const poor = champion({ tickets: 0, tower: { bp: 0, free: { day: "2026-11-23" }, run: null } });
  assert.match(towerEntryProblem(poor, ["a", "b", "c"], Date.UTC(2026, 10, 23, 12)), /ticket/);
});

test("opponents are made from the seed: the same every time, three species, legal moves, stronger later", () => {
  const run = { seed: 12345, wins: 0 };
  const a = towerOpponent(run, 1), b = towerOpponent(run, 1);
  assert.deepEqual(a, b);
  assert.equal(new Set(a.team.map((m) => m.species)).size, 3);
  for (const battle of [1, 8, 15, 22, 29, 36, 50, 63]) {
    for (const m of towerOpponent(run, battle).team) {
      assert.ok(m.moves.length >= 1 && m.moves.length <= 4, m.species);
      assert.ok(m.moves.every((id) => dex.moves.get(id).exists), `${m.species} ${m.moves}`);
      assert.ok(Object.values(dex.species.get(m.species).abilities).includes(m.ability), m.species);
    }
  }
  const early = towerOpponent(run, 1).team[0].ivs.hp, late = towerOpponent(run, 64).team[0].ivs.hp;
  assert.ok(late > early);
  // The Frontier Brain is the 35th and 70th opponent.
  assert.equal(towerOpponent(run, 35).trainer.name, "Salon Maiden Anabel");
  assert.equal(towerOpponent(run, 70).trainer.id, "tower-brain-gold");
});

test("a Tower battle runs in the simulator with a real opponent team", () => {
  const p = champion();
  p.party[0].level = 80; // scaled down to Lv. 50
  const run = startTowerRun(p, ["a", "b", "c"], 99);
  const b = new Battle({ formatid: "gen4customgame" });
  b.setPlayer("p1", { name: "T", team: towerPlayerTeam(p, run, toSet) });
  b.setPlayer("p2", { name: "O", team: towerNext(run).team });
  assert.equal(b.p1.pokemon[0].level, 50);
  assert.equal(b.p2.pokemon.length, 3);
});

test("a win pays 1 BP and fully restores the team before the next battle; the 7th win finishes a round", () => {
  const p = champion();
  const run = startTowerRun(p, ["a", "b", "c"], 7);
  beginTowerBattle(p);
  const e = entry(p, true);
  e.battle.p1.pokemon[0].hp = 10;
  e.battle.p1.pokemon[1].fainted = true;
  assert.equal(settleTowerResult(p, e), true);
  assert.equal(settleTowerResult(p, e), false);
  assert.equal(run.wins, 1);
  assert.equal(towerOf(p).bp, 1);
  assert.ok(run.team.every((m) => !m.state), "nothing is carried over");
  // The next battle starts with everyone at full strength.
  const next = entry(p, true);
  assert.ok(next.battle.p1.pokemon.every((m) => m.hp === m.maxhp && !m.fainted));
  for (let i = 1; i < BATTLES_PER_ROUND; i++) {
    run.phase = "battle";
    const result = entry(p, true);
    settleTowerResult(p, result);
    assert.equal(result.result.tower.bp, i === BATTLES_PER_ROUND - 1 ? 6 : 1);
  }
  assert.equal(run.wins, 7);
  assert.equal(towerOf(p).bp, 12);
  assert.equal(towerOf(p).best, 7);
});

test("a loss ends the streak and keeps the best", () => {
  const p = champion();
  const run = startTowerRun(p, ["a", "b", "c"], 7);
  settleTowerResult(p, entry(p, true));
  run.phase = "battle";
  const e = entry(p, false);
  settleTowerResult(p, e);
  assert.equal(towerOf(p).run, null);
  assert.equal(towerOf(p).best, 1);
  assert.equal(e.result.tower.lost, true);
});

test("beating the Frontier Brain gives a symbol and Battle Points, capped each day", () => {
  const p = champion({ tower: { bp: 0, best: 0, symbols: {}, run: null } });
  const run = startTowerRun(p, ["a", "b", "c"], 5);
  run.wins = 34;
  const e = entry(p, true);
  settleTowerResult(p, e);
  assert.equal(towerOf(p).symbols.silver, true);
  assert.equal(e.result.tower.symbol, "silver");
  assert.ok(towerOf(p).bp >= 11);
  towerOf(p).daily = { day: gameDay(), bp: 119 };
  assert.equal(bpLeftToday(p), 1);
});

test("the BP shop sells training items without weekly limits", () => {
  const p = champion({ tower: { bp: 500, symbols: {}, run: null } });
  buyTowerItem(p, "abilitypill");
  assert.equal(p.items.abilitypill, 1);
  assert.equal(towerOf(p).bp, 500 - TOWER_SHOP.abilitypill.bp);
  p.tower.bp = 500;
  buyTowerItem(p, "naturemint");
  assert.equal(p.items.naturemint, 1);
  assert.equal(towerOf(p).bp, 500 - TOWER_SHOP.naturemint.bp);
  buyTowerItem(p, "naturemint");
  buyTowerItem(p, "naturemint");
  assert.equal(p.items.naturemint, 3);
  buyTowerItem(p, "goldbottlecap");
  buyTowerItem(p, "goldbottlecap");
  assert.equal(p.items.goldbottlecap, 2);
  assert.throws(() => buyTowerItem(champion({ tower: { bp: 1, symbols: {}, run: null } }), "bottlecap"), /Battle Points/);
  assert.throws(() => buyTowerItem(p, "rarecandy"), /not for sale/);
  assert.throws(() => buyTowerItem({ ...champion(), trainerBattles: {} }, "naturemint"), /not open yet/);
});

import { createGuestClient, GUEST_KEY } from "../src/guest.js";
test("the Local engine runs a whole Tower battle: start, play to the end, then leave", () => {
  const m = new Map(), storage = { getItem: (k) => m.get(k) || null, setItem: (k, v) => m.set(k, v) };
  const client = createGuestClient(storage);
  client.start("Bulbasaur");
  const save = JSON.parse(m.get(GUEST_KEY));
  const base = save.player.party[0];
  const extra = ["Pikachu", "Squirtle"].map((species, i) => ({ ...base, id: `x${i}`, species, nickname: undefined, moveIds: undefined, ability: undefined, abilitySlot: 0, heldItem: undefined }));
  save.player.party.push(...extra);
  save.player.trainerBattles = { rival: { done: ["champion"] } };
  m.set(GUEST_KEY, JSON.stringify(save));
  const ids = [base.id, "x0", "x1"];
  assert.throws(() => client.api("tower/start", { ids: [base.id] }), /3 different/);
  let d = client.api("tower/start", { ids });
  assert.equal(d.battle.kind, "trainer");
  assert.equal(d.battle.tower.battle, 1);
  assert.ok(d.battle.trainer.name);
  assert.throws(() => client.api("items/use", { item: "potion", id: base.id }), /No items/);
  for (let turn = 0; turn < 300 && !d.battle.ended; turn++) {
    let r = null;
    for (const choice of ["move 1", "move 2", "move 3", "move 4", "switch 1", "switch 2", "switch 3"]) {
      try { r = client.api("move", { choice }); break; } catch {}
    }
    assert.ok(r, "some choice is always legal");
    d = r;
  }
  assert.ok(d.battle.ended, "the battle finishes");
  assert.ok(d.battle.tower.result, "the result is reported");
  const t = d.player.tower;
  if (d.battle.tower.result.lost) assert.equal(t.run, null);
  else {
    assert.equal(t.run.wins, 1);
    assert.ok(t.bp >= 1);
    d = client.api("tower/next", {});
    assert.equal(d.battle.tower.battle, 2);
  }
  const after = client.api("tower/leave", {});
  assert.equal(after.tower.run, null);
  assert.ok(after.tower.best >= 0);
});

test("an account plays the Tower through the server: start, battle, next or leave, and spend Battle Points", async (t) => {
  const { spawn } = await import("node:child_process");
  const { DatabaseSync } = await import("node:sqlite");
  const { mkdtemp, rm } = await import("node:fs/promises");
  const { tmpdir } = await import("node:os");
  const { join } = await import("node:path");
  const { once } = await import("node:events");
  const dir = await mkdtemp(join(tmpdir(), "rivals-tower-"));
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
  token = (await call("auth", { name: "TowerQA", email: "tower@example.test", password: "testing-password-123", register: true })).data.token;
  assert.ok(token);
  const db = new DatabaseSync(join(dir, "game.sqlite"));
  t.after(() => db.close());
  const stored = JSON.parse(db.prepare("SELECT data FROM users WHERE name=?").get("TowerQA").data);
  const traits = (sp) => randomTraits(sp, (n) => Math.floor(Math.random() * n));
  stored.party = ["Tyranitar", "Salamence", "Metagross"].map((species, i) => ({ id: `s${i}`, species, level: 100, xp: 0, ...traits(species) }));
  stored.teamIds = stored.party.map((c) => c.id);
  stored.starterPending = false;
  stored.rivalPending = false;
  stored.tickets = 9;
  stored.trainerBattles = { rival: { done: ["champion"] } };
  db.prepare("UPDATE users SET data=? WHERE name=?").run(JSON.stringify(stored), "TowerQA");

  assert.equal((await call("tower/start", { ids: ["s0"] })).status, 400);
  let r = await call("tower/start", { ids: ["s0", "s1", "s2"] });
  assert.equal(r.status, 200);
  assert.equal(r.data.battle.tower.battle, 1);
  assert.equal(r.data.player.tower.highestFloor, 1);
  assert.equal(JSON.parse(db.prepare("SELECT data FROM users WHERE name=?").get("TowerQA").data).tower.highestFloor, 1);
  assert.equal((await call("items/use", { item: "potion", id: "s0" })).status, 400);
  assert.equal((await call("tower/start", { ids: ["s0", "s1", "s2"] })).status, 409);
  let d = r.data;
  for (let turn = 0; turn < 300 && !d.battle.ended; turn++) {
    let m = null;
    for (const choice of ["move 1", "move 2", "move 3", "move 4", "switch 1", "switch 2", "switch 3"]) {
      const x = await call("move", { choice });
      if (x.status === 200) { m = x; break; }
    }
    assert.ok(m, "some choice is always legal");
    d = m.data;
  }
  assert.ok(d.battle.ended);
  assert.ok(d.battle.tower.result);
  if (!d.battle.tower.result.lost) {
    assert.equal(d.player.tower.run.wins, 1);
    r = await call("tower/next", {});
    assert.equal(r.status, 200);
    assert.equal(r.data.battle.tower.battle, 2);
    assert.equal(r.data.player.tower.highestFloor, 2);
  }
  const left = await call("tower/leave", {});
  assert.equal(left.status, 200);
  assert.equal(left.data.tower.run, null);
  assert.equal((await call("tower/buy", { id: "naturemint" })).status, 400);
  const row = JSON.parse(db.prepare("SELECT data FROM users WHERE name=?").get("TowerQA").data);
  row.tower.bp = 100;
  db.prepare("UPDATE users SET data=? WHERE name=?").run(JSON.stringify(row), "TowerQA");
  const bought = await call("tower/buy", { id: "naturemint" });
  assert.equal(bought.status, 200);
  assert.equal(bought.data.items.naturemint, 1);
  assert.equal(bought.data.tower.bp, 100 - TOWER_SHOP.naturemint.bp);
});

test("the BP shop sells the EV resets (not the vitamins or berries, which stay in the Mart), and the Mart lets the resets go when the Tower opens", async () => {
  const { TOWER_ONLY_ITEMS } = await import("../shared/battle-tower.js");
  const { martLock, buyItem } = await import("../shared/mart.js");
  for (const id of ["evresetband", "punchingbag", "bottlecap", "goldbottlecap", "naturemint"]) assert.ok(TOWER_SHOP[id], id);
  for (const id of ["hpup", "protein", "iron", "calcium", "zinc", "carbos", "pomegberry", "tamatoberry", "leftovers", "choiceband"]) assert.equal(TOWER_SHOP[id], undefined, `${id} is not a Battle Point prize`);
  const p = champion({ tower: { bp: 100, symbols: {}, run: null } });
  buyTowerItem(p, "evresetband", 3);
  assert.equal(p.items.evresetband, 3);
  assert.equal(towerOf(p).bp, 70);
  assert.throws(() => buyTowerItem(p, "evresetband", 0), /quantity/);
  assert.throws(() => buyTowerItem(p, "evresetband", 1000), /quantity/);
  assert.throws(() => buyTowerItem(champion({ tower: { bp: 4, symbols: {}, run: null } }), "evresetband", 1), /10 Battle Points/);
  // The Mart still sells the resets while the Tower is locked, and stops once it is open to everyone; vitamins and berries never leave.
  process.env.RIVALS_TOWER_LIVE = "0";
  try {
    assert.notEqual(martLock(champion({ simulated: true }), "evresetband"), "Now a Battle Tower prize");
  } finally {
    process.env.RIVALS_TOWER_LIVE = "1";
  }
  assert.equal(martLock(champion({ simulated: true }), "evresetband"), "Now a Battle Tower prize");
  assert.throws(() => buyItem(champion({ simulated: true, money: 1e6, items: {} }), "punchingbag", 1, 0), /doesn't sell/);
  assert.notEqual(martLock(champion({ simulated: true }), "protein"), "Now a Battle Tower prize");
  assert.deepEqual([...TOWER_ONLY_ITEMS].sort(), ["evresetband", "punchingbag"]);
});

test("Tower opponents include Sinnoh species while excluding legendary Pokémon", () => {
  const found = new Set();
  const forbidden = new Set(["Uxie", "Mesprit", "Azelf", "Dialga", "Palkia", "Heatran", "Regigigas", "Giratina", "Cresselia", "Phione", "Manaphy", "Darkrai", "Shaymin", "Arceus"]);
  for (let seed = 1; seed <= 150; seed++) {
    for (const battle of [1, 30, 64]) {
      for (const mon of towerOpponent({ seed }, battle).team) {
        found.add(mon.species);
        assert.equal(forbidden.has(mon.species), false, mon.species);
        assert.ok(dex.species.get(mon.species).exists, mon.species);
        assert.ok(mon.moves.every(move => dex.moves.get(move).exists), mon.species);
      }
    }
  }
  assert.ok(found.has("Mismagius"));
  assert.ok(found.has("Luxray"));
});

test("highest Tower floor records attempts and preserves uncertainty in old streaks", async () => {
  const { towerFloorProgress } = await import('../shared/battle-tower.js');
  const p = champion({ tower: { bp: 0, best: 14, symbols: {}, run: null } });
  assert.deepEqual(towerFloorProgress(p.tower), { floor: 14, minimum: true });
  const run = startTowerRun(p, ['a','b','c'], 7);
  beginTowerBattle(p);
  assert.equal(p.tower.highestFloor, 1);
  assert.deepEqual(towerFloorProgress(p.tower), { floor: 14, minimum: true });
  run.wins = 14; run.phase = 'ready';
  beginTowerBattle(p);
  assert.deepEqual(towerFloorProgress(p.tower), { floor: 15, minimum: false });
  leaveTower(p);
  assert.deepEqual(towerFloorProgress(p.tower), { floor: 15, minimum: false });
  assert.deepEqual(towerFloorProgress({ best: 0, run: null }), { floor: 0, minimum: false });
});

test("BP berry purchases charge the reduced unit price for one or five", () => {
  const berries = ["liechi", "ganlon", "salac", "petaya", "apicot", "lansat", "starf", "enigma"];
  assert.equal(TOWER_SHOP.cheriberry.bp, 3);
  for (const berry of berries) assert.equal(TOWER_SHOP[`${berry}berry`].bp, 3);
  const p = champion({ tower: { bp: 31, symbols: {}, run: null } });
  buyTowerItem(p, "cheriberry", 5);
  assert.equal(p.items.cheriberry, 5);
  assert.equal(p.tower.bp, 16);
  buyTowerItem(p, "liechiberry", 5);
  assert.equal(p.items.liechiberry, 5);
  assert.equal(p.tower.bp, 1);
  const before = structuredClone(p);
  assert.throws(() => buyTowerItem(p, "ganlonberry", 1), /Battle Points/);
  assert.deepEqual(p, before);
});

test("the Frontier Brain uses Emerald's own Anabel teams, legendaries included; ordinary opponents stay banned", () => {
  const silver = towerOpponent({ seed: 7 }, 35), gold = towerOpponent({ seed: 7 }, 70);
  assert.deepEqual(silver.team.map((m) => m.species), ["Alakazam", "Entei", "Snorlax"]);
  assert.deepEqual(gold.team.map((m) => m.species), ["Raikou", "Latios", "Snorlax"]);
  assert.deepEqual(silver.team[1].moves, ["fireblast", "calmmind", "return", "roar"]);
  assert.deepEqual(gold.team[2].moves, ["curse", "return", "rest", "shadowball"]);
  assert.equal(silver.team[0].item, "Bright Powder");
  assert.equal(silver.team[2].nature, "Adamant");
  assert.equal(silver.team[0].ivs.hp, 24);
  assert.equal(gold.team[0].ivs.spe, 31);
  assert.equal(silver.team[0].evs.spe, 152, "Emerald lists EVs as HP, Atk, Def, Spe, SpA, SpD");
  assert.equal(silver.team[0].evs.spa, 100);
  for (const m of [...silver.team, ...gold.team]) {
    assert.ok(m.moves.every((id) => dex.moves.get(id).exists), m.species);
    assert.ok(dex.items.get(m.item).exists, m.item);
    assert.ok(Object.values(dex.species.get(m.species).abilities).includes(m.ability), m.species);
  }
  for (let seed = 1; seed <= 60; seed++) for (const battle of [1, 34, 36, 69, 71])
    for (const m of towerOpponent({ seed }, battle).team) assert.ok(!["Entei", "Raikou", "Latios"].includes(m.species), m.species);
});
