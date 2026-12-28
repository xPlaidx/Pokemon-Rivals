import { test } from "node:test";
import assert from "node:assert/strict";
import { applyImpact, applyPresentationEnd, applyHudStatus, reconcileHudSnapshot } from "../src/battle-hud.js";
const geodude = { id: "g", species: "Geodude", hp: 7, maxhp: 30 };
const onix = { id: "o", species: "Onix", hp: 40, maxhp: 40 };
const mankey = { id: "m", species: "Mankey", hp: 25, maxhp: 28 };
test("a trainer's HUD stays on the fainted Pokémon until the next one is sent out", () => {
  const awaiting = { self: false, opponent: false };
  // The newest state already holds Onix while Geodude is still on screen.
  const latest = { self: mankey, opponent: onix };
  let shown = { self: mankey, opponent: geodude };
  // A hit on the player's side does not touch the foe HUD.
  shown = applyImpact(shown, latest, "self", "hit", awaiting);
  assert.equal(shown.opponent.species, "Geodude");
  // The faint empties Geodude's bar instead of flipping to Onix.
  shown = applyImpact(shown, latest, "opponent", "faint", awaiting);
  assert.equal(shown.opponent.species, "Geodude");
  assert.equal(shown.opponent.hp, 0);
  assert.equal(awaiting.opponent, true);
  // Even when the presentation ends first, the HUD waits for the send-out.
  shown = applyPresentationEnd(shown, latest, awaiting);
  assert.equal(shown.opponent.species, "Geodude");
  // The send-out brings Onix's HUD up.
  shown = applyImpact(shown, latest, "opponent", "entry", awaiting);
  assert.equal(shown.opponent.species, "Onix");
  assert.equal(awaiting.opponent, false);
  assert.equal(shown.opponent.hp, 40);
});
test("with no replacement the HUD simply follows the state", () => {
  const awaiting = { self: false, opponent: false };
  const dead = { ...geodude, hp: 0 };
  const latest = { self: mankey, opponent: dead };
  let shown = { self: mankey, opponent: geodude };
  shown = applyImpact(shown, latest, "opponent", "faint", awaiting);
  assert.equal(shown.opponent.hp, 0);
  assert.equal(awaiting.opponent, false);
  shown = applyPresentationEnd(shown, latest, awaiting);
  assert.equal(shown.opponent.species, "Geodude");
});

test("a one-hit KO drains the outgoing Pokémon before its replacement's snapshot is shown", () => {
  const awaiting = { self: false, opponent: false };
  const latest = { self: mankey, opponent: onix };
  let shown = { self: mankey, opponent: { ...geodude, hp: 30 } };
  shown = applyImpact(shown, latest, "opponent", "hit", awaiting, 0);
  assert.equal(shown.opponent.id, geodude.id);
  assert.equal(shown.opponent.species, "Geodude");
  assert.equal(shown.opponent.hp, 0);
  assert.equal(shown.opponent.maxhp, 30);
  assert.equal(latest.opponent.hp, 40, "replacement snapshot stays untouched");
  shown = applyImpact(shown, latest, "opponent", "faint", awaiting);
  assert.equal(shown.opponent.id, geodude.id);
  shown = applyImpact(shown, latest, "opponent", "entry", awaiting);
  assert.equal(shown.opponent.id, onix.id);
  assert.equal(shown.opponent.hp, 40);
});

test("one-hit replacements of the same species retain their distinct identities", () => {
  const next = { ...geodude, id: "g2", hp: 30 };
  const latest = { self: mankey, opponent: next };
  const awaiting = { self: false, opponent: false };
  const shown = applyImpact({ self: mankey, opponent: geodude }, latest, "opponent", "hit", awaiting, 0);
  assert.equal(shown.opponent.id, "g");
  assert.equal(shown.opponent.hp, 0);
  assert.equal(applyImpact(shown, latest, "opponent", "entry", awaiting).opponent.id, "g2");
});

test("ordinary hits retain authoritative HP and a missing drain never guesses replacement damage", () => {
  const awaiting = { self: false, opponent: false };
  const shown = { self: mankey, opponent: geodude };
  const damaged = { ...geodude, hp: 3 };
  assert.equal(applyImpact(shown, { self: mankey, opponent: damaged }, "opponent", "hit", awaiting, 0.1).opponent.hp, 3);
  assert.equal(applyImpact(shown, { self: mankey, opponent: onix }, "opponent", "hit", awaiting).opponent.hp, 7);
});

test("major status follows the narrated battler without changing HP", () => {
  const mon = {...mankey,name:"Queen Beetle"};
  const burned=applyHudStatus(mon,{nick:"Queen Beetle",status:"BRN"});
  assert.equal(burned.status,"brn");
  assert.equal(burned.hp,mon.hp);
  assert.equal(applyHudStatus(burned,{nick:"Other",status:""}),burned);
  assert.equal(applyHudStatus(burned,{nick:"Queen Beetle",status:""}).status,"");
  assert.equal(applyImpact({self:burned},{self:mon},"self","entry",{},null,"tox").self.status,"tox");
});


test("an active choice request repairs missing own status but never leaks or transfers another Pokémon's condition",()=>{
  const mon={id:"a",species:"Heracross",name:"Queen Beetle",hp:90,maxhp:100,status:""};
  const ally={id:"b",species:"Pikachu",name:"Pikachu",hp:90,maxhp:100,status:""};
  const make=(status)=>({side:"p1",self:mon,selfActive:[mon,ally],opponent:{...mon,id:"opponent"},party:[{...mon,active:true},{...ally,active:true}],request:{active:[{},{}],side:{id:"p1",pokemon:[{ident:"p1: Queen Beetle",active:true,condition:"90/100 "+status},{ident:"p1: Pikachu",active:true,condition:"90/100"}]}}});
  for(const status of ["brn","psn","tox","slp","par","frz"]){
    const original=make(status),result=reconcileHudSnapshot(original);
    assert.equal(result.self.status,status);assert.equal(result.selfActive[0].status,status);
    assert.equal(result.selfActive[1].status,"");assert.equal(result.opponent.status,"");assert.equal(original.self.status,"");
  }
  for(const mod of [
    b=>b.request.side.id="p2", b=>b.request.wait=true, b=>b.ended=true,b=>b.spectator=true,
    b=>b.request.side.pokemon[0].active=false, b=>b.party[0].active=false,b=>b.party[0].id="different",
    b=>b.request.side.pokemon[0].condition="89/100 brn",b=>b.request.side.pokemon[0].ident="p1: Different",
    b=>b.events=[{statusChange:{side:"p1",nick:"Queen Beetle",status:""}}],
  ]){const b=make("brn");mod(b);assert.equal(reconcileHudSnapshot(b).self.status,"");}
  const cured=make("");assert.equal(reconcileHudSnapshot(cured).self.status,"");
  const already=make("brn");already.self={...mon,status:"par"};assert.equal(reconcileHudSnapshot(already).self.status,"par");
});
