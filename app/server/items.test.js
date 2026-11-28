import { buyItem } from "../shared/mart.js";
import { test } from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { Battle, Dex } from "@pkmn/sim";
import {
  ITEMS,
  ensureItems,
  donateResearch,
  projectReady,
  equipItem,
  useRareCandy,
  useBattleItem,
  consumeHeld,
  discoverItem,
} from "../shared/items.js";
import { trainerThreshold, syncTrainer } from "../shared/trainer-progress.js";
import { startIdle, settleIdle, IDLE_DURATION } from "../shared/idle.js";
import { createGuestClient, GUEST_KEY } from "../src/guest.js";
const online = createRequire(import.meta.url)("pokemon-showdown");
const player = () => ({
  name: "ItemQA",
  research: 5000,
  tickets: 7,
  trainerBattles: { rival: { done: ["champion"] } },
  balls: 10,
  great: 0,
  candies: 0,
  party: [{ id: "owned", species: "Bulbasaur", level: 50, xp: 0 }],
  teamIds: ["owned"],
  trainer: {
    xp: trainerThreshold(15),
    sources: {},
    monLevels: { owned: 50 },
    areas: [],
  },
  pokedex: {
    seen: ["bulbasaur"],
    caught: Array.from({ length: 40 }, (_, i) => "dex" + i),
  },
});
function engine(BattleClass = Battle, item = "") {
  const b = new BattleClass({ formatid: "gen4customgame", seed: [1, 2, 3, 4] });
  b.setPlayer("p1", {
    name: "ItemQA",
    team: [
      {
        rivalsId: "owned",
        species: "Bulbasaur",
        level: 50,
        ability: "Overgrow",
        item,
        moves: ["Splash"],
      },
    ],
  });
  b.setPlayer("p2", {
    name: "Wild",
    team: [
      {
        species: "Magikarp",
        level: 5,
        ability: "Swift Swim",
        moves: ["Splash"],
      },
    ],
  });
  return b;
}
test("Oak projects and exchanges spend points atomically, respect milestones, caps and UTC quotas", () => {
  const p = player();
  ensureItems(p);
  donateResearch(p, { id: "supplies", amount: 250 });
  donateResearch(p, { id: "supplies", amount: 250 });
  assert.equal(donateResearch(p, { id: "supplies", amount: 250 }), 100);
  assert.equal(p.research, 4400);
  assert.ok(projectReady(p, "supplies"));
  ensureItems(p); // the completion bonus is paid once
  assert.equal(p.oak.bonuses.supplies, true);
  const before = structuredClone(p);
  assert.throws(() => donateResearch(p, { id: "supplies", amount: 250 }));
  assert.throws(() => donateResearch(p, { id: "ultra", amount: -1 }));
  assert.deepEqual(p, before);
  const now = Date.parse("2026-11-04T23:59:59Z");
  p.money = 100000;
  p.badges = ["a", "b", "c", "d"];
  assert.throws(() => buyItem(p, "ultra", 1, now), /Ultra Ball research/);
  for (let i = 0; i < 4; i++) donateResearch(p, { id: "ultra", amount: 250 });
  assert.ok(projectReady(p, "ultra"));
  ensureItems(p);
  assert.equal(p.ultra, 10); // Ultra Ball research pays 10 Ultra Balls when it finishes
  buyItem(p, "ultra", 1, now);
  assert.equal(p.ultra, 11);
  p.items.potion = 998;
  const balance = p.money;
  assert.throws(() => buyItem(p, "potion", 2, now));
  assert.equal(p.money, balance);
  p.trainer.xp = 0;
  assert.equal(projectReady(p, "ultra"), false); // No client-supplied price/unlock path.
});
test("held ownership, replacement and idle reservations conserve items; Rare Candy caps and evolves", () => {
  const p = player();
  ensureItems(p);
  p.items.oranberry = 1;
  p.items.charcoal = 1;
  equipItem(p, "owned", "oranberry");
  assert.equal(p.items.oranberry, 0);
  equipItem(p, "owned", "charcoal");
  assert.equal(p.items.oranberry, 1);
  assert.equal(p.items.charcoal, 0);
  startIdle(p, { region: "forest", balls: 0 }, 0, "reserved", 1);
  const before = structuredClone(p);
  assert.throws(() => equipItem(p, "owned", null));
  assert.deepEqual(p, before);
  assert.throws(() => useRareCandy(p, "owned"));
  p.idleExpedition = null;
  equipItem(p, "owned", null);
  assert.equal(p.items.charcoal, 1);
  p.party[0].level = 15;
  p.party[0].xp = 60;
  p.trainer.monLevels.owned = 15;
  p.items.rarecandy = 1;
  useRareCandy(p, "owned");
  syncTrainer(p);
  assert.equal(p.party[0].level, 16);
  assert.equal(p.party[0].species, "Ivysaur");
  assert.ok(p.pokedex.caught.includes("ivysaur"));
  assert.equal(p.items.rarecandy, 0);
  p.party[0].level = 100;
  p.items.rarecandy = 1;
  assert.throws(() => useRareCandy(p, "owned"));
  assert.equal(p.items.rarecandy, 1);
});
for (const [name, Cls] of [
  ["offline", Battle],
  ["server", online.Battle],
])
  test(`${name}: X Accuracy and X Sp. Def raise their own stats`, () => {
    const p = player(); ensureItems(p); p.items = { xaccuracy: 1, xspdef: 1 };
    const b = engine(Cls), e = { battle: b, kind: "wild" };
    try {
      useBattleItem(p, e, { item: "xaccuracy", id: "owned" });
      assert.equal(b.p1.active[0].boosts.accuracy, 1);
      useBattleItem(p, e, { item: "xspdef", id: "owned" });
      assert.equal(b.p1.active[0].boosts.spd, 1);
      assert.equal(p.items.xaccuracy, 0); assert.equal(p.items.xspdef, 0);
    } finally { b.destroy(); }
  });
