import { speciesData } from "../shared/game-data.js";
import test from "node:test";
import assert from "node:assert/strict";
import {
  TIERS,
  BREED_CHANCE_PER_HOUR,
  DAYCARE_EGG_CAPACITY,
  daycareEggs,
  collectDaycareEggs,
  TIER_ORDER,
  HOUR,
  DAY_MS,
  BASE_SPECIES,
  SPECIES_BY_TIER,
  baseSpeciesOf,
  tierOfSpecies,
  addEgg,
  incubateEgg,
  removeEgg,
  eggWin,
  eggStatus,
  ensureEggs,
  incubatorSlots,
  winCredit,
  swapEgg,
  breedSpecies,
  daycareNextEgg,
  eggSpeed,
  incubatorGrade,
  eggLuck,
  depositDaycare,
  daycareSlotBlock,
  withdrawDaycare,
  collectDaycareEgg,
  daycareTick,
  ensureDaycare,
  idleEggRoll,
  dismissHatch,
  ensureEggState,
  hatchEgg,
  eggMovesOf,
  rollTier,
} from "../shared/eggs.js";
import { grantRewards } from "../shared/rewards.js";
import { isJohtoNative, speciesAvailable } from "../shared/johto-species.js";
import { isHoennNative } from "../shared/species-availability.js";
import { PROJECTS, PROJECT_BONUS } from "../shared/items.js";
import { MART } from "../shared/mart.js";
import { recordResearch } from "../shared/research-quests.js";
import { BADGE_BONUS, CHAMPION_BONUS } from "../shared/trainers.js";
import { trainerThreshold } from "../shared/trainer-progress.js";

const t0 = Date.parse("2026-11-02T12:00:00Z");
const mon = (id, species, gender, extra = {}) => ({
  id,
  species,
  gender,
  level: 20,
  xp: 0,
  nature: "Jolly",
  ...extra,
});
const player = (extra = {}) => ({
  name: "Egg",
  trainerId: "egg-1",
  party: [mon("a", "Bulbasaur", "M")],
  teamIds: ["a"],
  tickets: 5,
  balls: 5,
  great: 0,
  ultra: 0,
  research: 5000,
  candies: 0,
  badges: [],
  pokedex: { seen: [], caught: ["bulbasaur"] },
  trainer: { xp: trainerThreshold(30), sources: {}, areas: [], monLevels: {} },
  ...extra,
});

test("four rarities hatch in about 1, 3, 5 and 7 to 10 days, and get better each step", () => {
  assert.deepEqual(TIER_ORDER, ["common", "uncommon", "rare", "legendary"]);
  assert.deepEqual(
    TIER_ORDER.map((t) => TIERS[t].days),
    [
      [1, 1],
      [3, 3],
      [5, 5],
      [7, 10],
    ],
  );
  const stat = (k) => TIER_ORDER.map((t) => TIERS[t][k]);
  assert.deepEqual(stat("shiny"), [1.25, 1.5, 2.5, 4]);
  assert.deepEqual(stat("eggMoves"), [0, 0.5, 1.33, 2.25]);
  for (const k of ["ivLucky", "shiny", "eggMoves", "winsToHatch"])
    assert.deepEqual(
      stat(k),
      [...stat(k)].sort((a, b) => a - b),
      k,
    ); // never worse as rarity climbs
  assert.ok(TIERS.legendary.perfect >= 1);
  const p = player();
  const needs = TIER_ORDER.map(
    (t) => addEgg(p, { species: "Pidgey", tier: t, now: t0 }).needMs / DAY_MS,
  );
  assert.equal(needs[0], 1);
  assert.equal(needs[1], 3);
  assert.equal(needs[2], 5);
  assert.ok(needs[3] >= 7 && needs[3] <= 10, `${needs[3]}`);
  const spread = new Set(
    Array.from(
      { length: 30 },
      () =>
        addEgg(player(), { species: "Pidgey", tier: "legendary", now: t0 })
          .needMs,
    ),
  );
  assert.ok(spread.size > 5, "legendary eggs vary between 7 and 10 days");
});

test("species: 72 first stages (the Gen II babies replace Pikachu, Clefairy and the like), no legendaries or Ditto, and reward eggs draw from matching pools", () => {
  assert.equal(
    BASE_SPECIES.filter((n) => !isJohtoNative(n) && !isHoennNative(n) && speciesData(n).number <= 386).length,
    72,
  );
  for (const baby of [
    "Pichu",
    "Cleffa",
    "Igglybuff",
    "Tyrogue",
    "Smoochum",
    "Elekid",
    "Magby",
  ])
    assert.ok(BASE_SPECIES.includes(baby), baby);
  assert.equal(baseSpeciesOf("Raichu"), "Pichu");
  assert.ok(
    !BASE_SPECIES.some((n) =>
      ["Mewtwo", "Mew", "Articuno", "Ditto", "Venusaur"].includes(n),
    ),
  );
  for (const t of TIER_ORDER) assert.ok(SPECIES_BY_TIER[t].length >= 20, t);
  assert.equal(baseSpeciesOf("Venusaur"), "Bulbasaur");
  assert.equal(tierOfSpecies("Dragonite"), "rare");
});

