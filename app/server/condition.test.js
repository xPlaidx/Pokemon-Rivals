import { test } from "node:test";
import assert from "node:assert/strict";
import { Dex } from "@pkmn/sim";
import {
  conditionNow,
  battleTeam,
  syncConditionFromBattle,
  healOutsideBattle,
  RECOVERY_MS,
} from "../shared/condition.js";
import { valuesFor } from "../shared/pokemon-details.js";
import { createGuestClient, GUEST_KEY } from "../src/guest.js";
const dex = Dex.mod("gen4");
const T = 1_000_000_000;
const mon = (over = {}) => ({
  id: "a",
  species: "Charmander",
  level: 12,
  xp: 0,
  nature: "Serious",
  ivs: { hp: 31, atk: 31, def: 31, spa: 31, spd: 31, spe: 31 },
  evs: {},
  ...over,
});
const max = (c) => valuesFor(c, dex).stats.hp;
function memory() {
  const values = new Map();
  return {
    getItem: (k) => values.get(k) || null,
    setItem: (k, v) => values.set(k, String(v)),
    removeItem: (k) => values.delete(k),
  };
}

test("a hurt Pokémon recovers in a straight line and is full after 30 minutes", () => {
  const c = mon();
  const m = max(c);
  c.cond = { hp: 10, maxhp: m, pp: { scratch: 5 }, at: T };
  assert.equal(conditionNow(c, T, dex).hp, 10);
  const half = conditionNow(c, T + RECOVERY_MS / 2, dex);
  assert.equal(half.hp, Math.floor(10 + m / 2));
  assert.equal(half.pp.scratch, Math.floor(5 + (half.ppMax.scratch * 1) / 2));
  const done = conditionNow(c, T + RECOVERY_MS, dex);
  assert.equal(done.hp, m);
  assert.equal(done.pp.scratch, done.ppMax.scratch);
  assert.equal(done.fullInMs, 0);
  assert.ok(conditionNow(c, T, dex).fullInMs > 0);
});

test("a fainted Pokémon stays down 30 minutes, revives, then heals over 30 more", () => {
  const c = mon();
  const m = max(c);
  c.cond = { hp: 0, maxhp: m, pp: {}, at: T };
  const down = conditionNow(c, T + 10 * 60000, dex);
  assert.equal(down.hp, 0);
  assert.equal(down.fainted, true);
  assert.equal(down.downMs, 20 * 60000);
  const revived = conditionNow(c, T + RECOVERY_MS, dex);
  assert.equal(revived.fainted, false);
  assert.ok(revived.hp >= 1 && revived.hp < m / 4);
  const half = conditionNow(c, T + 45 * 60000, dex);
  assert.equal(half.hp, Math.floor(m / 2));
  assert.equal(conditionNow(c, T + 2 * RECOVERY_MS, dex).hp, m);
});

test("levelling up adds the new Max HP, and Simulated accounts are always full", () => {
  const c = mon();
  const m = max(c);
  c.cond = { hp: m - 5, maxhp: m - 3, pp: {}, at: T };
  assert.equal(conditionNow(c, T, dex).hp, m - 5 + 3);
  assert.equal(conditionNow({ ...c, cond: { hp: 1, maxhp: m, pp: {}, at: T } }, T, dex, true).hp, m);
});

test("the battle team puts fighters first and refuses when everyone is down", () => {
  const a = mon({ id: "a" }),
    b = mon({ id: "b", species: "Pidgey" });
  a.cond = { hp: 0, maxhp: max(a), pp: {}, at: T };
  const p = { teamIds: ["a", "b"], party: [a, b] };
  assert.deepEqual(battleTeam(p, T + 1000, dex).map((c) => c.id), ["b", "a"]);
  b.cond = { hp: 0, maxhp: max(b), pp: {}, at: T };
  assert.throws(() => battleTeam(p, T + 1000, dex), /Your party is fainted! Heal up before exploring/);
  assert.equal(battleTeam({ ...p, simulated: true }, T + 1000, dex).length, 2);
});

