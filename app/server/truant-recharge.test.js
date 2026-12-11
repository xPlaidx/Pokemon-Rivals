import test from "node:test";
import assert from "node:assert/strict";
import { Battle as LocalBattle, Dex as localDex } from "@pkmn/sim";
import online from "pokemon-showdown";
import { applyTruantRechargeFix } from "../shared/truant-recharge.js";

for (const [label, Battle, dex] of [["local", LocalBattle, localDex], ["server", online.Battle, online.Dex]]) {
  test(`${label}: Truant overlaps recharge and continues alternating`, () => {
    applyTruantRechargeFix(dex);
    const b = new Battle({ formatid: "gen4customgame", seed: [1, 2, 3, 4] });
    b.setPlayer("p1", { name: "A", team: [{ species: "Slaking", ability: "Truant", moves: ["gigaimpact", "tackle"], level: 50 }] });
    b.setPlayer("p2", { name: "B", team: [{ species: "Shuckle", moves: ["splash"], level: 100 }] });
    for (const choice of ["move 1", "move 1", "move 2", "move 2"]) {
      assert.equal(b.choose("p1", choice), true);
      assert.equal(b.choose("p2", "move 1"), true);
    }
    const actions = b.log.filter(line => line.startsWith("|move|p1") || line.startsWith("|cant|p1"));
    assert.equal(actions.length, 4);
    assert.match(actions[0], /Giga Impact/);
    assert.match(actions[1], /recharge/);
    assert.match(actions[2], /Tackle/);
    assert.match(actions[3], /Truant/);
    b.destroy();
  });
}
