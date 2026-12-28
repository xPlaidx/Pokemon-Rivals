import test from "node:test";
import assert from "node:assert/strict";
import {
  startSafari, safariSearch, safariKeepSearching, safariAct, endSafari, closeSafari, hasRun, safariPool, safariFinds, safariCatchChance,
  fleeChance, safariCues, describeRewards, baseCatchFactor, escapeFactor, SAFARI_SEARCHES, SAFARI_BALLS, SAFARI_AREAS, SAFARI_MODES, safariAreas,
} from "../shared/safari.js";
import { areaFor } from "../shared/expeditions.js";
import { rodQuestFor } from "../shared/area-quests.js";
import { trainerThreshold } from "../shared/trainer-progress.js";

const BADGES = ["boulder", "cascade", "thunder", "rainbow"];
const player = (over = {}) => ({
  name: "Ash",
  badges: [...BADGES],
  tickets: 3,
  party: [{ id: "starter", species: "Squirtle", level: 5, xp: 0 }],
  teamIds: ["starter"],
  pokedex: { seen: ["squirtle"], caught: ["squirtle"] },
  trainer: { xp: 0, sources: {}, monLevels: { starter: 5 }, areas: [] },
  items: {},
  ...over,
});
let n = 0;
const creature = (species, level) => ({ id: `m${++n}`, species, level, shiny: false, xp: 0 });
// A scripted "random": returns each value (wrapped to the range asked for), then 0 forever.
const rolls = (...vals) => (max) => (vals.length ? vals.shift() % max : 0);
const NEVER = 99999, ALWAYS = 0;
const deps = (r = rolls()) => ({ creature, randomInt: r });

test("every regional Safari uses its own tables, records its location, and keeps Safari rules", () => {
  for (const location of ["safari-zone", "johto-safari-zone", "hoenn-safari-zone", "sinnoh-great-marsh"]) {
    const p = player({ simulated: true });
    const run = startSafari(p, { location, now: 123 });
    const area = safariAreas(location)[0];
    assert.equal(run.location, location);
    assert.deepEqual([run.searches, run.balls], [23, 24]);
    assert.equal(run.area, area.id);
    const pool = safariPool(area.id, "grass", location);
    assert.ok(pool.length);
    safariSearch(p, { area: area.id, mode: "grass" }, deps(rolls(0, 0, 0)));
    assert.equal(run.encounter.mon.area, location);
    assert.ok(pool.some(s => s.species === run.encounter.mon.species));
    const species = run.encounter.mon.species;
    safariAct(p, "ball", deps(rolls(0, 0, 0, 0, 0)));
    const caught = p.party.find(c => c.species === species);
    assert.ok(caught);
    assert.equal(caught.region, areaFor(location).region);
    assert.equal(caught.ball, "safariball");
    assert.equal(run.report.catches.length, 1);
  }
});
test("regional Safari locations enforce their own unlocks and reject unavailable fishing", () => {
  assert.throws(() => startSafari(player(), { location: "johto-safari-zone" }), /unlock|badge|champion/i);
  assert.throws(() => startSafari(player(), { location: "invalid" }), /Safari location/);
  const p = player({ simulated: true });
  startSafari(p, { location: "hoenn-safari-zone" });
  assert.throws(() => safariSearch(p, { area: "south", mode: "fishing" }, deps()), /available way/);
  assert.equal(p.safari.searches, 23);
  assert.ok(safariPool("southwest", "fishing", "hoenn-safari-zone").length);
});
test("regional Safari methods retain every species from their original encounter tables", () => {
  for (const location of ["johto-safari-zone", "hoenn-safari-zone", "sinnoh-great-marsh"]) {
    const expected = new Set(areaFor(location).tables.flatMap(table => table.slots.map(slot => slot.species)));
    const actual = new Set(safariAreas(location).flatMap(area => Object.keys(SAFARI_MODES).flatMap(mode => safariPool(area.id, mode, location).map(slot => slot.species))));
    assert.deepEqual([...expected].filter(species => !actual.has(species)), [], location);
  }
});
// Search a given area/mode and force the species by picking the matching slot weight position.
function searchFor(p, species, area = "north", mode = "grass") {
  const pool = safariPool(area, mode);
  let at = 0;
  for (const s of pool) {
    if (s.species === species) break;
    at += s.weight;
  }
  return safariSearch(p, { area, mode }, deps(rolls(at)));
}

