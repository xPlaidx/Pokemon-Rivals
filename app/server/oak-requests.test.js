import { pointsToMoney } from "../shared/money.js";
import test from "node:test";
import assert from "node:assert/strict";
import {
  ensureOakRequests,
  oakRequestViews,
  claimOakRequest,
  skipOakRequest,
  oakEvent,
  oakIdleResolved,
  oakEvolved,
  uncommonAt,
  REQUEST_SLOTS,
  REQUEST_MS,
} from "../shared/oak-requests.js";
import { recordResearch } from "../shared/research-quests.js";
import { requestResearch } from "../shared/research-gain.js";
import { trainerThreshold } from "../shared/trainer-progress.js";

const t0 = Date.parse("2026-11-02T12:00:00Z");
const player = (lvl = 20, extra = {}) => ({
  name: "Oak",
  trainerId: "oak-1",
  party: [{ id: "a", species: "Bulbasaur", level: 5, xp: 0 }],
  teamIds: ["a"],
  tickets: 5,
  balls: 5,
  great: 0,
  research: 0,
  candies: 0,
  badges: ["boulder", "cascade", "thunder"],
  pokedex: { seen: ["bulbasaur"], caught: ["bulbasaur"] },
  trainer: { xp: trainerThreshold(lvl), sources: {}, areas: [], monLevels: {} },
  ...extra,
});
const force = (p, req) => {
  const state = ensureOakRequests(p, t0);
  state.slots[0] = { id: "oak-x", value: 0, createdAt: t0, expiresAt: t0 + REQUEST_MS, reward: { research: 40 }, done: false, claimed: false, target: 1, title: "t", text: "t", ...req };
  return state;
};

test("two requests are open at a time, differ in kind, and are stable", () => {
  const p = player();
  const a = oakRequestViews(p, t0);
  assert.equal(a.length, REQUEST_SLOTS);
  assert.notEqual(a[0].type, a[1].type);
  assert.deepEqual(oakRequestViews(p, t0 + 3600000).map((r) => r.id), a.map((r) => r.id));
});

test("requests last 3 days, then are replaced", () => {
  const p = player();
  const first = oakRequestViews(p, t0).map((r) => r.id);
  const later = oakRequestViews(p, t0 + REQUEST_MS + 1000).map((r) => r.id);
  assert.equal(later.length, REQUEST_SLOTS);
  assert.ok(later.every((id) => !first.includes(id)));
});

test("a type request completes from a catch at its location, and pays once", () => {
  const p = player();
  force(p, { type: "typeloc", area: "route-1", ptype: "Normal", text: "Catch a Normal-type Pokémon at Route 1." });
  assert.equal(oakRequestViews(p, t0)[0].done, false);
  recordResearch(p, { kind: "catch", species: "Pidgey", level: 3, area: "route-1", active: true, expeditionId: "x" }, t0);
  assert.equal(oakRequestViews(p, t0)[0].done, true);
  const before = p.research, cash = p.money || 0;
  claimOakRequest(p, "oak-x", t0);
  assert.equal(p.research, before + 65, "a medium request pays boosted research, rounded to 5");
  assert.equal(p.money, cash + pointsToMoney(p, 40), "40 points in Pokédollars, scaled by badges");
  assert.throws(() => claimOakRequest(p, "oak-x", t0), /already claimed/);
});

test("the wrong catch does not count", () => {
  const p = player();
  force(p, { type: "typeloc", area: "route-1", ptype: "Water" });
  recordResearch(p, { kind: "catch", species: "Pidgey", level: 3, area: "route-1", active: true, expeditionId: "x" }, t0);
  assert.equal(oakRequestViews(p, t0)[0].value, 0);
  assert.throws(() => claimOakRequest(p, "oak-x", t0), /Finish/);
});

test("sighting and Dex gap requests read the Pokédex", () => {
  const p = player();
  force(p, { type: "sighting", area: "route-1", watch: ["pidgey", "rattata"] });
  assert.equal(oakRequestViews(p, t0)[0].done, false);
  p.pokedex.seen.push("rattata");
  assert.equal(oakRequestViews(p, t0)[0].done, true);
  force(p, { type: "dexgap", base: 1, target: 2 });
  p.pokedex.caught.push("pidgey");
  assert.equal(oakRequestViews(p, t0)[0].value, 1);
  p.pokedex.caught.push("rattata");
  assert.equal(oakRequestViews(p, t0)[0].done, true);
});

