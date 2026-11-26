import test from "node:test";
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import data from "../shared/data/hoenn-route-trainers.json" with { type: "json" };
import { trainersAt, trainerDef, partyFor } from "../shared/trainers.js";
import { areaFor } from "../shared/expeditions.js";
import { catalog } from "../shared/game-data.js";
import { CLASS_VALUES } from "../shared/money.js";
import { createGuestClient } from "../src/guest.js";

test("Hoenn locations carry every Emerald single-battle trainer, with the cartridge party, a portrait and a prize", () => {
  const all = Object.values(data.areas).flat();
  assert.equal(all.length, 417);
  assert.equal(new Set(all.map((t) => t.id)).size, all.length);
  assert.equal(trainersAt("hoenn-route-102").length, 4);
  assert.ok(trainersAt("hoenn-route-103").some((t) => t.double) && trainersAt("hoenn-route-103").some((t) => !t.double), "singles beside the double pair");
  for (const [area, list] of Object.entries(data.areas)) {
    assert.ok(areaFor(area), area);
    for (const entry of list) {
      const t = trainerDef(entry.id);
      assert.deepEqual([t.kind, t.area, t.region], ["route", area, "hoenn"], entry.id);
      assert.ok(t.party.length >= 1 && t.party.length <= 6, entry.id);
      for (const m of t.party) assert.ok(catalog.pokemon[m.species.toLowerCase().replace(/[^a-z0-9]/g, "")] && m.level >= 2 && m.level <= 100 && m.ability, `${entry.id} ${m.species}`);
      for (const move of t.party.flatMap((m) => m.moveIds || [])) assert.ok(catalog.moves[move], `${entry.id}: ${move}`);
      assert.ok(existsSync(new URL(`../public/emerald/trainers/${t.pic}.png`, import.meta.url)), `${entry.id} ${t.pic}`);
      assert.ok(CLASS_VALUES[t.class], `${t.class} has a prize value`);
    }
  }
});

test("a Hoenn route trainer can be battled, and rematches bring a stronger Match Call party when there is one", () => {
  let raw;
  const c = createGuestClient({ getItem: () => raw || null, setItem: (k, v) => (raw = v) }, { simulated: true });
  c.start("Bulbasaur");
  const first = Object.values(data.areas).flat().find((t) => t.tiers);
  assert.ok(first, "some trainers have later parties");
  const started = c.api("trainer/battle", { id: first.id });
  assert.equal(started.battle.kind, "trainer");
  const def = trainerDef(first.id), player = { trainer: { xp: 0 }, trainerBattles: { trainers: { [def.id]: { wins: 1 } } } };
  assert.ok(partyFor(player, def, true)[0].level >= def.party[0].level);
});
