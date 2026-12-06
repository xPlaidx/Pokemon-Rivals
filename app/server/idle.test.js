import { keepGen3Moves } from "../shared/gen4-migration.js";
import { applyMoveSplitTo } from "../shared/move-split.js";
import { RESEARCH_REWARDS } from "../shared/trainer-actions.js";
import { experienceNeeded } from "../shared/pokemon-growth.js";
import { trainerThreshold } from "../shared/trainer-progress.js";
import { test } from "node:test";
import { speciesData } from "../shared/game-data.js";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { Battle, Dex } from "@pkmn/sim";
import {
  startIdle,
  idleView,
  checkpointIdleChain,
  changeIdle,
  settleIdle,
  acknowledgeIdle,
  idleGrowth,
  IDLE_DURATION,
  idleEncounterTimes,
} from "../shared/idle.js";
import { valuesFor } from "../shared/pokemon-details.js";
import { awayIds, battleTeam, holding } from "../shared/condition.js";
import { idleBonus, favoredTypes } from "../shared/idle-bonus.js";
import { createGuestClient, GUEST_KEY } from "../src/guest.js";
const online = createRequire(import.meta.url)("pokemon-showdown");
applyMoveSplitTo(online.Dex);
const engine = { Battle, dex: Dex.mod("gen4") };
function player(level = 15) {
  const p = {
    badges: ["boulder", "cascade", "thunder", "rainbow", "soul", "marsh", "volcano", "earth"],
    name: "IdleQA",
    trainer: {
      xp: trainerThreshold(30),
      sources: {},
      areas: [],
      monLevels: {},
    },
    tickets: 7,
    balls: 20,
    great: 3,
    research: 0,
    candies: 0,
    party: [
      {
        id: "member-with-a-long-stable-uuid",
        species: "Bulbasaur",
        level,
        xp: 90,
      },
    ],
    teamIds: ["member-with-a-long-stable-uuid"],
    huntTarget: "Pikachu",
    huntChain: { species: "Pikachu", count: 40 },
  };
  return p;
}
const clone = (x) => JSON.parse(JSON.stringify(x));
test("idle uses fixed seeds and settles rewards once across both engines", () => {
  const p = player();
  const T = 7 * 3600000; // 01:00 Central, so both settle times below are on the same quest day
  startIdle(
    p,
    { region: "forest", balls: 10, great: 0 },
    T,
    "qa-session",
    1234,
  );
  const before = clone(p);
  assert.equal(settleIdle(p, engine, idleEncounterTimes(p.idleExpedition)[0] - 1), false);
  assert.deepEqual(p, before);
  const other = clone(p);
  settleIdle(p, engine, T + IDLE_DURATION);
  settleIdle(
    other,
    { Battle: online.Battle, dex: online.Dex.mod("gen4") },
    T + IDLE_DURATION * 4,
  );
  assert.deepEqual(other, p);
  assert.ok(
    p.idleSummary.encounters.length > 0 &&
      p.idleSummary.encounters.length <= idleEncounterTimes(before.idleExpedition).length,
  );
  assert.ok(
    new Set(p.idleSummary.encounters.map((e) => e.species)).size > 1,
    "tracking never forces the pool",
  );
  assert.equal(
    p.idleSummary.research,
    p.idleSummary.catches.reduce((n, c) => n + (c.duplicate ? RESEARCH_REWARDS.catch : RESEARCH_REWARDS.firstCatch), 0) +
      p.idleSummary.encounters.filter((e) => e.result === "Defeated").length *
        RESEARCH_REWARDS.defeat,
  );
  assert.equal(p.idleSummary.reason, "Party fainted");
  assert.equal(p.idleSummary.party[0].hp, 0);
  assert.ok(p.idleSummary.evolutions.some((e) => e.to === "Ivysaur"));
  assert.ok(p.pokedex.caught.includes("bulbasaur"));
  assert.ok(p.pokedex.caught.includes("ivysaur"));
  for (const encounter of p.idleSummary.encounters) {
    assert.ok(
      p.pokedex.seen.includes(
        encounter.species.toLowerCase().replace(/[^a-z]/g, ""),
      ),
    );
  }
  const settled = clone(p);
  assert.equal(settleIdle(p, engine, Infinity), false);
  assert.deepEqual(p, settled);
  acknowledgeIdle(p, "qa-session");
  assert.equal(p.idleSummary.acknowledged, true);
});
test("a fainted idle party stays away until the four-hour deadline in both engines", () => {
  for (const [label, runtime] of [["guest", engine], ["account", { Battle: online.Battle, dex: online.Dex.mod("gen4") }]]) {
    const p = player(5);
    Object.assign(p.party[0], { species: "Magikarp", moves: ["splash"] });
    startIdle(p, { region: "forest", balls: 0, great: 0 }, 100, `wipe-${label}`, 1234, runtime.dex);
    p.idleExpedition.start[p.party[0].id].hp = 1;
    const [first] = idleEncounterTimes(p.idleExpedition);
    const before = clone(p);
    assert.equal(settleIdle(p, runtime, first - 1), false);
    assert.deepEqual(p, before);
    assert.equal(settleIdle(p, runtime, first), false);
    assert.equal(idleView(p, runtime, first).party[0].hp, 0);
    assert.ok(p.idleExpedition);
    assert.equal(settleIdle(p, runtime, 100 + IDLE_DURATION - 1), false);
    assert.equal(settleIdle(p, runtime, 100 + IDLE_DURATION), true);
    assert.equal(p.idleExpedition, null);
    assert.equal(p.idleSummary.reason, "Party fainted");
    assert.equal(p.idleSummary.endedAt, 100 + IDLE_DURATION);
    assert.equal(p.idleSummary.stoppedAt, first);
    assert.equal(p.idleSummary.encounters.length, 1);
    assert.equal(p.idleSummary.acknowledged, false);
    const settled = clone(p);
    assert.equal(settleIdle(p, runtime, 100 + IDLE_DURATION), false);
    assert.deepEqual(p, settled);
  }
});
test("a standing team with no balls keeps its timer and unclaimed progress", () => {
  const p = player(60);
  startIdle(p, { region: "forest", balls: 0, great: 0 }, 100, "healthy-no-balls", 1234, engine.dex);
  const before = clone(p);
  assert.equal(settleIdle(p, engine, idleEncounterTimes(p.idleExpedition)[2]), false);
  assert.deepEqual(p, before);
  const progress = idleView(p, engine, idleEncounterTimes(p.idleExpedition)[2]);
  assert.equal(progress.ballsRemaining, 0);
  assert.equal(progress.encounters.length, 3);
  assert.ok(progress.party.some((c) => c.hp > 0));
});
test("Guest refresh and reload keep a fainted expedition away until its deadline", () => {
  const map = new Map();
  const storage = { getItem: (k) => map.get(k) || null, setItem: (k, v) => map.set(k, v) };
  const client = createGuestClient(storage);
  client.start("Bulbasaur");
  client.api("idle/start", { region: "forest", balls: 0, great: 0 });
  const data = JSON.parse(storage.getItem(GUEST_KEY));
  const s = data.player.idleExpedition;
  Object.assign(s.team[0], { species: "Magikarp", level: 5, moves: ["splash"] });
  Object.assign(data.player.party[0], s.team[0]);
  s.start[s.team[0].id].hp = 1;
  s.seed = 1234;
  s.startedAt -= 6 * 60 * 1000 + 1;
  s.endsAt -= 6 * 60 * 1000 + 1;
  storage.setItem(GUEST_KEY, JSON.stringify(data));
  const refreshed = client.api("me");
  assert.ok(refreshed.idleExpedition);
  assert.equal(refreshed.idleExpedition.party[0].hp, 0);
  assert.equal(refreshed.idleSummary, undefined);
  const reloaded = createGuestClient(storage).api("me");
  assert.equal(reloaded.idleExpedition.id, refreshed.idleExpedition.id);
  assert.equal(reloaded.research, refreshed.research);
});
test("elapsed idle results remain stable after a tracking change and do not grant rewards until settlement", () => {
  const p = player();
  keepGen3Moves(p); // a save from before the Gen 4 update, as most players have
  const now = 100;
  startIdle(
    p,
    { region: "forest", balls: 7, great: 2 },
    now,
    "progress-test",
    1234,
  );
  const elapsed = idleEncounterTimes(p.idleExpedition)[2];
  assert.equal(checkpointIdleChain(p, elapsed), true);
  const before = clone(p);
  const progress = idleView(p, engine, elapsed);
  assert.ok(progress.encounters.length > 0);
  assert.ok(progress.ballsRemaining < 9);
  assert.deepEqual(p, before);
  p.huntTarget = "Bulbasaur";
  p.huntChain = { species: "Bulbasaur", count: 30 };
  assert.deepEqual(
    idleView(p, engine, elapsed).encounters,
    progress.encounters,
  );
  assert.equal(settleIdle(p, engine, elapsed, "Location changed"), false);
  p.items ??= {}; p.items.escaperope = 1;
  settleIdle(p, engine, elapsed, "Recalled");
  assert.deepEqual(p.idleSummary.encounters, progress.encounters);
  assert.equal(p.idleSummary.ballsRemaining, progress.ballsRemaining);
  assert.deepEqual(p.huntChain, { species: "Bulbasaur", count: 30 });
});
test("idle validates atomically, reserves balls, returns unused balls with an Escape Rope and preserves active progression", () => {
  const p = player();
  const before = clone(p);
  for (const body of [
    { region: "bad" },
    { region: "forest", balls: -1 },
    { region: "forest", balls: 21 },
    { region: "forest", balls: NaN },
  ]) {
    assert.throws(() => startIdle(p, body, 0, "id", 123));
    assert.deepEqual(p, before);
  }
  startIdle(p, { region: "forest", balls: 7, great: 2 }, 100, "session", 7);
  assert.equal(p.tickets, 6);
  assert.equal(p.balls, 13);
  assert.equal(p.great, 1);
  p.party[0].xp = 20;
  p.party[0].level = 17; // Active play progressed after the snapshot.
  p.items ??= {}; p.items.escaperope = 1;
  settleIdle(p, engine, idleEncounterTimes(p.idleExpedition)[0] - 1, "Recalled");
  assert.equal(p.idleSummary.encounters.length, 0);
  assert.equal(p.balls, 20);
  assert.equal(p.great, 3);
  assert.equal(p.party[0].level, 17);
  assert.equal(p.party[0].xp, 20);
  assert.equal(p.huntChain.count, 40);
  assert.throws(() => startIdle(p, { region: "forest" }), /Review/);
});
test("level-up HP preserves damage, never revives; level evolution fully heals and records lineage", () => {
  const c = player(5).party[0];
  c.xp = 90;
  const max = valuesFor(c, engine.dex).stats.hp,
    state = { hp: 7, maxhp: max };
  const ev = [];
  idleGrowth(c, 30, state, engine.dex, ev, 1);
  assert.equal(state.hp, 7 + state.maxhp - max);
  assert.equal(ev.length, 0);
  state.hp = 0;
  idleGrowth(c, 100, state, engine.dex, ev, 2);
  assert.equal(state.hp, 0);
  const evolving = player(15).party[0],
    condition = {
      hp: 1,
      maxhp: valuesFor(player(15).party[0], engine.dex).stats.hp,
    };
  const needed = experienceNeeded(evolving);
  idleGrowth(
    evolving,
    needed - Math.floor(needed * 0.9),
    condition,
    engine.dex,
    ev,
    3,
  );
  assert.equal(evolving.species, "Ivysaur");
  assert.equal(condition.hp, condition.maxhp);
  assert.equal(ev[0].to, "Ivysaur");
});
test("guest idle saves stay local and active exploration elsewhere preserves the idle team", () => {
  const map = new Map(),
    storage = {
      getItem: (k) => map.get(k) || null,
      setItem: (k, v) => map.set(k, v),
    },
    client = createGuestClient(storage);
  client.start("Bulbasaur");
  let p = client.api("idle/start", { region: "forest", balls: 5, great: 0 });
  const id = p.idleExpedition.id,
    end = p.idleExpedition.endsAt;
  assert.equal(p.tickets, 6);
  assert.equal(p.balls, 5);
  assert.equal(p.idleExpedition.seed, undefined);
  p = client.api("expedition", { region: "forest" }).player;
  assert.equal(p.tickets, 6); // active play is free
  assert.equal(p.idleExpedition.id, id);
  assert.equal(p.idleExpedition.endsAt, end);
  client.api("flee", {});
  const unlocked = JSON.parse(storage.getItem(GUEST_KEY));
  unlocked.player.items.escaperope = 1;
  unlocked.player.trainer.xp = trainerThreshold(20);
  unlocked.player.badges = ["boulder", "cascade", "thunder", "rainbow", "soul", "marsh", "volcano", "earth"];
  storage.setItem(GUEST_KEY, JSON.stringify(unlocked));
  p = client.api("expedition", { region: "coast" }).player;
  assert.equal(p.tickets, 6);
  assert.equal(p.idleExpedition.id, id);
  assert.equal(p.idleExpedition.endsAt, end);
  assert.equal(p.idleSummary, undefined);
  assert.equal(p.balls, 5);
  client.api("flee", {});
  p = client.api("idle/recall", {});
  assert.equal(p.idleSummary.reason, "Recalled");
  client.api("idle/ack", { id });
  client.api("idle/start", { region: "cave", balls: 0, great: 0 });
  const data = JSON.parse(storage.getItem(GUEST_KEY));
  data.player.idleExpedition.startedAt -= IDLE_DURATION + 1;
  data.player.idleExpedition.endsAt -= IDLE_DURATION + 1;
  storage.setItem(GUEST_KEY, JSON.stringify(data));
  const fresh = createGuestClient(storage);
  p = fresh.api("me");
  assert.ok(p.idleSummary.encounters.length > 0);
  assert.equal(p.idleSummary.ballsSpent, 0);
  const balance = p.research;
  assert.equal(fresh.api("me").research, balance);
});
test("idle failed guest saves do not grant or reroll results on retry", () => {
  let raw = null,
    blocked = false;
  const storage = {
    getItem: () => raw,
    setItem: (k, v) => {
      if (blocked) throw Error("quota");
      raw = v;
    },
  };
  const c = createGuestClient(storage);
  c.start("Squirtle");
  c.api("idle/start", { region: "forest", balls: 0, great: 0 });
  const data = JSON.parse(raw);
  data.player.idleExpedition.startedAt -= IDLE_DURATION + 1;
  data.player.idleExpedition.endsAt -= IDLE_DURATION + 1;
  raw = JSON.stringify(data);
  const before = raw;
  blocked = true;
  assert.throws(() => c.api("me"), /could not save/);
  assert.equal(raw, before);
  blocked = false;
  const after = c.api("me");
  assert.ok(after.idleSummary);
  assert.equal(c.api("me").research, after.research);
});