test("there is no limit on how many eggs you hold, and they never need to be in the team", () => {
  const p = player();
  for (let i = 0; i < 40; i++)
    assert.ok(addEgg(p, { tier: "common", now: t0 }));
  assert.equal(p.eggs.list.length, 40);
  assert.equal(grantRewards(p, { egg: "rare" }).egg, "rare");
  assert.equal(p.eggs.list.length, 41);
  assert.equal(p.eggs.list.at(-1).tier, "rare");
  // Hatching does not look at the team at all.
  const egg = p.eggs.list[0];
  incubateEgg(p, egg.id, t0);
  p.teamIds = [];
  ensureEggs(p, t0 + 2 * DAY_MS);
  assert.ok(!p.eggs.list.some((e) => e.id === egg.id));
  assert.ok(p.party.some((c) => c.hatched));
});

test("incubators: one to start, more from Oak's projects, and the time is kept when an egg is taken out", () => {
  const p = player();
  assert.equal(incubatorSlots(p), 1);
  const a = addEgg(p, { tier: "common", now: t0 }),
    b = addEgg(p, { tier: "common", now: t0 });
  incubateEgg(p, a.id, t0);
  assert.throws(() => incubateEgg(p, b.id, t0), /incubator/);
  assert.throws(() => incubateEgg(p, a.id, t0), /already/);
  removeEgg(p, a.id, t0 + 2 * HOUR);
  assert.equal(eggStatus(a, t0 + 9 * HOUR).timeMs, 2 * HOUR); // paused while out
  incubateEgg(p, b.id, t0 + 9 * HOUR);
  p.oak = { projects: { supplies: 600, incubator1: 1500 }, trades: {} };
  p.pokedex.caught = Array.from({ length: 40 }, (_, i) => `m${i}`);
  p.badges = ["x", "y", "z"];
  assert.equal(incubatorSlots(p), 2);
  incubateEgg(p, a.id, t0 + 9 * HOUR);
  assert.equal(incubatorSlots({ simulated: true }), 3);
});

test("time and wins add together: wait, grind, or mix", () => {
  const base = () => {
    const p = player();
    const egg = addEgg(p, { species: "Pidgey", tier: "common", now: t0 });
    incubateEgg(p, egg.id, t0);
    return { p, egg };
  };
  // Waiting alone: about a day.
  let { p, egg } = base();
  assert.equal(ensureEggs(p, t0 + 23 * HOUR).list.length, 1);
  assert.equal(ensureEggs(p, t0 + 24 * HOUR).list.length, 0);
  // Grinding wins alone: 100 wins hatch a common egg at once.
  ({ p, egg } = base());
  for (let i = 0; i < 99; i++) eggWin(p);
  assert.equal(ensureEggs(p, t0).list.length, 1);
  assert.ok(eggStatus(egg, t0).progress > 0.98);
  recordResearch(
    p,
    {
      kind: "defeat",
      species: "Rattata",
      level: 3,
      area: "route-1",
      active: true,
      expeditionId: "x",
    },
    t0,
  );
  assert.equal(ensureEggs(p, t0).list.length, 0, "the 100th win hatches it");
  // Mixed: half the wins plus half the time.
  ({ p, egg } = base());
  for (let i = 0; i < 50; i++) eggWin(p);
  assert.equal(ensureEggs(p, t0 + 11 * HOUR).list.length, 1);
  assert.equal(ensureEggs(p, t0 + 12 * HOUR).list.length, 0);
  // Wins are credited only while it is in an incubator, and idle wins count too.
  ({ p, egg } = base());
  removeEgg(p, egg.id, t0);
  eggWin(p);
  assert.equal(egg.winsDone, 0);
  incubateEgg(p, egg.id, t0);
  recordResearch(
    p,
    {
      kind: "defeat",
      species: "Rattata",
      level: 3,
      area: "route-1",
      active: false,
      expeditionId: "y",
    },
    t0,
  );
  assert.equal(egg.winsDone, 1);
  assert.equal(winCredit(egg), DAY_MS / 100);
});

test("an egg that is not in an incubator never hatches, however long it waits", () => {
  const p = player();
  addEgg(p, { tier: "common", now: t0 });
  assert.equal(ensureEggs(p, t0 + 30 * DAY_MS).list.length, 1);
  assert.equal(p.party.length, 1);
});