test("a ticket buys a run of 23 steps and 24 Safari Balls", () => {
  const p = player();
  const run = startSafari(p);
  assert.equal(p.tickets, 2);
  assert.deepEqual([run.searches, run.balls], [SAFARI_SEARCHES, SAFARI_BALLS]);
  assert.deepEqual([SAFARI_SEARCHES, SAFARI_BALLS], [23, 24]);
  assert.throws(() => startSafari(p), /already/);
  assert.throws(() => startSafari(player({ tickets: 0 })), /ticket/);
  assert.throws(() => startSafari(player({ badges: [] })), /Badge|badge|unlock|Rainbow/i, "it opens with the 4th badge");
  const sim = player({ simulated: true, tickets: 0 });
  startSafari(sim);
  assert.equal(sim.tickets, 0, "simulated accounts need no ticket");
});

test("each area has its own pool, so each has a reason to visit", () => {
  const species = (area, mode) => new Set(safariPool(area, mode).map((s) => s.species));
  assert.ok(species("north", "grass").has("Chansey") && species("north", "grass").has("Tauros"));
  assert.ok(species("center", "grass").has("Chansey") && species("center", "grass").has("Scyther"));
  assert.ok(species("east", "grass").has("Kangaskhan") && !species("east", "grass").has("Tauros"));
  assert.ok(species("west", "grass").has("Tauros") && species("west", "grass").has("Kangaskhan"));
  assert.ok(!species("north", "grass").has("Kangaskhan"));
  for (const a of SAFARI_AREAS) assert.ok(species(a.id, "fishing").has("Dratini"), "Dratini can be fished up everywhere");
  const rare = safariFinds("north", "grass").filter((f) => f.rarity === "rare").map((f) => f.species);
  assert.ok(rare.includes("Chansey") && rare.includes("Tauros"));
  assert.ok(Math.abs(safariFinds("north", "grass").reduce((t, f) => t + f.share, 0) - 1) < 1e-9);
});

test("a walk spends a step; a Pokémon comes from that area's pool; another area costs a step to reach", () => {
  const p = player();
  startSafari(p);
  for (const area of SAFARI_AREAS) {
    const allowed = new Set(safariPool(area.id, "grass").map((s) => s.species));
    let seen = 0;
    for (let i = 0; i < 80; i++) {
      p.safari.searches = SAFARI_SEARCHES;
      p.safari.encounter = null;
      p.safari.area = area.id; // already there: no travel
      safariSearch(p, { area: area.id, mode: "grass" }, deps((max) => Math.floor(Math.random() * max)));
      assert.equal(p.safari.searches, SAFARI_SEARCHES - 1, "one step per walk");
      if (p.safari.encounter) {
        seen++;
        assert.ok(allowed.has(p.safari.encounter.mon.species));
      }
    }
    assert.ok(seen > 20, "most walks find a Pokémon");
  }
  const q = player();
  startSafari(q);
  searchFor(q, "Chansey", "north");
  assert.equal(q.safari.searches, SAFARI_SEARCHES - 1, "the very first walk has no travel cost");
  assert.throws(() => safariSearch(q, { area: "east", mode: "grass" }, deps()), /in front of you/);
  safariAct(q, "leave", deps());
  assert.equal(q.safari.searches, SAFARI_SEARCHES - 1, "leaving does not give a step back");
  searchFor(q, "Kangaskhan", "east");
  assert.equal(q.safari.area, "east");
  assert.equal(q.safari.searches, SAFARI_SEARCHES - 3, "a new area costs one extra step to reach");
  safariAct(q, "leave", deps());
  q.safari.searches = 1;
  assert.throws(() => safariSearch(q, { area: "north", mode: "grass" }, deps()), /Not enough steps/);
  assert.equal(q.safari.searches, 1, "a refused walk costs nothing");
  searchFor(q, "Kangaskhan", "east");
  assert.equal(q.safari.ended, false);
});

test("not every walk finds a Pokémon: items lie in the grass, and some walks find nothing", () => {
  const p = player();
  startSafari(p);
  const before = { great: p.great || 0 };
  // outcome roll 60 to 84 = a hidden find; the next roll picks it (0 = 2 Great Balls)
  safariSearch(p, { area: "north", mode: "grass" }, deps(rolls(0, 70, 0)));
  assert.equal(p.safari.encounter, null);
  assert.equal(p.safari.searches, SAFARI_SEARCHES - 1);
  assert.equal(p.great, before.great + 2);
  assert.equal(p.safari.report.finds.length, 1);
  assert.match(p.safari.log, /2 Great Balls/);
  assert.equal(p.safari.lastFind.great, 2);
  // outcome roll 90 = nothing at all
  safariSearch(p, { area: "north", mode: "grass" }, deps(rolls(0, 90, 0)));
  assert.equal(p.safari.encounter, null);
  assert.equal(p.safari.searches, SAFARI_SEARCHES - 2);
  assert.equal(p.safari.lastFind, null);
  assert.equal(p.safari.report.finds.length, 1);
  // a find or an empty walk on the last step ends the run
  p.safari.searches = 1;
  safariSearch(p, { area: "north", mode: "grass" }, deps(rolls(0, 90, 0)));
  assert.equal(p.safari.ended, true);
  assert.equal(p.safari.endReason, "searches");
  assert.equal(describeRewards({ great: 2, items: { rarecandy: 1 }, research: 150 }), "2 Great Balls, 1 Rare Candy, 150 research points");
});

