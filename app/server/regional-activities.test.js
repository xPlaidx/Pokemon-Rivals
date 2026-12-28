import assert from "node:assert/strict";
import test from "node:test";
import { battleChoice, setup } from "./test-support/hoenn-journey.js";
import { battleRoomFixture } from "./test-support/battle-room-fixture.js";
import { GUEST_KEY, createGuestClient } from "../src/guest.js";
import { worldRegionalConditions } from "../shared/regional-conditions.js";
import { bugContestEncounter, awardBugContest, enterRegionalActivity, assertRegionalActivity, conventionOpponent, regionalActivityOf } from "../shared/regional-activities.js";
import { speciesData } from "../shared/game-data.js";
import { oldBadges } from "./test-support/hoenn-journey.js";

function seed(p) {
  p.regionsOpen = ["johto","hoenn","sinnoh"];
  p.regionChampions = ["johto","hoenn","sinnoh"];
  p.trainerBattles = { rival: { done: ["champion","champion-johto","champion-hoenn","champion-sinnoh"] }, trainers: {} };
  p.badges = oldBadges;
  p.master = 1;
  p.repel = null;
}
function findCondition(p, type) {
  for (let i = 0; i < 120; i++) {
    const at = Date.UTC(2026, 11, 18 + i, 14);
    const event = worldRegionalConditions(p, at).find(event => event.kind === type);
    if (event?.kind === type) return { event, at };
  }
  assert.fail("Expected mixed conditions over four months.");
}
const bugBody = event => ({ region: event.areaId, method: "land", regionalActivity: event.id });
const trainerBody = event => ({ area: event.areaId, regionalActivity: event.id });
function guest() {
  const { store } = setup(), saved = JSON.parse(store.getItem(GUEST_KEY));
  seed(saved.player);
  store.setItem(GUEST_KEY, JSON.stringify(saved));
  return { store, client: createGuestClient(store), p: saved.player };
}

test("contest picks native Bug slots, scores a catch once and rejects an existing hunt", () => {
  const { p } = guest();
  const { event, at } = findCondition(p, "bug-contest");
  assert.throws(() => bugContestEncounter({ ...p, huntTarget: "Pidgey" }, event.areaId, event.id, () => 0, at), /Finish your current hunt/);
  assert.throws(() => bugContestEncounter(p, "route-1", event.id, () => 0, at), /changed/);
  const { found } = bugContestEncounter(p, event.areaId, event.id, () => 0, at);
  assert.ok(speciesData(found.species).types.includes("Bug"));
  const row = enterRegionalActivity(p, event);
  assert.throws(() => assertRegionalActivity(p, event.areaId, event.id, "bug-contest", at), /already entered/);
  // Even a same-day different event in that region cannot reopen the attempt.
  regionalActivityOf(p, event.region, event.kind).id = "changed-by-progression";
  assert.throws(() => assertRegionalActivity(p, event.areaId, event.id, "bug-contest", at), /already entered/);
  row.id = event.id;
  const previous = p.research || 0;
  const result = awardBugContest(p, { regionalActivity: { ...row }, ...found }, { hp: 40, maxhp: 40 });
  assert.equal(result.status, "caught");
  assert.ok(result.score > 0 && result.reward.research > 0);
  assert.equal(p.research, previous + result.reward.research);
  assert.equal(awardBugContest(p, { regionalActivity: { ...row }, ...found }, { hp: 40, maxhp: 40 }), null);
});

test("Guest uses one real Bug contest attempt, catches/keeps a Bug, and preserves Repel and tickets", t => {
  const { store, client, p } = guest();
  const { event, at } = findCondition(p, "bug-contest");
  t.mock.timers.enable({ apis: ["Date"], now: at });
  const initial = client.api("me");
  const entered = client.api("expedition", bugBody(event));
  assert.equal(entered.battle.kind, "wild");
  assert.equal(regionalActivityOf(entered.player, event.region, event.kind).status, "entered");
  assert.ok(speciesData(entered.player.encounter.species).types.includes("Bug"));
  const caught = createGuestClient(store).api("catch", { ball: "master" });
  assert.ok(caught.caught && caught.player.party.some(m => m.id === caught.caught.id));
  assert.match(caught.message, /Bug-Catching Contest: (Gold|Silver|Bronze), \d+ points/);
  assert.equal(regionalActivityOf(caught.player, event.region, event.kind).status, "caught");
  assert.equal(caught.player.tickets, initial.tickets);
  assert.deepEqual(caught.player.repel, initial.repel);
  assert.throws(() => client.api("expedition", bugBody(event)), /already entered/);
});