test("tracked shiny encounters retain caught duplicates and are listed in the summary", () => {
  const p = player(5);
  p.party[0].xp = 0;
  p.items = { ...(p.items || {}), shinycharm: 4 }; // the fixture seed needs the better odds now that the base is 1 in 4,096
  p.party.push({
    id: "owned-pika",
    species: "Pikachu",
    level: 5,
    xp: 0,
    shiny: false,
  });
  startIdle(
    p,
    { region: "forest", balls: 20, great: 0 },
    0,
    "shiny-fixture",
    2162, // Seed includes a successful shiny Pikachu catch with persisted gender traits.
  );
  settleIdle(p, engine, IDLE_DURATION);
  assert.equal(p.idleSummary.catches[0].species, "Pikachu");
  assert.equal(p.idleSummary.catches[0].shiny, true);
  assert.equal(p.party.filter((c) => c.species === "Pikachu").length, 2);
  // The fixture's chain is at 40, so catches of the hunted Pikachu pay no research; everything else pays as usual.
  assert.ok(p.idleSummary.encounters.some((e) => e.result === "Caught" && e.species === "Pikachu"));
  assert.equal(
    p.idleSummary.research,
    p.idleSummary.catches.reduce((n, c) => n + (
      c.species === "Pikachu" && c.duplicate ? 0 : c.duplicate ? RESEARCH_REWARDS.catch : RESEARCH_REWARDS.firstCatch
    ), 0) + p.idleSummary.encounters.filter(e => e.result === "Defeated").length * RESEARCH_REWARDS.defeat,
  );
  assert.equal(p.idleSummary.encounters[0].shiny, true);
});
test("starting a second idle destination rejects without ending or changing the existing expedition", () => {
  const p = player();
  startIdle(p, { region: "forest", balls: 5 }, 100, "old", 1);
  const before = clone(p);
  assert.throws(() => changeIdle(p, { region: "bad" }, engine, 101));
  assert.deepEqual(p, before);
  assert.throws(() => changeIdle(p, { region: "coast", balls: 5 }, engine, 101), /already running/);
  assert.deepEqual(p, before);
});