test("rustling grass favours the rare species", () => {
  const rare = new Set(safariFinds("north", "grass").filter((f) => f.rarity !== "common").map((f) => f.species));
  const share = (rustleRoll) => {
    let hits = 0;
    for (let i = 0; i < 400; i++) {
      const p = player();
      startSafari(p);
      // calls in order: first draw, outcome (a Pokémon), rustle roll, then the redraw (when rustling)
      let call = 0;
      safariSearch(p, { area: "north", mode: "grass" }, deps((max) => (++call === 2 ? 0 : call === 3 ? rustleRoll : Math.floor(Math.random() * max))));
      if (rare.has(p.safari.encounter.mon.species)) hits++;
      assert.equal(p.safari.encounter.rustle, rustleRoll >= 88);
    }
    return hits / 400;
  };
  assert.ok(share(95) > share(0) + 0.1, "rustling grass shows rare species far more often");
});

test("the Warden pays for what you caught when the run ends", () => {
  const none = player();
  startSafari(none);
  endSafari(none, "left");
  assert.equal(none.safari.report.warden.text, "");
  const p = player();
  startSafari(p);
  searchFor(p, "Chansey");
  safariAct(p, "ball", deps(rolls(ALWAYS, ALWAYS, ALWAYS, ALWAYS)));
  const research = p.research || 0;
  endSafari(p, "left");
  const w = p.safari.report.warden;
  assert.equal(w.given.research, 50, "the Warden pays 50 research per Pokémon caught");
  assert.ok(w.given.ultra !== 0, "a rare Chansey adds more");
  assert.match(w.text, /research points/);
  assert.match(p.safari.log, /The Warden thanks you/);
  assert.ok((p.research || 0) > research);
});

test("bait makes it more likely to stay; rocks make it easier to catch but likelier to run", () => {
  for (const s of ["Chansey", "Tauros", "Dratini", "Venonat"]) {
    const calm = safariCatchChance(s),
      eating = safariCatchChance(s, { mood: "eating" }),
      angry = safariCatchChance(s, { mood: "angry" });
    assert.ok(calm < angry, `${s} catch: rock helps`);
    assert.ok(fleeChance(s, "eating") < fleeChance(s) && fleeChance(s) < fleeChance(s, "angry"), `${s} flee: bait < plain < rock`);
    if (s === "Venonat") assert.ok(eating < calm, "bait lowers a common Pokémon's catch rate");
    else assert.ok(eating >= calm, `bait doesn't lower ${s}'s (already at the floor)`);
  }
  assert.ok(fleeChance("Tauros") > fleeChance("Rhyhorn"), "Tauros is jumpier than Rhyhorn (Safari flee rate 125 vs 75)");
  assert.ok(safariCatchChance("Chansey") < safariCatchChance("Venonat"), "rare Pokémon are harder to catch");
});

test("the cues tell the player what to do", () => {
  assert.equal(safariCues("Chansey", "eating").mood, "Eating");
  assert.equal(safariCues("Chansey", "eating").bolt, "Settled");
  assert.equal(safariCues("Tauros", "angry").bolt, "Looks ready to bolt");
  assert.equal(safariCues("Tauros", "calm").mood, "Watching you");
  assert.match(safariCues("Tauros", "angry").hint, /Easier to catch, more likely to leave/);
  assert.equal(safariCues("Tauros", "eating").hint, "Less likely to leave.", "bait doesn't lower Tauros's catch rate");
  assert.match(safariCues("Chansey", "eating").hint, /Easier to catch/, "bait raises Chansey's");
  assert.match(safariCues("Venonat", "eating").hint, /Harder to catch, less likely to leave/);
});