for (const [name, Cls] of [
  ["offline", Battle],
  ["server", online.Battle],
])
  test(`${name}: bag healing uses a turn, keeps PP, cures status and supports usable berries in trainer battles`, () => {
    const p = player();
    ensureItems(p);
    p.items = { potion: 2, fullheal: 1, xattack: 1, oranberry: 1, charcoal: 1 };
    const b = engine(Cls),
      e = { battle: b, kind: "wild" };
    try {
      const mon = b.p1.active[0];
      mon.hp -= 50;
      const hp = mon.hp,
        pp = mon.moveSlots[0].pp,
        foePP = b.p2.active[0].moveSlots[0].pp;
      useBattleItem(p, e, { item: "potion", id: "owned" });
      assert.equal(mon.hp, hp + 20);
      assert.equal(b.turn, 2);
      assert.equal(mon.moveSlots[0].pp, pp);
      assert.equal(b.p2.active[0].moveSlots[0].pp, foePP - 1);
      assert.equal(p.items.potion, 1);
      mon.setStatus("par");
      useBattleItem(p, e, { item: "fullheal", id: "owned" });
      assert.equal(mon.status, "");
      assert.equal(b.turn, 3);
      useBattleItem(p, e, { item: "xattack", id: "owned" });
      assert.equal(mon.boosts.atk, 1);
      assert.equal(b.turn, 4);
      useBattleItem(
        p,
        { ...e, kind: "practice" },
        { item: "oranberry", id: "owned" },
      );
      assert.equal(p.items.oranberry, 0);
      assert.ok(b.log.some((line) => line.includes("ate its Oran Berry")));
      const before = JSON.stringify(p);
      assert.throws(() =>
        useBattleItem(p, e, { item: "charcoal", id: "owned" }),
      );
      assert.throws(() =>
        useBattleItem(p, e, { item: "potion", id: "foreign" }),
      );
      assert.equal(JSON.stringify(p), before);
    } finally {
      b.destroy();
    }
  });
for (const [name, Cls] of [
  ["offline", Battle],
  ["server", online.Battle],
])
  test(`${name}: Gen III berries consume once with fixed healing and Leftovers persists`, () => {
    for (const [id, heal] of [
      ["oranberry", 10],
      ["sitrusberry", 30],
    ]) {
      const p = player();
      ensureItems(p);
      p.party[0].heldItem = id;
      const b = engine(Cls, ITEMS[id].name);
      try {
        const m = b.p1.active[0];
        m.hp = Math.floor(m.maxhp / 2) - 10;
        const hp = m.hp;
        b.choose("p1", "move 1");
        b.choose("p2", "move 1");
        assert.equal(m.hp, hp + heal);
        assert.equal(m.item, "");
        consumeHeld(p, b);
        assert.equal(p.party[0].heldItem, null);
        const after = m.hp;
        b.choose("p1", "move 1");
        b.choose("p2", "move 1");
        consumeHeld(p, b);
        assert.equal(m.hp, after);
      } finally {
        b.destroy();
      }
    }
    const b = engine(Cls, "Leftovers");
    try {
      const m = b.p1.active[0];
      m.hp -= 40;
      const hp = m.hp;
      b.choose("p1", "move 1");
      b.choose("p2", "move 1");
      assert.equal(m.hp, hp + Math.floor(m.maxhp / 16));
      assert.equal(m.item, "leftovers");
    } finally {
      b.destroy();
    }
  });
