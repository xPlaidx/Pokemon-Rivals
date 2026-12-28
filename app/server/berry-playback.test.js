import test from "node:test";
import assert from "node:assert/strict";
import { berryPlaybackFixture } from "./test-support/berry-playback-fixture.js";

for(const format of ["singles","doubles","ffa","quads"]){
  for(const viewer of ["p1","p2",...(["singles","doubles"].includes(format)?["spectator"]:[])]){
    test(`${format}/${viewer}: damage -> berry -> restored HP, one event per split`,()=>{
      const {initial,next,rawLog}=berryPlaybackFixture(format,viewer);
      const move=next.events.find(e=>e.kind==="move"&&e.move==="Thunderbolt");
      const hits=next.events.filter(e=>e.kind==="-damage"&&e.target==="p2");
      const heals=next.events.filter(e=>e.kind==="-heal"&&e.target==="p2");
      const berries=next.events.filter(e=>e.itemActivation?.item==="Sitrus Berry");
      assert.equal(hits.length,1);
      assert.equal(heals.length,1);
      assert.equal(berries.length,1);
      const [hit]=hits,[heal]=heals,[berry]=berries;
      assert.ok(move.id < hit.id && hit.id < berry.id && berry.id < heal.id);
      assert.equal(berry.itemActivation.preDamage,false);
      assert.ok(hit.hpAfter<heal.hpAfter);
      const rawHeal=rawLog.find(l=>l.includes("|-heal|p2a: Snorlax|")).split("|")[3];
      const [hp,max]=rawHeal.split("/").map(Number);
      assert.equal(heal.hpAfter,viewer==="p2"?hp:Math.ceil(hp/max*100));
      assert.equal(heal.maxhpAfter,viewer==="p2"?max:100);
      const target=next.seats?.find(s=>s.side==="p2")?.active || (viewer==="p2"?next.self:next.opponent);
      assert.equal(heal.hpAfter,target.hp);
      assert.equal(heal.actorSlot,"a");
    });
    test(`${format}/${viewer}: Wacan Berry weakens attack before damage and never heals`,()=>{
      const {next}=berryPlaybackFixture(format,viewer,"Wacan Berry");
      const move=next.events.find(e=>e.kind==="move"&&e.move==="Thunderbolt");
      const berry=next.events.find(e=>e.itemActivation?.item==="Wacan Berry");
      const damage=next.events.find(e=>e.kind==="-damage"&&e.target==="p2");
      assert.equal(berry.itemActivation.preDamage,true);
      assert.ok(move.id<berry.id&&berry.id<damage.id);
      assert.equal(next.events.filter(e=>e.kind==="-heal"&&e.target==="p2").length,0);
    });
  }
}

for(const format of ["singles","doubles","ffa","quads"]){
  test(`${format}: a mid-Fury Swipes Sitrus Berry retains later hit events in engine order`,()=>{
    const {next}=berryPlaybackFixture(format,"p1","Sitrus Berry","friend",true);
    const hpEvents=next.events.filter(e=>e.target==="p2"&&["-damage","-heal"].includes(e.kind));
    assert.deepEqual(hpEvents.slice(0,3).map(e=>e.kind),["-damage","-heal","-damage"]);
    assert.ok(hpEvents[0].hpAfter<hpEvents[1].hpAfter&&hpEvents[1].hpAfter>hpEvents[2].hpAfter);
    assert.equal(next.events.filter(e=>e.itemActivation?.item==="Sitrus Berry").length,1);
  });
}