test("throwing a ball: it can break free, or be caught and join the collection", () => {
  const p = player();
  startSafari(p);
  searchFor(p, "Chansey");
  // 4 shake draws all fail at the first check
  safariAct(p, "ball", deps(rolls(NEVER, NEVER, NEVER, NEVER, NEVER)));
  assert.equal(p.safari.balls, SAFARI_BALLS - 1);
  assert.ok(p.safari.encounter, "it broke free and is still there");
  assert.match(p.safari.log, /^You threw a Safari Ball! .*broke free/);
  const partyBefore = p.party.length,
    xpBefore = p.party[0].xp;
  safariAct(p, "ball", deps(rolls(ALWAYS, ALWAYS, ALWAYS, ALWAYS)));
  assert.equal(p.safari.balls, SAFARI_BALLS - 2);
  assert.equal(p.safari.encounter, null);
  assert.equal(p.party.length, partyBefore + 1, "it joined the collection");
  assert.equal(p.party.at(-1).species, "Chansey");
  assert.equal(p.party.at(-1).ball, "safariball", "caught in a Safari Ball");
  assert.ok(p.pokedex.caught.includes("chansey"));
  assert.equal(p.party[0].xp, xpBefore, "the party stays out of it: no EXP");
  assert.deepEqual(p.safari.report.catches.map((c) => c.species), ["Chansey"]);
  assert.match(p.safari.log, /^You threw a Safari Ball! Gotcha/);
  assert.ok(p.trainer.xp > 0 || (p.research ?? 0) >= 0);
});

test("the regular Shiny Chain is untouched by anything in a Safari run", () => {
  const p = player({ huntTarget: "Chansey", huntChain: { species: "Chansey", count: 7 }, huntCatches: { Chansey: 3 }, hunt: { encounters: 5, sinceShiny: 2, shinies: 0 } });
  const snapshot = JSON.stringify([p.huntTarget, p.huntChain, p.huntCatches, p.hunt]);
  startSafari(p);
  searchFor(p, "Chansey");
  safariAct(p, "rock", deps(rolls(NEVER, 0))); // angry, stays
  safariAct(p, "ball", deps(rolls(ALWAYS, ALWAYS, ALWAYS, ALWAYS))); // caught: the hunt target itself
  searchFor(p, "Tauros");
  safariAct(p, "leave", deps()); // leaving an encounter
  searchFor(p, "Rhyhorn");
  safariAct(p, "bait", deps(rolls(0, ALWAYS))); // it runs away
  assert.equal(JSON.stringify([p.huntTarget, p.huntChain, p.huntCatches, p.hunt]), snapshot);
});

test("unfamiliar species are silhouettes until the encounter is over, then they are registered as seen", () => {
  const p = player();
  startSafari(p);
  searchFor(p, "Tauros");
  assert.equal(p.safari.encounter.known, false, "Tauros has never been seen: it shows as a silhouette");
  assert.match(p.safari.log, /Something is moving/);
  assert.ok(!p.pokedex.seen.includes("tauros"), "not yet in the Pokédex during the encounter");
  safariAct(p, "leave", deps());
  assert.ok(p.pokedex.seen.includes("tauros"), "now it is");
  assert.deepEqual(p.safari.report.sightings, [{ species: "Tauros" }], "and it is a new sighting in the report");
  assert.deepEqual(p.safari.report.escaped.map((e) => [e.species, e.how, e.sighting]), [["Tauros", "left", true]], "the escape is flagged as a new sighting so the report shows it once");
  searchFor(p, "Tauros");
  assert.equal(p.safari.encounter.known, true, "a species you have seen shows normally");
  assert.match(p.safari.log, /A wild Tauros appeared/);
  safariAct(p, "leave", deps());
  assert.equal(p.safari.report.sightings.length, 1, "a species you already know is not a new sighting");
  assert.equal(p.safari.report.escaped[1].sighting, false);
});

test("moods: bait and rocks last 2-6 turns (added up, max 6), then it settles back", () => {
  const p = player({ pokedex: { seen: ["squirtle", "tauros"], caught: ["squirtle"] } });
  startSafari(p);
  searchFor(p, "Tauros");
  const enc = () => p.safari.encounter;
  safariAct(p, "bait", deps(rolls(NEVER, 0)));
  assert.equal(enc().mood, "eating");
  assert.equal(enc().bait, 1, "2 turns, one already used up by its turn");
  safariAct(p, "ball", deps(rolls(NEVER, NEVER, NEVER, NEVER, NEVER)));
  assert.equal(enc().mood, "calm", "the bait is gone");
  assert.equal(enc().catchFactor, 3, "the halved catch factor stays (Tauros: 3, already the floor)");
  safariAct(p, "rock", deps(rolls(NEVER, 1)));
  assert.equal(enc().mood, "angry");
  assert.equal([enc().rock, enc().catchFactor].join(), "2,6");
  safariAct(p, "rock", deps(rolls(NEVER, 4)));
  assert.equal([enc().rock, enc().catchFactor].join(), "5,12", "rocks add up (capped at 6) and double again");
  safariAct(p, "bait", deps(rolls(NEVER, 0)));
  assert.equal(enc().mood, "eating", "bait calms an angry Pokémon (and the other way round)");
  assert.equal([enc().rock, enc().bait, enc().catchFactor].join(), "0,1,6", "bait cancels the anger and halves the current factor (12 -> 6)");
  safariAct(p, "rock", deps(rolls(NEVER, 0)));
  safariAct(p, "ball", deps(rolls(NEVER, NEVER, NEVER, NEVER, NEVER)));
  assert.equal([enc().mood, enc().catchFactor].join(), "calm,3", "when the anger wears off the catch factor goes back to normal");
});

