import { test } from "node:test";
import assert from "node:assert/strict";
import { Battle, Dex } from "@pkmn/sim";
import { valuesFor } from "../shared/pokemon-details.js";
import { snapshot } from "../shared/battle.js";
test("displayed Gen III stats match the simulator and events identify attacker/target without HP leakage", () => {
  const c = {
    species: "Bulbasaur",
    level: 16,
    nature: "Modest",
    ivs: { hp: 17, atk: 20, def: 31, spa: 30, spd: 25, spe: 9 },
    evs: { hp: 40, atk: 0, def: 20, spa: 100, spd: 4, spe: 8 },
  };
  const b = new Battle({ formatid: "gen3customgame" });
  b.setPlayer("p1", {
    name: "A",
    team: [{ ...c, ability: "Overgrow", moves: ["tackle"] }],
  });
  b.setPlayer("p2", {
    name: "B",
    team: [{ species: "Rattata", level: 16, moves: ["tackle"] }],
  });
  const displayed = valuesFor(c, Dex.mod("gen3")),
    actual = b.p1.active[0];
  assert.equal(displayed.stats.hp, actual.maxhp);
  for (const key of ["atk", "def", "spa", "spd", "spe"])
    assert.equal(displayed.stats[key], actual.storedStats[key]);
  b.choose("p1", "move 1");
  b.choose("p2", "move 1");
  const view = snapshot(b, "p2");
  assert.equal(view.side, "p2");
  assert.equal(view.events.filter((e) => e.kind === "move").length, 2);
  assert.ok(view.events.some((e) => e.kind === "-damage"));
  assert.ok(view.events.every((e) => !("hp" in e)));
  assert.equal(new Set(view.events.map((e) => e.id)).size, view.events.length);
  b.destroy();
});
