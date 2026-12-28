import test from "node:test";
import assert from "node:assert/strict";
import { idleWage, IDLE_XP_MULTIPLIER, IDLE_MONEY_MULTIPLIER, IDLE_ENCOUNTERS, IDLE_DURATION } from "../shared/idle.js";
import { createGuestClient, GUEST_KEY } from "../src/guest.js";
import { regionBadges } from "../shared/region-progress.js";

test("an expedition pays a wage per encounter, more with more badges, and Rare Candies", () => {
  assert.deepEqual([IDLE_XP_MULTIPLIER, IDLE_MONEY_MULTIPLIER, IDLE_ENCOUNTERS], [3, 2, 32]);
  assert.equal(idleWage({ badges: [] }, "route-1"), 100);
  assert.equal(idleWage({ badges: regionBadges("kanto").map((b) => b.id) }, "route-1"), 500);
  let raw;
  const store = { getItem: () => raw || null, setItem: (k, v) => (raw = v) };
  const c = createGuestClient(store);
  c.start("Bulbasaur");
  const edit = (fn) => { const d = JSON.parse(raw); fn(d.player); raw = JSON.stringify(d); };
  edit((p) => {
    p.tickets = 3;
    p.trainerBattles = { version: 1, trainers: {}, rival: { done: ["champion"] } };
    Object.assign(p.party[0], { level: 100 });
    p.party.push({ ...structuredClone(p.party[0]), id: "home" });
    p.teamIds = [p.party[0].id, "home"];
  });
  const before = JSON.parse(raw).player;
  c.api("idle/start", { region: "route-1", method: "land", team: [before.party[0].id], balls: 0 });
  edit((p) => { const x = p.idleExpedition; x.startedAt -= IDLE_DURATION; x.endsAt -= IDLE_DURATION; });
  c.api("me");
  const p = JSON.parse(raw).player, s = p.idleSummary;
  assert.ok(s, "the expedition settled");
  const n = s.encounters.length;
  assert.equal(s.wages, n * idleWage(before, "route-1"));
  assert.ok(s.money >= s.wages);
  assert.ok((s.items.rarecandy || 0) >= Math.floor(n / 8));
});