test("FireRed's numbers: catch and escape factors, the bait floor, flee odds", () => {
  // Catch factor = catch rate x 100 / 1275; escape factor = Safari flee rate x 100 / 1275 (at least 2).
  assert.equal([baseCatchFactor("Chansey"), escapeFactor("Chansey")].join(), "2,9");
  assert.equal([baseCatchFactor("Venonat"), escapeFactor("Venonat")].join(), "14,3");
  assert.equal(escapeFactor("Magikarp"), 2);
  // Flee: escape factor x 5%, doubled when angry (max 100%), a quarter when eating (at least 5%).
  assert.equal(fleeChance("Chansey", {}), 0.45);
  assert.equal(fleeChance("Chansey", { rock: 1 }), 0.9);
  assert.equal(fleeChance("Chansey", { bait: 1 }), 0.1);
  assert.equal(fleeChance("Venonat", { bait: 1 }), 0.05);
  // Bait halves the catch factor but never below 3, so it raises Chansey's (2 -> 3).
  assert.ok(safariCatchChance("Chansey", { bait: 1, catchFactor: 3 }) > safariCatchChance("Chansey"));
});

test("it decides to run at the start of the turn, before your move", () => {
  const p = player({ pokedex: { seen: ["squirtle", "chansey"], caught: ["squirtle"] } });
  startSafari(p);
  searchFor(p, "Chansey");
  // 0.5 is above the calm 45% flee chance, so it stays even though the rock makes it angry this turn.
  safariAct(p, "rock", deps(rolls(50000, 0)));
  assert.equal(p.safari.encounter.mood, "angry");
  // Next turn it is angry (90%), so the same roll now makes it run.
  safariAct(p, "rock", deps(rolls(50000, 0)));
  assert.equal(p.safari.encounter, null);
});

test("it can bolt after your move, and that ends the encounter", () => {
  const p = player({ pokedex: { seen: ["squirtle", "rhyhorn"], caught: ["squirtle"] } });
  startSafari(p);
  searchFor(p, "Rhyhorn");
  safariAct(p, "rock", deps(rolls(0, ALWAYS)));
  assert.equal(p.safari.encounter, null);
  assert.match(p.safari.log, /ran away/);
  assert.deepEqual(p.safari.report.escaped.map((e) => e.how), ["fled"]);
  assert.equal(p.safari.report.catches.length, 0);
});

test("the run ends when the balls or searches run out, or when you leave", () => {
  // out of balls: the last throw ends the encounter and the run
  const a = player();
  startSafari(a);
  a.safari.balls = 1;
  searchFor(a, "Chansey");
  safariAct(a, "ball", deps(rolls(NEVER, NEVER, NEVER, NEVER, NEVER)));
  assert.equal(a.safari.ended, true);
  assert.equal(a.safari.endReason, "balls");
  assert.deepEqual(a.safari.report.escaped.map((e) => e.how), ["noBalls"]);
  assert.equal(hasRun(a), false);
  assert.throws(() => safariSearch(a, { area: "north", mode: "grass" }, deps()), /not on a Safari run/);

  // out of searches: the run ends once the last encounter is resolved
  const b = player();
  startSafari(b);
  b.safari.searches = 1;
  searchFor(b, "Venonat", "center");
  assert.equal(b.safari.ended, false, "the last encounter can still be played out");
  safariAct(b, "leave", deps());
  assert.equal(b.safari.ended, true);
  assert.equal(b.safari.endReason, "searches");

  // leaving the Safari Zone mid-encounter counts that Pokémon as one that got away
  const c = player();
  startSafari(c);
  searchFor(c, "Chansey");
  endSafari(c, "left");
  assert.equal(c.safari.ended, true);
  assert.deepEqual(c.safari.report.escaped.map((e) => e.how), ["left"]);

  // the report is kept until it is closed; then a new run can start
  assert.ok(c.safari.report);
  closeSafari(c);
  assert.equal(c.safari, null);
  startSafari(c);
  assert.equal(c.safari.searches, SAFARI_SEARCHES);
});