test("a hatchling is better the rarer the egg: lucky rolls, perfect stats, egg moves and a bigger shiny chance", () => {
  const born = (tier, species = "Dratini") => {
    const p = player();
    const egg = addEgg(p, { species, tier, now: t0 });
    return { p, mon: hatchEgg(p, egg, t0), event: p.eggs.hatched.at(-1) };
  };
  for (let n = 0; n < 20; n++) {
    const u = born("uncommon").mon,
      r = born("rare").mon,
      l = born("legendary").mon;
    assert.ok(Object.values(u.ivs).length === 6);
    assert.ok(Object.values(r.ivs).filter((v) => v === 31).length >= 1, "rare eggs have a perfect stat");
    assert.ok(
      Object.values(l.ivs).filter((v) => v === 31).length >= 2,
      "legendary eggs have 2 perfect stats",
    );
  }
  const pool = eggMovesOf("Dratini");
  assert.ok(pool.length >= 3);
  // Egg moves: Common none, Uncommon 50-50 for one, Rare one (33% a second), Legendary two (25% a third).
  const spread = (tier, n = 600) => { const c = {}; for (let i = 0; i < n; i++) { const k = born(tier).event.eggMoves.length; c[k] = (c[k] || 0) + 1; } return c; };
  assert.deepEqual(spread("common", 100), { 0: 100 });
  const unc = spread("uncommon"), rare = spread("rare"), leg = spread("legendary");
  assert.ok(unc[1] > 240 && unc[1] < 360 && unc[0] + unc[1] === 600, JSON.stringify(unc));
  assert.ok(!rare[0] && rare[2] > 140 && rare[2] < 260 && rare[1] + rare[2] === 600, JSON.stringify(rare));
  assert.ok(!leg[0] && !leg[1] && leg[3] > 90 && leg[3] < 210 && leg[2] + leg[3] === 600, JSON.stringify(leg));
  // Egg moves a parent has equipped are passed first.
  const first = pool[0];
  for (let i = 0; i < 50; i++) {
    const pp = player();
    const e = addEgg(pp, { species: "Dratini", tier: "rare", now: t0, parentMoves: [first] });
    assert.ok(hatchEgg(pp, e, t0).eggMoveIds.includes(first), "the parent's egg move comes first");
  }
  const l = born("legendary");
  assert.equal(l.mon.moveIds.length, 4);
  assert.ok(l.event.eggMoves.every((n) => l.mon.moveIds.length && n));
  assert.ok(l.mon.learnedMoveIds.length >= 4);
  // Species with no egg moves just get none.
  assert.equal(
    born("legendary", "Farfetch’d").event.eggMoves.length <= 3,
    true,
  );
  // Shiny odds: count hatches over many tries with a boosted base chance.
  const odds = (tier) => {
    let n = 0;
    for (let i = 0; i < 20000; i++) {
      const p = player({ items: { shinycharm: 1 } });
      const e = addEgg(p, { species: "Pidgey", tier, now: t0 });
      if (hatchEgg(p, e, t0).shiny) n++;
    }
    return n;
  };
  const c = odds("common"),
    lg = odds("legendary");
  assert.ok(lg > c, `legendary ${lg} should beat common ${c}`);
});

test("a hatched egg is Lv. 5, registered in the Pokédex, and joins the collection when the team is full", () => {
  const p = player();
  p.party = ["a", "b", "c", "d", "e", "f"].map((id) => mon(id, "Rattata", "F"));
  p.teamIds = ["a", "b", "c", "d", "e", "f"];
  const egg = addEgg(p, { species: "Pidgey", tier: "common", now: t0 });
  incubateEgg(p, egg.id, t0);
  ensureEggs(p, t0 + DAY_MS);
  const hatched = p.party.at(-1);
  assert.equal(hatched.species, "Pidgey");
  assert.equal(hatched.level, 5);
  assert.ok(hatched.ivs && hatched.nature);
  assert.equal(p.teamIds.length, 6);
  assert.ok(!p.teamIds.includes(hatched.id));
  assert.ok(p.pokedex.caught.includes("pidgey"));
  assert.equal(p.eggs.hatched.length, 1);
  dismissHatch(p, p.eggs.hatched[0].eventId);
  assert.equal(p.eggs.hatched.length, 0);
});

test("who can breed: a male and a female of one species, or a Ditto with anything else", () => {
  const m = mon("a", "Pidgeotto", "M"),
    f = mon("b", "Pidgeotto", "F"),
    r = mon("c", "Rattata", "M"),
    d = mon("d", "Ditto", "N");
  assert.equal(breedSpecies(m, f), "Pidgeotto");
  assert.equal(breedSpecies(m, r), null);
  assert.equal(breedSpecies(m, mon("e", "Pidgeotto", "M")), null);
  assert.equal(breedSpecies(r, d), "Rattata");
  assert.equal(breedSpecies(d, mon("x", "Ditto", "N")), null);
  assert.equal(breedSpecies(mon("m", "Mewtwo", "N"), d), null); // legendaries do not breed
});

test("the Day Care needs Oak's research, takes Pokémon out of the team, and gives them back", () => {
  const p = player();
  p.party = [
    mon("a", "Pidgeotto", "M"),
    mon("b", "Pidgeotto", "F"),
    mon("c", "Rattata", "M"),
  ];
  p.teamIds = ["a", "b", "c"];
  assert.throws(() => depositDaycare(p, "a", 0, t0), /research/);
  p.simulated = true;
  depositDaycare(p, "a", 0, t0);
  assert.deepEqual(p.teamIds, ["b", "c"]);
  assert.throws(() => depositDaycare(p, "a", 0, t0), /already/);
  depositDaycare(p, "b", 0, t0);
  assert.throws(() => depositDaycare(p, "c", 0, t0), /Keep at least one/);
  p.party.push(mon("e", "Rattata", "F"));
  assert.throws(() => depositDaycare(p, "e", 0, t0), /full/);
  withdrawDaycare(p, "b", t0 + HOUR);
  assert.deepEqual(p.teamIds, ["c", "b"]);
  assert.equal(p.daycare.pairs[0].b, null);
});

test("Day Care Pokémon train while they are there", () => {
  const p = player({ simulated: true });
  p.party = [
    mon("a", "Pidgeotto", "M", { level: 10 }),
    mon("c", "Rattata", "M"),
  ];
  p.teamIds = ["c"];
  depositDaycare(p, "a", 0, t0);
  ensureEggs(p, t0 + 6 * HOUR);
  const a = p.party.find((c) => c.id === "a");
  assert.ok(a.level > 10 || a.xp > 0, "it gained experience");
  assert.equal(
    p.party.find((c) => c.id === "c").xp,
    0,
    "the one in the team did not",
  );
});

