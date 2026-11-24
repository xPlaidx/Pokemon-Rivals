import test from "node:test";
import assert from "node:assert/strict";
import {
  TIERS, TIER_ORDER, HOUR, BREED_CHANCE_PER_HOUR, BREEDING_RESEARCH_BOOST, breedChance,
  inheritedNature, inheritedIvs, hatchIvs, rollTier, depositDaycare, daycareTick, daycareNextEgg, collectDaycareEgg,
  addEgg, hatchEgg, ensureEggState,
} from "../shared/eggs.js";
import { ITEMS, PROJECTS, PROJECT_BONUS, discoverItem, projectLock } from "../shared/items.js";
import { rollWildHeld } from "../shared/wild-held.js";
import { STAT_KEYS } from "../shared/individuals.js";
import { trainerThreshold } from "../shared/trainer-progress.js";

const t0 = Date.parse("2026-11-02T12:00:00Z");
const ivsOf = (n) => Object.fromEntries(STAT_KEYS.map((k) => [k, n]));
const mon = (id, species, gender, extra = {}) => ({ id, species, gender, level: 20, xp: 0, nature: "Jolly", ivs: ivsOf(10), ...extra });
const player = (extra = {}) => ({
  name: "Egg", trainerId: "breed-1", party: [], teamIds: [], tickets: 5, balls: 5, great: 0, ultra: 0, research: 5000,
  candies: 0, badges: [], pokedex: { seen: [], caught: ["bulbasaur"] },
  trainer: { xp: trainerThreshold(30), sources: {}, areas: [], monLevels: {} }, ...extra,
});
const seq = (...values) => { let i = 0; return () => values[i++ % values.length]; };

test("Everstone: random Nature without one, 50% with one, always when both share it, 50% either when they differ", () => {
  const plain = mon("a", "Pidgeotto", "M", { nature: "Jolly" }), other = mon("b", "Pidgeotto", "F", { nature: "Bold" });
  assert.equal(inheritedNature(plain, other, () => 0), null);
  const stone = (m) => ({ ...m, heldItem: "everstone" });
  // One Everstone: below 0.5 the holder's Nature, otherwise random (null).
  assert.equal(inheritedNature(stone(plain), other, () => 0.49), "Jolly");
  assert.equal(inheritedNature(plain, stone(other), () => 0.49), "Bold");
  assert.equal(inheritedNature(stone(plain), other, () => 0.5), null);
  // Both, same Nature: always that Nature.
  const twin = mon("c", "Pidgeotto", "F", { nature: "Jolly" });
  for (const r of [0, 0.3, 0.7, 0.99]) assert.equal(inheritedNature(stone(plain), stone(twin), () => r), "Jolly");
  // Both, different Natures: 50% either.
  assert.equal(inheritedNature(stone(plain), stone(other), () => 0.2), "Jolly");
  assert.equal(inheritedNature(stone(plain), stone(other), () => 0.8), "Bold");
  // Rates over many rolls.
  let hits = 0;
  for (let i = 0; i < 2000; i++) if (inheritedNature(stone(plain), other, Math.random) === "Jolly") hits++;
  assert.ok(hits > 850 && hits < 1150, `about half: ${hits}`);
});

test("parents pass down three IVs, five with a Destiny Knot, each from a random parent", () => {
  const x = mon("a", "Pidgeotto", "M", { ivs: ivsOf(31) }), y = mon("b", "Pidgeotto", "F", { ivs: ivsOf(2) });
  for (let i = 0; i < 200; i++) {
    const three = inheritedIvs(x, y, Math.random);
    assert.equal(Object.keys(three).length, 3);
    assert.ok(Object.values(three).every((v) => v === 31 || v === 2));
    const five = inheritedIvs({ ...x, heldItem: "destinyknot" }, y, Math.random);
    assert.equal(Object.keys(five).length, 5);
    const viaMother = inheritedIvs(x, { ...y, heldItem: "destinyknot" }, Math.random);
    assert.equal(Object.keys(viaMother).length, 5, "either parent's knot counts");
  }
  let fromX = 0, total = 0;
  for (let i = 0; i < 1000; i++) for (const v of Object.values(inheritedIvs(x, y, Math.random))) { total++; if (v === 31) fromX++; }
  assert.ok(fromX / total > 0.45 && fromX / total < 0.55, "each inherited stat comes from either parent about equally");
});

