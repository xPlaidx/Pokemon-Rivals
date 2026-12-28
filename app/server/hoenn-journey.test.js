import test from "node:test";
import assert from "node:assert/strict";
import { writeFile } from "node:fs/promises";
import { createGuestClient, GUEST_KEY } from "../src/guest.js";
import { nextGoal } from "../shared/next-goal.js";
import {
  regionBadges,
  levelCapIn,
  regionalDex,
} from "../shared/region-progress.js";
import { areaUnlocked, unlockedMethods } from "../shared/trainer-progress.js";
import {
  trainersAt,
  trainerList,
  trainerStatus,
  gymLeadersOf,
  gymTrainersAt,
  leagueStepsOf,
  rivalStepsOf,
  leagueInfo,
} from "../shared/trainers.js";
import { areaFor } from "../shared/expeditions.js";
import { Battle } from "@pkmn/sim";
import {
  setup,
  oldBadges,
  battleChoice,
} from "./test-support/hoenn-journey.js";

test("retrying a Hoenn trainer preserves the source opponent's actual battle stats", () => {
  const { store, client } = setup();
  client.api("region/open", { region: "hoenn", starter: "Mudkip" });
  const snapshots = [];
  for (let i = 0; i < 2; i++) {
    client.api("trainer/battle", { id: "rival-hoenn-1" });
    const battle = Battle.fromJSON(
      JSON.parse(store.getItem(GUEST_KEY)).battle.state,
    );
    const m = battle.p2.pokemon[0];
    snapshots.push([
      m.maxhp,
      m.baseStoredStats,
      m.set.ivs,
      m.set.nature,
      m.gender,
      m.ability,
    ]);
    battle.destroy();
    client.api("flee", {});
  }
  assert.deepEqual(snapshots[0], snapshots[1]);
  assert.ok(Object.values(snapshots[0][2]).every((iv) => iv === 0));
});

test("older partial trainer records open every Hoenn Gym without crashing or skipping prerequisites", () => {
  const p = {
    regionsOpen: ["johto", "hoenn"],
    trainerBattles: { rival: { done: [] } },
    badges: regionBadges("hoenn").map((b) => b.id),
    teamIds: [],
  };
  for (const g of gymLeadersOf("hoenn")) {
    p.badges = regionBadges("hoenn")
      .filter((b) => b.number < g.number)
      .map((b) => b.id);
    const before = JSON.stringify(p);
    const list = trainerList(p, g.area);
    const trainers = gymTrainersAt(g.id);
    assert.equal(list.find((t) => t.id === trainers[0].id).state, "locked");
    assert.match(list.find((t) => t.id === trainers[0].id).reason, /at least 3/);
    assert.equal(trainerStatus(p, trainers[1].id).state, "locked");
    assert.equal(list.find((t) => t.id === g.id).state, "locked");
    assert.equal(
      JSON.stringify(p),
      before,
      "rendering must not mutate a legacy save",
    );
  }
});

