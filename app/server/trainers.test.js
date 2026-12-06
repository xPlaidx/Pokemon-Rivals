import { gameDay } from "../shared/reset-clock.js";
import { test } from "node:test";
import assert from "node:assert/strict";
import { createGuestClient } from "../src/guest.js";
import { pickIdleTrainer, idleTrainerChance, gymLeaders, gymTrainers, trainersAt, trainerDef } from "../shared/trainers.js";
import {
  BADGES,
  areasUnlockedBetween,
  isNewArea,
} from "../shared/trainer-progress.js";
import {
  trainerList,
  trainerStatus,
  rivalSteps,
  routeTrainers,
  REMATCH_COOLDOWN_MS,
  starterOf,
} from "../shared/trainers.js";
import { areaFor } from "../shared/expeditions.js";
import { trainerThreshold } from "../shared/trainer-progress.js";

function guest({ simulated = false, level = 100, xp = 0, starter = "Bulbasaur", keepCap = false } = {}) {
  let raw;
  const store = { getItem: () => raw || null, setItem: (k, v) => (raw = v) },
    c = createGuestClient(store, { simulated });
  c.start(starter);
  const edit = (fn) => {
    const d = JSON.parse(raw);
    fn(d);
    raw = JSON.stringify(d);
  };
  edit((d) => {
    d.player.party[0].level = level;
    // Levels above the badge cap keep a Pokémon out of exploring: these tests are not about the cap, so the helper's
    // strong Pokémon belong to a Champion unless the test is about badges.
    if (level > 14 && !keepCap) d.player.trainerBattles = { version: 1, trainers: {}, rival: { done: ["champion"] } };
    d.player.trainer = { ...d.player.trainer, xp };
  });
  const read = () => JSON.parse(raw).player;
  function fight(id) {
    const started = c.api("trainer/battle", { id });
    let battle = started.battle,
      guard = 0;
    while (!battle.ended && guard++ < 200) {
      // Cycle through the usable moves so status moves never stall the fight.
      if (battle.request?.forceSwitch?.[0]) {
        const k = (battle.request.side?.pokemon || []).findIndex((m) => !m.active && !/fnt/.test(m.condition));
        battle = c.api("move", { choice: `switch ${k + 1}` }).battle;
        continue;
      }
      const moves = (battle.request?.active?.[0]?.moves || []).flatMap((m, k) =>
          !m.disabled && m.pp !== 0 ? [k] : [],
        ),
        pick = moves.length ? moves[guard % moves.length] : 0;
      battle = c.api("move", { choice: `move ${pick + 1}` }).battle;
    }
    return { started, battle };
  }
  return { c, edit, read, fight };
}

test("trainer locations have their intended real FireRed rosters, including all 16 ship trainers", () => {
  const areas = Object.entries(routeTrainers);
  assert.ok(areas.length >= 20);
  assert.equal(areas.reduce((n, [, list]) => n + list.length, 0), 291, "every trainer the cartridge places, no cap per location");
  assert.equal(routeTrainers["ss-anne"].length, 16);
  for (const [id, list] of areas) {
    assert.ok(areaFor(id), id);
    assert.ok(list.length >= 1, id);
    for (const t of list) {
      assert.ok(t.class && t.party.length >= 1 && t.party.length <= 6, t.id);
      for (const m of t.party) assert.ok(m.species && m.level >= 2 && m.level <= 100);
    }
  }
  assert.ok(routeTrainers["forest"].some((t) => /Bug Catcher/.test(t.class)));
  assert.equal(rivalSteps.at(-1).champion, true);
});

test("a first trainer battle is free, pays party EXP, Trainer EXP and items, and counts for the Journal", () => {
  const g = guest({ level: 13 }),
    before = g.read();
  assert.equal(trainerStatus(before, "bug-catcher-doug").state, "ready");
  const { started, battle } = g.fight("bug-catcher-doug");
  assert.equal(started.battle.kind, "trainer");
  assert.equal(started.player.tickets, before.tickets); // first fight is free
  assert.ok(battle.ended && battle.winner === "Local");
  const after = g.read();
  assert.ok(after.party[0].xp > before.party[0].xp || after.party[0].level > before.party[0].level);
  assert.ok(after.trainer.xp > before.trainer.xp);
  assert.ok(after.balls > before.balls);
  assert.equal(after.trainerBattles.trainers["bug-catcher-doug"].wins, 1);
  assert.ok(after.quests.totals.defeats > (before.quests?.totals?.defeats || 0));
  assert.ok(after.quests.totals.areas.includes("forest"));
});

