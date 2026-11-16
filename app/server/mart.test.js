import { test } from "node:test";
import assert from "node:assert/strict";
import { trainerPrize, wildPrize, addMoney, loseMoney, MONEY_CAP, payInMoney, pointsToMoney, classValue } from "../shared/money.js";
import { MART, buyItem, sellItem, martLock, martView, teachTM, canLearnTM, TM_MOVES } from "../shared/mart.js";
import { TMS, tmId } from "../shared/mart-data.js";
import { ITEMS, ensureItems, useGrowthItem, vitaminRoom } from "../shared/items.js";
import { awardTrainerWin, recordTrainerLoss, gymLeaders } from "../shared/trainers.js";
import { trainerThreshold } from "../shared/trainer-progress.js";
import { chainViews, questGoals, ensureResearch } from "../shared/research-quests.js";

const player = (over = {}) => {
  const p = {
    name: "Mart",
    party: [{ id: "a", species: "Pikachu", level: 20, xp: 0, moveIds: ["thundershock", "growl", "tailwhip", "quickattack"] }],
    teamIds: ["a"],
    tickets: 0,
    balls: 0,
    great: 0,
    ultra: 0,
    money: 0,
    research: 0,
    items: {},
    badges: [],
    trainer: { xp: trainerThreshold(5) },
    pokedex: { caught: [], seen: [] },
    ...over,
  };
  ensureItems(p);
  return p;
};

test("Emerald's prize formula: 4 x last Pokémon's level x class value", () => {
  assert.equal(classValue("Gym Leader"), 25);
  assert.equal(classValue("Youngster"), 4);
  assert.equal(classValue("Champion"), 50);
  assert.equal(classValue("Burglar"), 22, "Kanto-only classes use FireRed's value");
  assert.equal(classValue("Nobody"), 5, "unlisted classes use Emerald's default");
  assert.equal(trainerPrize({ class: "Youngster" }, [{ level: 5 }]), 80);
  const brock = gymLeaders.find((g) => g.badge === "boulder") || gymLeaders[0];
  assert.equal(trainerPrize(brock), 4 * brock.party.at(-1).level * 25);
  assert.equal(wildPrize(10), 20);
});

test("money is capped at ₽999,999 and a loss takes 10% (5% idle), never below zero", () => {
  const p = player({ money: MONEY_CAP - 5 });
  assert.equal(addMoney(p, 100), 5);
  assert.equal(p.money, MONEY_CAP);
  const q = player({ money: 1234 });
  assert.equal(loseMoney(q, 0.1), 123);
  assert.equal(q.money, 1111);
  const broke = player({ money: 0 });
  assert.equal(loseMoney(broke, 0.1), 0);
  assert.equal(broke.money, 0);
});

test("a trainer win pays the prize; a trainer loss costs 10%", () => {
  const leader = gymLeaders[0];
  const p = player({ money: 1000 });
  const r = awardTrainerWin(p, { trainerId: leader.id, party: leader.party }, [], () => 0, 0);
  assert.equal(r.money, trainerPrize(leader));
  assert.equal(p.money, 1000 + trainerPrize(leader));
  const q = player({ money: 1000 });
  const loss = recordTrainerLoss(q, { trainerId: leader.id }, 0);
  assert.deepEqual(loss, { lost: true, moneyLost: 100 });
  assert.equal(q.money, 900);
});

test("stock opens with badges, Trainer level and Oak's projects", () => {
  const p = player({ money: 100000 });
  assert.equal(martLock(p, "basic"), null);
  assert.equal(martLock(p, "potion"), null);
  assert.equal(martLock(p, "great"), "Badge 3");
  assert.equal(martLock(p, "xattack"), "Trainer Lv. 10");
  assert.match(martLock(p, "tm24"), /Oak: TM research III/);
  assert.match(martLock(p, "protein"), /Oak: Vitamin research/);
  assert.match(martLock(p, "fire_stone"), /Oak: Evolution stone studies/);
  assert.throws(() => buyItem(p, "great", 1, 0), /Badge 3/);
  p.badges = ["a", "b", "c"];
  buyItem(p, "great", 5, 0);
  assert.equal(p.great, 5);
  assert.equal(p.money, 100000 - 3000);
  const view = martView(p, 0);
  assert.deepEqual(view.map((s) => s.id), ["balls", "medicine", "battle", "tms", "evolution", "vitamins", "held", "travel"]);
  assert.equal(view.find((s) => s.id === "tms").items.length, 50);
});

