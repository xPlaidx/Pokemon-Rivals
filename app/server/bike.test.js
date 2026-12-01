import test from "node:test";
import assert from "node:assert/strict";
import { Battle, Dex } from "@pkmn/sim";
import { startIdle, settleIdle, idleView, IDLE_DURATION, IDLE_ENCOUNTERS } from "../shared/idle.js";
import { discoverItem, projectReady, projectLock, PROJECTS } from "../shared/items.js";
import { ACRO_RIDES, ACRO_PROJECT, currentBike, FUEL } from "../shared/bike.js";

const engine = { Battle, dex: Dex.mod("gen4") };
const HOUR = 3600000;
const player = (extra = {}) => ({
  name: "BikeQA", tickets: 40, balls: 20, great: 0, money: 0, research: 0,
  party: [{ id: "a", species: "Bulbasaur", level: 10, xp: 0, moveIds: ["tackle"] }, { id: "b", species: "Pikachu", level: 10, xp: 0, moveIds: ["thundershock"] }],
  teamIds: ["a", "b"], items: {}, badges: [], pokedex: { caught: [], seen: [] }, ...extra,
});
const withBike = (extra = {}) => player({ simulated: true, oak: { projects: { cycleworks: 2400, acrotuning: 3600 }, trades: {} }, items: { [FUEL]: 3 }, ...extra });
const go = (p, body = {}, at = 1000) => startIdle(p, { region: "forest", team: ["a"], balls: 0, ...body }, at, "bike", 1234, engine.dex);

test("Rydell's Cycle Works is an Oak project", () => {
  const g = PROJECTS.find((x) => x.id === "cycleworks");
  assert.ok(g);
  assert.equal(projectReady(player(), "cycleworks"), false);
  assert.equal(currentBike(player()), null);
});

test("Mach Bike: one Torkoal Coal makes the expedition 3 hours with the same 32 encounters", () => {
  const p = withBike();
  const s = go(p, { bike: true });
  assert.equal(s.endsAt - s.startedAt, 3 * HOUR);
  assert.equal(s.rules.bike, "mach");
  assert.equal(s.rules.encounters, IDLE_ENCOUNTERS);
  assert.equal(s.rules.intervalMs * s.rules.encounters, 3 * HOUR);
  assert.equal(p.items[FUEL], 2);
  assert.equal(p.bike.rides, 1);
  assert.equal(p.tickets, 39);
  settleIdle(p, engine, s.endsAt);
  assert.ok(p.idleSummary.encounters.length > 0);
  assert.equal(p.idleSummary.bike, "mach");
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

test("Acro Bike needs 15 rides and the Acro Tuning project, then takes 2 hours", () => {
  const p = withBike({ items: { [FUEL]: 30 } });
  for (let i = 0; i < ACRO_RIDES; i++) {
    const s = go(p, { bike: true }, 1000 + i);
    assert.equal(s.rules.bike, "mach");
    settleIdle(p, engine, s.endsAt);
    p.idleSummary.acknowledged = true;
    p.idleSummary = null;
  }
  assert.equal(currentBike(p).id, "acro");
  const s = go(p, { bike: true }, 1e9);
  assert.equal(s.rules.bike, "acro");
  assert.equal(s.endsAt - s.startedAt, 2 * HOUR);
  assert.equal(p.bike.rides, ACRO_RIDES + 1);
  assert.equal(idleView(p, engine, s.startedAt + 2 * HOUR).rules.bike, "acro");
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

test("Acro Tuning is a separate Oak project that opens after 15 rides", () => {
  const g = PROJECTS.find((x) => x.id === ACRO_PROJECT);
  assert.equal(g.requires, "cycleworks");
  assert.equal(projectLock(player({ bike: { rides: 14 } }), g)?.includes("bike rides") || projectLock(player({ bike: { rides: 14 } }), g) !== null, true);
  assert.equal(projectLock(player({ simulated: true }), g), null);
  assert.equal(currentBike(withBike({ bike: { rides: 14 } })).id, "mach");
});
