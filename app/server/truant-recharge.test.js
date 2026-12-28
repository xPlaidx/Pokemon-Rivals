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

// Exercise the base engine's actual switch and residual callbacks; don't
// manually clear the volatile in the test or fake a turn.
for (const [label, Battle, dex] of [["local", LocalBattle, localDex], ["server", online.Battle, online.Dex]]) {
  const slaking = () => ({ species: "Slaking", ability: "Truant", moves: ["tackle", "gigaimpact"], level: 50 });
  const partner = () => ({ species: "Pikachu", moves: ["splash"], level: 50 });
  const wall = () => ({ species: "Shuckle", moves: ["splash"], level: 100 });
  const turn = (b, a, foe = "move 1") => {
    assert.equal(b.choose("p1", a), true);
    assert.equal(b.choose("p2", foe), true);
  };
  const slakingActions = b => b.log.filter(line => /^\|(move|cant)\|p1[a-b]: Slaking\|/.test(line));
  test(`${label}: Slaking acts, switches out on loafing turn, returns and acts immediately`, () => {
    // Prime the ability cache before applying the patch, like a live server
    // loading species and moves early.
    dex.mod("gen4").abilities.get("truant");
    applyTruantRechargeFix(dex);
    const b = new Battle({formatid:"gen4customgame",seed:[1,2,3,4]});
    try {
      b.setPlayer("p1",{name:"A",team:[slaking(),partner()]});
      b.setPlayer("p2",{name:"B",team:[wall()]});
      turn(b,"move 1"); assert.ok(b.p1.active[0].volatiles.truant);
      turn(b,"switch 2"); turn(b,"switch 2");
      assert.equal(b.p1.active[0].species.name,"Slaking");
      assert.ok(!b.p1.active[0].volatiles.truant);
      turn(b,"move 1");turn(b,"move 1");turn(b,"move 1");
      const actions=slakingActions(b);assert.equal(actions.length,4);
      assert.match(actions[0],/Tackle/);assert.match(actions[1],/Tackle/);
      assert.match(actions[2],/Truant/);assert.match(actions[3],/Tackle/);
    }finally{b.destroy();}
  });
  test(`${label}: a fresh bench Slaking enters and moves before its first loaf`, () => {
    applyTruantRechargeFix(dex);
    const b = new Battle({formatid:"gen4customgame",seed:[3,2,1,4]});
    try {
      b.setPlayer("p1",{name:"A",team:[partner(),slaking()]});
      b.setPlayer("p2",{name:"B",team:[wall()]});
      turn(b,"switch 2");turn(b,"move 1");turn(b,"move 1");
      const actions=slakingActions(b);
      assert.equal(actions.length,2);assert.match(actions[0],/Tackle/);assert.match(actions[1],/Truant/);
    }finally{b.destroy();}
  });
  test(`${label}: Doubles slot swap does not advance Truant on arrival`, () => {
    applyTruantRechargeFix(dex);
    const b = new Battle({formatid:"gen4doublescustomgame",seed:[1,3,2,4]});
    try {
      b.setPlayer("p1",{name:"A",team:[slaking(),partner(),{species:"Magikarp",moves:["splash"],level:50}]});
      b.setPlayer("p2",{name:"B",team:[wall(),{species:"Walrein",moves:["splash"],level:100}]});
      const foe="move 1, move 1";
      turn(b,"move 1 1, move 1",foe);
      turn(b,"switch 3, move 1",foe);turn(b,"switch 3, move 1",foe);
      assert.ok(!b.p1.active[0].volatiles.truant);
      turn(b,"move 1 1, move 1",foe);turn(b,"move 1 1, move 1",foe);turn(b,"move 1 1, move 1",foe);
      const actions=slakingActions(b);assert.equal(actions.length,4);
      assert.match(actions[0],/Tackle/);assert.match(actions[1],/Tackle/);
      assert.match(actions[2],/Truant/);assert.match(actions[3],/Tackle/);
    }finally{b.destroy();}
  });
}
