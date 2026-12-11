import assert from "node:assert/strict";
import test from "node:test";
import { markHuntRewardEncounter, withHuntRewards, creditHuntBank, holdHuntTrainerXp } from "../shared/hunt-reward-bank.js";

const opts = {
  moneyCap: 999999, stackMax: 999,
  addTrainerXP: (p, n) => { p.trainerXP += n; },
};
test("hunt rewards survive reload and pay exactly once without delaying catches or Pokémon EXP", () => {
  const p = { encounter:{id:"wild-1",area:"route-103"}, party:[{xp:0}], money:50, research:3,
    trainerXP:20, great:1, items:{levelball:2}, pokemonCandies:{}, fossils:{found:[],held:[]} };
  markHuntRewardEncounter(p, "wild", true);
  p.items.levelball--;
  withHuntRewards(p, () => {
    p.party[0].xp += 17;
    p.party.push({id:"caught"});
    p.money += 10;
    p.research += 4;
    p.items.rarecandy = 1;
    p.pokemonCandies.Magikarp = 2;
    p.great++;
    p.fossils.found.push("claw");
    p.fossils.held.push("claw");
    assert.equal(holdHuntTrainerXp(p, 12, "research"), true);
  });
  assert.deepEqual(p.party, [{xp:17},{id:"caught"}]);
  assert.deepEqual([p.money,p.research,p.great,p.trainerXP,p.items,p.pokemonCandies,p.fossils.held],
    [50,3,1,20,{levelball:1},{},[]]);
  assert.equal(holdHuntTrainerXp(p, 1, "unrelated"), false);
  const reloaded = JSON.parse(JSON.stringify(p));
  reloaded.encounter = {id:"wild-2"};
  markHuntRewardEncounter(reloaded, "wild", true);
  withHuntRewards(reloaded, () => { reloaded.money += 5; reloaded.items.rarecandy = 1; });
  assert.equal(reloaded.money, 50);
  assert.equal(creditHuntBank(reloaded, "wrong-hunt", opts), false);
  assert.equal(creditHuntBank(reloaded, "wild-1", opts), true);
  assert.equal(creditHuntBank(reloaded, "wild-1", opts), false);
  assert.deepEqual([reloaded.money,reloaded.research,reloaded.great,reloaded.items,reloaded.pokemonCandies,reloaded.fossils.held,reloaded.trainerXP],
    [65,7,2,{levelball:1,rarecandy:2},{Magikarp:2},["claw"],32]);
});
test("non-hunt encounters, trainer battles and simulated saves do not bank rewards by accident", () => {
  for (const [kind, enabled, simulated] of [["trainer",true,false],["wild",false,false],["wild",true,true]]) {
    const p = { encounter:{id:"wild-1"}, items:{}, simulated };
    markHuntRewardEncounter(p,kind,enabled);
    withHuntRewards(p,() => { p.items.rarecandy = 1; });
    assert.equal(p.items.rarecandy,1);
    assert.equal(p.huntRewardBank,undefined);
  }
});