test("Day Care stacks three eggs and collects each exactly once", () => {
  const p = player({ trainerId: "stacking", simulated: true });
  p.party = [mon("a", "Pidgeotto", "M"), mon("b", "Pidgeotto", "F", { nature: "Bold" }), mon("c", "Rattata", "M")];
  p.teamIds = ["c"];
  depositDaycare(p, "a", 0, t0); depositDaycare(p, "b", 0, t0);
  daycareTick(p, t0);
  assert.equal(daycareEggs(p.daycare.pairs[0]).length, 0);
  for (let h = 24; h <= 240; h += 24) daycareTick(p, t0 + h * HOUR);
  const pair = p.daycare.pairs[0];
  assert.equal(pair.eggs.length, DAYCARE_EGG_CAPACITY);
  const waiting = structuredClone(pair.eggs);
  assert.equal(p.eggs?.list.length || 0, 0);
  daycareTick(p, t0 + 264 * HOUR);
  assert.deepEqual(pair.eggs, waiting, "full queues do not replace eggs");
  assert.equal(daycareNextEgg(p, 0, t0 + 264 * HOUR), null);
  for (const egg of waiting) {
    assert.equal(egg.species, "Pidgey");
    assert.equal(egg.nature, null, "no Everstone: the egg gets a random Nature when it hatches");
    assert.ok(TIER_ORDER.includes(egg.tier));
  }
  const got = collectDaycareEgg(p, 0, t0 + 264 * HOUR);
  assert.equal(got.source, "breeding");
  assert.equal(pair.eggs.length, 2, "older clients can still collect one");
  assert.deepEqual(pair.egg, waiting[1]);
  const rest = collectDaycareEggs(p, 0, t0 + 264 * HOUR);
  assert.equal(rest.length, 2);
  assert.equal(pair.egg, null);
  assert.equal(pair.eggs.length, 0);
  assert.equal(p.eggs.list.length, 3);
  assert.throws(() => collectDaycareEggs(p, 0, t0 + 264 * HOUR), /no egg/);
  daycareTick(p, t0 + 264 * HOUR);
  assert.equal(pair.eggs.length, 0, "collection does not backfill hours spent full");
  assert.ok(daycareNextEgg(p, 0, t0 + 264 * HOUR), "production resumes after collection");
});

test("idle expeditions find an egg 4% to 10% of the time, of something from that place", () => {
  const trials = 4000;
  let full = 0,
    short = 0;
  for (let n = 0; n < trials; n++) {
    const a = idleEggRoll(
      player({ simulated: true }),
      "forest",
      32,
      `full${n}`,
      t0,
    );
    if (a) {
      full++;
      assert.equal(a.source, "idle");
      assert.ok(BASE_SPECIES.includes(a.species));
      assert.ok(TIER_ORDER.includes(a.tier));
    }
    if (idleEggRoll(player({ simulated: true }), "forest", 1, `short${n}`, t0))
      short++;
    assert.equal(
      idleEggRoll(player({ simulated: true }), "forest", 0, `none${n}`, t0),
      null,
    );
  }
  assert.ok(
    full / trials > 0.085 && full / trials < 0.115,
    `a full run: ${full / trials}`,
  );
  assert.ok(
    short / trials > 0.035 && short / trials < 0.05,
    `a short run: ${short / trials}`,
  );
  const x = idleEggRoll(player({ simulated: true }), "forest", 24, "fixed", t0),
    y = idleEggRoll(player({ simulated: true }), "forest", 24, "fixed", t0);
  assert.equal(x?.species, y?.species);
});

test("surprise eggs are mostly common and rarer ones are, well, rarer; badges nudge it up", () => {
  const tally = (badges) => {
    const t = { common: 0, uncommon: 0, rare: 0, legendary: 0 };
    let seed = 7;
    const rand = () =>
      (seed = (seed * 1664525 + 1013904223) % 4294967296) / 4294967296;
    for (let i = 0; i < 20000; i++)
      t[rollTier({ badges: Array(badges).fill("b") }, rand)]++;
    return t;
  };
  const none = tally(0),
    all = tally(8);
  assert.ok(
    none.common > none.uncommon &&
      none.uncommon > none.rare &&
      none.rare > none.legendary,
  );
  assert.ok(all.legendary > none.legendary && all.common < none.common);
});

test("eggs are not sold in the Poké Mart", () => {
  assert.ok(!Object.keys(MART).some((id) => id.startsWith("egg")));
});

test("Gym badges, the Champion and the incubator projects pay eggs", () => {
  assert.equal(BADGE_BONUS[1].egg, "common");
  assert.equal(BADGE_BONUS[8].egg, "rare");
  assert.equal(CHAMPION_BONUS.egg, "legendary");
  for (const id of ["incubator1", "incubator2"]) {
    assert.ok(PROJECTS.some((g) => g.id === id));
    assert.ok(PROJECT_BONUS[id].egg);
  }
  const p = player();
  grantRewards(p, BADGE_BONUS[3]);
  assert.equal(p.eggs.list.at(-1).tier, "uncommon");
});

