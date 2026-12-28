import { test } from "node:test";
import assert from "node:assert/strict";
import { Dex } from "@pkmn/sim";
import { catalog } from "../shared/game-data.js";
import { gen4Notice, gen4NoticeDue, markGen4Seen, moveChanges } from "../shared/gen4-notice.js";
import { keepGen3Moves } from "../shared/gen4-migration.js";
import { abilityFor } from "../shared/individuals.js";

const older = Object.values(catalog.pokemon).filter((s) => s.number <= 386 && s.number > 0);

test("the notice lists exactly the abilities the battle engine changes for an older Pokémon", () => {
  const wrong = [];
  for (const s of older)
    for (const abilitySlot of [0, 1]) {
      const c = { id: "a", species: s.name, abilitySlot, moveIds: [] };
      const from = abilityFor(c, Dex.mod("gen3")), to = abilityFor(c, Dex.mod("gen4"));
      const found = gen4Notice({ party: [c] }).abilities[0];
      const said = found ? `${found.from}>${found.to}` : "same";
      const real = from === to ? "same" : `${from}>${to}`;
      if (said !== real) wrong.push(`${s.name} slot ${abilitySlot}: notice ${said}, engine ${real}`);
    }
  assert.deepEqual(wrong.slice(0, 12), []);
});

test("the notice's move list is current with the battle engine", () => {
  const wrong = [];
  for (const id of Object.keys(catalog.moves)) {
    const a = Dex.mod("gen3").moves.get(id), b = Dex.mod("gen4").moves.get(id);
    if (!a.exists || a.gen > 3) continue;
    const differs = a.type !== b.type || a.pp !== b.pp || a.accuracy !== b.accuracy || (a.basePower > 1 || b.basePower > 1 ? a.basePower !== b.basePower : false);
    if (differs !== moveChanges(id).length > 0) wrong.push(id);
  }
  assert.deepEqual(wrong, []);
  assert.deepEqual(moveChanges("hypnosis"), []);
  assert.ok(moveChanges("gigadrain").some((c) => c.label === "PP"));
});

test("an existing player is told once; a save already on Gen 4 rules is not", () => {
  const p = { party: [{ id: "a", species: "Pikachu", level: 20, moveIds: ["thunderbolt"] }] };
  keepGen3Moves(p);
  assert.ok(gen4NoticeDue(p));
  markGen4Seen(p);
  assert.ok(!gen4NoticeDue(p));
  const fresh = { gen4Rules: true, party: [{ id: "a", species: "Pikachu" }] };
  keepGen3Moves(fresh);
  assert.ok(!gen4NoticeDue(fresh));
});