test("idle borrows the current tracked boost without building or breaking the active chain", () => {
  for (const { balls, seed, target } of [
    { balls: 20, seed: 18252, target: "Pikachu" },
    { balls: 0, seed: 1234, target: "Pikachu" },
    { balls: 20, seed: 456, target: "Caterpie" },
  ]) {
    const p = player(30);
    p.huntTarget = target;
    p.huntChain = { species: target, count: 30 };
    p.huntCatches = { [target]: 30 };
    startIdle(
      p,
      { region: "forest", balls, great: 0 },
      0,
      "protected-chain",
      seed,
    );
    // Active progress after starting idle must be the boost/preservation source at settlement.
    p.huntChain.count = 31;
    const before = clone(p.huntChain),
      totals = clone(p.huntCatches);
    settleIdle(p, engine, IDLE_DURATION);
    assert.deepEqual(p.huntChain, before);
    assert.deepEqual(p.huntCatches, totals);
    assert.equal(p.idleSummary.chainBefore, 31);
    assert.equal(p.idleSummary.chainAfter, 31);
    assert.ok(p.idleSummary.encounters.length > 0);
    if (!balls) assert.equal(p.idleSummary.catches.length, 0);
  }
});

test("idle expeditions start from the team's lasting HP and PP and write what is left back", () => {
  const p = player(30);
  const c = p.party[0];
  const max = valuesFor(c, engine.dex).stats.hp;
  c.cond = { hp: Math.floor(max / 2), maxhp: max, pp: {}, at: 100 };
  startIdle(p, { region: "forest", balls: 5, great: 0 }, 100, "hp", 99, engine.dex);
  const start = p.idleExpedition.start[c.id];
  assert.equal(start.hp, Math.floor(max / 2));
  assert.ok(idleView(p, engine, 100).party[0].hp === start.hp);
  settleIdle(p, engine, 100 + IDLE_DURATION);
  const after = p.party[0];
  // The summary keeps what the team ended with; back home the Pokémon that went are fully healed.
  assert.equal(after.cond, undefined, "healed when the expedition ends");
  assert.ok(p.idleSummary.party[0].hp >= 0);
  assert.equal(p.idleSummary.healed, true);
});

