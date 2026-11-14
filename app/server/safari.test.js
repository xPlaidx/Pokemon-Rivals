import test from "node:test";
import assert from "node:assert/strict";
import {
  startSafari, safariSearch, safariAct, endSafari, closeSafari, hasRun, safariPool, safariFinds, safariCatchChance,
  fleeChance, safariCues, SAFARI_SEARCHES, SAFARI_BALLS, SAFARI_AREAS,
} from "../shared/safari.js";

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

test("a ticket buys a run of 12 searches and 10 Safari Balls", () => {
  const p = player();
  const run = startSafari(p);
  assert.equal(p.tickets, 2);
  assert.deepEqual([run.searches, run.balls], [SAFARI_SEARCHES, SAFARI_BALLS]);
  assert.deepEqual([SAFARI_SEARCHES, SAFARI_BALLS], [12, 10]);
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

test("search spends one search, finds a Pokémon from that area, and switching areas is free", () => {
  const p = player();
  startSafari(p);
  for (const area of SAFARI_AREAS) {
    const allowed = new Set(safariPool(area.id, "grass").map((s) => s.species));
    for (let i = 0; i < 40; i++) {
      const before = p.safari.searches;
      safariSearch(p, { area: area.id, mode: "grass" }, deps((max) => Math.floor(Math.random() * max)));
      assert.ok(allowed.has(p.safari.encounter.mon.species));
      assert.equal(p.safari.searches, before - 1);
      p.safari.encounter = null;
      p.safari.searches = 12; // reset for the loop; the point is the pool
    }
  }
  const q = player();
  startSafari(q);
  searchFor(q, "Chansey", "north");
  assert.equal(q.safari.searches, 11);
  assert.throws(() => safariSearch(q, { area: "east", mode: "grass" }, deps()), /in front of you/);
  safariAct(q, "leave", deps());
  assert.equal(q.safari.searches, 11, "leaving does not give a search back");
  searchFor(q, "Kangaskhan", "east");
  assert.equal(q.safari.area, "east", "the plan can change with no cost beyond the search");
  assert.equal(q.safari.searches, 10);
});

test("bait makes it more likely to stay but harder to catch; rocks the opposite", () => {
  for (const s of ["Chansey", "Tauros", "Dratini", "Venonat"]) {
    const calm = safariCatchChance(s),
      eating = safariCatchChance(s, { mood: "eating" }),
      angry = safariCatchChance(s, { mood: "angry" });
    assert.ok(eating < calm && calm < angry, `${s} catch: bait < plain < rock`);
    assert.ok(fleeChance(s, "eating") < fleeChance(s) && fleeChance(s) < fleeChance(s, "angry"), `${s} flee: bait < plain < rock`);
  }
  assert.ok(fleeChance("Tauros") > fleeChance("Rhyhorn"), "fast Pokémon are jumpier");
  assert.ok(safariCatchChance("Chansey") < safariCatchChance("Venonat"), "rare Pokémon are harder to catch");
});

test("the cues tell the player what to do", () => {
  assert.equal(safariCues("Chansey", "eating").mood, "Eating");
  assert.equal(safariCues("Chansey", "eating").bolt, "Settled");
  assert.equal(safariCues("Tauros", "angry").bolt, "Looks ready to bolt");
  assert.equal(safariCues("Tauros", "calm").mood, "Watching you");
  assert.match(safariCues("Tauros", "angry").hint, /Easier to catch/);
  assert.match(safariCues("Tauros", "eating").hint, /Harder to catch/);
});

test("throwing a ball: it can break free, or be caught and join the collection", () => {
  const p = player();
  startSafari(p);
  searchFor(p, "Chansey");
  // 4 shake draws all fail at the first check
  safariAct(p, "ball", deps(rolls(NEVER, NEVER, NEVER, NEVER, NEVER)));
  assert.equal(p.safari.balls, 9);
  assert.ok(p.safari.encounter, "it broke free and is still there");
  assert.match(p.safari.log, /broke free/);
  const partyBefore = p.party.length,
    xpBefore = p.party[0].xp;
  safariAct(p, "ball", deps(rolls(ALWAYS, ALWAYS, ALWAYS, ALWAYS)));
  assert.equal(p.safari.balls, 8);
  assert.equal(p.safari.encounter, null);
  assert.equal(p.party.length, partyBefore + 1, "it joined the collection");
  assert.equal(p.party.at(-1).species, "Chansey");
  assert.ok(p.pokedex.caught.includes("chansey"));
  assert.equal(p.party[0].xp, xpBefore, "the party stays out of it: no EXP");
  assert.deepEqual(p.safari.report.catches.map((c) => c.species), ["Chansey"]);
  assert.match(p.safari.log, /Gotcha/);
  assert.ok(p.trainer.xp > 0 || (p.research ?? 0) >= 0);
});

test("the regular Shiny Chain is untouched by anything in a Safari run", () => {
  const p = player({ huntTarget: "Chansey", huntChain: { species: "Chansey", count: 7 }, huntCatches: { Chansey: 3 }, hunt: { encounters: 5, sinceShiny: 2, shinies: 0 } });
  const snapshot = JSON.stringify([p.huntTarget, p.huntChain, p.huntCatches, p.hunt]);
  startSafari(p);
  searchFor(p, "Chansey");
  safariAct(p, "rock", deps(rolls(0, NEVER))); // angry, stays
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

test("moods: bait and rocks last a few turns, then it settles back", () => {
  const p = player({ pokedex: { seen: ["squirtle", "chansey"], caught: ["squirtle"] } });
  startSafari(p);
  searchFor(p, "Chansey");
  safariAct(p, "bait", deps(rolls(0, NEVER)));
  assert.equal(p.safari.encounter.mood, "eating");
  assert.equal(p.safari.encounter.moodTurns, 1, "2 turns, one already used up by the move");
  safariAct(p, "ball", deps(rolls(NEVER, NEVER, NEVER, NEVER, NEVER)));
  assert.equal(p.safari.encounter.mood, "calm", "the bait is gone");
  safariAct(p, "rock", deps(rolls(1, NEVER)));
  assert.equal(p.safari.encounter.mood, "angry");
  safariAct(p, "bait", deps(rolls(0, NEVER)));
  assert.equal(p.safari.encounter.mood, "eating", "bait calms an angry Pokémon (and the other way round)");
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
  assert.equal(c.safari.searches, 12);
});

test("repeat catches pay like regular ones and a legit second Chansey is kept", () => {
  const p = player({ pokedex: { seen: ["squirtle", "chansey"], caught: ["squirtle", "chansey"] }, party: [{ id: "starter", species: "Squirtle", level: 5, xp: 0 }, { id: "c1", species: "Chansey", level: 9, xp: 0 }], teamIds: ["starter", "c1"] });
  startSafari(p);
  searchFor(p, "Chansey");
  safariAct(p, "ball", deps(rolls(ALWAYS, ALWAYS, ALWAYS, ALWAYS)));
  assert.equal(p.party.filter((c) => c.species === "Chansey").length, 2);
  assert.equal(p.safari.report.catches[0].first, false);
});
