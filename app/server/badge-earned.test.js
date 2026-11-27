import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { badgeEarned } from "../shared/badge-earned.js";
import { REGION_IDS, regionBadges } from "../shared/region-progress.js";

test("every region's Gym badge can be shown on the rewards screen", () => {
  let held = [];
  for (const region of REGION_IDS)
    for (const [i, badge] of regionBadges(region).entries()) {
      const next = [...held, badge.id];
      const earned = badgeEarned(held, next);
      assert.equal(earned.badge.id, badge.id);
      assert.ok(earned.badge.name, badge.id);
      assert.deepEqual([earned.have, earned.total], [i + 1, 8], badge.id);
      assert.ok(existsSync(new URL(`../public/emerald/badges/${badge.id}.png`, import.meta.url)), `${badge.id} picture`);
      held = next;
    }
  assert.equal(badgeEarned(held, held), null);
});