test("inherited IVs and the rarity guarantees: floors, inherited numbers kept, perfect IVs topped up without lowering anything", () => {
  const rolled = Object.fromEntries(STAT_KEYS.map((k) => [k, 3]));
  // Uncommon: floor 8 on every stat; an inherited 1 is bumped up to 8.
  const unc = hatchIvs(rolled, "uncommon", { atk: 1, def: 30 }, () => 0);
  assert.equal(unc.atk, 8);
  assert.equal(unc.def, 30);
  assert.ok(STAT_KEYS.filter((k) => !["atk", "def"].includes(k)).every((k) => unc[k] >= 8));
  // Rare: at least one perfect IV. An inherited perfect one counts, so nothing else is forced.
  const rare = hatchIvs(rolled, "rare", { atk: 31, def: 20 }, () => 0);
  assert.equal(STAT_KEYS.filter((k) => rare[k] === 31).length, 1);
  assert.equal(rare.def, 20);
  // Rare with no perfect inherited: one is added on a stat that was not inherited.
  const rare2 = hatchIvs(rolled, "rare", { atk: 5, def: 6, hp: 7 }, () => 0);
  assert.equal(STAT_KEYS.filter((k) => rare2[k] === 31).length, 1);
  assert.deepEqual([rare2.atk, rare2.def, rare2.hp], [16, 16, 16], "inherited 5, 6 and 7 are bumped to the Rare floor");
  // Legendary: exactly the two guaranteed perfect IVs (no third-IV chance).
  for (const r of [0, 0.1, 0.99]) assert.equal(STAT_KEYS.filter((k) => hatchIvs(rolled, "legendary", {}, () => r)[k] === 31).length, 2);
  // Inherited IVs are bumped up to the rarity's floor: an 8 on a Rare egg becomes 16, on a Legendary 24, higher ones stay.
  assert.equal(hatchIvs(rolled, "rare", { atk: 8, def: 20 }, () => 0).atk, 16);
  assert.equal(hatchIvs(rolled, "rare", { atk: 8, def: 20 }, () => 0).def, 20);
  assert.equal(hatchIvs(rolled, "legendary", { atk: 8 }, () => 0).atk, 24);
  // Five inherited (Destiny Knot) and two perfect wanted: the one free stat is used, then the lowest inherited one.
  const knot = { hp: 4, atk: 9, def: 15, spa: 20, spd: 25 };
  const cramped = hatchIvs(rolled, "legendary", knot, () => 0.1);
  assert.equal(STAT_KEYS.filter((k) => cramped[k] === 31).length, 2);
  assert.equal(cramped.spe, 31, "the stat that was not inherited goes first");
  assert.equal(cramped.hp, 31, "then the lowest inherited stat");
  assert.deepEqual([cramped.atk, cramped.def, cramped.spa], [24, 24, 24], "the other inherited IVs are lifted to the Legendary floor");
  assert.equal(cramped.spd, 25, "higher inherited stats are untouched");
  // Never lowered.
  for (const t of TIER_ORDER) for (const k of STAT_KEYS) assert.ok(hatchIvs(Object.fromEntries(STAT_KEYS.map((s) => [s, 31])), t, {}, Math.random)[k] === 31);
  // Frequencies: every Rare egg has a perfect IV, every Legendary has at least two.
  const player1 = player();
  const mons = Array.from({ length: 80 }, (_, i) => {
    const egg = addEgg(player1, { species: "Pikachu", tier: i % 2 ? "legendary" : "rare", now: t0 });
    return hatchEgg(player1, egg, t0);
  });
  for (const m of mons) {
    const perfect = STAT_KEYS.filter((k) => m.ivs[k] === 31).length;
    assert.ok(perfect >= (m.eggTier === "legendary" ? 2 : 1), `${m.eggTier} hatched with ${perfect} perfect IVs`);
  }
});

test("a Day Care egg records the inherited Nature and IVs when it is made, and hatches with them", () => {
  const p = player({ simulated: true });
  p.party = [
    mon("a", "Pidgeotto", "M", { nature: "Adamant", heldItem: "everstone", ivs: ivsOf(31) }),
    mon("b", "Pidgeotto", "F", { nature: "Bold", heldItem: "everstone", ivs: ivsOf(31) }),
    mon("c", "Rattata", "M"),
  ];
  p.teamIds = ["c"];
  depositDaycare(p, "a", 0, t0);
  depositDaycare(p, "b", 0, t0);
  daycareTick(p, t0);
  for (let h = 24; h <= 24 * 20; h += 24) daycareTick(p, t0 + h * HOUR);
  const pair = p.daycare.pairs[0];
  assert.ok(pair.eggs.length >= 1);
  for (const egg of pair.eggs) {
    assert.ok(["Adamant", "Bold"].includes(egg.nature), "two Everstones, different Natures: one of theirs");
    assert.equal(Object.keys(egg.ivs).length, 3);
  }
  const collected = collectDaycareEgg(p, 0, t0 + 24 * 21 * HOUR);
  assert.equal(collected.ivs && Object.keys(collected.ivs).length, 3);
  const baby = hatchEgg(p, collected, t0 + 24 * 40 * HOUR);
  assert.ok(["Adamant", "Bold"].includes(baby.nature));
  assert.equal(STAT_KEYS.filter((k) => baby.ivs[k] === 31).length >= 3, true, "the inherited perfect IVs came through");
});

