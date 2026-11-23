import test from "node:test";
import assert from "node:assert/strict";
import { ticketCapacity, ticketDaily, ticketQuest, TICKET_UPGRADES } from "../shared/ticket-capacity.js";
import { claimAreaQuest } from "../shared/area-quest-rewards.js";
import { refresh } from "../shared/economy.js";

const player = (runs = 0) => ({
  name: "T", day: "2026-01-01", tickets: 0, trainer: { xp: 0, sources: {}, areas: [], monLevels: {} },
  areaQuests: { version: 2, catches: [], claimed: {}, ticketRuns: Array.from({ length: runs }, (_, i) => `r${i}`) },
  items: {}, party: [], teamIds: [], badges: [], regionsOpen: [],
});
const claim = (p, id) => claimAreaQuest(p, id, () => null);

test("Oak's ticket requests alternate: capacity at 15/30/60 runs, daily tickets at 20/45/75", () => {
  assert.deepEqual(TICKET_UPGRADES.map((s) => `${s.kind}:${s.target}`), ["capacity:15", "daily:20", "capacity:30", "daily:45", "capacity:60", "daily:75"]);
});
test("claims go in order and raise capacity (10→15→20→25) and the daily refill (2→3→4→5)", () => {
  const p = player(75);
  assert.equal(ticketQuest(p).id, "ticket-capacity-1");
  assert.throws(() => claim(p, "ticket-daily-1"), /current ticket research/);
  const seen = [];
  for (const step of TICKET_UPGRADES) {
    assert.equal(ticketQuest(p).id, step.id);
    claim(p, step.id);
    seen.push([ticketCapacity(p), ticketDaily(p)]);
  }
  assert.deepEqual(seen, [[15, 2], [15, 3], [20, 3], [20, 4], [25, 4], [25, 5]]);
  assert.equal(ticketQuest(p), null);
});
test("a request is not ready until its run count is reached", () => {
  const p = player(19);
  p.areaQuests.claimed["ticket-capacity-1"] = { at: 1 };
  assert.equal(ticketQuest(p).id, "ticket-daily-1");
  assert.equal(ticketQuest(p).ready, false);
  assert.throws(() => claim(p, "ticket-daily-1"));
  p.areaQuests.ticketRuns.push("r19");
  assert.equal(ticketQuest(p).ready, true);
});
test("old saves that claimed the capacity steps keep their capacity", () => {
  const p = player(60);
  for (const id of ["ticket-capacity-1", "ticket-capacity-2", "ticket-capacity-3"]) p.areaQuests.claimed[id] = { at: 1 };
  assert.equal(ticketCapacity(p), 25);
  assert.equal(ticketDaily(p), 2);
  assert.equal(ticketQuest(p).id, "ticket-daily-1");
});
test("the daily refill uses the earned rate and still stops at capacity", () => {
  const p = player(75);
  for (const s of TICKET_UPGRADES.slice(0, 2)) p.areaQuests.claimed[s.id] = { at: 1 }; // capacity 15, daily 3
  p.tickets = 0;
  p.day = new Date(Date.now() - 2 * 86400000).toISOString().slice(0, 10);
  refresh(p);
  assert.equal(p.tickets, 6);
  p.tickets = 14;
  p.day = new Date(Date.now() - 86400000).toISOString().slice(0, 10);
  refresh(p);
  assert.equal(p.tickets, 15);
});
