import { test } from "node:test";
import assert from "node:assert/strict";
import { trainerPrize, wildPrize, addMoney, loseMoney, MONEY_CAP, payInMoney, pointsToMoney, classValue } from "../shared/money.js";
import { MART, buyItem, buyRestock, restockStock, sellItem, martLock, martView, martRemaining, teachTM, canLearnTM, TM_MOVES } from "../shared/mart.js";
import { TMS, tmId, TM_LEVELS, HMS, hmId, GEN12_TMS } from "../shared/mart-data.js";
import { grantBadgeHMs } from "../shared/items.js";
import { BADGES } from "../shared/trainer-progress.js";
import { findTM } from "../shared/mart.js";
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

test("Center Vouchers are limited to one per day, including existing purchase counts", () => {
  const p = player({ simulated: true, money: 20000, oak: { projects: { center: 2400 }, bonuses: { center: true } } });
  const today = Date.UTC(2026, 10, 28, 12);
  assert.equal(martRemaining(p, "centervoucher", today), 1);
  buyItem(p, "centervoucher", 1, today);
  assert.equal(martRemaining(p, "centervoucher", today), 0);
  assert.throws(() => buyItem(p, "centervoucher", 1, today), /limit/);
  assert.equal(martRemaining(p, "centervoucher", today + 86400000), 1);
});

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
  assert.equal(p.money, 100000 - 2250);
  const view = martView(p, 0);
  assert.deepEqual(view.map((s) => s.id), ["balls", "medicine", "battle", "tms", "evolution", "vitamins", "held", "travel"]);
  assert.equal(view.find((s) => s.id === "tms").items.length, 50 + GEN12_TMS.filter((t) => !t.region).length, "Emerald's 50 plus Kanto's Gen 1 machines");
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

