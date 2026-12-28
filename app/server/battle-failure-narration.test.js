import test from "node:test";
import assert from "node:assert/strict";
import { Battle as LocalBattle } from "@pkmn/sim";
import showdown from "pokemon-showdown";
import { battleEvents } from "../shared/battle.js";
import { doublesMoveImpacts } from "../src/doubles-move-impacts.js";

for (const [label, Battle] of [["guest", LocalBattle], ["server", showdown.Battle]]) {
  for (const move of ["sleeptalk", "snore", "endeavor"]) {
    test(`${label}: False Swipe hits before opponent's failed ${move}, each with its own action boundary`, () => {
      const b = new Battle({ formatid: "gen4customgame", seed: [1,2,3,4] });
      b.setPlayer("p1", { name: "A", team: [{species:"Scyther",moves:["falseswipe"],level:50}] });
      b.setPlayer("p2", { name: "B", team: [{species:"Snorlax",moves:[move],level:50}] });
      const hp = b.p2.active[0].hp;
      b.makeChoices("move 1", "move 1");
      const events=battleEvents(b,"p1");
      const own=events.findIndex(e=>e.kind==="move"&&e.actor==="p1");
      const other=events.findIndex(e=>e.kind==="move"&&e.actor==="p2");
      assert.ok(own>=0&&other>own);
      const first=events.slice(own+1,other);
      const second=events.slice(other+1);
      assert.ok(first.some(e=>e.kind==="-damage"&&e.target==="p2"));
      assert.ok(!first.some(e=>e.kind==="-fail"));
      assert.ok(second.some(e=>e.kind==="-fail"));
      if(move!=="endeavor")assert.equal(events[other].still,true);
      assert.ok(b.p2.active[0].hp<hp);
      assert.equal(doublesMoveImpacts(events[own],events.slice(own+1)).miss,false);
      assert.equal(doublesMoveImpacts(events[other],second).miss,true);
      b.destroy();
    });
  }
  test(`${label}: False Swipe still hits at one HP, cannot faint the target`,()=>{
    const b=new Battle({formatid:"gen4customgame",seed:[1,2,3,4]});
    b.setPlayer("p1",{name:"A",team:[{species:"Scyther",moves:["falseswipe"],level:50}]});
    b.setPlayer("p2",{name:"B",team:[{species:"Snorlax",moves:["splash"],level:50}]});
    b.p2.active[0].hp=1;
    b.makeChoices("move 1","move 1");
    assert.equal(b.p2.active[0].hp,1);
    const ev=battleEvents(b,"p2");
    assert.ok(ev.some(e=>e.kind==="-damage"&&e.hpAfter===1&&e.target==="p2"));
    assert.ok(!ev.some(e=>e.kind==="-fail"));
    b.destroy();
  });
  test(`${label}: a genuinely immune target still reports immunity`,()=>{
    const b=new Battle({formatid:"gen4customgame",seed:[1,2,3,4]});
    b.setPlayer("p1",{name:"A",team:[{species:"Scyther",moves:["falseswipe"],level:50}]});
    b.setPlayer("p2",{name:"B",team:[{species:"Gastly",moves:["splash"],level:50}]});
    const hp=b.p2.active[0].hp;
    b.makeChoices("move 1","move 1");
    const ev=battleEvents(b,"p1");
    assert.ok(ev.some(e=>e.kind==="-immune"&&e.target==="p2"));
    assert.equal(b.p2.active[0].hp,hp);
    b.destroy();
  });
}