test("repeat catches pay like regular ones and a legit second Chansey is kept", () => {
  const p = player({ pokedex: { seen: ["squirtle", "chansey"], caught: ["squirtle", "chansey"] }, party: [{ id: "starter", species: "Squirtle", level: 5, xp: 0 }, { id: "c1", species: "Chansey", level: 9, xp: 0 }], teamIds: ["starter", "c1"] });
  startSafari(p);
  searchFor(p, "Chansey");
  safariAct(p, "ball", deps(rolls(ALWAYS, ALWAYS, ALWAYS, ALWAYS)));
  assert.equal(p.party.filter((c) => c.species === "Chansey").length, 2);
  assert.equal(p.safari.report.catches[0].first, false);
});

test("Safari Balls only exist inside a run: they are not a Bag item, a shop item or a ball you can spend elsewhere", async () => {
  const { isBallId, ballCount } = await import("../shared/balls.js");
  const { ITEMS } = await import("../shared/items.js");
  const { MART } = await import("../shared/mart-data.js");
  assert.equal(isBallId("safariball"), false);
  assert.equal(ITEMS.safariball, undefined);
  assert.equal(MART.safariball, undefined);
});

test("a research find in the grass pays 50 to 100 points in steps of 5", () => {
  for (const step of [0, 4, 10]) {
    const p = player();
    startSafari(p);
    const before = p.research || 0;
    // outcome roll 70 = a hidden find; 500 lands on the research find; the last roll picks the step
    safariSearch(p, { area: "north", mode: "grass" }, deps(rolls(0, 70, 500, step)));
    assert.equal((p.research || 0) - before, 50 + 5 * step);
    assert.match(p.safari.log, new RegExp(`${50 + 5 * step} research points`));
  }
});
test("a hidden find can be an egg: the rarest find, 2% of finds", async () => {
  const { FIND_EGG_PERCENT } = await import("../shared/safari.js");
  assert.equal(FIND_EGG_PERCENT, 2);
  const p = player();
  startSafari(p);
  const eggsBefore = p.eggs?.list?.length || 0;
  safariSearch(p, { area: "north", mode: "grass" }, deps(rolls(0, 70, 985, 0)));
  assert.equal((p.eggs?.list?.length || 0) - eggsBefore, 1);
  assert.match(p.safari.log, /an egg/);
  assert.equal(p.safari.report.finds.length, 1);
  // The share of each find: the egg is 20 of 1000 and every other find is more likely than that.
  let eggs = 0, other = 0;
  for (let roll = 0; roll < 1000; roll++) {
    const q = player();
    startSafari(q);
    safariSearch(q, { area: "north", mode: "grass" }, deps(rolls(0, 70, roll, 0)));
    if (/an egg/.test(q.safari.log)) eggs++; else other++;
  }
  assert.equal(eggs, 20);
  assert.equal(other, 980);
});

test('Hoenn Safari expansion opens only after the Hoenn Champion, without spending steps on rejection', () => {
  const p = player({ regionsOpen: ['johto', 'hoenn'], badges: ['stone','knuckle','dynamo','heat','balance','feather','mind','rain'] });
  startSafari(p, { location: 'hoenn-safari-zone' });
  assert.deepEqual(safariAreas('hoenn-safari-zone', p).map(a => a.id), ['south','southwest','north','northwest']);
  const before = structuredClone(p.safari);
  assert.throws(() => safariSearch(p, { area: 'southeast', mode: 'grass' }, deps()), /not unlocked/i);
  assert.deepEqual(p.safari, before);
  p.regionChampions = ['hoenn'];
  assert.equal(safariAreas('hoenn-safari-zone', p).length, 6);
  safariSearch(p, { area: 'southeast', mode: 'grass' }, deps());
  assert.equal(p.safari.area, 'southeast');
  assert.equal(safariAreas('hoenn-safari-zone', { simulated: true }).length, 6);
});