test("Guest Hoenn journey wins all 78 source trainer battles through real turns and reloads, with once-only rewards", async () => {
  const { store, client } = setup();
  let p = client.api("region/open", { region: "hoenn", starter: "Mudkip" });
  const starter = p.party.find((c) => c.species === "Mudkip");
  assert.equal(starter.level, 5);
  assert.equal(levelCapIn(p, "hoenn"), 15);
  const traits = JSON.stringify([starter.ivs, starter.nature, starter.ability]);
  const visited = [],
    caps = [],
    hmIds = ["hm01", "hm05", "hm06", "hm04", "hm03", "hm02", "hm08", "hm07"];
  let turns = 0,
    leagueTicketCount,
    leagueStarted = false;
  for (let step = 0; step < 110; step++) {
    p = createGuestClient(store).start();
    const goal = nextGoal(p);
    if (goal.kind === "dex") break;
    if (goal.kind === "league" && !p.leagueRun?.active) {
      const tickets = p.tickets;
      p = client.api("league/start", {});
      assert.equal(p.tickets, tickets - 1);
      leagueTicketCount = p.tickets;
      leagueStarted = true;
    } else if (!p.leagueRun?.active && !p.gymRun?.active) {
      try {
        client.api("center/heal", {});
      } catch (e) {
        if (!/full strength/.test(e.message)) throw e;
      }
    }
    const candidates = trainerList(p, goal.area);
    const opponent = candidates.find((t) => t.state === "ready" && !t.rematch);
    assert.ok(opponent, JSON.stringify({ goal, candidates }));
    let b = client.api("trainer/battle", { id: opponent.id }).battle;
    assert.ok(!b.ended);
    // Check saved battle serialization before taking any turn.
    assert.equal(
      createGuestClient(store).api("battle").trainer.id,
      opponent.id,
    );
    for (let turn = 0; !b.ended && turn < 400; turn++) {
      const choice = battleChoice(b);
      b = createGuestClient(store).api("move", { choice }).battle;
      turns++;
    }
    assert.equal(
      b.winner,
      "JourneyQA",
      `${opponent.id} did not finish with a QA win: ${JSON.stringify(b.party)}`,
    );
    visited.push(opponent.id);
    p = client.api("me");
    const after = JSON.stringify(p.trainerBattles);
    createGuestClient(store).api("battle");
    assert.equal(
      JSON.stringify(client.api("me").trainerBattles),
      after,
      "reload must not grant another win",
    );
    assert.deepEqual(
      p.badges.filter((id) => oldBadges.includes(id)),
      oldBadges,
    );
    if (opponent.kind === "gym") {
      const count = regionBadges("hoenn").filter((b) =>
        p.badges.includes(b.id),
      ).length;
      assert.equal(count, caps.length + 1);
      caps.push(levelCapIn(p, "hoenn"));
      assert.ok(p.items[hmIds[count - 1]] > 0);
    }
    if (leagueStarted && !p.regionChampions.includes("hoenn"))
      assert.equal(p.tickets, leagueTicketCount);
  }
  const gyms = gymLeadersOf("hoenn");
  const expected = [
    ...gyms.flatMap((g) => [...gymTrainersAt(g.id), g]),
    ...rivalStepsOf("hoenn"),
  ].map((t) => t.id);
  assert.equal(visited.length, expected.length + trainersAt("hoenn-victory-road").length);
  assert.deepEqual(new Set(visited), new Set([...expected, ...trainersAt("hoenn-victory-road").map(t => t.id)]));
  assert.deepEqual(caps, [19, 24, 29, 31, 33, 42, 46, 58]);
  assert.ok(p.regionChampions.includes("hoenn"));
  assert.equal(p.leagueRun.outcome, "won");
  assert.equal(p.leagueRun.step, 5);
  assert.equal(levelCapIn(p, "hoenn"), 100);
  assert.equal(nextGoal(p).kind, "dex");
  assert.ok(areaUnlocked(p, areaFor("hoenn-desert-underpass")));
  assert.ok(unlockedMethods(areaFor("hoenn-route-124"), p).includes("dive"));
  assert.equal(regionalDex("hoenn").length, 202);
  const finalStarter = p.party.find((c) => c.id === starter.id);
  assert.equal(
    JSON.stringify([
      finalStarter.ivs,
      finalStarter.nature,
      finalStarter.ability,
    ]),
    traits,
  );
  assert.equal(p.party.filter((c) => c.id === starter.id).length, 1);
  assert.throws(
    () => client.api("region/open", { region: "hoenn", starter: "Treecko" }),
    /already open/,
  );
  for (const t of leagueStepsOf("hoenn"))
    assert.equal(trainerStatus(p, t.id).state, "done");
  assert.equal(leagueInfo(p, "hoenn").done, true);
  // Optional artifact for the production UI walkthrough, never written in release tests.
  if (process.env.RIVALS_JOURNEY_SAVE)
    await writeFile(process.env.RIVALS_JOURNEY_SAVE, store.getItem(GUEST_KEY));
  console.log(
    `Hoenn journey: ${visited.length} actual battles, ${turns} turns, reload before and after each battle.`,
  );
});