test("rematches need a cooldown and 1 ticket, and the parties grow with Trainer level", () => {
  const g = guest({ xp: trainerThreshold(40) });
  g.fight("bug-catcher-doug");
  assert.throws(() => g.c.api("trainer/battle", { id: "bug-catcher-doug" }), /more time/);
  g.edit((d) => {
    d.player.trainerBattles.trainers["bug-catcher-doug"].lastWin -= REMATCH_COOLDOWN_MS + 1000;
  });
  const p = g.read();
  const listed = trainerList(p, "forest").find((t) => t.id === "bug-catcher-doug");
  assert.equal(listed.rematch, true);
  assert.equal(listed.ticket, true);
  assert.ok(listed.party[0].level > routeTrainers["forest"].find((t) => t.id === "bug-catcher-doug").party[0].level);
  const r = g.c.api("trainer/battle", { id: "bug-catcher-doug" });
  assert.equal(r.player.tickets, p.tickets - 1);
  g.edit((d) => (d.player.tickets = 0));
  g.c.api("flee", {});
  g.edit((d) => (d.player.trainerBattles.trainers["bug-catcher-doug"].lastLoss -= 60 * 60 * 1000));
  assert.throws(() => g.c.api("trainer/battle", { id: "bug-catcher-doug" }), /ticket/);
});

test("forfeiting is a loss with no waiting; Simulated accounts have no waits or tickets", () => {
  const g = guest();
  g.c.api("trainer/battle", { id: "bug-catcher-sammy" });
  g.c.api("flee", {});
  assert.equal(g.read().trainerBattles.trainers["bug-catcher-sammy"]?.wins ?? 0, 0);
  assert.equal(trainerStatus(g.read(), "bug-catcher-sammy").state, "ready"); // no wait after a loss
  const sim = guest({ simulated: true }),
    simTickets = sim.read().tickets;
  sim.fight("bug-catcher-sammy");
  sim.fight("bug-catcher-sammy");
  assert.equal(sim.read().trainerBattles.trainers["bug-catcher-sammy"].wins, 2);
  assert.equal(sim.read().tickets, simTickets);
});

test("the rival counters your starter, follows a ladder, and the champion waits for 8 badges", () => {
  assert.equal(starterOf({ party: [{ species: "Wartortle" }] }), "squirtle");
  const g = guest({ starter: "Charmander", xp: trainerThreshold(40) }),
    list = trainerList(g.read(), "route-22");
  assert.equal(list.length, 1);
  assert.equal(list[0].kind, "rival");
  assert.ok(list[0].party.some((m) => m.species === "Squirtle")); // Charmander player faces Squirtle
  assert.equal(trainerStatus(g.read(), "rival-2").state, "locked");
  const { battle } = g.fight("rival-1");
  assert.equal(battle.winner, "Local");
  assert.equal(trainerStatus(g.read(), "rival-1").state, "done");
  assert.equal(trainerList(g.read(), "route-22").length, 0); // the next rival step is in Cerulean City
  assert.equal(trainerList(g.read(), "cerulean-city")[0].id, "rival-2"); // locked until Cerulean City opens
  assert.equal(trainerStatus(g.read(), "champion").state, "locked");
  assert.throws(() => g.c.api("trainer/battle", { id: "rival-1" }), /already beat/);
});

test("idle expeditions can end with an auto-resolved trainer battle, about 5% to 12% of the time, with no replay", () => {
  assert.ok(Math.abs(idleTrainerChance(0) - 0.05) < 1e-9);
  assert.ok(Math.abs(idleTrainerChance(24) - 0.12) < 1e-9);
  assert.equal(pickIdleTrainer("route-1", 24, () => 0), null); // no trainers on Route 1
  assert.ok(pickIdleTrainer("route-3", 24, () => 0));
  assert.equal(pickIdleTrainer("route-3", 24, () => 9999), null);
  let found = null,
    attempts = 0;
  for (let seed = 1; seed < 400 && !found; seed++) {
    const g = guest({ simulated: true, level: 100 });
    // Give the fixture enough PP to finish the denser, four-hour schedule.
    withTeam(g, 3);
    g.edit(({ player }) => {
      for (const member of player.party) member.moveIds = ["tackle", "bodyslam", "gigadrain", "strength"];
    });
    g.c.api("idle/start", { region: "route-3", method: "land" });
    g.edit((d) => (d.player.idleExpedition.seed = seed));
    const p = g.c.api("idle/finish", {});
    attempts++;
    if (p.idleSummary?.trainer) found = p.idleSummary;
  }
  assert.ok(found, `no trainer in ${attempts} expeditions`);
  const t = found.trainer;
  assert.ok(t.name && t.party.length);
  assert.equal(typeof t.won, "boolean");
  if (t.won) {
    assert.ok(t.trainerXp > 0 && t.items.balls > 0);
    assert.equal(t.xp, 0, "the capped Pokémon earns no EXP, but the trainer still gets rewards");
  } else assert.equal(t.trainerXp, 0);
  assert.ok(attempts < 120, "about 1 in 8 full expeditions"); // sanity on the odds
});

