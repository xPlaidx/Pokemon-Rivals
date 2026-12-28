import test from "node:test";
import assert from "node:assert/strict";
import { writeFile } from "node:fs/promises";
import { createGuestClient, GUEST_KEY } from "../src/guest.js";
import { nextGoal } from "../shared/next-goal.js";
import { regionBadges, levelCapIn } from "../shared/region-progress.js";
import { trainerList, trainerStatus, gymLeadersOf, gymTrainersAt, leagueStepsOf, rivalStepsOf, leagueInfo } from "../shared/trainers.js";
import { setup, battleChoice } from "./test-support/sinnoh-journey.js";

test("Guest Sinnoh journey wins every Gym, rival and League battle through real turns, with badges, caps and HMs", async () => {
  const { store, client, oldBadges } = setup();
  let p = client.api("region/open", { region: "sinnoh", starter: "Piplup" });
  assert.equal(levelCapIn(p, "sinnoh"), 14);
  const visited = [], caps = [];
  let turns = 0;
  for (let step = 0; step < 130; step++) {
    p = createGuestClient(store).start();
    const goal = nextGoal(p);
    if (goal.kind === "dex") break;
    if (goal.kind === "league" && !p.leagueRun?.active) p = client.api("league/start", {});
    else if (!p.leagueRun?.active && !p.gymRun?.active) {
      try { client.api("center/heal", {}); } catch (e) { if (!/full strength/.test(e.message)) throw e; }
    }
    const candidates = trainerList(p, goal.area);
    const opponent = candidates.find((t) => t.state === "ready" && !t.rematch);
    assert.ok(opponent, `${step}: ${JSON.stringify(goal)} ${JSON.stringify(candidates.map((t) => [t.id, t.state, t.reason]))}`);
    let b = client.api("trainer/battle", { id: opponent.id }).battle;
    assert.ok(!b.ended);
    assert.equal(createGuestClient(store).api("battle").trainer.id, opponent.id);
    for (let turn = 0; !b.ended && turn < 400; turn++) {
      const choice = battleChoice(b);
      b = createGuestClient(store).api("move", { choice }).battle;
      turns++;
    }
    assert.equal(b.winner, "JourneyQA", `${opponent.id} did not finish with a QA win: ${JSON.stringify(b.party)}`);
    visited.push(opponent.id);
    p = client.api("me");
    for (const id of oldBadges) assert.ok(p.badges.includes(id), id);
    if (opponent.kind === "gym") caps.push(levelCapIn(p, "sinnoh"));
  }
  const expected = [...gymLeadersOf("sinnoh").flatMap((g) => [...gymTrainersAt(g.id), g]), ...rivalStepsOf("sinnoh")].map((t) => t.id);
  const missing = expected.filter((id) => !visited.includes(id));
  console.log(`Sinnoh journey: ${visited.length} battles, ${turns} turns, caps ${caps.join(",")}, order ${visited.filter((id) => /gym$|rival|champion/.test(id)).join(" ")}, missing ${missing.join(",") || "none"}`);
  assert.deepEqual(missing, []);
  assert.equal(regionBadges("sinnoh").filter((b) => p.badges.includes(b.id)).length, 8);
  assert.ok(p.regionChampions.includes("sinnoh"));
  assert.equal(levelCapIn(p, "sinnoh"), 100);
  for (const id of ["hm_defog", "hm_rockclimb"]) assert.ok(p.items[id] > 0, id);
  assert.equal(nextGoal(p).kind, "dex");
  for (const t of leagueStepsOf("sinnoh")) assert.equal(trainerStatus(p, t.id).state, "done", t.id);
  assert.equal(leagueInfo(p, "sinnoh").done, true);
  if (process.env.RIVALS_JOURNEY_SAVE) await writeFile(process.env.RIVALS_JOURNEY_SAVE, store.getItem(GUEST_KEY));
});

test("no Sinnoh trainer can be fought long before the badges that match their team", async () => {
  const load = async (f) => (await import(`../shared/data/${f}.json`, { with: { type: "json" } })).default;
  const [areas, routes, story] = await Promise.all(["sinnoh-areas", "sinnoh-route-trainers", "sinnoh-trainers"].map(load));
  const aces = [...story.gyms, story.league.at(-1)].map((t) => Math.max(...t.party.map((m) => m.level)));
  const early = [];
  for (const [id, list] of Object.entries(routes.areas)) {
    const place = areas.areas.find((a) => a.id === id);
    for (const t of list) {
      if (place.requiresChampion || t.requiresChampion) continue;
      const badges = Math.max(place.badges, t.minBadges || 0);
      if (Math.max(...t.party.map((m) => m.level)) > aces[badges]) early.push(`${id} ${t.name} ${badges}`);
    }
  }
  assert.deepEqual(early, []);
});
