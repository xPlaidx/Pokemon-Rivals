import test from "node:test";
import assert from "node:assert/strict";
import { grantRewards, shownRewards, ultraUsable } from "../shared/rewards.js";
import { tunedRewards, CHAINS, chainViews, claimResearch } from "../shared/research-quests.js";
import { PROJECT_BONUS, ensureItems, PROJECTS } from "../shared/items.js";
import { BADGE_BONUS, CHAMPION_BONUS, gymLeaders, awardTrainerWin } from "../shared/trainers.js";
import { trainerThreshold } from "../shared/trainer-progress.js";

const player = (extra = {}) => ({
  name: "Rare",
  trainerId: "rare-1",
  party: [{ id: "a", species: "Bulbasaur", level: 5, xp: 0 }],
  teamIds: ["a"],
  tickets: 5,
  balls: 0,
  great: 0,
  ultra: 0,
  research: 0,
  candies: 0,
  trainer: { xp: trainerThreshold(30), sources: {}, areas: [], monLevels: {} },
  pokedex: { seen: [], caught: Array.from({ length: 160 }, (_, i) => `m${i}`) },
  ...extra,
});
const ultraReady = (p) => {
  p.oak = { projects: { ultra: 1000 }, trades: {} };
  return p;
};

test("Ultra Balls arrive as two Great Balls each until the Ultra Ball research is done", () => {
  const p = player();
  assert.equal(ultraUsable(p), false);
  assert.deepEqual(shownRewards(p, { ultra: 3, research: 5 }), { great: 6, research: 5 });
  const given = grantRewards(p, { ultra: 3, great: 1 });
  assert.equal(p.ultra, 0);
  assert.equal(p.great, 7);
  assert.equal(given.great, 7);
  ultraReady(p);
  assert.equal(ultraUsable(p), true);
  grantRewards(p, { ultra: 3 });
  assert.equal(p.ultra, 3);
  assert.deepEqual(shownRewards(p, { ultra: 3 }), { ultra: 3 });
});

test("grants respect caps: tickets stop at 10, stacks at 99", () => {
  const p = ultraReady(player({ tickets: 9, balls: 98, ultra: 98 }));
  grantRewards(p, { tickets: 3, balls: 5, ultra: 5, items: { rarecandy: 100 } });
  assert.equal(p.tickets, 10);
  assert.equal(p.balls, 99);
  assert.equal(p.ultra, 99);
  assert.equal(p.items.rarecandy, 99);
  grantRewards(p, { items: { shinycharm: 1 } });
  grantRewards(p, { items: { shinycharm: 1 } });
  assert.equal(p.items.shinycharm, 1);
});

test("the hardest quests pay Ultra Balls and, weekly, extra tickets as the trainer climbs", () => {
  const big = { great: 3, research: 50 };
  assert.equal(tunedRewards(big, 10, "L").ultra, undefined);
  assert.equal(tunedRewards(big, 20, "L").ultra, 1);
  assert.equal(tunedRewards(big, 40, "L").ultra, 2);
  assert.equal(tunedRewards({ great: 3, tickets: 1 }, 25, "L", "weekly").ultra, 2);
  assert.equal(tunedRewards({ great: 3, tickets: 1 }, 50, "L", "weekly").ultra, 3);
  assert.equal(tunedRewards({ great: 3, tickets: 1 }, 40, "L", "weekly").tickets, 2);
  assert.equal(tunedRewards({ great: 3, tickets: 1 }, 25, "L", "weekly").tickets, 1);
  assert.equal(tunedRewards({ great: 3 }, 20, "M", "weekly").ultra, 1);
  assert.equal(tunedRewards({ great: 2 }, 60, "M", "daily").ultra, undefined);
  assert.equal(tunedRewards({ balls: 3 }, 60, "S", "weekly").ultra, undefined);
});

