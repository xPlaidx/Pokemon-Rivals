import test from "node:test";
import assert from "node:assert/strict";
import { daycareTrainingOffers, isDaycareTraining, reviewDaycareTraining, setDaycareMode, depositDaycare,
  withdrawDaycare, daycareEggs, daycareTick, daycareNextEgg, collectDaycareEgg, HOUR } from "../shared/eggs.js";
import { manageMoves } from "../shared/pokemon-growth.js";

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
