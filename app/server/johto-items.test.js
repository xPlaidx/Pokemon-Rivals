import { test } from "node:test";
import assert from "node:assert/strict";
import { MART, MART_SECTIONS, buyItem, martView } from "../shared/mart.js";
import { ITEMS, ensureItems } from "../shared/items.js";
import { grantRewards } from "../shared/rewards.js";
import { REGION_ITEMS, regionOpen, itemAvailable } from "../shared/region-content.js";
import { luckyEggXp, prizeMultiplier, soothedFriendship } from "../shared/held-effects.js";
import { adjustFriendship } from "../shared/friendship.js";
import { trainerThreshold } from "../shared/trainer-progress.js";

const JOHTO = REGION_ITEMS.johto;
const SOLD = JOHTO.filter((id) => !id.startsWith("hm")); // HMs are earned, never sold
const player = (over = {}) => {
  const p = {
    name: "Johto items",
    party: [{ id: "a", species: "Pikachu", level: 20, xp: 0 }],
    teamIds: ["a"],
    balls: 0, great: 0, ultra: 0, tickets: 0,
    money: 999999, research: 0, items: {}, badges: [],
    trainer: { xp: trainerThreshold(30) },
    pokedex: { caught: [], seen: [] },
    ...over,
  };
  ensureItems(p);
  return p;
};
const listed = (p) => martView(p).flatMap((s) => s.items.map((i) => i.id));

test("every Johto item is defined and sold in the Mart", () => {
  for (const id of JOHTO) assert.ok(ITEMS[id], `${id} has an item entry`);
  for (const id of SOLD) assert.ok(MART[id], `${id} has a Mart entry`);
});
test("nothing from Johto is available before Johto opens", () => {
  const p = player();
  assert.equal(regionOpen(p, "johto"), false);
  assert.equal(regionOpen(p, "kanto"), true);
  for (const id of JOHTO) {
    assert.equal(itemAvailable(p, id), false, id);
  }
  for (const id of SOLD) {
    assert.ok(!listed(p).includes(id), `${id} is hidden in the Mart`);
    assert.throws(() => buyItem(p, id, 1), /doesn't sell that/, id);
  }
  // Rewards never give a Johto item; Kanto items still arrive.
  const given = grantRewards(p, { items: { luckyegg: 1, kingsrock: 2, potion: 1 } });
  assert.equal(p.items.luckyegg || 0, 0);
  assert.equal(p.items.kingsrock || 0, 0);
  assert.equal(p.items.potion, 1);
  assert.deepEqual(given.items, { potion: 1 });
});
test("Johto items appear and sell once Johto is open (and on simulated accounts)", () => {
  const open = player({ regionsOpen: ["johto"], badges: ["boulder", "cascade", "thunder", "rainbow", "soul", "marsh", "volcano", "earth"] });
  for (const id of SOLD) assert.ok(listed(open).includes(id), id);
  assert.ok(itemAvailable(player({ simulated: true, regionsOpen: ["johto"] }), "luckyegg"));
  const sim = player({ simulated: true, regionsOpen: ["johto"] });
  buyItem(sim, "kingsrock", 1);
  assert.equal(sim.items.kingsrock, 1);
  grantRewards(open, { items: { amuletcoin: 1 } });
  assert.equal(open.items.amuletcoin, 1);
});
test("Lucky Egg adds 50% EXP, Amulet Coin doubles trainer prizes, Soothe Bell raises friendship gains", () => {
  assert.equal(luckyEggXp({ heldItem: "luckyegg" }, 100), 150);
  assert.equal(luckyEggXp({ heldItem: "oranberry" }, 100), 100);
  const p = player();
  assert.equal(prizeMultiplier(p), 1);
  p.party[0].heldItem = "amuletcoin";
  assert.equal(prizeMultiplier(p), 2);
  assert.equal(soothedFriendship({ heldItem: "soothebell" }, 5), 7); // 150% of 5, rounded down
  assert.equal(soothedFriendship({ heldItem: "soothebell" }, -1), -1);
  const c = { species: "Pikachu", friendship: 70, heldItem: "soothebell" };
  adjustFriendship(c, "levelUp"); // +5 under 100, x1.5 = 7
  assert.equal(c.friendship, 77);
});

test("HM Whirlpool arrives with the Glacier Badge, only once Johto is open", async () => {
  const { grantRegionHMs } = await import("../shared/items.js");
  const { canLearnTM, teachTM, TM_MOVES } = await import("../shared/mart.js");
  const closed = player({ badges: ["glacier"] });
  assert.deepEqual(grantRegionHMs(closed), []);
  assert.equal(closed.items.hm_whirlpool || 0, 0);
  const open = player({ regionsOpen: ["johto"], badges: ["zephyr"] });
  assert.deepEqual(grantRegionHMs(open), []);
  open.badges.push("glacier");
  assert.deepEqual(grantRegionHMs(open), ["hm_whirlpool"]);
  assert.deepEqual(grantRegionHMs(open), [], "given once");
  assert.equal(TM_MOVES.hm_whirlpool, "whirlpool");
  assert.ok(canLearnTM("Gyarados", "hm_whirlpool"));
  assert.ok(!canLearnTM("Pikachu", "hm_whirlpool"));
  open.party.push({ id: "g", species: "Gyarados", level: 30, xp: 0, moveIds: ["bite"] });
  teachTM(open, "g", "hm_whirlpool");
  assert.ok(open.party.find((c) => c.id === "g").moveIds.includes("whirlpool"));
  assert.equal(open.items.hm_whirlpool, 1, "HMs are never used up");
});