const ALL = BADGES.map((b) => b.id);
function withTeam(g, size = 3) {
  g.edit((d) => {
    const lead = d.player.party[0];
    for (let i = 1; i < size; i++) {
      const copy = { ...JSON.parse(JSON.stringify(lead)), id: `extra-${i}` };
      d.player.party.push(copy);
      d.player.teamIds.push(copy.id);
    }
    d.player.pokedex ??= { seen: [], caught: [] };
    d.player.pokedex.caught = Array.from({ length: 60 }, (_, i) => `mon-${i}`);
  });
}

test("locations unlock with Gym badges, in story order, and locked ones reject expeditions", () => {
  assert.equal(BADGES.length, 8);
  assert.deepEqual(
    areasUnlockedBetween(0, 1).map((a) => a.id).slice(0, 3),
    ["route-3", "cave", "route-4"],
  );
  const g = guest({ level: 30, xp: trainerThreshold(10) });
  assert.throws(() => g.c.api("expedition", { region: "route-3" }), /Beat Brock at Pewter Gym/);
  assert.throws(() => g.c.api("idle/start", { region: "cave", balls: 1 }), /Beat Brock/);
  assert.throws(() => g.c.api("expedition", { region: "cerulean-city" }), /Beat Brock/);
  assert.throws(() => g.c.api("expedition", { region: "route-5" }), /Beat Brock at Pewter Gym/);
  g.edit((d) => (d.player.badges = ["boulder"]));
  assert.doesNotThrow(() => g.c.api("expedition", { region: "route-3" }));
  g.c.api("flee", {});
  assert.doesNotThrow(() => g.c.api("expedition", { region: "route-5" }));
  g.c.api("flee", {});
  const sim = guest({ simulated: true });
  assert.doesNotThrow(() => sim.c.api("expedition", { region: "cerulean-cave" }));
});

test("an idle expedition does not block a Gym run or its trainers, which go in order", () => {
  const g = guest({ level: 100, xp: 0 });
  g.edit((d) => (d.player.trainer.xp = trainerThreshold(5)));
  withTeam(g, 3);
  const p = g.read();
  p.idleExpedition = { away: [], startedAt: Date.now(), endsAt: Date.now() + 3600000 };
  const [first, second] = gymTrainers["pewter-gym"];
  assert.equal(trainerStatus(p, first.id).state, "ready");
  if (second) assert.match(trainerStatus(p, second.id).reason, /Beat the trainers before/);
  assert.match(trainerStatus(p, "pewter-gym").reason, /trainer.* in the Gym first/);
});
test("wild encounters, route trainers, and Gym fights only use Pokémon at home during idle", () => {
  for (const fight of ["wild", "bug-catcher-doug", gymTrainers["pewter-gym"][0].id]) {
    const g = guest({ level: 13, xp: trainerThreshold(7) });
    withTeam(g, 4);
    g.edit(({ player: p }) => { p.party.find(c => c.id === "extra-3").species = "Squirtle"; });
    g.c.api("idle/start", { region: "forest", team: ["extra-3"], balls: 0 });
    const before = g.read();
    const battle = fight === "wild"
      ? (g.c.api("expedition", { region: "forest" }), g.c.api("battle"))
      : g.c.api("trainer/battle", { id: fight }).battle;
    const roster = battle.request.side.pokemon;
    assert.equal(roster.length, 3, fight);
    assert.ok(roster.every(c => !c.details.includes("Squirtle")));
    assert.equal(g.read().idleExpedition.id, before.idleExpedition.id);
    if (fight === gymTrainers["pewter-gym"][0].id) assert.ok(!g.read().gymRun.teamIds.includes("extra-3"));
  }
});
test("a Gym leader needs Trainer level, Pokédex catches and 3 Pokémon; a win earns the badge and flags the new locations", () => {
  const brock = gymLeaders.find((x) => x.id === "pewter-gym");
  assert.equal(brock.name, "Brock");
  const g = guest({ level: 100, xp: 0 });
  assert.match(trainerStatus(g.read(), "pewter-gym").reason, /Trainer Lv\. 3/);
  g.edit((d) => (d.player.trainer.xp = trainerThreshold(5)));
  assert.match(trainerStatus(g.read(), "pewter-gym").reason, /Catch 3 Pok/);
  withTeam(g, 1);
  assert.match(trainerStatus(g.read(), "pewter-gym").reason, /at least 3/);
  assert.throws(() => g.c.api("trainer/battle", { id: "pewter-gym" }), /at least 3/);
  withTeam(g, 3);
  assert.equal(trainerStatus(g.read(), "pewter-gym").state, "locked");
  g.fight(gymTrainers["pewter-gym"][0].id);
  assert.equal(trainerStatus(g.read(), "pewter-gym").state, "ready");
  const before = g.read();
  assert.equal(isNewArea(before, { id: "route-3", badges: 1 }), false); // still locked
  const { battle } = g.fight("pewter-gym");
  assert.equal(battle.winner, "Local");
  const after = g.read();
  assert.deepEqual(after.badges, ["boulder"]);
  assert.equal(trainerStatus(after, "pewter-gym").state, "earned");
  assert.ok(areasUnlockedBetween(0, 1).every((a) => isNewArea(after, a) || a.id === "pewter-gym"));
  assert.equal(isNewArea(after, areasUnlockedBetween(0, 1)[0]), true);
  const seen = g.c.api("locations/seen", { id: "route-3" });
  assert.equal(isNewArea(seen, areasUnlockedBetween(0, 1)[0]), false);
  assert.equal(isNewArea(seen, areasUnlockedBetween(0, 1)[1]), true); // others stay new
  assert.throws(() => g.c.api("trainer/battle", { id: "pewter-gym" }), /earned this badge/);
});

