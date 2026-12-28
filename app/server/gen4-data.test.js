import { test } from "node:test";
import assert from "node:assert/strict";
import { Dex } from "@pkmn/sim";
import species from "../shared/data/gen4-species.json" with { type: "json" };
import updates from "../shared/data/gen4-updates.json" with { type: "json" };
import moves from "../shared/data/gen4-moves.json" with { type: "json" };
import dexEntries from "../shared/data/pokedex-gen4.json" with { type: "json" };
import split from "../shared/data/move-split.json" with { type: "json" };
import { TM_MOVES } from "../shared/mart.js";

const dex = Dex.forGen(4);
const all = { ...updates.pokemon, ...species.pokemon };

test("the Platinum import covers every species and move once", () => {
  assert.equal(Object.keys(species.pokemon).length, 107);
  assert.equal(Object.keys(updates.pokemon).length, 386);
  assert.equal(Object.keys(moves.moves).length, 467);
  assert.equal(Object.keys(dexEntries.entries).length, 107);
  assert.equal(Object.keys(moves.machines).length, 100); // TM01-TM92 and HM01-HM08
});

test("new species match the battle engine's Gen 4 stats, types and abilities", () => {
  for (const [id, s] of Object.entries(species.pokemon)) {
    const e = dex.species.get(id);
    assert.equal(s.number, e.num, id);
    assert.deepEqual(s.types, e.types, id);
    assert.deepEqual(s.baseStats, e.baseStats, id);
    assert.deepEqual([...s.abilities].sort(), [...new Set(Object.values(e.abilities))].sort(), id);
    assert.ok(s.levelUp.length && s.catchRate > 0 && s.height > 0 && s.weight > 0, id);
  }
});

test("older species' Platinum abilities match the engine", () => {
  for (const [id, s] of Object.entries(updates.pokemon))
    assert.deepEqual([...s.abilities].sort(), [...new Set(Object.values(dex.species.get(id).abilities))].sort(), id);
});

test("every learnset and evolution points at something that exists", () => {
  const names = new Set([...Object.values(species.pokemon).map((s) => s.name), ...Object.keys(updates.pokemon).map((id) => dex.species.get(id).name)]);
  for (const [id, s] of Object.entries(all)) {
    for (const m of s.gen3Learnable) assert.ok(moves.moves[m.move], `${id} ${m.move}`);
    for (const e of s.evolutions) assert.ok(names.has(e.target), `${id} -> ${e.target}`);
  }
});

test("move numbers match the engine, and categories match the split already in the game", () => {
  for (const [id, m] of Object.entries(moves.moves)) {
    const e = dex.moves.get(id);
    assert.equal(m.type, e.type === "???" ? m.type : e.type, `${id} type`);
    assert.equal(m.category, e.category, `${id} category`);
    assert.equal(m.pp, e.pp, `${id} pp`);
  }
  for (const [id, category] of Object.entries(split.moves)) assert.equal(moves.moves[id].category, category, id);
});

test("TM01-TM50 and HM01-HM04 teach what they already do in the game", () => {
  const pad = (n) => String(n).padStart(2, "0");
  for (let n = 1; n <= 50; n++) assert.equal(moves.machines[`TM${pad(n)}`], TM_MOVES[`tm${pad(n)}`], `TM${pad(n)}`);
  for (let n = 1; n <= 4; n++) assert.equal(moves.machines[`HM0${n}`], TM_MOVES[`hm0${n}`], `HM0${n}`);
});