test("eggs work through the guest game: incubate, take out, and a hatch pops up once", async () => {
  const { createGuestClient } = await import("../src/guest.js");
  let raw;
  const store = { getItem: () => raw || null, setItem: (k, v) => (raw = v) };
  const c = createGuestClient(store);
  c.start("Bulbasaur");
  const edit = (fn) => {
    const d = JSON.parse(raw);
    fn(d);
    raw = JSON.stringify(d);
  };
  edit((d) => {
    ensureEggState(d.player);
    addEgg(d.player, {
      species: "Rattata",
      tier: "common",
      now: Date.now() - 2 * DAY_MS,
    });
  });
  const id = JSON.parse(raw).player.eggs.list[0].id;
  assert.equal(c.api("me", undefined).eggs.list.length, 1);
  c.api("eggs/incubate", { id });
  assert.equal(JSON.parse(raw).player.eggs.list[0].since != null, true);
  c.api("eggs/remove", { id });
  assert.equal(JSON.parse(raw).player.eggs.list[0].since, null);
  assert.throws(() => c.api("eggs/remove", { id }), /not in an incubator/);
  c.api("eggs/incubate", { id });
  edit((d) => {
    d.player.eggs.list[0].since = Date.now() - 2 * DAY_MS;
  });
  const hatched = c.api("me", undefined);
  assert.equal(hatched.eggs.list.length, 0);
  assert.equal(hatched.eggs.hatched.length, 1);
  assert.equal(
    hatched.party.some((m) => m.hatched),
    true,
  );
  const after = c.api("eggs/seen", {
    eventId: hatched.eggs.hatched[0].eventId,
  });
  assert.equal(after.eggs.hatched.length, 0);
});

test("eggs can be sold to Professor Oak for research by rarity, but never bought", async () => {
  const { SELL_VALUE, sellEgg } = await import("../shared/eggs.js");
  assert.deepEqual(
    TIER_ORDER.map((t) => SELL_VALUE[t]),
    [100, 300, 800, 2500],
  );
  assert.ok(
    TIER_ORDER.every(
      (t, i) => i === 0 || SELL_VALUE[t] > SELL_VALUE[TIER_ORDER[i - 1]],
    ),
    "rarer sells for more",
  );
  const p = player();
  const eggs = TIER_ORDER.map((t) =>
    addEgg(p, { species: "Pidgey", tier: t, now: t0 }),
  );
  incubateEgg(p, eggs[3].id, t0); // an egg in an incubator can be sold too
  let research = p.research;
  for (const [i, egg] of eggs.entries()) {
    assert.equal(sellEgg(p, egg.id), SELL_VALUE[TIER_ORDER[i]]);
    research += SELL_VALUE[TIER_ORDER[i]];
    assert.equal(p.research, research);
  }
  assert.equal(p.eggs.list.length, 0);
  assert.throws(() => sellEgg(p, eggs[0].id), /not found/);
  assert.ok(!Object.keys(MART).some((id) => id.startsWith("egg"))); // nothing to buy
  // Through the guest game.
  const { createGuestClient } = await import("../src/guest.js");
  let raw;
  const store = { getItem: () => raw || null, setItem: (k, v) => (raw = v) };
  const c = createGuestClient(store);
  c.start("Bulbasaur");
  const d = JSON.parse(raw);
  const egg = addEgg(d.player, { species: "Rattata", tier: "rare", now: t0 });
  raw = JSON.stringify(d);
  const before = d.player.research || 0;
  const after = c.api("eggs/sell", { id: egg.id });
  assert.equal(after.research, before + 800);
  assert.equal(after.eggs.list.length, 0);
});

test("simulated accounts get two eggs of every rarity once", async () => {
  const { ensureEggs } = await import("../shared/eggs.js");
  const p = { simulated: true, party: [], teamIds: [] };
  ensureEggs(p);
  ensureEggs(p);
  const n = {};
  for (const e of p.eggs.list) n[e.tier] = (n[e.tier] || 0) + 1;
  assert.deepEqual(n, { common: 2, uncommon: 2, rare: 2, legendary: 2 });
});

test("reorderEggs puts waiting eggs in order and swapEgg trades slots", async () => {
  const { reorderEggs, swapEgg, incubateEgg, ensureEggState } =
    await import("../shared/eggs.js");
  const p = {
    name: "t",
    eggs: { list: [], counter: 0, breed: { key: null }, hatched: [] },
    projects: {},
  };
  const mk = (id, tier = "common") => ({
    id,
    tier,
    since: null,
    needMs: 1e9,
    doneMs: 0,
    winsDone: 0,
  });
  p.eggs.list = [mk("a"), mk("b"), mk("c"), mk("d")];
  reorderEggs(p, ["c", "a", "b", "d"]);
  assert.deepEqual(
    ensureEggState(p).list.map((e) => e.id),
    ["c", "a", "b", "d"],
  );
  incubateEgg(p, "c");
  reorderEggs(p, ["d", "b", "a"]);
  assert.deepEqual(
    p.eggs.list.map((e) => e.id),
    ["c", "d", "b", "a"],
  );
  swapEgg(p, "d", "c");
  assert.equal(p.eggs.list.find((e) => e.id === "d").since != null, true);
  assert.equal(p.eggs.list.find((e) => e.id === "c").since, null);
  assert.equal(p.eggs.list[0].id, "d");
});

