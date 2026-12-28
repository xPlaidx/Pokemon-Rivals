import { test } from "node:test";
import assert from "node:assert/strict";
import { ballMultiplier, spendBall, ballCount } from "../shared/balls.js";
import { catchChance } from "../shared/economy.js";
import { afterBattlePokerus, POKERUS_ODDS } from "../shared/pokerus.js";
import { awardEVs } from "../shared/individuals.js";
import { encounterFor } from "../shared/expeditions.js";
import { repelMinLevel, spendRepel } from "../shared/repel.js";
import { healOutsideBattle, ppWithUps, curesStatus } from "../shared/condition.js";
import { buyItem } from "../shared/mart.js";
import { adjustFriendship } from "../shared/friendship.js";
import { ensureItems } from "../shared/items.js";

test("Emerald's ball multipliers", () => {
  assert.equal(ballMultiplier("netball", { species: "Magikarp" }), 30);
  assert.equal(ballMultiplier("netball", { species: "Pidgey" }), 10);
  assert.equal(ballMultiplier("nestball", { level: 5 }), 35);
  assert.equal(ballMultiplier("nestball", { level: 35 }), 10, "never below x1");
  assert.equal(ballMultiplier("repeatball", { caughtBefore: true }), 30);
  assert.equal(ballMultiplier("timerball", { turns: 0 }), 10);
  assert.equal(ballMultiplier("timerball", { turns: 99 }), 40);
  assert.equal(ballMultiplier("diveball", { method: "surf" }), 35);
  assert.equal(ballMultiplier("diveball", { method: "land" }), 10);
  const wild = { maxhp: 100, hp: 100 };
  assert.ok(catchChance("Magikarp", wild, "netball", false, 30) > catchChance("Magikarp", wild, "basic"));
  const p = { balls: 1, items: { netball: 1 } };
  spendBall(p, "netball");
  assert.equal(ballCount(p, "netball"), 0);
  assert.throws(() => spendBall(p, "netball"), /no balls/);
});

test("maxed friendship survives fainting; below the maximum it still drops", () => {
  for (const event of ["faintSmall", "faintLarge"]) {
    const maxed = { species: "Pidgey", friendship: 255 };
    assert.equal(adjustFriendship(maxed, event), 0);
    assert.equal(maxed.friendship, 255);
  }
  const close = { species: "Pidgey", friendship: 254 };
  adjustFriendship(close, "faintSmall");
  assert.equal(close.friendship, 253);
});

test("a Luxury Ball adds a point of friendship whenever it grows", () => {
  const a = { species: "Pidgey", friendship: 70 },
    b = { species: "Pidgey", friendship: 70, ball: "luxuryball" };
  adjustFriendship(a, "levelUp");
  adjustFriendship(b, "levelUp");
  assert.equal(a.friendship, 75);
  assert.equal(b.friendship, 76);
});

test("the clerk adds a Premier Ball for every full 10 balls of any kind bought at once", () => {
  const buy = (id, n, money = 1e7) => {
    const p = { money, items: {}, party: [], balls: 0, great: 0, ultra: 0, trainer: { xp: 1e6 }, trainerBattles: { rival: { done: ["champion"] } }, simulated: true };
    ensureItems(p);
    buyItem(p, id, n, 0);
    return p.items.premierball || 0;
  };
  assert.equal(buy("basic", 9), 0);
  assert.equal(buy("basic", 10), 1);
  assert.equal(buy("basic", 50), 5);
  assert.equal(buy("great", 73), 7);
  assert.equal(buy("ultra", 19), 1);
});

test("a Premier Ball bonus stops at a full stack", () => {
  const p = { money: 1e7, items: { premierball: 998 }, party: [], balls: 0, trainer: { xp: 1e6 }, simulated: true };
  ensureItems(p);
  buyItem(p, "basic", 50, 0);
  assert.equal(p.items.premierball, 999);
  const q = { money: 1e7, items: {}, party: [], balls: 0, trainer: { xp: 1e6 }, simulated: true, trainerBattles: { rival: { done: ["champion"] } } };
  ensureItems(q);
  q.items.repeatball = 0;
  buyItem(q, "repeatball", 29, 0);
  assert.equal(q.items.premierball, 2);
});

test("Repels keep weaker wild Pokémon away for a number of explores", () => {
  const p = { party: [{ id: "a", level: 4 }], teamIds: ["a"], repel: { left: 2, item: "repel" } };
  assert.equal(repelMinLevel(p), 4);
  for (let i = 0; i < 30; i++) assert.ok(encounterFor("route-1", (n) => Math.floor(Math.random() * n), { minLevel: 4 }).level >= 4);
  assert.throws(() => encounterFor("route-1", () => 0, { minLevel: 50 }), /Repel/);
  assert.equal(spendRepel(p), false);
  assert.equal(spendRepel(p), true, "wears off");
  assert.equal(repelMinLevel(p), 0);
});

test("status heals cure only their condition; PP Up and PP Max raise max PP", () => {
  assert.ok(curesStatus("psn", "tox"), "an Antidote cures bad poison too");
  assert.ok(!curesStatus("par", "slp"));
  assert.ok(curesStatus(true, "brn"));
  assert.equal(ppWithUps(35, 0), 35);
  assert.equal(ppWithUps(35, 1), 42);
  assert.equal(ppWithUps(35, 3), 56);
  const p = { items: { ppup: 2, ppmax: 1 }, party: [{ id: "a", species: "Pidgey", level: 5, moveIds: ["tackle"] }], teamIds: ["a"] };
  ensureItems(p);
  healOutsideBattle(p, { item: "ppup", id: "a", move: "tackle" }, null);
  assert.equal(p.party[0].ppUps.tackle, 1);
  healOutsideBattle(p, { item: "ppmax", id: "a", move: "tackle" }, null);
  assert.equal(p.party[0].ppUps.tackle, 3);
  assert.throws(() => healOutsideBattle(p, { item: "ppup", id: "a", move: "tackle" }, null), /can't go any higher/);
});

test("Pokérus (Rivals): rare infection, spreads to neighbours, doubles EVs for good", () => {
  const mon = (id) => ({ id, species: "Pidgey", level: 5, evs: { hp: 0, atk: 0, def: 0, spa: 0, spd: 0, spe: 0 } });
  const p = { party: [mon("a"), mon("b"), mon("c")], teamIds: ["a", "b", "c"] };
  let n = 0;
  // infect: the odds roll hits (0), pick the middle Pokémon (1), 1 day (0); spread roll hits (0)
  const rolls = [0, 1, 0, 0, 0, 0];
  const caught = afterBattlePokerus(p, (max) => rolls[n++] % max, 0);
  assert.ok(caught.includes("b"));
  assert.ok(p.party[0].pokerus && p.party[2].pokerus, "it spread to both neighbours");
  awardEVs(p, "Pidgey", ["b"]);
  assert.equal(p.party[1].evs.spe, 2, "Pidgey yields 1 Speed EV, doubled");
  assert.equal(POKERUS_ODDS, 4096);
});
