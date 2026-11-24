import { test } from "node:test";
import assert from "node:assert/strict";
import { Battle, Dex } from "@pkmn/sim";
import {
  randomTraits,
  abilityFor,
  awardEVs,
  STAT_KEYS,
} from "../shared/individuals.js";
import { speciesData, catalog } from "../shared/game-data.js";
import { valuesFor } from "../shared/pokemon-details.js";
import { createGuestClient, GUEST_KEY, SIMULATED_KEY } from "../src/guest.js";
import { ITEMS } from "../shared/items.js";
const dex = Dex.mod("gen3");
function memory() {
  const map = new Map();
  return {
    getItem: (k) => map.get(k) || null,
    setItem: (k, v) => map.set(k, v),
  };
}
test("random individuals use only legal Emerald IVs, abilities and natures with simulator-identical stats", () => {
  let state = 0;
  const rand = (max) => state++ % max;
  const seen = new Set();
  for (const data of Object.values(catalog.pokemon)) {
    const c = {
      species: data.name,
      level: 25,
      ...randomTraits(data.name, rand),
    };
    assert.ok(Object.values(c.ivs).every((n) => n >= 0 && n <= 31));
    assert.ok(Object.values(c.evs).every((n) => n === 0));
    assert.ok(data.abilities.includes(c.ability));
    assert.ok(dex.natures.get(c.nature).exists);
    seen.add(JSON.stringify(c.ivs));
    const b = new Battle({ formatid: "gen3customgame" });
    b.setPlayer("p1", {
      name: "a",
      team: [{ ...c, ability: abilityFor(c, dex), moves: ["tackle"] }],
    });
    b.setPlayer("p2", {
      name: "b",
      team: [{ species: "Rattata", moves: ["tackle"] }],
    });
    const v = valuesFor(c, dex);
    assert.equal(v.stats.hp, b.p1.pokemon[0].maxhp);
    for (const k of STAT_KEYS.filter((k) => k !== "hp"))
      assert.equal(v.stats[k], b.p1.pokemon[0].storedStats[k]);
    assert.deepEqual(v.baseStats, data.baseStats);
    assert.equal(v.height, data.height);
    assert.equal(v.weight, data.weight);
    b.destroy();
  }
  assert.ok(seen.size > 1);
});
test("wild EV yields follow Emerald with participant-only 252 per-stat and 510 total caps", () => {
  assert.equal(speciesData("Pikachu").evYield.spe, 2);
  assert.equal(speciesData("Bulbasaur").evYield.spa, 1);
  const p = {
    party: [
      { id: "a", evs: { hp: 252, atk: 252, def: 4, spa: 0, spd: 0, spe: 0 } },
      { id: "b" },
    ],
  };
  awardEVs(p, "Pikachu", ["a"]);
  assert.equal(p.party[0].evs.spe, 2);
  assert.equal(p.party[1].evs, undefined);
  awardEVs(p, "Pikachu", ["a"]);
  assert.equal(p.party[0].evs.spe, 2);
  const q = { party: [{ id: "x", evs: { spe: 251 } }] };
  awardEVs(q, "Pikachu", ["x"]);
  assert.equal(q.party[0].evs.spe, 252);
  for (const c of Object.values(catalog.pokemon)) {
    const sum = Object.values(c.evYield).reduce((a, b) => a + b, 0);
    assert.ok(sum >= 1 && sum <= 3);
  }
});
test("Simulated has isolated progress, finite supplies and instant idle completion unavailable to Guest", () => {
  const store = memory(),
    guest = createGuestClient(store);
  guest.start("Bulbasaur");
  const original = store.getItem(GUEST_KEY);
  const sim = createGuestClient(store, { simulated: true });
  const fresh = sim.start("Squirtle");
  // Simulated starts with 50 of every ball, candy and bag item.
  assert.equal(fresh.balls, 50);
  assert.equal(fresh.great, 50);
  assert.equal(fresh.ultra, 50);
  assert.equal(fresh.candies, 50);
  for (const id of Object.keys(ITEMS)) assert.equal(fresh.items[id], 50, id);
  let p = sim.api("idle/start", { region: "forest", balls: 24, great: 0 });
  assert.equal(p.simulated, true);
  assert.ok(p.tickets > 1000);
  p = sim.api("idle/finish", {});
  assert.equal(p.idleExpedition, null);
  assert.ok(p.idleSummary.encounters.length > 0);
  assert.equal(p.balls, 50 - p.idleSummary.ballsSpent);
  assert.equal(store.getItem(GUEST_KEY), original);
  assert.ok(store.getItem(SIMULATED_KEY));
  assert.throws(() => guest.api("idle/finish", {}), /account/);
});
test("defeating wild Pokémon awards EVs once and keeps generated attributes stable through reload", () => {
  const store = memory(),
    c = createGuestClient(store);
  const first = c.start("Bulbasaur"),
    id = first.party[0].id;
  let data = JSON.parse(store.getItem(GUEST_KEY));
  data.player.party[0].level = 50;
  data.player.trainerBattles = { version: 1, trainers: {}, rival: { done: ["champion"] } }; // above any badge cap
  store.setItem(GUEST_KEY, JSON.stringify(data));
  c.api("expedition", { region: "forest" });
  const state = JSON.parse(store.getItem(GUEST_KEY)),
    wild = state.player.encounter.species;
  let p;
  for (let n = 0; n < 30; n++) {
    const b = c.api("battle");
    if (b.ended) break;
    const moves = b.request.active?.[0]?.moves;
    const i = moves?.findIndex(
      (m) => !m.disabled && m.pp !== 0 && dex.moves.get(m.id).basePower > 0,
    );
    if (i === undefined || i < 0) break;
    p = c.api("move", { choice: `move ${i + 1}` }).player;
    if (!p.encounter) break;
  }
  assert.ok(p && !p.encounter);
  const live = p.party.find((c) => c.id === id);
  assert.deepEqual(live.evs, speciesData(wild).evYield);
  assert.deepEqual(live.ivs, first.party[0].ivs);
  assert.equal(live.nature, first.party[0].nature);
  assert.deepEqual(c.api("me").party.find((c) => c.id === id).evs, live.evs);
});