test("an idle team that is all out of energy cannot head out, and a League run blocks idle", () => {
  const p = player(30);
  const c = p.party[0];
  const max = valuesFor(c, engine.dex).stats.hp;
  c.cond = { hp: 0, maxhp: max, pp: {}, at: 100 };
  assert.throws(() => startIdle(p, { region: "forest", balls: 5 }, 200, "x", 1, engine.dex), /Your party is fainted! Heal up before exploring/);
  c.cond = undefined;
  p.leagueRun = { active: true, step: 0 };
  assert.throws(() => startIdle(p, { region: "forest", balls: 5 }, 200, "x", 1, engine.dex), /League run/);
});

test("a mixed expedition party cannot include a fainted Pokémon", () => {
  const p = player(30);
  const fainted = { ...p.party[0], id: "fainted-boxed", cond: { hp: 0, maxhp: 50, pp: {}, at: 100 } };
  p.party.push(fainted);
  assert.throws(() => startIdle(p, { region: "forest", balls: 1, team: [p.party[0].id, fainted.id] }, 200, "mixed", 1, engine.dex), /Fainted Pokémon cannot go/);
  assert.equal(p.tickets, 7);
  assert.equal(p.balls, 20);
});

test("simulated idle teams still start at full strength", () => {
  const p = player(30);
  p.simulated = true;
  startIdle(p, { region: "forest", balls: 5 }, 100, "sim", 5, engine.dex);
  assert.equal(p.idleExpedition.start, undefined);
});