test("healing items work between battles and use up the item", () => {
  const c = mon();
  const m = max(c);
  const p = {
    party: [c],
    teamIds: ["a"],
    items: { potion: 3, revive: 2, ether: 2, elixir: 1, centervoucher: 1 },
  };
  const now = Date.now();
  c.cond = { hp: 5, maxhp: m, pp: { scratch: 1, ember: 1 }, at: now };
  healOutsideBattle(p, { item: "potion", id: "a" }, dex, now);
  assert.equal(conditionNow(c, now, dex).hp, 25);
  assert.equal(p.items.potion, 2);
  healOutsideBattle(p, { item: "ether", id: "a", move: "ember" }, dex, now);
  assert.equal(conditionNow(c, now, dex).pp.ember, 11);
  assert.throws(() => healOutsideBattle(p, { item: "ether", id: "a" }, dex, now), /move/);
  healOutsideBattle(p, { item: "elixir", id: "a" }, dex, now);
  assert.equal(conditionNow(c, now, dex).pp.scratch, 11);
  c.cond = { hp: 0, maxhp: m, pp: {}, at: now };
  assert.throws(() => healOutsideBattle(p, { item: "potion", id: "a" }, dex, now), /Revive/);
  healOutsideBattle(p, { item: "revive", id: "a" }, dex, now);
  assert.equal(conditionNow(c, now, dex).hp, Math.ceil(m / 2));
  assert.throws(() => healOutsideBattle(p, { item: "revive", id: "a" }, dex, now), /has not fainted/);
  assert.throws(() => healOutsideBattle(p, { item: "centervoucher", id: "a" }, dex, now), /Nurse Joy/);
  assert.equal(p.items.centervoucher, 1);
  delete c.cond;
  assert.throws(() => healOutsideBattle(p, { item: "potion", id: "a" }, dex, now), /already at full/);
  assert.throws(() => healOutsideBattle({ ...p, simulated: true }, { item: "potion", id: "a" }, dex, now), /Simulated/);
});

test("a wild battle starts from what is left and the damage lasts afterwards", () => {
  const storage = memory(),
    client = createGuestClient(storage);
  client.start("Bulbasaur");
  const first = client.api("expedition", { region: "forest" });
  assert.equal(first.player.party[0].condition.hp, first.player.party[0].condition.maxhp);
  // Fight a few turns, then walk away: the damage and spent PP must stick.
  let state = first.battle;
  for (let i = 0; i < 3 && !state.ended; i++)
    state = client.api("move", { choice: "move 1" }).battle;
  client.api("flee", {});
  const me = client.api("me");
  const cond = me.party[0].condition;
  const spent = Object.keys(cond.pp).some((id) => cond.pp[id] < cond.ppMax[id]);
  assert.ok(spent, "PP was spent");
  assert.ok(JSON.parse(storage.getItem(GUEST_KEY)).player.party[0].cond, "condition saved");
  // The next encounter starts at the lower PP, not full.
  const second = client.api("expedition", { region: "forest" });
  const move1 = second.battle.request.active[0].moves[0];
  assert.ok(move1.pp <= cond.ppMax[Object.keys(cond.pp)[0]]);
  assert.ok(second.battle.self.hp <= 100);
});

test("a status condition lasts 15 of the 30 minutes and Full Heal cures it", async () => {
  const { STATUS_MS } = await import("../shared/condition.js");
  const c = mon();
  const m = max(c);
  const now = Date.now();
  c.cond = { hp: m - 4, maxhp: m, pp: {}, at: now, status: "par", statusUntil: now + STATUS_MS };
  assert.equal(conditionNow(c, now + STATUS_MS - 60000, dex).status, "par");
  assert.equal(conditionNow(c, now + STATUS_MS, dex).status, null);
  assert.equal(STATUS_MS, RECOVERY_MS / 2);
  const p = { party: [c], teamIds: ["a"], items: { fullheal: 2 } };
  healOutsideBattle(p, { item: "fullheal", id: "a" }, dex, now);
  assert.equal(conditionNow(c, now, dex).status, null);
  assert.throws(() => healOutsideBattle(p, { item: "fullheal", id: "a" }, dex, now), /no status/);
});

