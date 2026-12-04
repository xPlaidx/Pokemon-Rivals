import { test } from "node:test";
import assert from "node:assert/strict";
import { bagRecipientSearch } from "../src/bag-recipient-search.js";

const mons = [
  { id: "box", nickname: "Kéiko", species: "Pikachu", level: 45, shiny: true },
  { id: "active", nickname: "Keiko", species: "Pikachu", level: 8 },
  { id: "blocked", nickname: "Keiko", species: "Raichu", level: 30 },
];
test("Bag does not dump the roster, matches names/species, and only returns eligible Pokémon", () => {
  const results = (q) => bagRecipientSearch(mons, q, (m) => m.id !== "blocked", ["active"]).map((m) => m.id);
  assert.deepEqual(results(" "), []);
  assert.deepEqual(results("keiko"), ["active", "box"]);
  assert.deepEqual(results("pikachu SHINY"), ["box"]);
  assert.deepEqual(results("raichu"), []);
  assert.deepEqual(results("keiko lv 8"), ["active"]);
});