test("each Safari fishing method requires its own region's unlocked rod without consuming steps", () => {
  for (const [location, region] of [["safari-zone", "kanto"], ["johto-safari-zone", "johto"], ["hoenn-safari-zone", "hoenn"], ["sinnoh-great-marsh", "sinnoh"]]) {
    for (const [mode, method] of [["oldrod", "old-rod"], ["goodrod", "good-rod"], ["fishing", "super-rod"]]) {
      const area = safariAreas(location).find(a => safariPool(a.id, mode, location).length);
      if (!area) continue;
      const p = player({ simulated: true, trainer: { xp: trainerThreshold(100), sources: {}, monLevels: {}, areas: [] }, areaQuests: { claimed: {} } });
      startSafari(p, { location });
      p.simulated = false;
      p.regionChampions = ["hoenn"];
      const before = structuredClone(p.safari);
      assert.throws(() => safariSearch(p, { area: area.id, mode }, deps()), /rod/i, `${location} ${mode}`);
      assert.deepEqual(p.safari, before);
      p.areaQuests.claimed[rodQuestFor(method, region).id] = true;
      safariSearch(p, { area: area.id, mode }, deps());
      assert.equal(p.safari.mode, mode);
    }
  }
});

// ── The Great Marsh's daily visitors ──────────────────────────────────────────────────────────────────────────────
import marshDailies from "../shared/data/great-marsh-daily.json" with { type: "json" };
import { marshDailyRoll, marshDailySpecies, safariView, safariPool as marshPool } from "../shared/safari.js";
import { speciesData } from "../shared/game-data.js";
const MARSH = "sinnoh-great-marsh";
const MARSH_DAY = 20000;
const marshLand = (area, view) => marshPool(area, "grass", MARSH, view);
test("the Great Marsh's daily lists are the 32-entry Platinum tables", () => {
  for (const list of ["before", "after"]) {
    assert.equal(marshDailies[list].length, 32);
    for (const species of marshDailies[list]) assert.ok(speciesData(species), species);
  }
});
test("each marsh area reads its own 5 bits of the day's roll, the same all day and different over days", () => {
  const roll = marshDailyRoll(MARSH_DAY);
  for (let i = 0; i < 6; i++) {
    assert.equal(marshDailySpecies(MARSH_DAY, `area-${i + 1}`), marshDailies.before[(roll >>> (5 * i)) & 31]);
    assert.equal(marshDailySpecies(MARSH_DAY, `area-${i + 1}`, true), marshDailies.after[(roll >>> (5 * i)) & 31]);
  }
  assert.equal(marshDailySpecies(MARSH_DAY, "area-7"), null);
  const seen = new Set();
  for (let d = 0; d < 60; d++) seen.add([1, 2, 3, 4, 5, 6].map((i) => marshDailySpecies(MARSH_DAY + d, `area-${i}`)).join());
  assert.ok(seen.size > 30, "the visitors should rotate");
});
test("the daily visitor takes exactly land slots 6 and 7 (10%) and nothing else changes", () => {
  for (const area of ["area-1", "area-3", "area-6"]) {
    const base = marshLand(area, "day"), today = marshLand(area, { time: "day", day: MARSH_DAY });
    const visitor = marshDailySpecies(MARSH_DAY, area);
    assert.equal(base.length, 12);
    assert.deepEqual(today.map((s) => s.weight), base.map((s) => s.weight));
    assert.deepEqual(today.filter((s, i) => s.species !== base[i].species).map((s) => s.species).filter((x) => x !== visitor), []);
    assert.equal(today.filter((s, i) => [6, 7].includes(i) && s.species === visitor).length, 2);
    today.forEach((s, i) => { if (![6, 7].includes(i)) assert.deepEqual(s, base[i]); else assert.equal(s.minLevel, base[i].minLevel); });
    assert.equal(base.reduce((n, s) => n + s.weight, 0), 100);
  }
});
test("the Great Marsh follows the time of day and the National Dex list once the Sinnoh champion is beaten", () => {
  const p = player({ simulated: true, tzOffset: 0 });
  const at = (h) => Date.UTC(2026, 10, 30, h);
  assert.deepEqual(safariView(p, MARSH, at(12)).time, "day");
  const species = (view) => new Set(marshLand("area-1", view).map((s) => s.species));
  assert.ok(species({ time: "day" }).has("Tropius") && !species({ time: "day" }).has("Noctowl"));
  assert.ok(species({ time: "night" }).has("Noctowl") && !species({ time: "night" }).has("Tropius"));
  assert.equal(safariView(p, MARSH, at(12)).national, false);
  assert.equal(safariView({ ...p, regionChampions: ["sinnoh"] }, MARSH, at(12)).national, true);
  assert.equal(safariView(p, "safari-zone", at(12)), null);
  assert.deepEqual(safariView(p, "johto-safari-zone", at(12)), { time: "day" });
  // A day where the two lists differ.
  const d = [...Array(200).keys()].map((n) => MARSH_DAY + n).find((n) => marshDailySpecies(n, "area-1") !== marshDailySpecies(n, "area-1", true));
  assert.ok(d);
  assert.ok(marshLand("area-1", { day: d, national: true }).some((s) => s.species === marshDailySpecies(d, "area-1", true)));
});
test("water in the Great Marsh has no daily visitors", () => {
  assert.deepEqual(marshPool("area-1", "surf", MARSH, { day: MARSH_DAY }), marshPool("area-1", "surf", MARSH));
});
test("a marsh run offers today's visitor with Safari rules, the caught marker and the day's shares", () => {
  const now = Date.UTC(2026, 10, 30, 12);
  const p = player({ simulated: true, tzOffset: 0 });
  const day = safariView(p, MARSH, now).day;
  const visitor = marshDailySpecies(day, "area-2");
  startSafari(p, { location: MARSH, now });
  const view = safariView(p, MARSH, now);
  const finds = safariFinds("area-2", "grass", MARSH, view);
  const share = finds.find((f) => f.species === visitor).share;
  assert.ok(share >= 0.1 - 1e-9);
  // Pick the visitor by rolling the weight position of its first daily slot (after the first six slots).
  const pool = marshLand("area-2", view);
  const before = pool.slice(0, 6).reduce((n, s) => n + s.weight, 0);
  safariSearch(p, { area: "area-2", mode: "grass" }, { creature, randomInt: rolls(before, 0, 0), now });
  assert.equal(p.safari.encounter.mon.species, visitor);
  assert.equal(p.safari.encounter.mon.safari, true);
  safariAct(p, "ball", deps(rolls(0, 0, 0, 0, 0)));
  assert.equal(p.party.find((c) => c.species === visitor).ball, "safariball");
  assert.ok(new Set(p.pokedex.caught).has(speciesData(visitor).id));
  // Once owned it is what the screen marks with the caught ball.
  assert.ok(safariFinds("area-2", "grass", MARSH, view).some((f) => f.species === visitor));
});