test("nobody in the party recovers while an idle expedition is out, and recovery restarts when it ends", async () => {
  const { conditionNow } = await import("../shared/condition.js");
  const p = player(30);
  const c = p.party[0];
  const max = valuesFor(c, engine.dex).stats.hp;
  p.party.push({ ...clone(c), id: "bench", cond: { hp: 1, maxhp: max, pp: {}, at: 100 } });
  c.cond = { hp: Math.floor(max / 2), maxhp: max, pp: {}, at: 100 };
  startIdle(p, { region: "forest", balls: 5 }, 100, "freeze", 99, engine.dex);
  const bench = p.party.find((x) => x.id === "bench");
  assert.equal(bench.cond.hold, true);
  assert.equal(conditionNow(bench, 100 + 3 * 60 * 60 * 1000, engine.dex).hp, 1); // hours later, no healing
  settleIdle(p, engine, 100 + IDLE_DURATION);
  const home = p.party.find((x) => x.id === "bench");
  assert.equal(home.cond.hold, undefined);
  assert.equal(home.cond.at, 100 + IDLE_DURATION); // recovery starts when it ends
  assert.equal(conditionNow(home, 100 + IDLE_DURATION, engine.dex).hp, 1);
  assert.ok(conditionNow(home, 100 + IDLE_DURATION + 15 * 60 * 1000, engine.dex).hp > 1);
  assert.equal(p.party[0].cond, undefined, "the one that went is healed on return");
});