test("later chain steps pay Ultra Balls and a claim hands them over (as Great Balls before the research)", () => {
  for (const c of CHAINS) {
    const last = c.steps.at(-1).rewards;
    assert.ok(last.ultra >= 10, `${c.id} ends with plenty of Ultra Balls`);
    assert.ok(c.steps.filter((s) => s.rewards.ultra).length >= 2, c.id);
  }
  const p = player({ trainerBattles: { version: 1, trainers: { a: { wins: 60 } }, rival: { done: [], last: 0 } } });
  const view = () => chainViews(p, 0).find((c) => c.id === "circuit");
  claimResearch(p, { period: "chain", id: "circuit" }, 0); // 1
  claimResearch(p, { period: "chain", id: "circuit" }, 0); // 5
  const step = view();
  assert.equal(step.rewards.ultra, undefined); // shown as Great Balls for now
  const great = p.great;
  claimResearch(p, { period: "chain", id: "circuit" }, 0); // 15: 3 Ultra
  assert.ok(p.great >= great + 6);
  ultraReady(p);
  claimResearch(p, { period: "chain", id: "circuit" }, 0); // 30: 6 Ultra
  assert.equal(p.ultra, 6);
});

test("finishing an Oak project pays its bonus once, including for old saves", () => {
  const p = player();
  ensureItems(p);
  assert.equal(PROJECTS.every((g) => PROJECT_BONUS[g.id]), true);
  p.oak.projects.supplies = 600;
  p.trainer.xp = trainerThreshold(30);
  ensureItems(p);
  assert.equal(p.tickets, 6);
  assert.equal(p.great, 5);
  ensureItems(p);
  assert.equal(p.tickets, 6); // not twice
  p.oak.projects.ultra = 1000;
  ensureItems(p);
  assert.equal(p.ultra, 10);
  const sim = player({ simulated: true });
  sim.oak = { projects: { supplies: 600 }, trades: {} };
  ensureItems(sim);
  assert.equal(sim.oak.bonuses, undefined); // Simulated accounts are already stocked
});

test("Gym badges and the Champion pay rare rewards once", () => {
  assert.equal(gymLeaders.length, 8);
  for (const g of gymLeaders) assert.ok(BADGE_BONUS[g.number], g.id);
  const p = ultraReady(player({ badges: [] }));
  const leader = gymLeaders[3]; // Erika, badge 4
  const win = (def) => awardTrainerWin(p, { trainerId: def.id, party: def.party }, [], () => 0);
  const tickets = p.tickets;
  win(gymLeaders[3]);
  assert.equal(p.tickets, tickets + 1);
  assert.ok(p.ultra >= 3);
  const after = p.tickets;
  win(gymLeaders[3]); // a rematch earns no second bonus
  assert.equal(p.tickets, after);
  assert.equal(p.badges.filter((b) => b === leader.badge).length, 1);
  assert.equal(CHAMPION_BONUS.tickets, 3);
  assert.ok(CHAMPION_BONUS.ultra >= 15 && CHAMPION_BONUS.items.maxrevive >= 2);
});

test("Oak requests that are hard pay rare rewards more often", async () => {
  const { ensureOakRequests } = await import("../shared/oak-requests.js");
  const rare = new Set(["ultra", "tickets"]);
  let hard = 0, hardRare = 0;
  for (let i = 0; i < 80; i++) {
    const p = player({ trainerId: `h${i}`, badges: ["boulder", "cascade", "thunder"] });
    for (const r of ensureOakRequests(p, 0).slots) {
      if (!["level", "rarity", "habitat", "evolution"].includes(r.type)) continue;
      hard++;
      if (Object.keys(r.reward).some((k) => rare.has(k))) hardRare++;
    }
  }
  assert.ok(hard > 10);
  assert.ok(hardRare / hard > 0.25, `${hardRare}/${hard}`);
});

test("anything that does not fit is paid back as research at the Supply Exchange price", async () => {
  const { overflowValue, creditOverflow } = await import("../shared/rewards.js");
  const { EXCHANGES } = await import("../shared/items.js");
  assert.equal(overflowValue("tickets"), EXCHANGES.ticket.cost); // 60
  assert.equal(overflowValue("balls"), EXCHANGES.basic.cost); // 5
  assert.equal(overflowValue("great"), EXCHANGES.great.cost); // 15
  assert.equal(overflowValue("ultra"), EXCHANGES.ultra.cost); // 20
  assert.equal(overflowValue("rarecandy"), EXCHANGES.rarecandy.cost); // 40
  assert.equal(overflowValue("revive"), EXCHANGES.revive.cost);
  assert.equal(overflowValue("master"), EXCHANGES.master.cost);
  assert.ok(overflowValue("maxrevive") > 0); // never sold, but not worthless
  const p = ultraReady(player({ tickets: 9, balls: 97, ultra: 98, research: 100 }));
  p.items = { rarecandy: 98, revive: 99 };
  const given = grantRewards(p, { tickets: 3, balls: 5, ultra: 4, items: { rarecandy: 3, revive: 2 } });
  // 2 tickets, 3 balls, 3 ultra, 2 candy, 2 revive did not fit
  const back = 2 * 60 + 3 * 5 + 3 * 20 + 2 * 40 + 2 * EXCHANGES.revive.cost;
  assert.equal(p.tickets, 10);
  assert.equal(p.balls, 99);
  assert.equal(p.ultra, 99);
  assert.equal(p.items.rarecandy, 99);
  assert.equal(p.items.revive, 99);
  assert.equal(p.research, 100 + back);
  assert.equal(given.research, back);
  assert.equal(creditOverflow(p, "ticket", 0), 0);
});