test("selling pays half price; tickets, Master Balls and charms can't be sold", () => {
  const p = player({ money: 0, balls: 3 });
  p.items.potion = 2;
  p.items.rarecandy = 1;
  p.items.shinycharm = 1;
  p.master = 1;
  sellItem(p, "potion", 2);
  assert.equal(p.money, 300);
  sellItem(p, "basic", 1);
  assert.equal(p.money, 400);
  sellItem(p, "rarecandy", 1);
  assert.equal(p.money, 2800, "Emerald's ₽4,800 Rare Candy sells for ₽2,400");
  assert.throws(() => sellItem(p, "shinycharm", 1), /can't be sold/);
  assert.throws(() => sellItem(p, "master", 1), /can't be sold/);
  assert.throws(() => sellItem(p, "ticket", 1), /can't be sold/);
  assert.throws(() => sellItem(p, "potion", 1), /don't have that many/);
});

test("Emerald's 50 TMs, each sold and teachable to compatible Pokémon", () => {
  assert.equal(TMS.length, 50);
  for (const [n, move] of TMS) {
    assert.ok(ITEMS[tmId(n)], `TM${n} is an item`);
    assert.equal(ITEMS[tmId(n)].move, move);
    assert.ok(MART[tmId(n)].price >= 1000);
  }
  assert.equal(MART.tm15.price, 7500, "Hyper Beam");
  assert.ok(canLearnTM("Pikachu", "tm24"), "Pikachu learns Thunderbolt");
  assert.ok(!canLearnTM("Pikachu", "tm35"), "but not Flamethrower");
  const p = player();
  p.items.tm24 = 1;
  p.items.tm35 = 1;
  assert.throws(() => teachTM(p, "a", "tm35", "growl"), /can't learn/);
  assert.throws(() => teachTM(p, "a", "tm24"), /Choose a move to forget/);
  teachTM(p, "a", "tm24", "growl");
  assert.deepEqual(p.party[0].moveIds, ["thundershock", "thunderbolt", "tailwhip", "quickattack"]);
  assert.equal(p.items.tm24, 0, "a TM is used up");
  assert.ok(p.party[0].learnedMoveIds.includes("thunderbolt"));
  p.items.tm24 = 1;
  assert.throws(() => teachTM(p, "a", "tm24", "tailwhip"), /already knows/);
  assert.equal(TM_MOVES.tm26, "earthquake");
});

test("vitamins add 10 EVs, up to 100 per stat and 510 in total", () => {
  const p = player();
  const c = p.party[0];
  c.evs = { hp: 95, atk: 0, def: 0, spa: 0, spd: 0, spe: 0 };
  p.items.hpup = 3;
  p.items.protein = 1;
  assert.equal(vitaminRoom(c, "hpup"), 5);
  useGrowthItem(p, "a", "hpup");
  assert.equal(c.evs.hp, 100);
  assert.throws(() => useGrowthItem(p, "a", "hpup"), /won't have any effect/);
  assert.equal(p.items.hpup, 2, "a vitamin with no effect is not used up");
  c.evs = { hp: 100, atk: 0, def: 255, spa: 155, spd: 0, spe: 0 }; // 510
  assert.throws(() => useGrowthItem(p, "a", "protein"), /won't have any effect/);
});

test("battle goals and Gym Road / Trainer Circuit pay ₽; big milestones pay both", () => {
  const p = player({ badges: ["a", "b"] });
  assert.equal(pointsToMoney(p, 15), 15 * 20 * 1.5);
  const paid = payInMoney(p, { research: 30, balls: 2 });
  assert.equal(paid.research, undefined);
  assert.equal(paid.money, 900);
  assert.equal(paid.xpBasis, 30, "Trainer EXP still follows the original points");
  assert.equal(payInMoney(p, { research: 300 }, true).research, 300);
  ensureResearch(p, 0);
  p.quests.daily.picks = ["defeat", "catch"];
  const goals = questGoals(p, "daily", 0);
  assert.ok(goals.find((g) => g.id === "defeat").rewards.money > 0);
  assert.ok(goals.find((g) => g.id === "catch").rewards.research > 0, "catching pays research");
  const chains = chainViews(p, 0);
  assert.ok(chains.find((c) => c.id === "road").rewards.money > 0);
  assert.ok(chains.find((c) => c.id === "notes").rewards.research > 0);
  assert.equal(chains.find((c) => c.id === "away").rewards.money, undefined, "idle expeditions pay research");
});