test("the Pokémon that went on an idle expedition are healed when it ends; the ones at home are never affected", async () => {
  const { conditionNow } = await import("../shared/condition.js");
  const p = player(30);
  const c = p.party[0];
  const max = valuesFor(c, engine.dex).stats.hp;
  c.cond = { hp: 3, maxhp: max, pp: {}, at: 100 };
  p.party.push({ id: "home", species: "Rattata", level: 5, xp: 0, cond: { hp: 2, maxhp: 20, pp: {}, at: 100 } });
  p.teamIds = [c.id, "home"];
  startIdle(p, { region: "forest", balls: 5, team: [c.id] }, 100, "heal", 9, engine.dex);
  // Only the team is frozen; the one at home is untouched and keeps recovering on its own clock.
  assert.equal(p.party.find((x) => x.id === "home").cond.hold, undefined);
  assert.equal(p.party[0].cond.hold, true);
  settleIdle(p, engine, 100 + IDLE_DURATION);
  const went = conditionNow(p.party[0], p.idleSummary.endedAt, engine.dex);
  assert.equal(went.hp, went.maxhp, "the team is healed without tapping anything");
  assert.equal(p.idleSummary.healed, true);
  const home = p.party.find((x) => x.id === "home");
  assert.deepEqual(home.cond, { hp: 2, maxhp: 20, pp: {}, at: 100 }, "the expedition never touches the one at home");
  // Reviewing it heals nothing more.
  acknowledgeIdle(p, "heal");
  assert.deepEqual(home.cond, { hp: 2, maxhp: 20, pp: {}, at: 100 });
});

