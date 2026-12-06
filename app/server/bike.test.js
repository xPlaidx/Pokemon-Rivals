import test from "node:test";
import assert from "node:assert/strict";
import { Battle, Dex } from "@pkmn/sim";
import { startIdle, settleIdle, idleView, IDLE_DURATION, idleEncounterTimes } from "../shared/idle.js";
import { discoverItem, projectReady, projectLock, PROJECTS } from "../shared/items.js";
import { MACH_RIDES, MACH_PROJECT, currentBike, FUEL } from "../shared/bike.js";

const engine = { Battle, dex: Dex.mod("gen4") };
const HOUR = 3600000;
const player = (extra = {}) => ({
  name: "BikeQA", tickets: 40, balls: 20, great: 0, money: 0, research: 0,
  party: [{ id: "a", species: "Bulbasaur", level: 10, xp: 0, moveIds: ["tackle"] }, { id: "b", species: "Pikachu", level: 10, xp: 0, moveIds: ["thundershock"] }],
  teamIds: ["a", "b"], items: {}, badges: [], pokedex: { caught: [], seen: [] }, ...extra,
});
const withBike = (extra = {}) => player({ simulated: true, oak: { projects: { cycleworks: 2400, acrotuning: 3600 }, trades: {} }, items: { [FUEL]: 3 }, ...extra });
const go = (p, body = {}, at = 1000) => startIdle(p, { region: "forest", team: ["a"], balls: 0, ...body }, at, "bike", 1234, engine.dex);

test("Rydel's Cycle Works is an Oak project", () => {
  const g = PROJECTS.find((x) => x.id === "cycleworks");
  assert.ok(g);
  assert.equal(projectReady(player(), "cycleworks"), false);
  assert.equal(currentBike(player()), null);
});

test("Acro Bike: one Torkoal Coal makes the expedition 3 hours with the same encounters", () => {
  const p = withBike();
  const s = go(p, { bike: true });
  assert.equal(s.endsAt - s.startedAt, 3 * HOUR);
  assert.equal(s.rules.bike, "acro");
  const walking = go(withBike());
  const walkingTimes = idleEncounterTimes(walking);
  assert.ok(walkingTimes.length > 32);
  assert.deepEqual(idleEncounterTimes(s), walkingTimes.map(at => s.startedAt + (at - walking.startedAt) * 0.75));
  assert.equal(p.items[FUEL], 2);
  assert.equal(p.bike.rides, 1);
  assert.equal(p.tickets, 39);
  settleIdle(p, engine, s.endsAt);
  assert.ok(p.idleSummary.encounters.length > 0);
  assert.equal(p.idleSummary.bike, "acro");
});

test("without bike: 4 hours, no fuel spent, no ride counted", () => {
  const p = withBike();
  const s = go(p);
  assert.equal(s.endsAt - s.startedAt, IDLE_DURATION);
  assert.equal(p.items[FUEL], 3);
  assert.equal(p.bike, undefined);
  assert.equal(s.rules.bike, undefined);
});

test("riding needs a bike and fuel, and a refusal spends nothing", () => {
  const none = player();
  assert.throws(() => go(none, { bike: true }), /Cycle Works/);
  const dry = withBike({ items: {} });
  assert.throws(() => go(dry, { bike: true }), /Torkoal Coal/);
  assert.equal(dry.tickets, 40);
  assert.equal(dry.idleExpedition, undefined);
});

test("Mach Bike needs 15 rides and the Mach Tuning project, then takes 2 hours", () => {
  const p = withBike({ items: { [FUEL]: 30 } });
  for (let i = 0; i < MACH_RIDES; i++) {
    const s = go(p, { bike: true }, 1000 + i);
    assert.equal(s.rules.bike, "acro");
    settleIdle(p, engine, s.endsAt);
    p.idleSummary.acknowledged = true;
    p.idleSummary = null;
  }
  assert.equal(currentBike(p).id, "mach");
  const s = go(p, { bike: true }, 1e9);
  assert.equal(s.rules.bike, "mach");
  assert.equal(s.endsAt - s.startedAt, 2 * HOUR);
  assert.equal(p.bike.rides, MACH_RIDES + 1);
  assert.equal(idleView(p, engine, s.startedAt + 2 * HOUR).rules.bike, "mach");
});

test("Torkoal Coal is only found once you own a bike", () => {
  const roll = (n) => (k) => (k === 2 ? 0 : k === 100 ? n : 0);
  const locked = player();
  assert.notEqual(discoverItem(locked, roll(10), true), FUEL);
  const owner = withBike({ items: {} });
  assert.equal(discoverItem(owner, roll(9), true), FUEL);
  assert.equal(discoverItem(owner, roll(10), true), FUEL);
  assert.equal(owner.items[FUEL], 2);
});

test("Mach Tuning is a separate Oak project that opens after 15 rides", () => {
  const g = PROJECTS.find((x) => x.id === MACH_PROJECT);
  assert.equal(g.requires, "cycleworks");
  assert.equal(projectLock(player({ bike: { rides: 14 } }), g)?.includes("bike rides") || projectLock(player({ bike: { rides: 14 } }), g) !== null, true);
  assert.equal(projectLock(player({ simulated: true }), g), null);
  assert.equal(currentBike(withBike({ bike: { rides: 14 } })).id, "acro");
});

test("an expedition keeps the length it started with", async () => {
  const { rideHours } = await import("../shared/bike.js");
  assert.equal(rideHours({ bike: "mach", intervalMs: (3 * HOUR) / 32, encounters: 32 }), 3);
  assert.equal(rideHours({ bike: "mach", intervalMs: (2 * HOUR) / 32, encounters: 32 }), 2);
  assert.equal(rideHours({ bike: "acro" }), 3);
});

test("the ride count alone gates a ride-locked project, and the count is read from the save", () => {
  const gate = { id: "x", level: 0, bikeRides: MACH_RIDES };
  assert.equal(projectLock(player({ bike: { rides: 7 } }), gate), `${MACH_RIDES} bike rides`);
  assert.equal(projectLock(player(), gate), `${MACH_RIDES} bike rides`);
  assert.equal(projectLock(player({ bike: { rides: MACH_RIDES } }), gate), null);
  assert.equal(PROJECTS.find((x) => x.id === MACH_PROJECT).bikeRides, MACH_RIDES);
});
