import test from "node:test";
import assert from "node:assert/strict";
import { Dex, Battle } from "@pkmn/sim";
import { friendBattleSet } from "../shared/friend-battle.js";
import { valuesFor } from "../shared/pokemon-details.js";
import { createGuestClient, SIMULATED_KEY } from "../src/guest.js";
const dex = Dex.mod("gen4");
export const fixture = (level, i) => ({ id: `friend-${i}`, species: ["Pikachu", "Abra", "Bulbasaur"][i],
  level, xp: 7, growthVersion: 1, nature: "Adamant", friendship: 120, moveIds: ["tackle"],
  ivs: { hp: 17, atk: 23, def: 31, spa: 12, spd: 15, spe: 20 }, evs: { hp: 100, atk: 120, def: 40, spa: 0, spd: 20, spe: 80 } });
export function checkRequest(battle, owned) {
  assert.equal(battle.self.level, 50); assert.equal(battle.opponent.level, 50);
  for (const [i, mon] of battle.request.side.pokemon.entries()) {
    assert.match(mon.details, /L50(?:,|$)/);
    const stats = valuesFor({ ...owned[i], level: 50 }, dex).stats;
    assert.equal(mon.condition, `${stats.hp}/${stats.hp}`);
    for (const [key, value] of Object.entries(mon.stats)) assert.equal(value, stats[key], key);
    assert.deepEqual(mon.moves, ["tackle"]);
  }
}

test("friend battle copies scale levels up and down with exact trained stats and no mutation", () => {
  for (const level of [5, 50, 100]) {
    const mon = fixture(level, 0), original = structuredClone(mon);
    const set = { ...mon, ability: "Static", moves: mon.moveIds, item: "Leftovers", happiness: 120 };
    const normalized = friendBattleSet(set);
    const b = new Battle({ formatid: "gen4customgame" });
    b.setPlayer("p1", { name: "A", team: [normalized] });
    b.setPlayer("p2", { name: "B", team: [friendBattleSet({ ...set, species: "Bulbasaur", ability: "Overgrow" })] });
    const actual = b.p1.pokemon[0], expected = valuesFor({ ...mon, level: 50 }, dex).stats;
    assert.equal(actual.level, 50); assert.equal(actual.maxhp, expected.hp);
    for (const k of ["atk", "def", "spa", "spd", "spe"]) assert.equal(actual.storedStats[k], expected[k]);
    assert.deepEqual(actual.baseMoves, ["tackle"]); assert.equal(actual.item, "leftovers");
    assert.equal(actual.happiness, 120);
    normalized.ivs.atk = 0; normalized.moves.push("growl");
    assert.deepEqual(mon, original); b.destroy();
  }
});

test("simulated friend battles use level 50 for both teams and preserve saved progression after leaving", () => {
  const data = new Map(), storage = { getItem: k => data.get(k), setItem: (k, v) => data.set(k, v) };
  const client = createGuestClient(storage, { simulated: true }); client.start();
  const raw = JSON.parse(storage.getItem(SIMULATED_KEY));
  raw.player.party = [5, 50, 100].map(fixture); raw.player.teamIds = raw.player.party.map(c => c.id);
  raw.player.starterPending = false; raw.player.rivalPending = false;
  storage.setItem(SIMULATED_KEY, JSON.stringify(raw));
  const before = client.api("me").party;
  const r = client.api("simulated/friend", { rival: "test", level: 100 });
  checkRequest(r.battle, before);
  client.api("flee");
  const after = client.api("me").party;
  for (const [i, c] of before.entries()) for (const key of ["level", "xp", "ivs", "evs", "moveIds", "friendship"])
    assert.deepEqual(after[i][key], c[key], key);
});

test("a simulated rival can be fought in doubles: four Pokémon each, two on the field, and the rival plays on its own to the end", () => {
  const data = new Map(), storage = { getItem: (k) => data.get(k), setItem: (k, v) => data.set(k, v) };
  const client = createGuestClient(storage, { simulated: true });
  client.start();
  const raw = JSON.parse(storage.getItem(SIMULATED_KEY));
  raw.player.party = [5, 50, 100, 20].map((level, i) => ({ ...fixture(level, i % 3), id: `d-${i}` }));
  raw.player.teamIds = raw.player.party.map((c) => c.id);
  raw.player.starterPending = false;
  raw.player.rivalPending = false;
  storage.setItem(SIMULATED_KEY, JSON.stringify(raw));
  let view = client.api("simulated/friend", { rival: "maya", style: "doubles" }).battle;
  assert.equal(view.format, "doubles");
  assert.equal(view.selfActive.length, 2);
  assert.equal(view.opponentActive.length, 2);
  assert.equal(view.request.side.pokemon.length, 4, "four Pokémon on your side: two active, two in reserve");
  // Play it out: a move for each live Pokémon, or a replacement when one is asked for.
  for (let turn = 0; turn < 120 && !view.ended; turn++) {
    const req = view.request;
    if (!req || req.wait) break;
    const forced = Array.isArray(req.forceSwitch) ? req.forceSwitch : null;
    const slots = forced ? forced.length : req.active?.length || 2;
    const down = (c) => /\bfnt\b/.test(String(c.condition));
    const bench = req.side.pokemon.map((c, i) => ({ c, i: i + 1 })).filter(({ c }) => !c.active && !down(c));
    const used = new Set();
    const parts = [];
    for (let i = 0; i < slots; i++) {
      if (forced ? !forced[i] : down(req.side.pokemon[i]) || !req.active?.[i]) parts.push("pass");
      else if (forced) {
        const next = bench.find((x) => !used.has(x.i));
        if (next) used.add(next.i);
        parts.push(next ? `switch ${next.i}` : "pass");
      } else parts.push("move 1 1");
    }
    const result = client.api("move", { choice: parts.join(", ") });
    view = result.battle ?? result;
  }
  assert.ok(view.ended, "the doubles battle against the simulated rival ends");
});
