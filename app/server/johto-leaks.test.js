// Audit: a player who has not opened Johto is shown, offered and given nothing of it.
import test from "node:test";
import assert from "node:assert/strict";
import { ensureOakRequests, oakRequestViews } from "../shared/oak-requests.js";
import { newAreas } from "../shared/trainer-progress.js";
import { visibleDexRegions } from "../shared/region-progress.js";
import { openRegionsOf } from "../shared/region-content.js";
import { trainerStatus, trainerList } from "../shared/trainers.js";
import { isJohtoNative } from "../shared/johto-species.js";
import { trainerThreshold } from "../shared/trainer-progress.js";

const kanto = () => ({
  name: "K", trainerId: "k-1", party: [{ id: "a", species: "Bulbasaur", level: 30, xp: 0 }], teamIds: ["a"], tickets: 5, balls: 5, research: 0,
  badges: ["boulder", "cascade", "thunder", "rainbow", "soul", "marsh", "volcano", "earth"],
  pokedex: { seen: ["bulbasaur"], caught: ["bulbasaur"] }, trainer: { xp: trainerThreshold(40), sources: {}, areas: [], monLevels: {} },
  trainerBattles: { version: 1, trainers: {}, rival: { done: [] } },
});

test("Kanto-only players see no Johto region, places, trainers or Oak requests", () => {
  const p = kanto();
  assert.deepEqual(openRegionsOf(p), ["kanto"]);
  assert.deepEqual(visibleDexRegions(p), ["kanto"]);
  assert.ok(newAreas(p).every((a) => (a.region || "kanto") === "kanto"));
  assert.equal(trainerStatus(p, "violet-gym").state, "locked");
  assert.equal(trainerStatus(p, "rival-johto-1").state, "locked");
  assert.deepEqual(trainerList(p, "kanto-nowhere"), []);
  for (let day = 0; day < 60; day++) {
    const now = Date.parse("2026-11-02T12:00:00Z") + day * 86400000 * 4;
    ensureOakRequests(p, now);
    for (const r of oakRequestViews(p, now)) {
      const text = JSON.stringify(r);
      assert.ok(!/johto/i.test(text), text);
      assert.ok(![...text.matchAll(/"species":"([^"]+)"/g)].some((m) => isJohtoNative(m[1])), text);
    }
  }
});