test("item opportunities use independent rates and idle loot settles once without changing battle seeds", () => {
  const p = player();
  ensureItems(p);
  let calls = [];
  assert.equal(
    discoverItem(
      p,
      (n) => {
        calls.push(n);
        return 1;
      },
      true,
    ),
    null,
  );
  assert.deepEqual(calls, [3]);
  calls = [];
  assert.equal(
    discoverItem(
      p,
      (n) => {
        calls.push(n);
        return 0;
      },
      false,
    ),
    "potion",
  );
  assert.deepEqual(calls, [20, 100]);
  p.party[0].level = 100;
  p.party[0].xp = 0;
  startIdle(p, { region: "forest", balls: 0 }, 0, "loot", 1234);
  settleIdle(p, { Battle, dex: Dex.mod("gen4") }, IDLE_DURATION);
  assert.ok(Object.values(p.idleSummary.items).reduce((a, b) => a + b, 0) > 0);
  const before = structuredClone(p);
  assert.equal(
    settleIdle(p, { Battle, dex: Dex.mod("gen4") }, Infinity),
    false,
  );
  assert.deepEqual(p, before);
});
test("Guest equip/candy saves persist, idle reserves held items from simultaneous active wild battles", () => {
  const map = new Map(),
    storage = {
      getItem: (k) => map.get(k) || null,
      setItem: (k, v) => map.set(k, v),
    },
    c = createGuestClient(storage);
  c.start("Bulbasaur");
  let d = JSON.parse(storage.getItem(GUEST_KEY));
  d.player.items.oranberry = 1;
  storage.setItem(GUEST_KEY, JSON.stringify(d));
  const id = d.player.party[0].id;
  c.api("items/equip", { id, item: "oranberry" });
  c.api("idle/start", { region: "forest", balls: 0 });
  const before = storage.getItem(GUEST_KEY);
  assert.throws(() => c.api("items/equip", { id, item: null }));
  assert.equal(storage.getItem(GUEST_KEY), before);
  c.api("expedition", { region: "forest" });
  d = JSON.parse(storage.getItem(GUEST_KEY));
  const b = Battle.fromJSON(d.battle.state);
  try {
    assert.equal(b.p1.active[0].item, "");
    assert.equal(d.player.idleExpedition.team[0].heldItem, "oranberry");
  } finally {
    b.destroy();
  }
});

test("reserved Ultra Balls count toward capacity and infinite Simulated stacks allow held item removal", () => {
  const p = player();
  ensureItems(p);
  p.oak.projects.ultra = 1000;
  p.ultra = 999;
  startIdle(
    p,
    { region: "route-1", balls: 0, great: 0, ultra: 24 },
    0,
    "capacity",
    12345,
  );
  assert.equal(p.ultra, 975);
  p.money = 5000;
  p.badges = ["a", "b", "c", "d"];
  assert.throws(() => buyItem(p, "ultra", 1, 0), /at most 999/);
  assert.equal(
    discoverItem(p, () => 0, true),
    null,
  );
  p.items.escaperope = 1;
  settleIdle(p, { Battle, dex: Dex.mod("gen4") }, 1, "Recalled");
  assert.equal(p.ultra, 999);
  const sim = player();
  ensureItems(sim);
  sim.simulated = true;
  sim.party[0].heldItem = "oranberry";
  sim.items.oranberry = 999;
  equipItem(sim, "owned", null);
  assert.equal(sim.party[0].heldItem, null);
  assert.equal(sim.items.oranberry, 999);
});

test("expedition tickets can be bought in the Mart: 3 a day, never above 10 held", () => {
  const p = player();
  p.money = 10000;
  p.tickets = 7;
  const now = Date.parse("2026-11-09T12:00:00Z");
  buyItem(p, "ticket", 3, now);
  assert.equal(p.tickets, 10);
  assert.equal(p.money, 10000 - 3000);
  assert.throws(() => buyItem(p, "ticket", 1, now), /limit/);
  p.tickets = 0;
  assert.throws(() => buyItem(p, "ticket", 1, now), /limit/);
  buyItem(p, "ticket", 1, now + 86400000);
  assert.equal(p.tickets, 1);
});