const withParty = (...species) => {
  const p = player();
  p.simulated = true;
  p.party = species.map((sp, i) => ({ id: `m${i}`, species: sp, level: 20, xp: 0 }));
  p.teamIds = p.party.map((c) => c.id);
  return p;
};
test("idle sends the chosen Pokémon: they are away from active play, the rest stay home", () => {
  const p = withParty("Charmander", "Pidgey", "Rattata");
  assert.throws(() => startIdle(p, { region: "forest", team: ["m0", "m1", "m2"] }, 100, "s", 1), /Keep at least one/);
  assert.throws(() => startIdle(p, { region: "forest", team: ["nope"] }, 100, "s", 1), /from your collection/);
  assert.throws(() => startIdle(p, { region: "forest", team: [] }, 100, "s", 1), /at least one/i);
  startIdle(p, { region: "forest", team: ["m0", "m1"] }, 100, "s", 1);
  assert.deepEqual([...awayIds(p)].sort(), ["m0", "m1"]);
  assert.deepEqual(p.idleExpedition.team.map((c) => c.id), ["m0", "m1"]);
  assert.deepEqual(battleTeam(p, 200, engine.dex).map((c) => c.id), ["m2"], "only the Pokémon at home can battle");
  assert.equal(holding(p, p.party[0]), true, "the ones away do not recover");
  assert.equal(holding(p, p.party[2]), false, "the one at home keeps recovering");
  // Active EXP never reaches the ones that are away
  const q = withParty("Charmander", "Rattata");
  startIdle(q, { region: "forest", team: ["m0"] }, 100, "s", 1);
  assert.deepEqual(battleTeam(q, 200, engine.dex).map((c) => c.id), ["m1"]);
  // Everyone away: nothing can battle, and the message says why
  const solo = withParty("Charmander");
  startIdle(solo, { region: "forest", team: ["m0"] }, 100, "s", 1);
  assert.throws(() => battleTeam(solo, 200, engine.dex), /idle expedition/);
});
test("idle can send a Pokémon from the collection that is not in the party", () => {
  const p = withParty("Charmander", "Pidgey");
  p.teamIds = ["m0"];
  startIdle(p, { region: "forest", team: ["m1"] }, 100, "s", 1);
  assert.deepEqual([...awayIds(p)], ["m1"]);
});
test("an Expedition Party has at most 6 Pokémon", () => {
  const p = withParty("Charmander", "Pidgey", "Rattata", "Spearow", "Mankey", "Bulbasaur", "Butterfree", "Squirtle");
  p.teamIds = ["m0"];
  assert.throws(() => startIdle(p, { region: "forest", team: ["m0", "m1", "m2", "m3", "m4", "m5", "m6"] }, 100, "s", 1), /at most 6/);
  startIdle(p, { region: "forest", team: ["m1", "m2", "m3", "m4", "m5", "m6"] }, 100, "s", 1);
  assert.equal(p.idleExpedition.team.length, 6);
});
test("idle wild EXP follows the cartridge: base experience x wild level / 7 for a lone fighter, plus idle and type bonuses", () => {
  const p = player(40); // strong enough to finish the run standing
  // Four attacks, so it never runs out and faints (a fainted fighter earns nothing for its last win).
  p.party[0].moveIds = ["tackle", "vinewhip", "razorleaf", "bodyslam"];
  startIdle(p, { region: "forest", balls: 3 }, 100, "exp-test", 99);
  const bonus = p.idleExpedition.bonus.xp;
  settleIdle(p, engine, 100 + IDLE_DURATION);
  const s = p.idleSummary;
  const wins = s.encounters.filter((e) => e.result === "Caught" || e.result === "Defeated");
  assert.ok(wins.length > 0, "the test needs some wins");
  // A lone fighter that is also the whole standing team: half of E as the fighter plus half of E as an Exp. Share holder.
  const expected = wins.reduce((sum, e) => {
    const E = Math.floor(((speciesData(e.species)?.baseExperience ?? 65) * e.level) / 7);
    return sum + Math.floor((Math.floor(E / 2) * 2) * 3 * bonus * (e.result === "Caught" ? 0.5 : 1));
  }, 0);
  const trainerXp = s.trainer?.won ? s.trainer.xp : 0;
  assert.ok(Math.abs(s.xp - trainerXp - expected) <= wins.length, `wild EXP ${s.xp - trainerXp} vs cartridge ${expected}`);
});
test("an older app that sends no team still sends everyone and locks nobody away", () => {
  const p = withParty("Charmander", "Pidgey");
  startIdle(p, { region: "forest" }, 100, "s", 1);
  assert.equal(p.idleExpedition.team.length, 2);
  assert.equal(p.idleExpedition.away, undefined);
  assert.equal(awayIds(p).size, 0);
  assert.equal(holding(p, p.party[1]), true, "nobody recovers, as before");
});
test("recalling ends the expedition now, and the Pokémon are back in active play", () => {
  const p = withParty("Charmander", "Pidgey");
  startIdle(p, { region: "forest", team: ["m0"] }, 0, "s", 1);
  const before = clone(p);
  assert.throws(() => settleIdle(p, engine, idleEncounterTimes(p.idleExpedition)[2] + 5, "Recalled"), /Escape Rope/);
  assert.deepEqual(p, before);
  p.items.escaperope = 2;
  assert.ok(settleIdle(p, engine, idleEncounterTimes(p.idleExpedition)[2] + 5, "Recalled"));
  assert.equal(p.items.escaperope, 1);
  assert.equal(p.idleExpedition, null);
  assert.equal(p.idleSummary.reason, "Recalled");
  assert.equal(p.idleSummary.encounters.length, 3, "what was found so far is kept");
  assert.equal(awayIds(p).size, 0);
  assert.equal(battleTeam(p, 10 ** 9, engine.dex).length, 2);
});
test("types: area matches add EXP, and Normal/Grass/Psychic types bring their perks, all capped", () => {
  const fav = favoredTypes("forest");
  assert.equal(fav.length, 2);
  const none = idleBonus([{ species: "Machop" }], "forest");
  assert.equal(none.match, 0);
  assert.equal(none.xp, 1);
  const bug = idleBonus([{ species: "Caterpie" }, { species: "Weedle" }], "forest");
  assert.ok(bug.match >= 1 && bug.xp > 1, "forest Pokémon match the area");
  const team = idleBonus(Array.from({ length: 6 }, () => ({ species: "Pidgey" })), "forest");
  assert.equal(team.perks.find((x) => x.id === "trainer").count, 3, "perks stop at three Pokémon");
  assert.equal(team.perks.find((x) => x.id === "scout").count, 3);
  assert.ok(Math.abs(team.catch - 1.18) < 1e-9 && Math.abs(team.rare - 0.45) < 1e-9);
  assert.ok(team.xp <= 1.2 + 1e-9, "the area match stops at four Pokémon");
});
test("idle bonuses are applied when the expedition is settled and the result is stable", () => {
  const make = (species) => {
    const p = withParty(species, "Rattata");
    startIdle(p, { region: "forest", team: ["m0"] }, 0, "s", 4242);
    return p;
  };
  const a = make("Caterpie"), b = make("Caterpie");
  settleIdle(a, engine, IDLE_DURATION + 1);
  settleIdle(b, engine, IDLE_DURATION + 1);
  assert.deepEqual(a.idleSummary.encounters.map((e) => e.species), b.idleSummary.encounters.map((e) => e.species), "same seed and team, same result");
  assert.ok(a.idleExpedition === null && a.idleSummary.xp >= 0);
});

test("idle packs any owned quantity across ball types and refunds all unthrown balls", () => {
  const p = player();
  p.balls = 400;
  p.great = 250;
  const session = startIdle(p, { region: "forest", balls: 400, great: 249 }, 100, "allowance", 1234);
  assert.equal(p.balls, 0);
  assert.equal(p.great, 1);
  assert.equal(session.balls + session.great, 649);
  p.items.escaperope = 1;
  settleIdle(p, engine, idleEncounterTimes(session)[0] - 1, "Recalled");
  assert.equal(p.idleSummary.ballsRemaining, 649);
  assert.equal(p.balls, 400);
  assert.equal(p.great, 250);

  const q = player();
  const before = clone(q);
  assert.throws(() => startIdle(q, { region: "forest", balls: 20, great: 4 }), /ball allowance/);
  assert.deepEqual(q, before, "rejecting more than is owned must not spend supplies");
});