test("the next Day Care egg time is known ahead and matches what the tick makes", () => {
  const p = player({ simulated: true, trainerId: "next1" });
  p.party = [
    mon("a", "Pidgeotto", "M"),
    mon("b", "Pidgeotto", "F"),
    mon("c", "Rattata", "M"),
  ];
  p.teamIds = ["c"];
  depositDaycare(p, "a", 0, t0);
  depositDaycare(p, "b", 0, t0);
  daycareTick(p, t0);
  daycareTick(p, t0 + HOUR);
  const next = daycareNextEgg(p, 0, t0 + HOUR, 24 * 14);
  assert.ok(next, "an egg is due within two weeks");
  assert.equal(next.species, "Pidgey");
  daycareTick(p, next.at - HOUR);
  assert.equal(p.daycare.pairs[0].egg, null);
  daycareTick(p, next.at + 1000);
  assert.ok(p.daycare.pairs[0].egg, "the egg appears at the predicted hour");
  assert.ok(daycareNextEgg(p, 0, next.at + 1000), "another egg can arrive while one waits");
});

test("Oak's egg quests: luck raises rarity a little, incubator grades hatch faster", async () => {
  const { grantRewards: grant } = await import("../shared/rewards.js");
  const { CHAINS } = await import("../shared/research-quests.js");
  const p = player();
  assert.equal(eggSpeed(p), 1);
  assert.equal(incubatorGrade(p), 0);
  grant(p, { incubator: 1 });
  assert.equal(eggSpeed(p), 1.25);
  grant(p, { incubator: 2 });
  assert.equal(eggSpeed(p), 2);
  grant(p, { incubator: 1 });
  assert.equal(incubatorGrade(p), 2, "never goes back down");
  // An egg in a Gold incubator finishes in half the time by the clock.
  const egg = addEgg(p, { tier: "common", now: t0, rand: () => 0.5 });
  incubateEgg(p, egg.id, t0);
  const slow = eggStatus(egg, t0 + egg.needMs / 2 + 1000, 1).progress,
    fast = eggStatus(egg, t0 + egg.needMs / 2 + 1000, 2);
  assert.ok(slow < 1 && fast.ready);
  assert.ok(
    Math.abs(eggStatus(egg, t0, 2).timeReadyAt - (t0 + egg.needMs / 2)) < 1000,
  );
  // Luck shifts the odds slightly and never past level 3.
  const count = (luck) => {
    const q = player({ trainerId: `luck${luck}` });
    q.eggs = { list: [], counter: 0, breed: {}, hatched: [], luck };
    let hits = 0;
    for (let n = 0; n < 20000; n++)
      if (rollTier(q, Math.random) !== "common") hits++;
    return hits / 20000;
  };
  assert.ok(
    count(3) > count(0) + 0.03,
    "level 3 adds roughly 4.5 + 3 + 1.2 points",
  );
  assert.equal(eggLuck({ eggs: { luck: 9 } }), 3);
  // Both quests are long: they need many hatches.
  const study = CHAINS.find((c) => c.id === "eggstudy"),
    trials = CHAINS.find((c) => c.id === "incubatortrials");
  assert.deepEqual(
    study.steps.map((s) => s.rewards.eggLuck),
    [1, 2, 3],
  );
  assert.deepEqual(
    trials.steps.map((s) => s.rewards.incubator),
    [1, 2],
  );
  assert.ok(
    study.steps.at(-1).target >= 100 && trials.steps.at(-1).target >= 25,
  );
});

test("hatching counts toward Oak's egg quests, rare and legendary separately", () => {
  const p = player();
  const mk = (tier) => {
    const e = addEgg(p, { species: "Pidgey", tier, now: t0, rand: () => 0.5 });
    e.since = t0;
    e.needMs = 1;
    return e;
  };
  mk("common");
  mk("rare");
  mk("legendary");
  ensureEggs(p, t0 + HOUR);
  assert.equal(p.eggs.hatchedTotal, 3);
  assert.equal(p.eggs.hatchedRare, 2);
});

test("test tools: skip time hatches and trains, and only work on simulated accounts", async () => {
  const { runTestTool } = await import("../shared/test-tools.js");
  const { depositDaycare } = await import("../shared/eggs.js");
  const p = player({ simulated: true, trainerId: "tt1" });
  p.party = [
    mon("a", "Pidgeotto", "M", { level: 10 }),
    mon("b", "Pidgeotto", "F"),
    mon("c", "Rattata", "M"),
  ];
  p.teamIds = ["c"];
  depositDaycare(p, "a", 0, t0);
  depositDaycare(p, "b", 0, t0);
  const egg = addEgg(p, { tier: "common", now: Date.now(), rand: () => 0.5 });
  incubateEgg(p, egg.id, Date.now());
  assert.match(runTestTool(p, "skip-time", { hours: 72 }), /3 days/);
  assert.ok(
    p.party.find((c) => c.id === "a").level > 10,
    "the Day Care trained while time passed",
  );
  assert.ok(p.eggs.hatched.length >= 1, "the incubating egg hatched");
  assert.match(runTestTool(p, "daycare-egg"), /ready to collect/);
  assert.ok(p.daycare.pairs[0].egg);
  runTestTool(p, "add-hatches", { n: 10, rare: true });
  assert.equal(p.eggs.hatchedRare >= 10, true);
  const e2 = addEgg(p, { tier: "rare", now: Date.now(), rand: () => 0.5 });
  incubateEgg(p, e2.id, Date.now());
  runTestTool(p, "hatch-shiny");
  assert.ok(
    p.party.some((c) => c.shiny),
    "a shiny hatched",
  );
  assert.throws(
    () => runTestTool({ ...p, simulated: false }, "add-eggs"),
    /Simulated/,
  );
});