test("level, habitat, rarity and evolution requests complete from their events", () => {
  const p = player();
  force(p, { type: "level", ptype: "Normal", minLevel: 10 });
  recordResearch(p, { kind: "defeat", species: "Pidgey", level: 8, area: "route-1", active: true, expeditionId: "a" }, t0);
  assert.equal(oakRequestViews(p, t0)[0].value, 0);
  recordResearch(p, { kind: "defeat", species: "Pidgey", level: 12, area: "route-1", active: false, expeditionId: "b" }, t0);
  assert.equal(oakRequestViews(p, t0)[0].done, true);
  force(p, { type: "habitat", kind: "Route" });
  oakIdleResolved(p, "forest", t0);
  assert.equal(oakRequestViews(p, t0)[0].done, false); // a landmark, not a route
  oakIdleResolved(p, "route-1", t0);
  assert.equal(oakRequestViews(p, t0)[0].done, true);
  force(p, { type: "evolution" });
  oakEvolved(p, t0);
  assert.equal(oakRequestViews(p, t0)[0].done, true);
  assert.equal(uncommonAt("forest", "Pikachu"), true);
  force(p, { type: "rarity", area: "forest" });
  oakEvent(p, { kind: "catch", species: "Pikachu", area: "forest", level: 5 }, t0);
  assert.equal(oakRequestViews(p, t0)[0].done, true);
});

test("one free skip a day replaces an open request", () => {
  const p = player();
  const before = oakRequestViews(p, t0);
  skipOakRequest(p, before[0].id, t0);
  const after = oakRequestViews(p, t0);
  assert.notEqual(after[0].id, before[0].id);
  assert.equal(after[1].id, before[1].id);
  assert.equal(after.every((r) => !r.canSkip), true);
  assert.throws(() => skipOakRequest(p, after[1].id, t0 + 1000), /already skipped/);
  assert.equal(oakRequestViews(p, t0 + 86400000)[0].canSkip, true); // next UTC day
});

test("a request can be claimed through the guest game and a claimed one cannot be skipped", async () => {
  const { createGuestClient } = await import("../src/guest.js");
  let raw;
  const store = { getItem: () => raw || null, setItem: (k, v) => (raw = v) };
  const c = createGuestClient(store);
  const d = c.start("Bulbasaur");
  assert.equal(d.oakRequests.slots.length, REQUEST_SLOTS);
  const id = d.oakRequests.slots[0].id;
  assert.throws(() => c.api("oak/claim", { id }), /Finish/);
  const skipped = c.api("oak/skip", { id });
  assert.notEqual(skipped.oakRequests.slots[0].id, id);
  const state = JSON.parse(raw);
  state.player.oakRequests.slots[1].claimed = true;
  raw = JSON.stringify(state);
  assert.throws(() => c.api("oak/skip", { id: state.player.oakRequests.slots[1].id }), /already done|skipped/);
});

test("simulated accounts can finish every open Oak request at once, others cannot", async () => {
  const { ensureOakRequests, oakRequestViews, simulateOakRequests, claimOakRequest } = await import("../shared/oak-requests.js");
  const p = { name: "sim", trainerId: "sim1", simulated: true, party: [], pokedex: { seen: [], caught: [] }, badges: [] };
  ensureOakRequests(p);
  assert.ok(oakRequestViews(p).some((r) => !r.done));
  simulateOakRequests(p);
  const views = oakRequestViews(p);
  assert.ok(views.length > 0 && views.every((r) => r.done));
  for (const r of views) claimOakRequest(p, r.id); // claims without throwing
  assert.ok(oakRequestViews(p).every((r) => r.claimed));
  assert.throws(() => simulateOakRequests({ ...p, simulated: false }), /simulated/);
});

test("Oak's requests pay a flat 25, 50, 75 or 100 research by difficulty, besides their Pokédollars", () => {
  // The research value a request was designed with: sighting 35, a type or level request 40-45, habitat and rarity 50-55, evolution and the hardest 60+.
  assert.deepEqual([35, 40, 45, 50, 55, 60, 70].map(requestResearch), [25, 50, 50, 75, 75, 100, 100]);
  for (const base of [30, 35, 40, 45, 50, 55, 60, 65]) assert.ok([25, 50, 75, 100].includes(requestResearch(base)));
});