test("Keep Searching skips once, stays in same region, area and mode, costs one step",()=>{
 for(const location of ["safari-zone","johto-safari-zone","hoenn-safari-zone","sinnoh-great-marsh"]){
  const p=player({simulated:true}),run=startSafari(p,{location,now:123});
  const area=safariAreas(location).at(-1).id; const mode="grass";
  safariSearch(p,{area,mode},deps());const old=run.encounter.mon.id,steps=run.searches,balls=run.balls,tickets=p.tickets;
  safariKeepSearching(p,{encounterId:old},deps());
  assert.equal(run.area,area);assert.equal(run.location,location);assert.equal(run.mode,mode);assert.equal(run.searches,steps-1);assert.equal(run.balls,balls);assert.equal(p.tickets,tickets);assert.equal(run.report.escaped.length,1);assert.equal(run.report.escaped[0].how,"left");assert.notEqual(run.encounter.mon.id,old);
  const before=structuredClone(p);assert.throws(()=>safariKeepSearching(p,{encounterId:old},deps()),/changed/);assert.deepEqual(p,before);
 }
});
test("Keep Searching preserves rod method, normal loot/empty walks and final-step rules",()=>{
 const p=player({simulated:true,areaQuests:{claimed:{[rodQuestFor("super-rod","kanto").id]:true}}}),r=startSafari(p);safariSearch(p,{area:"north",mode:"fishing"},deps());
 const id=r.encounter.mon.id;const steps=r.searches;
 safariKeepSearching(p,{encounterId:id},deps());assert.equal(r.mode,"fishing");assert.equal(r.searches,steps-1);assert.equal(r.encounter.mon.method,SAFARI_MODES.fishing.method);
 const q=player(),run=startSafari(q);safariSearch(q,{area:"north",mode:"grass"},deps());
 safariKeepSearching(q,{encounterId:run.encounter.mon.id},deps(rolls(0,70,0)));assert.equal(run.encounter,null);assert.equal(run.report.finds.length,1);
 const before=structuredClone(q);assert.throws(()=>safariKeepSearching(q,{encounterId:"stale"},deps()),/no Pokémon/);assert.deepEqual(q,before);
 safariSearch(q,{area:"north",mode:"grass"},deps());run.searches=1;
 safariKeepSearching(q,{encounterId:run.encounter.mon.id},deps());assert.equal(run.searches,0);assert.equal(run.ended,false);assert.ok(run.encounter);
 const last=structuredClone(q);assert.throws(()=>safariKeepSearching(q,{encounterId:run.encounter.mon.id},deps()),/out of steps/);assert.deepEqual(q,last);safariAct(q,"leave",deps());assert.equal(run.ended,true);
});
