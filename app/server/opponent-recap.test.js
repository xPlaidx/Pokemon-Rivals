import { createRequire } from "node:module";
import test from "node:test";
import assert from "node:assert/strict";
import { Battle as Local } from "@pkmn/sim";
import { armBattleBreakdown, battleBreakdown, opponentRecap } from "../shared/battle-breakdown.js";

const { Battle:Server } = createRequire(import.meta.url)("pokemon-showdown");
for (const [name, Battle] of [["local", Local], ["server", Server]]) {
  test(`opponent recap is PvE-only, post-battle, and shows starting items and observed moves (${name})`, () => {
    const b = armBattleBreakdown(new Battle({formatid:"gen4customgame",seed:[12,6,18,42]}));
    b.setPlayer("p1",{name:"Trainer",team:[{species:"Gengar",level:50,moves:["trick","shadowball"],item:"Choice Scarf",ability:"Levitate"}]});
    b.setPlayer("p2",{name:"Rival",team:[
      {species:"Starmie",level:50,moves:["recover","surf","thunderbolt"],item:"Leftovers",ability:"Natural Cure"},
      {species:"Scizor",level:50,moves:["uturn"],item:"Life Orb",ability:"Swarm"},
    ]});
    const tower={kind:"tower",battle:b};
    assert.equal(opponentRecap(tower),undefined);
    b.makeChoices("move 1","move 1");
    assert.equal(b.p2.active[0].item,"choicescarf");
    assert.equal(opponentRecap(tower),undefined);
    b.win(b.p1);
    const recap=opponentRecap(tower);
    assert.equal(recap.trainer,"Rival");
    assert.equal(recap.pokemon.length,1,"the benched Pokémon stays out of the recap");
    assert.deepEqual(recap.pokemon[0].item,{id:"leftovers",name:"Leftovers"});
    assert.deepEqual(recap.pokemon[0].moves,["Recover"]);
    assert.equal(Object.hasOwn(recap.pokemon[0],"stats"),false);
    assert.deepEqual(opponentRecap({kind:"tournament",tournament:{cup:"johto"},battle:b}),recap);
    assert.equal(opponentRecap({kind:"tournament",tournament:{friend:true},battle:b}),undefined);
    assert.equal(opponentRecap({kind:"tower",facility:"factory",battle:b}),undefined);
    assert.equal(opponentRecap({kind:"trainer",battle:b}),undefined);
    assert.ok(!JSON.stringify(battleBreakdown(b)).includes("Leftovers"),"normal friend breakdown does not leak the starting item");
    b.destroy();
  });
}