test("with all 8 badges Gym leaders can be rematched with stronger parties, then the Elite Four and Champion follow the ladder", () => {
  const g = guest({ level: 100, xp: trainerThreshold(40) });
  withTeam(g, 3);
  g.edit((d) => (d.player.badges = ALL.slice(0, 7)));
  assert.equal(trainerStatus(g.read(), "pewter-gym").state, "earned");
  g.edit((d) => (d.player.badges = ALL));
  g.edit((d) => (d.player.trainerBattles = { version: 1, trainers: { "pewter-gym": { wins: 1, lastWin: 0 } }, rival: { done: [], last: 0 } }));
  const status = trainerStatus(g.read(), gymTrainers["pewter-gym"][0].id);
  assert.equal(status.state, "ready");
  assert.equal(status.ticket, true);
  const listed = trainerList(g.read(), "pewter-gym").find((t) => t.id === "pewter-gym");
  assert.ok(listed.party[0].level > brockBase());
  assert.equal(trainerStatus(g.read(), "elite-lorelei").state, "locked"); // rivals first
  g.edit((d) => (d.player.trainerBattles = { version: 1, trainers: {}, rival: { done: ["rival-1", "rival-2", "rival-3", "rival-4", "rival-5"], last: 0 } }));
  // The League needs a run: the members stay locked until one is started.
  assert.equal(trainerStatus(g.read(), "elite-lorelei").state, "locked");
  assert.match(trainerStatus(g.read(), "elite-lorelei").reason, /Start a League run/);
  assert.equal(trainerStatus(g.read(), "champion").state, "locked");
  assert.equal(trainerList(g.read(), "pokemon-league")[0].id, "elite-lorelei");
});
function brockBase() {
  return gymLeaders.find((x) => x.id === "pewter-gym").party[0].level;
}

test("the rival's name is the player's choice", async () => {
  const { renameRival, displayName, rivalNameOf } = await import("../shared/trainers.js");
  const p = {};
  assert.equal(displayName(trainerDef("rival-1"), p), "Rival Blue");
  renameRival(p, "  Gary ");
  assert.equal(rivalNameOf(p), "Gary");
  assert.equal(displayName(trainerDef("rival-1"), p), "Rival Gary");
  assert.equal(displayName(trainerDef("champion"), p), "Champion Gary");
  assert.throws(() => renameRival(p, "   "));
  assert.throws(() => renameRival(p, "x".repeat(13)));
});