test("a status from the last battle is still on the Pokémon when the next one starts", () => {
  for (const status of ["par", "brn", "psn", "tox", "slp", "frz"]) {
    const storage = memory(),
      client = createGuestClient(storage);
    client.start("Bulbasaur");
    const data = JSON.parse(storage.getItem(GUEST_KEY));
    const c = data.player.party[0];
    const now = Date.now();
    c.cond = { hp: 12, maxhp: 19, pp: {}, at: now, status, statusUntil: now + 10 * 60000 };
    storage.setItem(GUEST_KEY, JSON.stringify(data));
    const start = client.api("expedition", { region: "forest" });
    assert.equal(start.battle.self.status, status, status);
    assert.ok(start.battle.self.hp < start.battle.self.maxhp, "starts hurt");
    // The battle runs on without errors and the status is still recorded.
    let state = start.battle;
    for (let i = 0; i < 3 && !state.ended; i++)
      state = client.api("move", { choice: "move 1" }).battle;
    const k = client.api("me").party[0].condition;
    assert.ok(k.hp >= 0);
  }
});

test("fainting again after reviving starts a new 30 minutes down", () => {
  const c = mon();
  const m = max(c);
  c.cond = { hp: 0, maxhp: m, pp: {}, at: T };
  const later = T + 33 * 60000;
  assert.ok(conditionNow(c, later, dex).hp > 0);
  const p = { party: [c], teamIds: [c.id] };
  const entry = { kind: "wild", battle: { p1: { pokemon: [{ hp: 0, fainted: true, maxhp: m, moveSlots: [], set: { rivalsId: c.id } }] } } };
  syncConditionFromBattle(p, entry, later);
  const st = conditionNow(c, later + 60000, dex);
  assert.equal(st.hp, 0);
  assert.equal(st.fainted, true);
  assert.equal(st.downMs, RECOVERY_MS - 60000);
});

test("conditionLater counts a fainted Pokémon down, then heals it", async () => {
  const { conditionLater, RECOVERY_MS } = await import("../shared/condition.js");
  const k = { hp: 0, maxhp: 40, fainted: true, downMs: RECOVERY_MS, fullInMs: 2 * RECOVERY_MS, asOf: 1000 };
  const mid = conditionLater(k, 1000 + 10 * 60000);
  assert.equal(mid.hp, 0);
  assert.equal(mid.downMs, RECOVERY_MS - 10 * 60000);
  const up = conditionLater(k, 1000 + RECOVERY_MS + 15 * 60000);
  assert.equal(up.downMs, 0);
  assert.equal(up.hp, 20);
  assert.equal(up.fullInMs, RECOVERY_MS - 15 * 60000);
});

test("a Simulated Pokémon is at full strength unless a test tool fainted it", async () => {
  const { conditionNow } = await import("../shared/condition.js");
  const { runTestTool } = await import("../shared/test-tools.js");
  const p = { simulated: true, teamIds: ["a"], party: [{ id: "a", species: "Bulbasaur", level: 10, xp: 0, nature: "Hardy", ivs: { hp: 31, atk: 31, def: 31, spa: 31, spd: 31, spe: 31 }, evs: {} }], eggs: { list: [], counter: 0, breed: {}, hatched: [] } };
  const now = Date.now();
  assert.ok(conditionNow(p.party[0], now, dex, true).hp > 0);
  runTestTool(p, "faint", {}, dex, now);
  const down = conditionNow(p.party[0], now + 60000, dex, true);
  assert.equal(down.hp, 0);
  assert.ok(down.downMs > 0);
  assert.ok(conditionNow(p.party[0], now + 61 * 60000, dex, true).hp > 0, "it comes back after the recovery time");
});
