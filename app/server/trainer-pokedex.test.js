import test from "node:test";
import assert from "node:assert/strict";
import { trainerPokedex } from "../shared/trainer-pokedex.js";
import { catalog } from "../shared/game-data.js";

test("trainer cards use cumulative caught-species totals for opened regions", () => {
  const p = {
    regionsOpen: [],
    currentRegion: "hoenn",
    pokedex: {
      seen: ["bulbasaur", "pikachu", "chikorita", "treecko"],
      caught: [
        "bulbasaur",
        "bulbasaur",
        "pikachu",
        "chikorita",
        "treecko",
        "invalid",
        25,
      ],
    },
    party: Array.from({ length: 260 }, (_, i) => ({
      id: String(i),
      species: "Bulbasaur",
    })),
  };
  const before = structuredClone(p);
  assert.deepEqual(trainerPokedex(p), { caught: 2, total: 151 });
  assert.deepEqual(p, before, "a card read must not change the save");
  p.regionsOpen = ["johto"];
  assert.deepEqual(trainerPokedex(p), { caught: 3, total: 251 });
  p.regionsOpen.push("hoenn");
  assert.deepEqual(trainerPokedex(p), { caught: 4, total: 386 });
  p.party = [];
  assert.deepEqual(
    trainerPokedex(p),
    { caught: 4, total: 386 },
    "released/evolved entries stay caught",
  );
  p.pokedex.caught = [];
  assert.deepEqual(
    trainerPokedex(p),
    { caught: 0, total: 386 },
    "seen-only species are not caught",
  );
});
test("complete Dex totals include each species once and expand beyond the Hoenn regional 202", () => {
  const p = { pokedex: { caught: Object.keys(catalog.pokemon) } };
  assert.deepEqual(trainerPokedex(p), { caught: 151, total: 151 });
  p.regionsOpen = ["johto"];
  assert.deepEqual(trainerPokedex(p), { caught: 251, total: 251 });
  p.regionsOpen.push("hoenn");
  assert.deepEqual(trainerPokedex(p), { caught: 386, total: 386 });
});
test("legacy cards count unique owned species without inventing history or counting the pending starter", () => {
  const p = {
    party: [
      { species: "Pikachu" },
      { species: "Pikachu" },
      { species: "Treecko" },
    ],
  };
  assert.deepEqual(trainerPokedex(p), { caught: 1, total: 151 });
  assert.equal(p.pokedex, undefined);
  p.starterPending = true;
  assert.deepEqual(trainerPokedex(p), { caught: 0, total: 151 });
  assert.deepEqual(trainerPokedex(null), { caught: 0, total: 151 });
});

test("a trainer who has opened Sinnoh is counted out of 493", () => {
  const p = { regionsOpen: ["johto", "hoenn", "sinnoh"], pokedex: { caught: ["bulbasaur", "turtwig", "arceus"] } };
  assert.deepEqual(trainerPokedex(p), { caught: 3, total: 493 });
});