test("an egg placed in the second incubator stays there, and swapping keeps the slot", () => {
  const p = player({ simulated: true });
  const mk = (id) => ({
    id,
    tier: "common",
    since: null,
    needMs: 1e12,
    doneMs: 0,
    winsDone: 0,
  });
  p.eggs = {
    list: [mk("a"), mk("b"), mk("c")],
    counter: 3,
    breed: {},
    hatched: [],
  };
  incubateEgg(p, "a", t0, 1);
  assert.equal(
    p.eggs.list.find((e) => e.id === "a").slot,
    1,
    "slot 2 holds it; slot 1 stays empty",
  );
  incubateEgg(p, "b", t0);
  assert.equal(
    p.eggs.list.find((e) => e.id === "b").slot,
    0,
    "with no slot given, the first free one is used",
  );
  assert.throws(() => incubateEgg(p, "c", t0, 1), /in use/);
  removeEgg(p, "a", t0 + HOUR);
  assert.equal(p.eggs.list.find((e) => e.id === "a").slot, undefined);
  incubateEgg(p, "a", t0 + HOUR, 2);
  swapEgg(p, "c", "a", t0 + 2 * HOUR);
  assert.equal(
    p.eggs.list.find((e) => e.id === "c").slot,
    2,
    "the swapped egg takes the slot of the one it replaced",
  );
  // An older save (incubating eggs with no slot) gets slots in list order.
  const old = player({ simulated: true });
  old.eggs = {
    list: [
      { ...mk("x"), since: t0 },
      { ...mk("y"), since: t0 },
    ],
    counter: 2,
    breed: {},
    hatched: [],
    testSeeded: true,
  };
  ensureEggs(old, t0 + 1000);
  assert.deepEqual(
    old.eggs.list.map((e) => e.slot),
    [0, 1],
  );
});

test("Johto's own species are never given as eggs until Johto is open", () => {
  const closed = player(),
    open = { ...player(), regionsOpen: ["johto"] };
  for (let i = 0; i < 400; i++)
    assert.ok(
      !isJohtoNative(addEgg(closed, { tier: "common", now: t0 }).species),
    );
  assert.ok(
    !speciesAvailable(closed, "Chikorita") &&
      speciesAvailable(open, "Chikorita") &&
      speciesAvailable(closed, "Pidgey"),
  );
  const seen = new Set();
  for (let i = 0; i < 600; i++)
    seen.add(isJohtoNative(addEgg(open, { tier: "common", now: t0 }).species));
  assert.ok(seen.has(true), "an opened Johto offers its own species");
});

test("the Day Care's first slot is for a male, the second for a female, and a Ditto fits either", () => {
  const p = player();
  p.simulated = true;
  p.party = [
    mon("m", "Pidgeotto", "M"),
    mon("f", "Pidgeotto", "F"),
    mon("d", "Ditto", "N"),
    mon("r", "Rattata", "M"),
    mon("x", "Rattata", "F"),
    mon("k", "Rattata", "F"),
  ];
  p.teamIds = ["m", "f", "d", "r", "x", "k"];
  const pair = ensureDaycare(p).pairs[0];
  assert.match(
    daycareSlotBlock(p, pair, "a", p.party[1]),
    /male/,
    "a female cannot take the male slot",
  );
  assert.match(
    daycareSlotBlock(p, pair, "b", p.party[0]),
    /female/,
    "a male cannot take the female slot",
  );
  assert.equal(
    daycareSlotBlock(p, pair, "a", p.party[2]),
    null,
    "a Ditto takes either",
  );
  assert.equal(daycareSlotBlock(p, pair, "b", p.party[2]), null);
  assert.throws(() => depositDaycare(p, "f", 0, t0, "a"), /male/);
  assert.throws(() => depositDaycare(p, "m", 0, t0, "b"), /female/);
  depositDaycare(p, "m", 0, t0, "a");
  assert.equal(pair.a, "m");
  // With a male in, the other parent must be female wherever it goes; and the Pokémon's own button picks the slot.
  assert.match(daycareSlotBlock(p, pair, "b", p.party[3]), /female/);
  depositDaycare(p, "f", 0, t0);
  assert.equal(pair.b, "f");
  // Next to a Ditto any Pokémon fits, in either slot.
  const q = player();
  q.simulated = true;
  q.party = [
    mon("d", "Ditto", "N"),
    mon("r", "Rattata", "M"),
    mon("s", "Rattata", "M"),
    mon("t", "Rattata", "F"),
  ];
  q.teamIds = ["d", "r", "s", "t"];
  depositDaycare(q, "d", 0, t0, "a");
  assert.equal(
    daycareSlotBlock(q, ensureDaycare(q).pairs[0], "b", q.party[1]),
    null,
  );
  depositDaycare(q, "r", 0, t0, "b");
  assert.equal(q.daycare.pairs[0].b, "r");
});