test("overflow also covers battle drops and found items", async () => {
  const { awardItems } = await import("../shared/trainers.js");
  const { discoverItem } = await import("../shared/items.js");
  const p = player({ balls: 98, great: 99, research: 0 });
  p.items = {};
  awardItems(p, () => 0, 30, false); // 2 balls, a Great Ball (rand 0)
  assert.equal(p.balls, 99);
  assert.ok(p.research >= 5 + 15); // 1 ball and 1 Great Ball did not fit
  const q = player({ research: 0 });
  q.items = { potion: 99 };
  const found = discoverItem(q, () => 0, false);
  assert.equal(found, null);
  assert.ok(q.research > 0, "a full stack is paid back");
});

test("a Master Ball never fails and is used from the Master count", async () => {
  const { catchChance } = await import("../shared/economy.js");
  const wild = { hp: 100, maxhp: 100, status: "" };
  assert.equal(catchChance("Mewtwo", wild, "master", false), 1);
  assert.ok(catchChance("Mewtwo", wild, "ultra", false) < 0.2);
  const { createGuestClient } = await import("../src/guest.js");
  let raw;
  const store = { getItem: () => raw || null, setItem: (k, v) => (raw = v) };
  const c = createGuestClient(store);
  c.start("Bulbasaur");
  const edit = (fn) => { const d = JSON.parse(raw); fn(d); raw = JSON.stringify(d); };
  edit((d) => { d.player.master = 2; d.player.balls = 5; });
  const d = c.api("expedition", { region: "route-1" });
  assert.ok(d.player.encounter, "a wild encounter started");
  const res = c.api("catch", { ball: "master" });
  assert.equal(res.player.master, 1);
  assert.equal(res.player.encounter, null); // caught, every time
  assert.throws(() => { edit((x) => (x.player.master = 0)); c.api("expedition", { region: "route-1" }); c.api("catch", { ball: "master" }); }, /no balls of that type/);
});

test("Master Balls come only from the rarest rewards, and the exchange is a very long goal", async () => {
  const { EXCHANGES, PROJECT_BONUS, PROJECTS } = await import("../shared/items.js");
  const { CHAMPION_BONUS, BADGE_BONUS } = await import("../shared/trainers.js");
  const { CHAINS } = await import("../shared/research-quests.js");
  assert.equal(CHAMPION_BONUS.master, 1);
  assert.equal(PROJECT_BONUS.mastery.master, 1);
  assert.ok(Object.values(BADGE_BONUS).every((b) => !b.master));
  const finals = CHAINS.filter((c) => c.steps.at(-1).rewards.master).map((c) => c.id).sort();
  assert.deepEqual(finals, ["notes", "rank", "sparkle"]);
  for (const c of CHAINS) for (const s of c.steps.slice(0, -1)) assert.ok(!s.rewards.master, c.id);
  assert.equal(EXCHANGES.master.cost, 30000);
  assert.equal(EXCHANGES.master.limit, 1);
  assert.equal(EXCHANGES.master.period, "week");
  assert.ok(PROJECTS.some((g) => g.id === EXCHANGES.master.project));
  // The exchange spends the points and adds one.
  const { exchangeItem } = await import("../shared/items.js");
  const p = player({ research: 40000 });
  p.oak = { projects: { mastery: 6000 }, trades: {} };
  p.simulated = true; // lets the test skip the project's level and dex gates
  assert.throws(() => exchangeItem(p, "master", 0, 2), /limit/);
  exchangeItem(p, "master", 0, 1);
  assert.equal(p.master, 1);
  assert.equal(p.research, 10000);
});
