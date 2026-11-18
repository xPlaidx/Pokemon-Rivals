import test from "node:test";
import assert from "node:assert/strict";
import {
  gymLeadersOf,
  gymTrainersAt,
  leagueStepsOf,
  rivalStepsOf,
  partyFor,
  trainerStatus,
  trainerDef,
  displayName,
} from "../shared/trainers.js";
import { trainerItems } from "../shared/trainer-ai.js";
import { catalog } from "../shared/game-data.js";
import hoenn from "../shared/data/hoenn-trainers.json" with { type: "json" };
import { NATURES, STAT_KEYS } from "../shared/individuals.js";
test("Hoenn trainers have unique IDs, valid explicit moves and held items, and independent gates", () => {
  const gyms = gymLeadersOf("hoenn");
  assert.equal(gyms.length, 8);
  assert.equal(gyms.flatMap((g) => gymTrainersAt(g.id)).length, 57);
  const all = [
    ...gyms,
    ...gyms.flatMap((g) => gymTrainersAt(g.id)),
    ...rivalStepsOf("hoenn"),
  ];
  assert.equal(new Set(all.map((t) => t.id)).size, all.length);
  for (const t of all) {
    assert.equal(
      trainerStatus({ party: [], teamIds: [] }, t.id).state,
      "locked",
    );
    for (const m of partyFor(
      { regionStarters: { hoenn: "Mudkip" } },
      t,
      false,
    )) {
      for (const move of m.moveIds || []) assert.ok(catalog.moves[move], move);
    }
  }
  assert.equal(leagueStepsOf("hoenn").length, 5);
  assert.equal(leagueStepsOf("hoenn")[4].name, "Wallace");
  assert.equal(
    displayName(trainerDef("champion-hoenn"), {}),
    "Champion Wallace",
  );
  assert.deepEqual(trainerItems(gyms[0]), ["potion", "potion"]);
  assert.ok(partyFor({}, gyms[0], false)[0].moveIds.includes("rocktomb"));
  const r = trainerDef("rival-hoenn-1");
  assert.equal(
    partyFor({ regionStarters: { hoenn: "Mudkip" } }, r, false)[0].species,
    "Treecko",
  );
});
test("Hoenn trainer attributes retain Emerald fixed IVs and personality-derived nature, gender and ability", () => {
  assert.equal(
    hoenn.provenance.revision,
    "731ad5bfd6e6f265508d0efcca0ba42f9dcf5881",
  );
  assert.equal(Object.keys(hoenn.provenance.inputs).length, 6);
  const all = [
    ...hoenn.gyms,
    ...Object.values(hoenn.gymTrainers).flat(),
    ...hoenn.rival,
    ...hoenn.league,
    ...hoenn.post,
  ];
  for (const t of all)
    for (const party of t.parties ? Object.values(t.parties) : [t.party])
      for (const m of party) {
        assert.equal(m.nature, NATURES[m.personality % 25]);
        assert.ok(
          STAT_KEYS.every(
            (k) =>
              Number.isInteger(m.ivs[k]) && m.ivs[k] >= 0 && m.ivs[k] <= 31,
          ),
        );
        assert.ok(STAT_KEYS.every((k) => m.evs[k] === 0));
        assert.equal(m.abilitySlot, m.personality & 1);
        assert.equal(
          m.ability,
          catalog.pokemon[m.species.toLowerCase().replace(/[^a-z0-9]/g, "")]
            .abilities[m.abilitySlot],
        );
      }
  // Independent source fixtures: iv=100/200 scales to 12/24, not random IVs.
  assert.deepEqual(
    hoenn.gyms[0].party.map((m) => [
      m.personality,
      m.nature,
      m.ivs.hp,
      m.gender,
      m.ability,
    ]),
    [
      [705656, "Docile", 12, "F", "Rock Head"],
      [1411192, "Quiet", 12, "F", "Rock Head"],
      [2176376, "Lonely", 24, "F", "Sturdy"],
    ],
  );
  assert.ok(
    hoenn.league
      .at(-1)
      .party.every((m) => STAT_KEYS.every((k) => m.ivs[k] === 31)),
  );
  // Tate/Liza keep the source's double-battle PID byte; Rivals still fights singles.
  assert.ok(hoenn.gyms[6].party.every((m) => (m.personality & 255) === 128));
});