test("idle's seeded 3–6 minute schedule has no fixed count and honors the deadline", () => {
  const p = player();
  const s = startIdle(p, { region: "forest" }, 100, "schedule", 1234);
  const times = idleEncounterTimes(s);
  assert.ok(times.length > 32);
  assert.deepEqual(idleEncounterTimes(clone(s)), times);
  assert.notEqual(idleEncounterTimes({ ...s, seed: 1235 }).length, times.length);
  assert.equal(idleEncounterTimes(s, times[0] - 1).length, 0);
  assert.deepEqual(idleEncounterTimes(s, times[4]), times.slice(0, 5));
  assert.deepEqual(idleEncounterTimes(s, s.endsAt + IDLE_DURATION), times);
  const gaps = times.map((at, i) => at - (i === 0 ? s.startedAt : times[i - 1]));
  assert.ok(gaps.every(ms => ms >= 180000 && ms <= 360000));
  assert.ok(new Set(gaps).size > 1);
  assert.ok(s.endsAt - times.at(-1) < 360000);
});

test("an in-flight legacy expedition keeps its original encounter schedule", () => {
  const p = player();
  const s = startIdle(p, { region: "forest" }, 100, "legacy-schedule", 1234);
  s.rules = { intervalMs: 450000, encounters: 32 };
  assert.deepEqual(idleEncounterTimes(s, 900100), [450100, 900100]);
  assert.equal(idleEncounterTimes(s, s.endsAt + IDLE_DURATION).length, 32);
});


test("idle catch previews expose exact identities and display values without granting rewards", () => {
  const p = player(50);
  p.party[0].species = "Mewtwo";
  p.party[0].moveIds = ["falseswipe"];
  startIdle(p, { region: "forest", balls: 20, great: 0 }, 100, "inspect-catches", 1234);
  const before = clone(p), now = idleEncounterTimes(p.idleExpedition)[7];
  const view = idleView(p, engine, now);
  assert.ok(view.catches.length > 0);
  assert.deepEqual(p, before);
  for (const c of view.catches) {
    assert.ok(c.stats.hp > 0);
    assert.ok(c.types.length > 0);
    assert.ok(c.moves.length > 0);
    assert.ok(c.number > 0);
    assert.ok(view.encounters.some(e => e.pokemonId === c.id && e.result === "Caught"));
    assert.ok(!p.party.some(owned => owned.id === c.id));
  }
  assert.deepEqual(idleView(p, engine, now).catches, view.catches);
  p.items.escaperope = 1;
  settleIdle(p, engine, now, "Recalled");
  assert.deepEqual(p.idleSummary.catches.map(c => c.id), view.catches.map(c => c.id));
});

test("idle stops throwing at a catch, a third miss, or the end of the allowance", () => {
  function firstEncounter(seed, packing, legacy = false) {
    const p = player(50);
    Object.assign(p.party[0], { species: "Mewtwo", moveIds: ["falseswipe"] });
    p.items = { escaperope: 1 };
    const s = startIdle(p, { region: "forest", ...packing }, 100, "throw-limit", seed, engine.dex);
    if (legacy) s.rules = { intervalMs: 450000, encounters: 32 };
    settleIdle(p, engine, idleEncounterTimes(s)[0], "Recalled");
    assert.equal(p.idleSummary.encounters.length, 1);
    return p.idleSummary;
  }

  const first = firstEncounter(1, { balls: 20 });
  assert.equal(first.ballsSpent, 1);
  assert.equal(first.encounters[0].result, "Caught");
  assert.equal(first.ballsRemaining, 19);

  const third = firstEncounter(3, { balls: 20 });
  assert.equal(third.ballsSpent, 3);
  assert.equal(third.encounters[0].result, "Caught");
  assert.equal(third.catches.length, 1);

  const miss = firstEncounter(9, { balls: 20 });
  assert.equal(miss.ballsSpent, 3);
  assert.equal(miss.catches.length, 0);
  assert.equal(miss.ballsRemaining, 17);

  const exhausted = firstEncounter(9, { balls: 1, great: 1 });
  assert.equal(exhausted.ballsSpent, 1);
  assert.equal(exhausted.greatSpent, 1);
  assert.equal(exhausted.ballsRemaining, 0);

  const legacy = firstEncounter(9, { balls: 20 }, true);
  assert.equal(legacy.ballsSpent, 1);
});