test("Emerald's 50 TMs and Platinum's 42, each sold and teachable to compatible Pokémon", () => {
  assert.equal(TMS.length, 92);
  for (const [n, move, price] of TMS) {
    assert.ok(ITEMS[tmId(n)], `TM${n} is an item`);
    assert.equal(ITEMS[tmId(n)].move, move);
    assert.equal(MART[tmId(n)].price, price * 3);
  }
  assert.equal(MART.tm15.price, 22500, "Hyper Beam");
  assert.ok(canLearnTM("Pikachu", "tm24"), "Pikachu learns Thunderbolt");
  assert.ok(!canLearnTM("Pikachu", "tm35"), "but not Flamethrower");
  const p = player();
  p.items.tm24 = 1;
  p.items.tm35 = 1;
  assert.throws(() => teachTM(p, "a", "tm35", "growl"), /can't learn/);
  assert.throws(() => teachTM(p, "a", "tm24"), /Choose a move to forget/);
  teachTM(p, "a", "tm24", "growl");
  assert.deepEqual(p.party[0].moveIds, ["thundershock", "thunderbolt", "tailwhip", "quickattack"]);
  assert.equal(p.items.tm24, 1, "an unlocked TM is never used up");
  assert.ok(p.party[0].learnedMoveIds.includes("thunderbolt"));
  p.items.tm24 = 1;
  assert.throws(() => teachTM(p, "a", "tm24", "tailwhip"), /already knows/);
  assert.equal(TM_MOVES.tm26, "earthquake");
});

test("each vitamin adds up to 10 EVs and can reach 252 per stat without wasting items", () => {
  for (const [item, stat] of Object.entries({ hpup: "hp", protein: "atk", iron: "def", calcium: "spa", zinc: "spd", carbos: "spe" })) {
    const p = player();
    const c = p.party[0];
    c.evs = { [stat]: 95 };
    p.items[item] = 17;
    for (let n = 0; n < 15; n++) useGrowthItem(p, "a", item);
    assert.equal(c.evs[stat], 245);
    assert.equal(vitaminRoom(c, item), 7);
    useGrowthItem(p, "a", item);
    assert.equal(c.evs[stat], 252);
    assert.throws(() => useGrowthItem(p, "a", item), /won't have any effect/);
    assert.equal(p.items[item], 1, "a vitamin with no effect is not used up");
  }
});

test("vitamins keep training the bank when active EVs reach 510", () => {
  const p = player();
  const c = p.party[0];
  c.evs = { hp: 252, def: 252, atk: 1 };
  p.items.protein = 2;
  assert.equal(vitaminRoom(c, "protein"), 10);
  useGrowthItem(p, "a", "protein");
  assert.equal(c.evs.atk, 6);
  assert.equal(c.trainedEvs.atk, 11);
  useGrowthItem(p, "a", "protein");
  assert.equal(c.evs.atk, 6);
  assert.equal(c.trainedEvs.atk, 21);
  assert.equal(p.items.protein, 0);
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

test("TMs open with Oak's research and then Trainer level, cheapest first in each batch", () => {
  assert.equal(Object.keys(TM_LEVELS).length, 92 + GEN12_TMS.length);
  assert.equal(TM_LEVELS.tm05, 12, "Roar (₽1,000) is the first of research I");
  assert.equal(TM_LEVELS.tm15, 39, "Hyper Beam (₽7,500) is the last of research III");
  const p = player({ money: 99999, pokedex: { caught: Array(30).fill("x"), seen: [] }, badges: ["a"] });
  p.oak.projects.supplies = 600;
  p.oak.projects.tm1 = 1500;
  p.trainer = { xp: trainerThreshold(12) };
  assert.equal(martLock(p, "tm05"), null);
  assert.equal(martLock(p, "tm44"), `Trainer Lv. ${TM_LEVELS.tm44}`);
  p.trainer = { xp: trainerThreshold(25) };
  assert.equal(martLock(p, "tm44"), null);
});

test("HMs come with Gym badges as in FireRed, are never used up and never sold", () => {
  const p = player({ badges: [BADGES[0].id] });
  assert.deepEqual(grantBadgeHMs(p), [], "already given by ensureItems");
  assert.equal(p.items.hm05, 1, "Flash with the first badge");
  assert.equal(p.items.hm01, undefined);
  p.badges.push(BADGES[1].id, BADGES[2].id, BADGES[3].id, BADGES[4].id);
  assert.deepEqual(grantBadgeHMs(p).sort(), ["hm01", "hm02", "hm03", "hm04"]);
  const c = p.party[0];
  c.moveIds = ["thundershock", "growl", "tailwhip", "quickattack"];
  teachTM(p, "a", "hm05", "growl");
  assert.ok(c.moveIds.includes("flash"));
  assert.equal(p.items.hm05, 1, "an HM is kept");
  assert.throws(() => sellItem(p, "hm05", 1), /can't be sold/);
  assert.equal(MART.hm05, undefined);
  assert.equal(HMS.length, 7);
});

test("wild battles can turn up a TM the player can already buy", () => {
  const p = player();
  p.simulated = true; // every TM is open
  let calls = 0;
  const id = findTM(p, (n) => (calls++ === 0 ? 0 : n - 1), false);
  assert.ok(id && id.startsWith("tm"));
  assert.equal(p.items[id], 1);
  const q = player(); // nothing open yet: no TM research
  assert.equal(findTM(q, () => 0, true), null);
});

test("Great and Ultra Balls purchase at their exact gates; Ultra stock respects expedition reservations", () => {
  const p = player({money:100000,badges:["a","b","c"],great:0,ultra:0});
  buyItem(p,"great",2,0);assert.equal(p.great,2);
  assert.throws(()=>buyItem(p,"ultra",1,0),/Badge 4/);
  p.badges.push("d");assert.throws(()=>buyItem(p,"ultra",1,0),/research/i);
  p.oak.projects.ultra=1000; p.trainer.xp=trainerThreshold(10); p.pokedex.caught=Array.from({length:20},(_,i)=>String(i+1));
  ensureItems(p);const beforeUltra=p.ultra;buyItem(p,"ultra",2,0);assert.equal(p.ultra,beforeUltra+2);
  p.ultra=998;p.idleExpedition={ultra:1};const money=p.money;
  assert.throws(()=>buyItem(p,"ultra",1,0),/at most 999/);assert.equal(p.money,money);assert.equal(p.ultra,998);
});


test("Expedition Tickets cost 1000 each with existing quantity and wallet checks", () => {
  assert.equal(MART.ticket.price, 1000);
  const p = player({ money: 2000, tickets: 0 });
  buyItem(p, "ticket", 2);
  assert.equal(p.money, 0);
  assert.equal(p.tickets, 2);
  const poor = player({ money: 999, tickets: 0 });
  assert.throws(() => buyItem(poor, "ticket", 1), /money|Pokédollar|afford/i);
  assert.equal(poor.money, 999);
  assert.equal(poor.tickets, 0);
});

test("favorites restock rejects partial purchases, stale quotes, and replay", () => {
  const p = player({ money: 500, balls: 1, items: { potion: 2 } });
  const lines = [{ ...restockStock(p, "basic"), quantity: 2 }, { ...restockStock(p, "potion"), quantity: 2 }];
  const total = lines.reduce((sum, r) => sum + r.price * r.quantity, 0);
  assert.throws(() => buyRestock(p, lines, total), /Not enough/);
  assert.equal(p.balls, 1);
  assert.equal(p.items.potion, 2);
  assert.equal(p.money, 500);
  p.money = 3000;
  assert.throws(() => buyRestock(p, lines, total - 1), /Prices changed/);
  assert.throws(() => buyRestock(p, [lines[0], lines[0]], 800), /valid restock/);
  assert.throws(() => buyRestock(p, [...lines, { id: "tm17", quantity: 1 }], total), /valid restock/);
  assert.equal(p.balls, 1);
  assert.equal(p.money, 3000);
  buyRestock(p, lines, total);
  assert.equal(p.balls, 3);
  assert.equal(p.items.potion, 4);
  assert.equal(p.money, 3000 - total);
  assert.throws(() => buyRestock(p, lines, total), /Stock or prices changed/);
  assert.equal(p.balls, 3);
});

test("vitamin batches spend only the doses that grant EVs", () => {
  for (const [item, stat] of Object.entries({hpup:"hp",protein:"atk",iron:"def",calcium:"spa",zinc:"spd",carbos:"spe"})) {
    const p=player(), c=p.party[0];
    c.evs={[stat]:237};
    p.items[item]=12;
    assert.throws(()=>useGrowthItem(p,"a",item,1.5), /how many/);
    assert.equal(p.items[item],12);
    useGrowthItem(p,"a",item,12);
    assert.equal(c.evs[stat],252);
    assert.equal(p.items[item],10);
    assert.throws(()=>useGrowthItem(p,"a",item,10),/effect/);
    assert.equal(p.items[item],10);
  }
  const p=player(),c=p.party[0];
  c.evs={hp:252,def:242,atk:1};
  p.items.protein=10;
  useGrowthItem(p,"a","protein",300);
  assert.equal(c.evs.atk,16);
  assert.equal(c.trainedEvs.atk,101);
  assert.equal(p.items.protein,0);
});

test("favorites restock adds 500 Ultra Balls to 200 owned and enforces the real stack room", () => {
  const p = player({money:999999,badges:["a","b","c","d"],ultra:200});
  p.oak.projects.ultra=1000;
  p.trainer.xp=trainerThreshold(10);
  p.pokedex.caught=Array.from({length:20},(_,i)=>String(i+1));
  ensureItems(p);
  p.ultra=200; // The one-time research reward has already been received.

  const row = restockStock(p, "ultra"), total = row.price * 500;
  assert.equal(row.room, 799);
  assert.throws(()=>buyRestock(p,[{...row,quantity:800}],row.price*800),/Stock or prices changed/);
  buyRestock(p,[{...row,quantity:500}],total);
  assert.equal(p.ultra,700);
  assert.equal(p.money,999999-total);
  assert.equal(p.items.premierball,50);
});
