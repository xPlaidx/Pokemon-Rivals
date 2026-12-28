import assert from "node:assert/strict";
import test from "node:test";
import { battleRoomFixture } from "./test-support/battle-room-fixture.js";
import { oldBadges } from "./test-support/hoenn-journey.js";
import { regionalConditionsFor } from "../shared/regional-conditions.js";

test("signed-in weather entry is gated, rejects stale quotes, and starts a normal encounter for no ticket", async t => {
  const at = Date.parse("2026-12-14T15:00:00Z");
  const beforeOptions = process.env.NODE_OPTIONS;
  const preload = `data:text/javascript,Date.now%3D()%3D%3E${at}`;
  process.env.NODE_OPTIONS = `${beforeOptions || ""} --import=${preload}`.trim();
  let http;
  try {
    http = await battleRoomFixture(fn => t.after(fn), { seedPlayer: p => {
      p.badges = oldBadges;
      p.tickets = 4;
    } });
  } finally {
    if (beforeOptions === undefined) delete process.env.NODE_OPTIONS;
    else process.env.NODE_OPTIONS = beforeOptions;
  }
  const player = await http.ok("me", undefined, 0);
  const condition = regionalConditionsFor(player, "kanto", at).find(e => e.kind === "heavy-rain");
  assert.equal(condition.kind, "heavy-rain");
  const body = { region: condition.areaId, method: condition.method };
  assert.equal((await http.call("expedition", { ...body, regionalWeather: condition.id }, 0)).status, 409);
  assert.equal((await http.call("expedition?regionalConditions=1", { ...body, regionalWeather: "yesterday" }, 0)).status, 409);
  assert.equal((await http.ok("me", undefined, 0)).tickets, 4);
  assert.equal((await http.ok("me", undefined, 0)).encounter, null);
  const started = await http.ok("expedition?regionalConditions=1", { ...body, regionalWeather: condition.id }, 0);
  assert.equal(started.player.tickets, 4);
  assert.equal(started.player.encounter.area, condition.areaId);
  assert.equal(started.battle.kind, "wild");
  // A stock client can still enter the route the original way.
  const legacy = await http.ok("expedition", body, 1);
  assert.equal(legacy.battle.kind, "wild");
  assert.equal(legacy.player.tickets, 4);
});
