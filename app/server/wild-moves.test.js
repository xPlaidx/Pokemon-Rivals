import test from "node:test";
import assert from "node:assert/strict";
import { movesFor, wildMoves, banWildMoves, WILD_BANNED_MOVES } from "../shared/battle.js";

test("a wild Pokémon never gets Perish Song, and the next most recent move takes its place", () => {
  assert.ok(movesFor("Lapras", 30).includes("perishsong"), "the usual moveset has it");
  const wild = wildMoves("Lapras", 30);
  assert.ok(!wild.includes("perishsong"));
  assert.equal(wild.length, 4, "still a full set of four");
  for (const [species, level] of [["Misdreavus", 50], ["Absol", 50], ["Altaria", 60], ["Jynx", 60], ["Politoed", 40]])
    assert.ok(!wildMoves(species, level).includes("perishsong"), species);
  assert.deepEqual(WILD_BANNED_MOVES, ["perishsong"]);
});
test("banWildMoves strips it from a Pokémon that already has moves and fills in a default set for one that has none", () => {
  const known = banWildMoves({ species: "Lapras", level: 30, moveIds: ["perishsong", "surf", "icebeam"] });
  assert.deepEqual(known.moveIds, ["surf", "icebeam"]);
  const fresh = banWildMoves({ species: "Misdreavus", level: 50 });
  assert.ok(fresh.moveIds.length === 4 && !fresh.moveIds.includes("perishsong"));
  assert.equal(banWildMoves(null), null);
});