test("Egg Study level 3 takes Common eggs away and spreads their share over the rest in proportion", () => {
  const maxed = { badges: Array.from({ length: 24 }, (_, i) => `b${i}`), eggs: { luck: 3 } };
  const counts = { common: 0, uncommon: 0, rare: 0, legendary: 0 };
  const N = 200000;
  let s = 1;
  const rand = () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
  for (let i = 0; i < N; i++) counts[rollTier(maxed, rand)]++;
  assert.equal(counts.common, 0, "no Common eggs");
  assert.ok(Math.abs(counts.uncommon / N - 0.606) < 0.01, `Uncommon ${counts.uncommon / N}`);
  assert.ok(Math.abs(counts.rare / N - 0.282) < 0.01, `Rare ${counts.rare / N}`);
  assert.ok(Math.abs(counts.legendary / N - 0.113) < 0.01, `Legendary ${counts.legendary / N}`);
  // Levels 0 to 2 still produce Common eggs.
  const some = Array.from({ length: 4000 }, () => rollTier({ badges: [], eggs: { luck: 2 } }, Math.random));
  assert.ok(some.includes("common"));
});

test("Comfier Beds: one research per Day Care pair, each making that pair's eggs 50% likelier", () => {
  const specs = [["beds1", "daycare"], ["beds2", "daycare2"], ["beds3", "daycare3"]];
  for (const [id, requires] of specs) {
    const g = PROJECTS.find((x) => x.id === id);
    assert.ok(g, id);
    assert.equal(g.requires, requires);
    assert.match(g.name, /Comfier Beds/);
  }
  assert.equal(PROJECTS.find((x) => x.id === "breeding"), undefined);
  const p = player({ simulated: true });
  assert.equal(breedChance(p, 0), BREED_CHANCE_PER_HOUR);
  p.oak = { projects: { beds1: PROJECTS.find((x) => x.id === "beds1").cost } };
  assert.equal(breedChance(p, 0), 0.1875);
  assert.equal(breedChance(p, 0), BREED_CHANCE_PER_HOUR * BREEDING_RESEARCH_BOOST);
  assert.equal(breedChance(p, 1), BREED_CHANCE_PER_HOUR, "the second pair's beds are not upgraded yet");
  // The same hourly rolls make more eggs, only in the upgraded bed.
  const run = (done, pairIndex) => {
    let eggs = 0;
    for (let n = 0; n < 600; n++) {
      const projects = done ? { [`beds${pairIndex + 1}`]: 99999 } : {};
      const q = player({ trainerId: `rate-${n}`, simulated: true, oak: { projects } });
      q.party = [mon("a", "Pidgeotto", "M"), mon("b", "Pidgeotto", "F"), mon("c", "Rattata", "M")];
      q.teamIds = ["c"];
      depositDaycare(q, "a", pairIndex, t0);
      depositDaycare(q, "b", pairIndex, t0);
      daycareTick(q, t0);
      daycareTick(q, t0 + HOUR);
      eggs += Number(!!q.daycare.pairs[pairIndex].egg);
    }
    return eggs;
  };
  const base = run(false, 0), boosted = run(true, 0);
  assert.ok(boosted > base * 1.25, `boosted ${boosted} vs ${base}`);
  assert.ok(boosted >= 90 && boosted <= 140, `18.75% of 600: ${boosted}`);
  assert.ok(run(true, 1) > run(false, 1) * 1.25, "the second bed's own research boosts the second pair");
});

test("Everstone and Destiny Knot are found 1% of the time each, and nothing else's range moves", () => {
  assert.equal(ITEMS.everstone.kind, "held");
  assert.equal(ITEMS.destinyknot.kind, "held");
  assert.equal(ITEMS.destinyknot.valuable, true, "the battle engine never sees the Gen 4 item");
  const found = { everstone: 0, destinyknot: 0 };
  for (let value = 0; value < 100; value++) {
    const p = { items: {}, regionsOpen: ["johto", "hoenn"], ultra: 0 };
    const seq2 = [0, value];
    const id = discoverItem(p, () => seq2.shift() ?? 0);
    if (id in found) found[id]++;
  }
  assert.deepEqual(found, { everstone: 1, destinyknot: 1 });
  // Neither is region-locked: they are found before Johto and Hoenn open too.
  for (const [value, id] of [[12, "everstone"], [11, "destinyknot"]]) {
    const kanto = { items: {}, regionsOpen: [], ultra: 0 };
    const seq3 = [0, value];
    assert.equal(discoverItem(kanto, () => seq3.shift() ?? 0), id);
  }
});

test("wild Geodude lines carry Everstones and Eevee lines carry Destiny Knots much more often", () => {
  for (const sp of ["Geodude", "Graveler", "Golem"]) {
    let n = 0;
    for (let r = 0; r < 100; r++) if (rollWildHeld(sp, () => r) === "everstone") n++;
    assert.equal(n, 20, sp);
  }
  for (const sp of ["Eevee", "Vaporeon", "Jolteon", "Flareon", "Espeon", "Umbreon"]) {
    let n = 0;
    for (let r = 0; r < 100; r++) if (rollWildHeld(sp, () => r) === "destinyknot") n++;
    assert.equal(n, 20, sp);
  }
});
