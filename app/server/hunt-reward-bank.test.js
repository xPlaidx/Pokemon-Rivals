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

test("an offline Hunt saves a repeat legendary before paying its bank, even across relaunch", async () => {
  const { createGuestClient, GUEST_KEY } = await import("../src/guest.js");
  const { setup } = await import("./test-support/hoenn-journey.js");
  const { ensureResearch } = await import("../shared/research-quests.js");
  const { regionBadges } = await import("../shared/region-progress.js");
  const { store } = setup();
  const data = JSON.parse(store.getItem(GUEST_KEY));
  const p = data.player;
  p.regionsOpen = ["johto", "hoenn"];
  p.badges.push(...regionBadges("hoenn").slice(0, 7).map(b => b.id));
  p.master = 1;
  p.money = 100;
  p.party.push({ id: "qa-regirock", species: "Regirock", level: 40, xp: 0 });
  ensureResearch(p);
  const legend = p.quests.legends.regirock;
  Object.assign(legend, { discovered: true, firstClaimed: true, caughtCount: 1 });
  store.setItem(GUEST_KEY, JSON.stringify(data));
  const guest = createGuestClient(store);
  await guest.api("quests/encounter", { id: "regirock" });
  const result = await guest.api("catch", { ball: "master", huntRewards: true });
  const bank = result.player.huntRewardBank;
  assert.ok(bank?.amounts.money > 0);
  assert.ok(result.caught.id);
  assert.equal(result.player.party.filter(m => m.species === "Regirock").length, 2);
  assert.equal(result.player.money, 100);
  const relaunched = createGuestClient(store);
  const before = await relaunched.api("me");
  assert.equal(before.huntRewardBank.id, bank.id);
  const payout = await relaunched.api("hunt/finish", { id: bank.id });
  assert.equal(payout.money, 100 + bank.amounts.money);
  assert.equal((await relaunched.api("hunt/finish", { id: bank.id })).money, payout.money);
});