test("level caps follow the next Gym leader's strongest Pokémon and lift after the League", async () => {
  const { levelCap, BADGES } = await import("../shared/trainer-progress.js");
  const { gainExperience, totalExperience } = await import("../shared/pokemon-growth.js");
  assert.equal(levelCap({}), 14); // Brock's Onix
  assert.equal(levelCap({ badges: ["boulder"] }), 21);
  assert.equal(levelCap({ badges: BADGES.map((b) => b.id) }), 63); // the Champion
  assert.equal(levelCap({ badges: BADGES.map((b) => b.id), trainerBattles: { rival: { done: ["champion"] } } }), 100);
  assert.equal(levelCap({ simulated: true }), levelCap({}), "simulated accounts are capped by their badges like any other");
  assert.equal(levelCap({ simulated: true, trainerBattles: { rival: { done: ["champion"] } } }), 100);
  const c = { id: "a", species: "Rattata", level: 13, xp: 0, growthVersion: 1 };
  const p = { party: [c] };
  gainExperience(p, c, totalExperience("Rattata", 40), undefined, undefined, true, levelCap(p));
  assert.equal(c.level, 14);
  assert.equal(c.xp, 0); // EXP past the cap is not stored
  p.badges = ["boulder"];
  gainExperience(p, c, totalExperience("Rattata", 40), undefined, undefined, true, levelCap(p));
  assert.equal(c.level, 21);
});

test("active play has no 12-hour limits: every reward keeps paying", async () => {
  const { spendBudget, ACTIVE_BUDGET } = await import("../shared/active-budget.js");
  assert.deepEqual(Object.keys(ACTIVE_BUDGET), []);
  const p = {};
  for (let i = 0; i < 200; i++) for (const key of ["items", "research", "trainerXp", "balls"]) assert.equal(spendBudget(p, key, 1000), true);
  const { awardWildResearch } = await import("../shared/trainer-actions.js");
  const q = { research: 0, trainer: { xp: 0 } };
  let paid = 0;
  for (let i = 0; i < 40; i++) paid += awardWildResearch(q, "defeat", { active: true });
  assert.equal(paid, 200);
});

test("active play is free, the daily gift is 10 Poké Balls, and the Mart sells balls", async () => {
  const { refresh, DAILY_BALLS } = await import("../shared/economy.js");
  assert.equal(DAILY_BALLS, 10);
  const old = gameDay(Date.now() - 3 * 86400000);
  const p = { tickets: 1, balls: 5, day: old };
  refresh(p);
  assert.equal(p.tickets, 7);
  assert.equal(p.balls, 15);
  const { buyItem } = await import("../shared/mart.js");
  const q = { money: 1000, research: 100, balls: 3, great: 0, items: {}, party: [], oak: { projects: {}, trades: {} } };
  buyItem(q, "basic", 4, Date.now());
  assert.equal(q.balls, 7);
  assert.equal(q.money, 200);
  assert.equal(q.research, 100);
  const g = guest();
  const before = g.read().tickets;
  g.c.api("expedition", { region: "route-1" });
  assert.equal(g.read().tickets, before);
});

test("a Gym trainer can be fought through the game, is beaten once and then opens the leader", () => {
  const g = guest({ level: 30, xp: trainerThreshold(10) });
  g.edit((d) => (d.player.badges = ["boulder"]));
  withTeam(g, 3);
  const [diana] = gymTrainers["cerulean-gym"];
  const { started, battle } = g.fight(diana.id);
  assert.equal(started.battle.kind, "trainer");
  assert.equal(started.player.tickets, g.read().tickets);
  assert.ok(battle.ended && battle.winner === "Local");
  const after = g.read();
  assert.equal(after.trainerBattles.trainers[diana.id].wins, 1);
  assert.equal(trainerStatus(after, diana.id).state, "done");
  assert.throws(() => g.c.api("trainer/battle", { id: diana.id }), /already beat/);
  assert.equal(after.badges.includes("cascade"), false);
});

// Kanto's Victory Road trainers, already beaten.
const roadWins = () => Object.fromEntries(trainersAt("victory-road").map((t) => [t.id, { wins: 1 }]));