test("eligible Day Care pairs roll 12.5 percent per real hour", () => {
  assert.equal(BREED_CHANCE_PER_HOUR, 0.125);
  let eggs = 0;
  for (let n = 0; n < 500; n++) {
    const p = player({ trainerId: `hourly-rate-${n}`, simulated: true });
    p.party = [mon("a", "Pidgeotto", "M"), mon("b", "Pidgeotto", "F"), mon("c", "Rattata", "M")];
    p.teamIds = ["c"];
    depositDaycare(p, "a", 0, t0); depositDaycare(p, "b", 0, t0);
    daycareTick(p, t0);
    daycareTick(p, t0 + HOUR);
    eggs += Number(!!p.daycare.pairs[0].egg);
  }
  assert.ok(eggs >= 40 && eggs <= 90, `12.5% across 500 deterministic hourly rolls: ${eggs}`);
});


test("Day Care migrates a legacy waiting egg and ignores the old cooldown", () => {
  const p = player({ trainerId: "legacy-stack", simulated: true });
  p.party = [mon("a", "Pidgeotto", "M"), mon("b", "Pidgeotto", "F"), mon("c", "Rattata", "M")];
  p.teamIds = ["c"];
  const egg = { species: "Pidgey", tier: "rare", nature: "Bold", madeAt: t0 - HOUR };
  p.daycare = { pairs: [{ a: "a", b: "b", key: "a+b", last: t0, egg, cooldownUntil: t0 + 999 * HOUR }] };
  ensureDaycare(p); ensureDaycare(p);
  assert.deepEqual(p.daycare.pairs[0].eggs, [egg]);
  assert.equal(p.daycare.pairs[0].cooldownUntil, undefined);
  for (let h = 24; h <= 240; h += 24) daycareTick(p, t0 + h * HOUR);
  assert.equal(p.daycare.pairs[0].eggs.length, 3);
  assert.deepEqual(p.daycare.pairs[0].eggs[0], egg);
  const restored = JSON.parse(JSON.stringify(p));
  ensureDaycare(restored);
  assert.equal(restored.daycare.pairs[0].eggs.length, 3, "reload does not duplicate the compatibility egg");
  assert.equal(collectDaycareEggs(restored, 0, t0 + 240 * HOUR).length, 3);
});

test("hourly Day Care checks match offline catchup and polling never adds rolls", () => {
  for (let n = 0; n < 30; n++) {
    const p = player({ trainerId: `poll-${n}`, simulated: true });
    p.party = [mon("a", "Pidgeotto", "M"), mon("b", "Pidgeotto", "F"), mon("c", "Rattata", "M")];
    p.teamIds = ["c"];
    depositDaycare(p, "a", 0, t0); depositDaycare(p, "b", 0, t0); daycareTick(p, t0);
    const offline = structuredClone(p);
    for (let h = 1; h <= 48; h++) {
      daycareTick(p, t0 + h * HOUR);
      const before = structuredClone(p.daycare.pairs[0].eggs);
      daycareTick(p, t0 + h * HOUR + 1000);
      assert.deepEqual(p.daycare.pairs[0].eggs, before);
    }
    daycareTick(offline, t0 + 48 * HOUR);
    assert.deepEqual(p.daycare.pairs[0].eggs, offline.daycare.pairs[0].eggs);
  }
});


test("Guest stack collection persists through reload without duplicating eggs", async () => {
  const { createGuestClient, GUEST_KEY } = await import("../src/guest.js");
  const data = new Map();
  const store = { getItem: key => data.get(key) || null, setItem: (key, value) => data.set(key, value) };
  const client = createGuestClient(store);
  client.start("Bulbasaur");
  const save = JSON.parse(store.getItem(GUEST_KEY));
  const now = Date.now();
  const waiting = ["common", "uncommon", "rare"].map(tier => ({ species: "Pidgey", tier, nature: "Bold", madeAt: now }));
  save.player.daycare = { pairs: [{ a: null, b: null, last: now, eggs: waiting, egg: waiting[0] }] };
  store.setItem(GUEST_KEY, JSON.stringify(save));
  const result = client.api("daycare/collect", { pair: 0, all: true });
  assert.equal(result.daycare.pairs[0].eggs.length, 0);
  assert.deepEqual(result.eggs.list.map(e => e.tier), ["common", "uncommon", "rare"]);
  const restored = createGuestClient(store).api("me");
  assert.equal(restored.eggs.list.length, 3);
  assert.equal(restored.daycare.pairs[0].egg, null);
  assert.throws(() => client.api("daycare/collect", { pair: 0, all: true }), /no egg/);
});

test("Day Care can produce on consecutive hours without a cooldown", () => {
  let consecutive = false;
  for (let n = 0; n < 500 && !consecutive; n++) {
    const p = player({ trainerId: `consecutive-${n}`, simulated: true });
    p.party = [mon("a", "Pidgeotto", "M"), mon("b", "Pidgeotto", "F"), mon("c", "Rattata", "M")];
    p.teamIds = ["c"];
    depositDaycare(p, "a", 0, t0); depositDaycare(p, "b", 0, t0); daycareTick(p, t0);
    daycareTick(p, t0 + 2 * HOUR);
    if (p.daycare.pairs[0].eggs.length === 2) {
      assert.equal(p.daycare.pairs[0].eggs[1].madeAt - p.daycare.pairs[0].eggs[0].madeAt, HOUR);
      consecutive = true;
    }
  }
  assert.ok(consecutive, "a successful roll can follow the previous hour's egg immediately");
});
