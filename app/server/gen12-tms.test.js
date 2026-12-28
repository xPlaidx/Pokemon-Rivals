import { test } from "node:test";
import assert from "node:assert/strict";
import gen12 from "../shared/data/gen12-machines.json" with { type: "json" };
import { GEN12_TMS, GEN12_SPECIES, TMS, HMS, TM_LEVELS, MART } from "../shared/mart-data.js";
import { buyItem, teachTM, canLearnTM, machineMoves, martLock, martView, TM_MOVES, findTM, sellItem } from "../shared/mart.js";
import { ITEMS, ensureItems } from "../shared/items.js";
import { itemAvailable, REGION_ITEMS } from "../shared/region-content.js";
import { catalog } from "../shared/game-data.js";
import { trainerThreshold } from "../shared/trainer-progress.js";

const GEN1_ONLY = "megapunch razorwind whirlwind megakick horndrill bodyslam takedown doubleedge bubblebeam watergun payday submission counter seismictoss rage megadrain dragonrage fissure teleport mimic bide metronome selfdestruct eggbomb swift skullbash softboiled skyattack psywave triattack".split(" ");
const GEN2_ONLY = "dynamicpunch headbutt curse rollout zapcannon sweetscent snore icywind dragonbreath mudslap icepunch defensecurl thunderpunch detect firepunch furycutter nightmare".split(" ");

const player = (over = {}) => {
  const p = {
    name: "Gen12",
    party: [
      { id: "snorlax", species: "Snorlax", level: 50, xp: 0, moveIds: ["tackle"] },
      { id: "magikarp", species: "Magikarp", level: 50, xp: 0, moveIds: ["splash"] },
      { id: "typhlosion", species: "Typhlosion", level: 50, xp: 0, moveIds: ["tackle"] },
    ],
    teamIds: ["snorlax"], tickets: 0, balls: 0, great: 0, ultra: 0, money: 500000, research: 0, items: {}, badges: [],
    trainer: { xp: trainerThreshold(60) }, pokedex: { caught: [], seen: [] }, ...over,
  };
  ensureItems(p);
  return p;
};

test("the new TMs are exactly the Gen 1 and Gen 2 machine moves nothing else here teaches", () => {
  const moves = GEN12_TMS.map((t) => t.move);
  assert.equal(new Set(moves).size, moves.length, "no move is sold twice");
  assert.deepEqual(GEN12_TMS.filter((t) => t.game === 1).map((t) => t.move).sort(), [...GEN1_ONLY].sort());
  assert.deepEqual(GEN12_TMS.filter((t) => t.game === 2).map((t) => t.move).sort(), GEN2_ONLY.filter((m) => m !== "swift").sort());
  const existing = new Set([...TMS.map((t) => t[1]), ...HMS.map((h) => h[1])]);
  for (const m of moves) assert.ok(!existing.has(m), `${m} already has a machine`);
  for (const t of GEN12_TMS) {
    assert.ok(ITEMS[t.id] && ITEMS[t.id].kind === "tm" && catalog.moves[t.move], t.id);
    assert.equal(TM_MOVES[t.id], t.move);
    assert.equal(ITEMS[t.id].name, t.move === "metronome" ? "Metronome (TM)" : catalog.moves[t.move].name, "named for the move, with no TM number");
    assert.match(ITEMS[t.id].text, /TM\d\d/);
  }
});

test("numbers, prices and species come from the pret Gen 1 and Gen 2 games", () => {
  const byMove = Object.fromEntries(GEN12_TMS.map((t) => [t.move, t]));
  // Red/Blue/Yellow: TM08 Body Slam ₽4000, TM01 Mega Punch ₽3000, TM37 Egg Bomb ₽2000. Gold/Silver/Crystal: TM48 Fire Punch ₽3000.
  assert.deepEqual([byMove.bodyslam.id, byMove.bodyslam.n, byMove.bodyslam.price], ["tmk08", 8, 4000]);
  assert.deepEqual([byMove.megapunch.id, byMove.megapunch.price], ["tmk01", 3000]);
  assert.deepEqual([byMove.eggbomb.id, byMove.eggbomb.price], ["tmk37", 2000]);
  assert.deepEqual([byMove.firepunch.id, byMove.firepunch.n, byMove.firepunch.price], ["tmj48", 48, 3000]);
  assert.equal(byMove.swift.id, "tmk39", "Swift is TM39 in both games and sold once");
  assert.equal(gen12.gen1.length, 50);
  assert.equal(gen12.gen2.length, 50);
  assert.match(gen12.provenance.pokered.revision, /^[0-9a-f]{40}$/);
  assert.match(gen12.provenance.pokecrystal.revision, /^[0-9a-f]{40}$/);
  for (const t of GEN12_TMS) assert.equal(MART[t.id].price, t.price * 3);
});

test("compatibility follows each game's own TM learnsets", () => {
  assert.ok(canLearnTM("Snorlax", "tmk08"), "Snorlax learns Body Slam");
  assert.ok(!canLearnTM("Magikarp", "tmk08"));
  assert.ok(canLearnTM("Blastoise", "tmk12") && !canLearnTM("Charizard", "tmk12"), "Water Gun");
  assert.ok(canLearnTM("Typhlosion", "tmj48") && !canLearnTM("Meganium", "tmj48"), "Fire Punch");
  assert.ok(canLearnTM("Chikorita", "tmj02"), "Headbutt is a Gen 2 machine for Johto's own species");
  assert.ok(!canLearnTM("Chikorita", "tmk08"), "Gen 1 machines only exist for Gen 1's 151 species");
  assert.ok(!canLearnTM("Ditto", "tmj03"));
  assert.ok(canLearnTM("Chansey", "tmk41") && !canLearnTM("Blissey", "tmk41"), "Soft-Boiled is Gen 1 only");
  for (const [id, set] of Object.entries(GEN12_SPECIES)) for (const s of set) assert.ok(catalog.pokemon[s], `${id}: ${s}`);
});

