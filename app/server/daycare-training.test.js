import test from "node:test";
import assert from "node:assert/strict";
import { eggMovesOf, daycareTransferMoves, daycareTrainingOffers, isDaycareTraining, reviewDaycareTraining, setDaycareMode, depositDaycare, swapDaycare,
  withdrawDaycare, daycareEggs, daycareTick, daycareNextEgg, collectDaycareEgg, HOUR } from "../shared/eggs.js";
import { battleSafeBlock, setPartyLock } from "../shared/battle-safe.js";
import { manageMoves } from "../shared/pokemon-growth.js";
import { canLearnTM } from "../shared/mart.js";

const now = Date.UTC(2026, 11, 13);
function fixture(matching = false) {
  const p = { simulated: true, trainerId: "training-test", party: [
    { id:"leaf", species:"Bulbasaur", gender:"F", level:100, moveIds:["vinewhip","charm","tackle","growl"] },
    { id:"partner", species:matching ? "Bulbasaur" : "Eevee", gender:matching ? "M" : "F", level:100,
      moveIds:["curse","tackle","growl","quickattack"], learnedMoveIds:["lightscreen"] },
    { id:"starter", species:"Pidgey", gender:"M", level:100, moveIds:["gust"] },
  ], teamIds:["leaf","partner","starter"] };
  depositDaycare(p, "leaf", 0, now, "a"); depositDaycare(p, "partner", 0, now, "b");
  return p;
}
test("same-gender Pokémon of different species can both share equipped moves without breeding", () => {
  const p = fixture(), pair = p.daycare.pairs[0];
  assert.equal(isDaycareTraining(p, pair), true);
  const offers = daycareTrainingOffers(p, pair);
  assert.deepEqual(offers, [{id:"leaf",donor:"partner",move:"curse"}, {id:"partner",donor:"leaf",move:"charm"}]);
  assert.equal(daycareNextEgg(p, 0, now), null);
  daycareTick(p, now + 40 * HOUR);
  assert.equal(daycareEggs(pair).length, 0);
  reviewDaycareTraining(p, 0, offers.map(row => ({ ...row, equip: row.id === "leaf" ? "charm" : null })));
  assert.deepEqual(p.party[0].moveIds, ["vinewhip","curse","tackle","growl"]);
  assert.deepEqual(p.party[1].moveIds, ["curse","tackle","growl","quickattack"]);
  assert.ok(p.party[1].learnedMoveIds.includes("charm"));
  assert.deepEqual(p.party[1].daycareMoveIds, ["charm"]);
  assert.deepEqual(daycareTrainingOffers(p, pair), []);
  withdrawDaycare(p, "partner", now + 40 * HOUR);
  manageMoves(p, {id:"partner", move:"charm", replace:"growl"});
  assert.ok(p.party[1].moveIds.includes("charm"));
});
test("a level-up move can pass to a recipient whose egg learnset includes it", () => {
  const donor = {id:"bulba", species:"Bulbasaur", level:24, moveIds:["vinewhip"]};
  const recipient = {id:"chiko", species:"Chikorita", level:5, moveIds:["tackle"]};
  assert.deepEqual(daycareTransferMoves(recipient, donor), ["vinewhip"]);
  assert.deepEqual(daycareTransferMoves(recipient, {...donor, moveIds:["tackle"], learnedMoveIds:["vinewhip"]}), []);
});

test("Snorlax can pass Belly Drum to Azumarill via Marill's egg learnset, but not to Azurill", () => {
  const donor = {id:"snorlax", species:"Snorlax", level:50, moveIds:["bellydrum"]};
  const recipient = {id:"azumarill", species:"Azumarill", level:25, moveIds:["tackle"]};
  const p = {party:[donor,recipient], teamIds:[], daycare:{pairs:[{a:donor.id,b:recipient.id,mode:"training"}]}};
  const offers = daycareTrainingOffers(p, p.daycare.pairs[0]);
  assert.deepEqual(offers, [{id:recipient.id, donor:donor.id, move:"bellydrum"}]);
  assert.deepEqual(daycareTransferMoves({...recipient,species:"Azurill"},donor), []);
  reviewDaycareTraining(p, 0, offers.map(offer => ({...offer, equip:null})));
  assert.deepEqual(recipient.moveIds, ["tackle"]);
  assert.deepEqual(recipient.daycareMoveIds, ["bellydrum"]);
  assert.ok(recipient.learnedMoveIds.includes("bellydrum"));
  assert.equal(eggMovesOf("Azurill").includes("bellydrum"), false);
});