test("Leagues wait for all Victory Road trainers in each region", async () => {
  const { leagueBlocked, roadTrainersLeft } = await import("../shared/trainers.js");
  const done = ["rival-1", "rival-2", "rival-3", "rival-4", "rival-5"];
  const p = { simulated: false, tickets: 2, badges: ALL, teamIds: ["a", "b", "c"], pokedex: { seen: [], caught: [] }, trainerBattles: { version: 1, trainers: {}, rival: { done, last: 0 } }, trainer: { xp: trainerThreshold(40), sources: {}, monLevels: {}, areas: [] } };
  assert.equal(roadTrainersLeft(p, "kanto").length, trainersAt("victory-road").length);
  assert.ok(trainersAt("victory-road").length > 3);
  assert.match(leagueBlocked(p, "kanto"), /Cross Victory Road first: beat its \d+ trainers/);
  p.trainerBattles.trainers = roadWins();
  assert.equal(roadTrainersLeft(p, "kanto").length, 0);
  assert.equal(leagueBlocked(p, "kanto"), null);
  assert.equal(roadTrainersLeft(p, "johto").length, 0);
  assert.equal(roadTrainersLeft(p, "hoenn").length, trainersAt("hoenn-victory-road").length);
  assert.equal(roadTrainersLeft(p, "sinnoh").length, trainersAt("sinnoh-victory-road").length);
});

test("a League run costs a ticket, heals once, carries HP, runs the five fights in order and crowns the Champion", async () => {
  const { leagueInfo, leagueBlocked, awardTrainerWin, trainerDef } = await import("../shared/trainers.js");
  const g = guest({ level: 100, xp: trainerThreshold(40) });
  withTeam(g, 3);
  g.edit((d) => {
    d.player.badges = ALL;
    d.player.tickets = 2;
    d.player.items = { ...(d.player.items || {}), centervoucher: 9 };
    d.player.trainerBattles = { version: 1, trainers: roadWins(), rival: { done: ["rival-1", "rival-2", "rival-3", "rival-4", "rival-5"], last: 0 } };
  });
  assert.equal(leagueBlocked(g.read()), null);
  assert.throws(() => g.c.api("trainer/battle", { id: "elite-lorelei" }), /Start a League run/);
  const started = g.c.api("league/start", {});
  assert.equal(started.tickets, 1); // every attempt costs a ticket
  assert.equal(g.read().leagueRun.active, true);
  assert.equal(trainerStatus(g.read(), "elite-lorelei").state, "ready");
  assert.equal(trainerStatus(g.read(), "elite-bruno").state, "locked");
  assert.throws(() => g.c.api("trainer/battle", { id: "elite-bruno" }), /earlier League/);
  const ids = ["elite-lorelei", "elite-bruno", "elite-agatha", "elite-lance", "champion"];
  for (const [i, id] of ids.entries()) {
    // Wins are settled directly so the test does not depend on a scripted bot beating the League.
    assert.equal(trainerStatus(g.read(), id).state, "ready", id);
    if (i === 0) {
      // A real battle starts from the run: the lead keeps its status quo and the run holds recovery.
      const started = g.c.api("trainer/battle", { id });
      assert.equal(started.battle.kind, "trainer");
      assert.equal(started.player.tickets, 1);
      g.edit((d) => (d.player.party.forEach((c) => (c.cond = { hp: 7, maxhp: 100, pp: {}, at: Date.now(), hold: true }))));
    }
    g.edit((d) => awardTrainerWin(d.player, { trainerId: id, party: trainerDef(id).party }, [], () => 0));
    const after = g.read();
    if (i < 4) {
      assert.equal(after.leagueRun.step, i + 1);
      assert.equal(after.tickets, 1); // no more tickets inside a run
      if (i === 0) assert.ok(after.party.some((c) => c.cond?.hold), "recovery is paused during the run");
      assert.equal(after.trainerBattles.rival.done.includes(id), false);
    }
  }
  const end = g.read();
  assert.equal(end.leagueRun.active, false);
  assert.equal(end.leagueRun.outcome, "won");
  assert.ok(end.trainerBattles.rival.done.includes("champion"));
  assert.equal(end.party.some((c) => c.cond?.hold), false);
  assert.equal(leagueInfo(end).done, true);
});