test("they open with the existing TM research and Trainer level, and the first 92 TMs keep their levels", () => {
  assert.equal(TM_LEVELS.tm05, 12);
  assert.equal(TM_LEVELS.tm15, 39);
  assert.equal(TM_LEVELS.tm35, 34);
  const span = { tm1: [12, 21], tm2: [20, 29], tm3: [30, 39] };
  for (const t of GEN12_TMS) {
    assert.equal(MART[t.id].project, t.project);
    const [lo, hi] = span[t.project];
    assert.ok(TM_LEVELS[t.id] >= lo && TM_LEVELS[t.id] <= hi, `${t.id} Lv. ${TM_LEVELS[t.id]}`);
  }
  for (const project of ["tm1", "tm2", "tm3"]) {
    const levels = GEN12_TMS.filter((t) => t.project === project).sort((a, b) => a.price - b.price).map((t) => TM_LEVELS[t.id]);
    assert.deepEqual(levels, [...levels].sort((a, b) => a - b), `${project}: cheapest first`);
  }
});

test("Gen 1 machines are sold in Kanto; Gen 2 machines only once Johto is open", () => {
  const kanto = player({ badges: ["a", "b", "c", "d", "e"], oak: { projects: { supplies: 600, tm1: 1500, tm2: 2400, tm3: 4000 } }, pokedex: { caught: Array(300).fill("x"), seen: [] } });
  assert.equal(itemAvailable(kanto, "tmk08"), true);
  assert.equal(itemAvailable(kanto, "tmj48"), false);
  assert.throws(() => buyItem(kanto, "tmj48", 1), /doesn't sell/);
  const names = martView(kanto).find((s) => s.id === "tms").items.map((i) => i.id);
  assert.ok(names.includes("tmk08") && !names.includes("tmj48"));
  assert.equal(martLock(kanto, "tmk08"), null);
  const before = kanto.money;
  buyItem(kanto, "tmk08", 1);
  assert.equal(kanto.money, before - 12000);
  assert.equal(kanto.items.tmk08, 1);
  const johto = player({ regionsOpen: ["johto"], oak: { projects: { supplies: 600, tm1: 1500, tm2: 2400, tm3: 4000 } }, pokedex: { caught: Array(300).fill("x"), seen: [] }, badges: ["a", "b", "c", "d", "e"] });
  assert.equal(martLock(johto, "tmj48"), null);
  buyItem(johto, "tmj48", 1);
  assert.equal(johto.items.tmj48, 1);
  assert.ok(REGION_ITEMS.johto.includes("tmj48") && !REGION_ITEMS.johto.includes("tmk08"));
});

test("a new TM is gated by research and Trainer level like the others", () => {
  const p = player({ trainer: { xp: trainerThreshold(5) } });
  assert.match(martLock(p, "tmk08"), /Badge|Oak|Trainer/);
  p.badges = ["a", "b", "c", "d", "e"];
  p.oak.projects = { supplies: 600, tm1: 1500, tm2: 2400 };
  p.pokedex.caught = Array(300).fill("x");
  p.trainer = { xp: trainerThreshold(TM_LEVELS.tmk08 - 1) };
  assert.equal(martLock(p, "tmk08"), `Trainer Lv. ${TM_LEVELS.tmk08}`);
  p.trainer = { xp: trainerThreshold(TM_LEVELS.tmk08) };
  assert.equal(martLock(p, "tmk08"), null);
  assert.match(martLock(p, "tmk05"), /Oak: TM research III/, "Mega Kick needs research III");
});

test("teaching: a compatible Pokémon learns it and the TM stays unlocked; others are refused", () => {
  const p = player({ regionsOpen: ["johto"] });
  p.items.tmk08 = 1;
  p.items.tmj48 = 1;
  assert.throws(() => teachTM(p, "magikarp", "tmk08"), /can't learn/);
  assert.equal(p.items.tmk08, 1);
  assert.deepEqual(machineMoves(p, p.party[0], new Set(["tackle"])).map((m) => m.id).sort(), ["bodyslam", "firepunch"], "Snorlax learns Gen 2's Fire Punch too");
  assert.equal(teachTM(p, "snorlax", "tmk08"), "bodyslam");
  assert.ok(p.party[0].moveIds.includes("bodyslam"));
  assert.equal(p.items.tmk08, 1);
  assert.equal(teachTM(p, "typhlosion", "tmj48"), "firepunch");
  assert.equal(teachTM(p, "snorlax", "tmj48"), "firepunch");
  // Johto's machines stay unusable until Johto is open.
  const q = player();
  q.items.tmj48 = 1;
  assert.throws(() => teachTM(q, "typhlosion", "tmj48"), /region/);
});

test("permanent TM unlocks cannot be sold and only drop until found", () => {
  const p = player();
  p.items.tmk08 = 1;
  const before = p.money;
  assert.throws(() => sellItem(p, "tmk08", 1), /can.t be sold/);
  assert.equal(p.money, before);
  assert.equal(p.items.tmk08, 1);
  const q = player({ simulated: true });
  const seen = new Set();
  for (let i = 0; i < 600; i++) {
    const id = findTM(q, (n) => (n === 60 ? 0 : Math.floor(Math.random() * n)), false);
    if (id) {
      assert.ok(!seen.has(id), "the same TM never drops twice");
      seen.add(id);
    }
  }
  assert.ok([...seen].some((id) => id.startsWith("tmk") || id.startsWith("tmj")), "new machines are among the finds");
});
