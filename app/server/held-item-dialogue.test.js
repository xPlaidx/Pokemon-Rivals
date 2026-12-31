import test from "node:test";
import assert from "node:assert/strict";
import {heldItemDialogueFixture} from "./test-support/held-item-dialogue-fixture.js";
import {battleEvents} from "../shared/battle.js";
const texts=events=>events.map(e=>e.text||e.residualText||"").filter(Boolean);
const activation=(events,item)=>events.filter(e=>e.itemActivation?.item===item);
for(const f of ["singles","doubles","ffa","quads"]){
  const viewers=["p1","p2",...(f==="singles"||f==="doubles"?["spectator"]:[])];
  for(const viewer of viewers){
    test(`${f}/${viewer}: actual engine Sitrus, resist and status-curing berries activate once in order`,()=>{
      for(const item of ["Sitrus Berry","Wacan Berry","Lum Berry"]){
        const {next:{events},holder}=heldItemDialogueFixture(f,viewer,item,viewer==="spectator"?"friend":"tower");
        const [a]=activation(events,item);
        assert.ok(a,`${item}: ${JSON.stringify(events)}`);
        assert.equal(activation(events,item).length,1);
        assert.match(a.text,new RegExp("ate its "+item));
        const move=events.find(e=>e.kind==="move"&&e.actor==="p1");
        assert.ok(move.id<a.id);
        if(item==="Sitrus Berry"){
          const hit=events.find(e=>e.kind==="-damage"&&e.target===holder);
          const heal=events.find(e=>e.kind==="-heal"&&e.target===holder);
          assert.ok(hit.id<a.id&&a.id<heal.id);assert.ok(heal.hpAfter>hit.hpAfter);
          assert.equal(heal.residualText,undefined,"berry heal must not repeat the item line");
          assert.equal(a.itemActivation.preDamage,false);
        }else if(item==="Wacan Berry"){
          const hit=events.find(e=>e.kind==="-damage"&&e.target===holder);
          assert.ok(a.id<hit.id);assert.equal(a.itemActivation.preDamage,true);
        }else{
          const inflict=events.find(e=>e.statusChange?.status==="par");
          const cure=events.find(e=>e.statusChange?.status==="");
          assert.ok(inflict.id<a.id&&a.id<cure.id);
        }
      }
    });
    test(`${f}/${viewer}: item healing and recoil have a single public narration at the exact HP event`,()=>{
      for(const item of ["Leftovers","Shell Bell","Life Orb","Black Sludge","Sticky Barb"]){
        const {next:{events},holder}=heldItemDialogueFixture(f,viewer,item);
        const healing=["Leftovers","Shell Bell"].includes(item), kind=healing?"-heal":"-damage";
        const narr=events.filter(e=>e.kind===kind&&e.target===holder&&e.residualText?.includes(item));
        assert.equal(narr.length,1,`${item}: ${JSON.stringify(events)}`);
        assert.match(narr[0].residualText,healing?/restored HP!/:/was hurt by/);
        assert.equal(activation(events,item).length,0,"healing/recoil item must not duplicate its own narrative HP event");
        assert.equal(texts(events).filter(t=>t.includes(item)).length,1);
        if(viewer==="spectator")assert.equal(narr[0].maxhpAfter,100);
      }
    });
    test(`${f}/${viewer}: consumables and status orbs retain item names and timing`,()=>{
      for(const item of ["Focus Sash","Power Herb","Leppa Berry","Custap Berry","Liechi Berry","White Herb","Mental Herb","Jaboca Berry","Toxic Orb","Flame Orb"]){
        const {next:{events},holder}=heldItemDialogueFixture(f,viewer,item);
        if(item.endsWith("Orb")){
          const e=events.find(e=>e.statusChange&&e.statusChange.side===holder);
          assert.ok(e.text.includes(item));assert.equal(e.statusChange.status,item==="Flame Orb"?"brn":"tox");
        }else{
          const a=activation(events,item);
          assert.equal(a.length,1,`${item}: ${JSON.stringify(events)}`);
          assert.match(a[0].text,new RegExp(item));
          if(item==="Focus Sash"){
            const hit=events.find(e=>e.kind==="-damage"&&e.target===holder);
            assert.ok(hit.id<a[0].id);
            assert.ok(hit.hpAfter>0&&hit.hpAfter<=2);
          }
          if(item==="Power Herb"){
            const move=events.find(e=>e.kind==="move"&&e.actor===holder),hit=events.find(e=>e.kind==="-damage");
            assert.ok(move.id<a[0].id&&a[0].id<hit.id);
            assert.equal(a[0].itemActivation.preDamage,true);
          }
        }
      }
    });
  }
}
test("Showdown and custom berry table give actual Oran and Fiwapa narration, while Choice Band stays private",()=>{
  for(const item of ["Oran Berry","Fiwapa Berry","Choice Band"]){
    const {initial,next}=heldItemDialogueFixture("singles","spectator",item);
    assert.equal(activation(initial.events,item).length,0);
    assert.equal(activation(next.events,item).length,item==="Choice Band"?0:1);
    assert.equal(texts(next.events).filter(t=>t.includes(item)).length,item==="Choice Band"?0:1);
  }
});
test("public protocol-only activation examples retain exact type and actor, including Focus Band and Quick Claw",()=>{
  const lines=["|-activate|p1a: Slowbro|item: Quick Claw","|-activate|p2a: Snorlax|item: Focus Band","|-enditem|p3a: Pikachu|Wacan Berry|[weaken]","|-item|p2a: Snorlax|Leftovers|[from] move: Recycle","|-enditem|p2a: Snorlax|Lum Berry|[from] stealeat|[move] Bug Bite|[of] p1a: Slowbro","|-start|p1a: Slowbro|Attract|[from] item: Destiny Knot|[of] p2a: Snorlax"];
  const all=battleEvents({log:lines},"p1");
  assert.deepEqual(all.map(e=>e.itemActivation.item),["Quick Claw","Focus Band","Wacan Berry","Leftovers","Lum Berry","Destiny Knot"]);
  assert.match(all[4].text,/Slowbro ate Snorlax's Lum Berry/);
  assert.match(all[5].text,/Snorlax's Destiny Knot infatuated Slowbro/);
  assert.equal(all[1].itemActivation.preDamage,true);assert.equal(all[2].itemActivation.preDamage,true);
});
test("a private split cannot reveal an item name; ordinary item set and Frisk remain unchanged",()=>{
  const log=["|split|p1","|-activate|p1a: Pikachu|item: Unrevealed","|","|split|p1","|-heal|p1a: Pikachu|15/20|[from] item: Unrevealed","|-heal|p1a: Pikachu|75/100","|split|p1","|-damage|p1a: Pikachu|13/20|[from] item: Unrevealed","|-damage|p1a: Pikachu|65/100","|split|p1","|-status|p1a: Pikachu|brn|[from] item: Unrevealed","|-status|p1a: Pikachu|brn","|-item|p1a: Pikachu|Leftovers","|-item|p2a: Snorlax|Choice Band|[from] ability: Frisk"];
  for(const viewer of ["p1","p2",null]){
    const es=battleEvents({log},viewer);
    assert.ok(!JSON.stringify(es).includes("Unrevealed"));assert.ok(!JSON.stringify(es).includes("Leftovers"));assert.ok(!JSON.stringify(es).includes("Choice Band"));
    assert.equal(es.filter(e=>e.statusChange?.status==="brn").length,1);
  }
});

test("actual Showdown proc: Quick Claw announces before the accelerated move and Focus Band before the surviving hit",async()=>{
 const {createRequire}=await import("node:module"),{Battle}=createRequire(import.meta.url)("pokemon-showdown");
 for(const [item,seed] of [["Quick Claw",1],["Focus Band",25]]){
  const claw=item==="Quick Claw",b=new Battle({formatid:"gen4customgame",seed:[1,2,3,seed]});
  b.setPlayer("p1",{name:"A",team:[{species:claw?"Snorlax":"Mewtwo",level:50,moves:[claw?"tackle":"hyperbeam"],item:claw?item:""}]});
  b.setPlayer("p2",{name:"B",team:[{species:claw?"Pikachu":"Magikarp",level:50,moves:["splash"],item:claw?"":item}]});
  b.makeChoices("move 1","move 1");
  const ev=battleEvents(b,"p1"),[msg]=activation(ev,item),attack=ev.find(e=>e.kind==="move"&&e.actor==="p1"),hit=ev.find(e=>e.kind==="-damage"&&e.target==="p2");
  assert.equal(activation(ev,item).length,1);
  if(claw)assert.ok(msg.id<attack.id);
  else{assert.ok(attack.id<msg.id&&msg.id<hit.id);assert.equal(msg.itemActivation.preDamage,true);assert.equal(b.p2.active[0].hp,1);}
  b.destroy();
 }
});