test("an idle expedition and Elite Four run can coexist without sharing Pokémon or recovery", async () => {
  const { leagueBlocked } = await import("../shared/trainers.js");
  const g = guest({ level: 35, xp: trainerThreshold(40) });
  withTeam(g, 4);
  g.edit(({ player: p }) => {
    p.badges = ALL;
    p.tickets = 5;
    p.items = { ...p.items, escaperope: 1 };
    p.trainerBattles = { version: 1, trainers: roadWins(), rival: { done: ["rival-1", "rival-2", "rival-3", "rival-4", "rival-5"], last: 0 } };
    Object.assign(p.party.find(c => c.id === "extra-3"), { species: "Squirtle", cond: { hp: 9, maxhp: 80, pp: {}, at: Date.now() } });
  });
  g.c.api("idle/start", { region: "forest", team: ["extra-3"], balls: 0 });
  const before = g.read();
  const awayCondition = before.party.find(c => c.id === "extra-3").cond;
  assert.equal(awayCondition.hold, true);
  assert.equal(leagueBlocked(before), null);
  const short = { ...before, teamIds: before.teamIds.slice(1) };
  assert.match(leagueBlocked(short), /at least 3.*aren't on an idle expedition/);

  g.c.api("league/start", {});
  const started = g.read();
  assert.equal(started.tickets, before.tickets - 1);
  assert.equal(started.idleExpedition.id, before.idleExpedition.id);
  assert.deepEqual(started.party.find(c => c.id === "extra-3").cond, awayCondition);

  // Ending the League first releases its home team but not the expedition's hold.
  g.c.api("league/abandon", {});
  assert.deepEqual(g.read().party.find(c => c.id === "extra-3").cond, awayCondition);
  g.c.api("league/start", {});
  const lorelei = g.c.api("trainer/battle", { id: "elite-lorelei" });
  const roster = lorelei.battle.request.side.pokemon;
  assert.equal(roster.length, 3);
  assert.ok(roster.every(c => !c.details.includes("Squirtle")));

  // If idle ends first, it cannot unlock recovery for a Pokémon in the League.
  const { settleIdle } = await import("../shared/idle.js");
  const { Battle, Dex } = await import("@pkmn/sim");
  const concurrent = g.read();
  const home = concurrent.party.find(c => c.id !== "extra-3");
  home.cond = { hp: 8, maxhp: 100, pp: {}, at: Date.now(), hold: true };
  const away = concurrent.party.find(c => c.id === "extra-3");
  settleIdle(concurrent, { Battle, dex: Dex.mod("gen4") }, concurrent.idleExpedition.startedAt + 1, "Recalled");
  assert.equal(concurrent.idleExpedition, null);
  assert.equal(concurrent.leagueRun.active, true);
  assert.equal(concurrent.party.find(c => c.id === home.id).cond.hold, true);
  assert.equal(concurrent.party.find(c => c.id === away.id).cond, undefined);
});

test("losing or leaving a League battle ends the run and a new attempt costs another ticket", async () => {
  const { forfeitTrainer, startLeagueRun, leagueBlocked } = await import("../shared/trainers.js");
  const p = {
    simulated: false, tickets: 2, badges: ALL, teamIds: ["a", "b", "c"], party: [{ id: "a", cond: { hp: 5, pp: {}, at: 0, hold: true } }],
    pokedex: { seen: [], caught: [] }, trainer: { xp: trainerThreshold(40), sources: {}, monLevels: {}, areas: [] },
    trainerBattles: { version: 1, trainers: roadWins(), rival: { done: ["rival-1", "rival-2", "rival-3", "rival-4", "rival-5"], last: 0 } },
  };
  startLeagueRun(p);
  assert.equal(p.tickets, 1);
  p.party[0].cond = { hp: 5, pp: {}, at: 0, hold: true };
  p.leagueRun.step = 2;
  forfeitTrainer(p, { kind: "trainer", battle: { ended: false }, settled: false, trainerId: "elite-agatha" }, 5000);
  assert.equal(p.leagueRun.active, false);
  assert.equal(p.leagueRun.outcome, "lost");
  assert.equal(p.party[0].cond.hold, undefined);
  assert.equal(p.party[0].cond.at, 5000); // recovery starts when the run ends
  assert.equal(leagueBlocked(p), null);
  startLeagueRun(p);
  assert.equal(p.tickets, 0);
  p.leagueRun.active = false;
  assert.match(leagueBlocked(p), /costs 1 Expedition ticket/);
});

test("during a League run nothing recovers on its own, but items still heal", async () => {
  const { conditionNow, healOutsideBattle, releaseConditionHold } = await import("../shared/condition.js");
  const { Dex } = await import("@pkmn/sim");
  const dex = Dex.mod("gen4");
  const g = guest({ level: 50 });
  const c = g.read().party[0];
  const max = conditionNow(c, 0, dex).maxhp;
  c.cond = { hp: 10, maxhp: max, pp: {}, at: 0, hold: true };
  assert.equal(conditionNow(c, 10 * 60 * 60 * 1000, dex).hp, 10); // hours later, still 10
  const p = { party: [c], items: { potion: 3 }, leagueRun: { active: true } };
  healOutsideBattle(p, { item: "potion", id: c.id }, dex, 1000);
  assert.equal(c.cond.hp, 30);
  assert.equal(c.cond.hold, true);
  p.leagueRun.active = false;
  releaseConditionHold(p, 5000);
  assert.equal(c.cond.hold, undefined);
  assert.equal(c.cond.at, 5000);
  assert.ok(conditionNow(c, 5000 + 15 * 60 * 1000, dex).hp > 30); // recovery resumes
});

test("every added route trainer can actually be started, singles and doubles", () => {
  const added = ["johto-youngster-joey", "johto-twins-tori-and-til", "johto-double-team-thom-and-kae", "twins-eli-anne", "young-couple-gia-jes"];
  for (const id of added) {
    const g = guest({ level: 100, xp: trainerThreshold(40), simulated: true });
    withTeam(g, 3);
    const started = g.c.api("trainer/battle", { id });
    assert.equal(started.battle.kind, "trainer", id);
    if (trainerDef(id).double) assert.equal(started.battle.format, "doubles", id);
  }
});

test("trainers far above the level cap wait for the badges that match their teams", async () => {
  const { trainerStatus } = await import("../shared/trainers.js");
  const { levelCapIn, regionBadges } = await import("../shared/region-progress.js");
  const progression = (await import("../shared/data/area-progression.json", { with: { type: "json" } })).default;
  const badgesOf = (region, n) => regionBadges(region).slice(0, n).map((b) => b.id);
  const player = (region, n) => ({ name: "A", badges: badgesOf(region, n), party: [], teamIds: [], trainerBattles: {}, regionChampions: [] });
  const locked = (p, id) => trainerStatus(p, id).state === "locked";
  assert.ok(locked(player("kanto", 2), "boss-giovanni-2"), "Silph Co's Giovanni (Lv. 41)");
  assert.ok(!locked(player("kanto", 4), "boss-giovanni-2"));
  assert.ok(locked(player("hoenn", 1), "hoenn-leroy"), "Route 110's Lv. 46 Cooltrainer");
  assert.ok(locked(player("hoenn", 1), "hoenn-garret"), "Slateport's Lv. 45 Rich Boy");
  assert.equal(trainerDef("hoenn-leroy").minBadges, 7, "and opens with the seventh badge, when the cap reaches 46");
  const archer = trainersAt("johto-goldenrod-city").find((t) => t.name === "Archer");
  assert.ok(locked(player("johto", 2), archer.id), "Archer (Lv. 38) at Goldenrod");
  // Every trainer in those places is within the region's cap for the badges it asks for.
  for (const [area, region] of [["route-7", "kanto"], ["johto-goldenrod-city", "johto"], ["hoenn-route-110", "hoenn"], ["hoenn-slateport-city", "hoenn"]])
    for (const t of trainersAt(area)) {
      const top = Math.max(...t.party.map((m) => m.level));
      const need = Math.max(t.minBadges || 0, progression.regions[region][area].badges);
      assert.ok(top <= levelCapIn({ badges: badgesOf(region, need) }, region), `${t.id} Lv. ${top}`);
    }
  // Idle expeditions skip trainers the player is not ready for.
  const early = player("kanto", 2);
  for (let i = 0; i < 60; i++) {
    const t = pickIdleTrainer("route-7", 24, (n) => (i * 7919) % n, early);
    if (t) assert.ok((t.minBadges || 0) <= 2, t.id);
  }
});

test("Kanto route and Gym trainers carry FRLG's hand-picked movesets, made of real moves", async () => {
  const { default: kanto } = await import("../shared/data/trainers.json", { with: { type: "json" } });
  const { Dex } = await import("@pkmn/sim");
  const dex = Dex.mod("gen4");
  const all = [...Object.values(kanto.areas).flat(), ...Object.values(kanto.gymTrainers).flat()];
  const custom = all.filter((t) => t.party.some((m) => m.moveIds));
  assert.ok(custom.length >= 40, "the trainers FRLG hand-picks moves for");
  for (const t of custom) for (const m of t.party) for (const id of m.moveIds || []) assert.ok(dex.moves.get(id).exists, `${t.id} ${m.species} ${id}`);
  // Pinned from pokefirered's trainer_parties.h (sParty_HikerAlan).
  const alan = all.find((t) => t.id === "hiker-alan");
  assert.deepEqual(alan.party.map((m) => m.moveIds), [["magnitude", "rockthrow", "mudsport", "defensecurl"], ["harden", "rockthrow", "bind", "screech"]]);
});