test("training accepts an egg move that is also a level-up move without changing hatch eligibility", () => {
  const donor = {id:"infernape", species:"Infernape", level:60, moveIds:["flareblitz"]};
  const recipient = {id:"growlithe", species:"Growlithe", level:15, moveIds:["bite"]};
  assert.ok(daycareTransferMoves(recipient, donor).includes("flareblitz"));
  assert.ok(!daycareTransferMoves({...recipient, learnedMoveIds:["flareblitz"]}, donor).includes("flareblitz"));
  assert.ok(!eggMovesOf("Growlithe").includes("flareblitz"));
});

test("Pelipper cannot pass Roost to TM-only Crobat or Gliscor", () => {
  const donor = {id:"pelipper", species:"Pelipper", level:50, moveIds:["roost"]};
  for (const species of ["Crobat", "Gliscor"]) {
    assert.equal(canLearnTM(species, "tm51"), true);
    assert.deepEqual(daycareTransferMoves({id:species, species, level:50, moveIds:[]}, donor), []);
  }
});

test("invalid, duplicate and stale choices never apply any part of training", () => {
  const p = fixture(), pair = p.daycare.pairs[0];
  const offers = daycareTrainingOffers(p, pair).map(row => ({...row,equip:"growl"}));
  const before = structuredClone(p.party);
  assert.throws(() => reviewDaycareTraining(p, 0, [offers[0], {...offers[1], equip:"add"}]), /replace/);
  assert.throws(() => reviewDaycareTraining(p, 0, [offers[0], {...offers[1], move:"surf"}]), /changed/);
  assert.throws(() => reviewDaycareTraining(p, 0, [offers[0], offers[0]]), /changed/);
  assert.deepEqual(p.party,before);
  p.party[0].moveIds[1] = "tackle";
  assert.throws(() => reviewDaycareTraining(p, 0, offers), /changed/);
});
test("breeding pairs can switch to training without losing waiting eggs, then resume breeding", () => {
  const p = fixture(true), pair = p.daycare.pairs[0];
  assert.equal(isDaycareTraining(p, pair), false);
  assert.ok(daycareNextEgg(p, 0, now));
  pair.eggs.push({ species:"Bulbasaur", tier:"common", nature:"Hardy", ivs:{ hp:31 } });
  setDaycareMode(p, 0, "training", now);
  assert.equal(daycareNextEgg(p, 0, now), null);
  daycareTick(p, now + 40 * HOUR);
  assert.equal(daycareEggs(pair).length, 1);
  assert.equal(collectDaycareEgg(p, 0, now + 40 * HOUR).species,"Bulbasaur");
  setDaycareMode(p, 0, "breed", now + 40 * HOUR);
  assert.ok(daycareNextEgg(p, 0, now + 40 * HOUR));
});

test("swapping the last party member is atomic, preserves the other slot and waiting eggs, and resets compatibility", () => {
  const p = fixture(true), pair = p.daycare.pairs[0];
  setDaycareMode(p, 0, "training", now);
  pair.eggs.push({species:"Bulbasaur",tier:"common"});
  p.party[0].daycareXpFraction = 0.5;
  const before = structuredClone(p);
  assert.throws(() => swapDaycare(p,"starter",0,"a","partner",now), /slot changed/);
  assert.throws(() => swapDaycare(p,"partner",0,"a","leaf",now), /already at the Day Care/);
  assert.deepEqual(p,before);
  assert.equal(swapDaycare(p,"starter",0,"a","leaf",now),pair);
  assert.deepEqual(p.teamIds,["leaf"]);
  assert.equal(pair.a,"starter");
  assert.equal(pair.b,"partner");
  assert.equal(partyMember(p,"leaf").daycareFrom,undefined);
  assert.equal(partyMember(p,"starter").daycareFrom,100);
  assert.equal(pair.mode,undefined);
  assert.deepEqual(daycareEggs(pair),[{species:"Bulbasaur",tier:"common"}]);
});

const partyMember = (p,id) => p.party.find(mon => mon.id === id);
test("active battles block party swaps but let two stored Pokémon exchange places", () => {
  const p = fixture();
  p.party.push({id:"boxed",species:"Caterpie",level:12,moveIds:["tackle"]});
  setPartyLock(true);
  try {
    assert.ok(battleSafeBlock(p,"daycare/swap",{id:"starter"}));
    assert.throws(() => swapDaycare(p,"starter",0,"b","partner",now), /during a battle/);
    assert.equal(battleSafeBlock(p,"daycare/swap",{id:"boxed"}),null);
    swapDaycare(p,"boxed",0,"b","partner",now);
    assert.equal(p.daycare.pairs[0].b,"boxed");
    assert.deepEqual(p.teamIds,["starter"]);
  } finally { setPartyLock(false); }
});
