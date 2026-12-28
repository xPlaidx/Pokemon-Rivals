import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { classValue, trainerPrize, PLATINUM_CLASS_VALUES, CLASS_VALUES, DEFAULT_CLASS_VALUE } from "../shared/money.js";

const load = (f) => JSON.parse(readFileSync(new URL(`../shared/data/${f}`, import.meta.url), "utf8"));
const trainers = (o, out = []) => {
  if (Array.isArray(o)) o.forEach((x) => trainers(x, out));
  else if (o && typeof o === "object") {
    if (typeof o.class === "string" && Array.isArray(o.party)) out.push(o);
    Object.values(o).forEach((x) => trainers(x, out));
  }
  return out;
};
const sinnoh = [...trainers(load("sinnoh-trainers.json")), ...trainers(load("sinnoh-route-trainers.json"))];

test("every Sinnoh trainer class has a Platinum prize value, so none pays the default", () => {
  assert.ok(sinnoh.length > 300);
  for (const t of sinnoh) {
    assert.equal(t.region, "sinnoh", `${t.id} is tagged sinnoh`);
    assert.ok(t.class in PLATINUM_CLASS_VALUES, `${t.class} (${t.id}) has a Platinum value`);
  }
});

test("Sinnoh trainers pay Platinum's per-class values: 4 x last level x class value", () => {
  const def = (cls, level, region = "sinnoh") => ({ class: cls, region, party: [{ level: 1 }, { level }] });
  assert.equal(trainerPrize(def("Veteran", 40)), 4 * 40 * 20);
  assert.equal(trainerPrize(def("Gym Leader", 30)), 4 * 30 * 30, "Platinum Gym Leaders are 30, not Emerald's 25");
  assert.equal(trainerPrize(def("Champion", 60)), 4 * 60 * 50);
  assert.equal(trainerPrize(def("Rival", 20)), 4 * 20 * 25, "Platinum's rival is 25, not Emerald's 15");
  assert.equal(trainerPrize(def("Galactic Grunt", 25)), 4 * 25 * 10);
  assert.equal(trainerPrize(def("Ace Trainer", 30)), 4 * 30 * 15, "Platinum's Ace Trainer is 15, not Emerald's 12");
  assert.equal(trainerPrize(def("Cyclist", 20)), 4 * 20 * 8);
});

test("Team Galactic's Commander, Galactic Quinn and Grunt classes pay Platinum's 20, 45 and 10", () => {
  const def = (cls) => ({ class: cls, region: "sinnoh", party: [{ level: 40 }] });
  assert.equal(trainerPrize(def("Commander")), 4 * 40 * 20);
  assert.equal(trainerPrize(def("Galactic Quinn")), 4 * 40 * 45);
  assert.equal(trainerPrize(def("Galactic Grunt")), 4 * 40 * 10);
});

test("classes new to Platinum no longer pay the default", () => {
  for (const c of ["Veteran", "Cyclist", "Galactic Grunt", "Jogger", "Breeder", "Artist", "Socialite", "Pi", "Rancher"]) {
    assert.notEqual(classValue(c, "sinnoh"), DEFAULT_CLASS_VALUE, `${c} differs from the default`);
  }
});

test("other regions keep their own tables, even for a class Platinum also has", () => {
  assert.equal(classValue("Gym Leader"), 25);
  assert.equal(classValue("Gym Leader", "hoenn"), 25);
  assert.equal(classValue("Rival", "johto"), CLASS_VALUES.Rival);
  assert.equal(classValue("Veteran", "hoenn"), DEFAULT_CLASS_VALUE);
  assert.equal(trainerPrize({ class: "Hiker", region: "hoenn", party: [{ level: 10 }] }), 4 * 10 * 10);
  assert.equal(trainerPrize({ class: "Hiker", region: "sinnoh", party: [{ level: 10 }] }), 4 * 10 * 8);
});

test("a class missing from Platinum's table falls back to Emerald's value in Sinnoh", () => {
  assert.equal(classValue("Team Aqua", "sinnoh"), CLASS_VALUES["Team Aqua"]);
  assert.equal(classValue("Nobody", "sinnoh"), DEFAULT_CLASS_VALUE);
});
