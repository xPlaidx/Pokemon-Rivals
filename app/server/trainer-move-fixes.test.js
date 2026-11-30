import test from "node:test";
import assert from "node:assert/strict";
import { TRAINER_MOVE_FIXES } from "../shared/trainer-move-fixes.js";
import { partyFor, trainerDef } from "../shared/trainers.js";
import { speciesData, catalog } from "../shared/game-data.js";

const player = { name: "A", regionStarters: {}, trainerBattles: {}, badges: [], party: [] };

test("every hand-picked trainer moveset is made of moves that Pokémon can learn by its level, and reaches the battle party", () => {
  for (const [id, byMon] of Object.entries(TRAINER_MOVE_FIXES)) {
    const def = trainerDef(id);
    assert.ok(def, id);
    const party = partyFor(player, def, false);
    for (const [species, moves] of Object.entries(byMon)) {
      const mons = party.filter((m) => m.species === species);
      assert.ok(mons.length, `${id} has ${species}`);
      for (const mon of mons) {
        assert.deepEqual(mon.moveIds, moves, `${id} ${species}`);
        const data = speciesData(species);
        const legal = new Set([...(data.levelUp || []).filter((x) => x.level <= mon.level).map((x) => x.move), ...(data.gen3Learnable || []).map((x) => x.move)]);
        for (const move of moves) {
          assert.ok(catalog.moves[move], move);
          assert.ok(legal.has(move), `${species} can learn ${move}`);
        }
      }
    }
  }
});

test("other trainers keep the moves they learn by level", () => {
  const def = trainerDef("youngster-joey");
  assert.ok(def, "a route trainer");
  assert.ok(partyFor(player, def, false).every((m) => !m.moveIds));
});

test("Kanto's leaders, Elite Four and rival carry FRLG's own movesets", () => {
  assert.deepEqual(trainerDef("pewter-gym").party[0].moveIds, ["tackle", "defensecurl"]);
  assert.deepEqual(trainerDef("elite-lorelei").party[0].moveIds, ["icebeam", "surf", "hail", "safeguard"]);
});