test("Guest contest forfeit consumes the daily attempt with no result or prize", t => {
  const { client,p } = guest();
  const { event, at } = findCondition(p, "bug-contest");
  t.mock.timers.enable({ apis: ["Date"], now: at });
  const entered = client.api("expedition", bugBody(event)).player;
  const after = client.api("flee");
  assert.equal(regionalActivityOf(after, event.region, event.kind).status, "ended");
  assert.equal(after.research, entered.research);
  assert.throws(() => client.api("expedition", bugBody(event)), /already entered/);
});

test("Convention has region-appropriate capped rosters; Guest can win after reload without advancing route records", t => {
  const { store,client,p } = guest();
  const { event,at } = findCondition(p, "trainer-convention");
  t.mock.timers.enable({ apis: ["Date"], now: at });
  assert.throws(() => conventionOpponent({ ...p,gymRun:{active:true} },event.areaId,event.id,p.party,at), /current challenge/);
  const initial = client.api("me");
  let started = client.api("trainer/battle", trainerBody(event));
  assert.equal(started.battle.kind, "trainer");
  assert.match(started.battle.trainer.name, /^Ace Trainer /);
  assert.equal(regionalActivityOf(started.player, event.region, event.kind).status, "entered");
  assert.ok(started.battle.opponent.level <= 70);
  const resumed = createGuestClient(store);
  for (let turn = 0; turn < 35 && !started.battle.ended; turn++)
    started = resumed.api("move", { choice: battleChoice(started.battle) });
  assert.equal(started.battle.ended, true);
  assert.equal(regionalActivityOf(started.player, event.region, event.kind).status, "won");
  assert.equal(started.player.tickets, initial.tickets);
  assert.deepEqual(started.player.trainerBattles, initial.trainerBattles);
  assert.throws(() => resumed.api("trainer/battle", trainerBody(event)), /already entered/);
});

test("signed-in paths require the new client on every entry, reject forged ids and persist a forfeited attempt", async t => {
  // Freeze the external isolated server only; its HTTP auth still uses ordinary timestamps
  // consistently because server writes and reads happen within the same frozen clock.
  const {p} = guest();
  const {event,at} = findCondition(p,"bug-contest");
  const orig = process.env.NODE_OPTIONS;
  const preload = `data:text/javascript,Date.now%3D()%3D%3E${at}`;
  process.env.NODE_OPTIONS = `${orig || ""} --import=${preload}`.trim();
  let http;
  try {
    http = await battleRoomFixture(fn => t.after(fn), { seedPlayer: seed });
  } finally {
    if (orig === undefined) delete process.env.NODE_OPTIONS;
    else process.env.NODE_OPTIONS = orig;
  }
  const health = await http.ok("health");
  assert.equal(health.regionalConditions, 1);
  assert.equal((await http.call("expedition",bugBody(event),0)).status,400);
  assert.equal((await http.call("expedition?regionalConditions=1",{ ...bugBody(event),regionalActivity:"wrong" },0)).status,400);
  const started = await http.ok("expedition?regionalConditions=1",bugBody(event),0);
  assert.equal(regionalActivityOf(started.player, event.region, event.kind).status,"entered");
  const after = await http.ok("flee",{},0);
  assert.equal(regionalActivityOf(after, event.region, event.kind).status,"ended");
  assert.equal((await http.call("expedition?regionalConditions=1",bugBody(event),0)).status,400);
});

test("a Contest and Convention in the same region track independent attempts", () => {
  const p = { badges: [], trainer: { xp: 0 }, tzOffset: 360 };
  const at = Date.parse("2026-12-04T15:00Z");
  const events = worldRegionalConditions(p,at);
  const bug = events.find(e=>e.kind==="bug-contest");
  const trainer = events.find(e=>e.kind==="trainer-convention");
  assert.equal(bug.region, "kanto");
  assert.equal(trainer.region, "kanto");
  enterRegionalActivity(p,bug);
  assert.doesNotThrow(()=>assertRegionalActivity(p,trainer.areaId,trainer.id,trainer.kind,at));
  enterRegionalActivity(p,trainer);
  for (const entry of [bug,trainer]) {
    assert.equal(regionalActivityOf(p,entry.region,entry.kind).id,entry.id);
    assert.throws(()=>assertRegionalActivity(p,entry.areaId,entry.id,entry.kind,at),/already entered/);
  }
});
