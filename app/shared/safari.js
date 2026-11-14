// The Safari Zone: a short, active expedition where the fun is deciding where to look and how long to risk
// staying with a rare Pokémon. One ticket buys one run (12 searches and 10 Safari Balls). There is no battle:
// the party stays out of it, and the Pokémon's mood is read from cues (Eating, Looks ready to bolt).
// This is kept apart from the regular Shiny Chain on purpose: nothing here breaks or builds a chain, because
// leaving or losing an encounter is part of managing a Safari budget.
import { areaFor } from "./expeditions.js";
import { speciesData } from "./game-data.js";
import { registerDex, assertAreaUnlocked } from "./trainer-progress.js";
import { recordResearch } from "./research-quests.js";
import { awardWildResearch, shinyChance, rollShiny, hasShinyCharm, SHINY_CHARM_MULTIPLIER } from "./trainer-actions.js";
import { spendBudget } from "./active-budget.js";
import { ensureItems } from "./items.js";
import { recordAreaEncounter } from "./area-encounters.js";

export const SAFARI_SEARCHES = 12;
export const SAFARI_BALLS = 10;
export const SAFARI_AREA_ID = "safari-zone";
// The four Safari Zone maps in the Kanto data, and the two ways to look around in each.
export const SAFARI_AREAS = [
  { id: "center", name: "Center", map: "MAP_SAFARI_ZONE_CENTER", note: "The wide middle: a bit of everything." },
  { id: "east", name: "East", map: "MAP_SAFARI_ZONE_EAST", note: "Kangaskhan and Scyther country." },
  { id: "north", name: "North", map: "MAP_SAFARI_ZONE_NORTH", note: "Where Tauros and Chansey roam." },
  { id: "west", name: "West", map: "MAP_SAFARI_ZONE_WEST", note: "Tauros, Kangaskhan and the Nidos." },
];
export const SAFARI_MODES = {
  grass: { label: "Grass", method: "land", verb: "Search the grass" },
  fishing: { label: "Fishing", method: "super-rod", verb: "Cast a line" },
};

export const hasRun = (p) => !!p?.safari && !p.safari.ended;
const must = (p) => {
  if (!hasRun(p)) throw Error("You are not on a Safari run.");
  return p.safari;
};
const nameOf = (species) => speciesData(species)?.name || species;
const idOf = (species) => speciesData(species)?.id;

// ── What can be found ────────────────────────────────────────────────────────────────────────────────────────
export function safariPool(areaId, mode) {
  const area = SAFARI_AREAS.find((a) => a.id === areaId),
    method = SAFARI_MODES[mode]?.method;
  if (!area || !method) throw Error("Choose a Safari area and how to look.");
  return areaFor(SAFARI_AREA_ID).tables.filter((t) => t.map === area.map && t.method === method).flatMap((t) => t.slots);
}
// Each species the area can show, with its share of the encounters, rarest last.
export function safariFinds(areaId, mode) {
  const pool = safariPool(areaId, mode),
    total = pool.reduce((n, s) => n + s.weight, 0),
    by = new Map();
  for (const s of pool) by.set(s.species, (by.get(s.species) || 0) + s.weight);
  return [...by]
    .map(([species, weight]) => {
      const share = weight / total;
      return { species, share, rarity: share >= 0.15 ? "common" : share >= 0.05 ? "uncommon" : "rare" };
    })
    .sort((a, b) => b.share - a.share);
}
const draw = (areaId, mode, randomInt) => {
  const pool = safariPool(areaId, mode),
    sum = pool.reduce((n, s) => n + s.weight, 0);
  let roll = randomInt(sum);
  for (const s of pool) {
    if (roll < s.weight) {
      const level = s.minLevel === s.maxLevel ? s.minLevel : s.minLevel + randomInt(s.maxLevel - s.minLevel + 1);
      return { species: s.species, level };
    }
    roll -= s.weight;
  }
  throw Error("Invalid Safari table.");
};

// ── Catching and fleeing (Emerald's formulas, with the Safari Ball and the Pokémon's mood) ──────────────────
// A Safari Ball is 1.5x. Bait halves the catch rate and rocks double it; the Pokémon is at full health.
export function safariOdds(species, mood = "calm") {
  const rate = Math.floor((speciesData(species).catchRate * 15) / 10);
  let odds = Math.floor(rate / 3);
  if (mood === "eating") odds = Math.floor(odds / 2);
  if (mood === "angry") odds *= 2;
  return odds;
}
// The chance that one Safari Ball catches it (all four shakes succeed).
export function safariCatchChance(species, { mood = "calm", shiny = false } = {}) {
  const odds = safariOdds(species, mood);
  if (odds >= 255) return 1;
  if (!odds) return 0;
  const root = Math.floor(Math.sqrt(Math.floor(Math.sqrt(Math.floor(16711680 / odds)))));
  const check = Math.floor(1048560 / root);
  return Math.min(1, (check / 65536) ** 4 * (shiny ? 2 : 1));
}
// The chance it bolts after each of your moves: faster Pokémon are jumpier; bait calms it, rocks rile it.
export function fleeChance(species, mood = "calm") {
  const speed = speciesData(species)?.baseStats?.spe ?? 60;
  let f = Math.min(0.4, Math.max(0.12, 0.1 + speed / 500));
  if (mood === "eating") f *= 0.3;
  if (mood === "angry") f = Math.min(0.85, f * 2);
  return f;
}
// What the player can see: the mood, and how close it is to running. (The numbers stay hidden.)
export function safariCues(species, mood = "calm") {
  const f = fleeChance(species, mood);
  return {
    mood: mood === "eating" ? "Eating" : mood === "angry" ? "Angry" : "Watching you",
    bolt: f >= 0.45 ? "Looks ready to bolt" : f >= 0.28 ? "Restless" : f <= 0.1 ? "Settled" : "Wary",
    boltLevel: f >= 0.45 ? 3 : f >= 0.28 ? 2 : f <= 0.1 ? 0 : 1,
    hint: mood === "eating" ? "Harder to catch, less likely to leave." : mood === "angry" ? "Easier to catch, more likely to leave." : "",
  };
}
// The shiny chance here ignores the regular chain on purpose (the Shiny Charm still counts).
export const safariShinyChance = (p) => (hasShinyCharm(p) ? Math.min(1, shinyChance(0) * SHINY_CHARM_MULTIPLIER) : shinyChance(0));

// ── The run ──────────────────────────────────────────────────────────────────────────────────────────────────
export function startSafari(p, { now = Date.now() } = {}) {
  if (hasRun(p)) throw Error("You already have a Safari run in progress.");
  assertAreaUnlocked(p, SAFARI_AREA_ID);
  if (!p.simulated) {
    if ((p.tickets || 0) < 1) throw Error("A Safari run needs one Expedition ticket.");
    p.tickets--;
  }
  p.safari = {
    id: `${now.toString(36)}`,
    startedAt: now,
    searches: SAFARI_SEARCHES,
    balls: SAFARI_BALLS,
    area: "center",
    mode: "grass",
    encounter: null,
    log: "You entered the Safari Zone.",
    ended: false,
    report: { catches: [], sightings: [], escaped: [], searches: 0, balls: 0 },
  };
  return p.safari;
}
export function safariSearch(p, { area, mode }, { creature, randomInt }) {
  const run = must(p);
  if (run.encounter) throw Error("Deal with the Pokémon in front of you first.");
  if (run.searches < 1) throw Error("You are out of searches.");
  const found = draw(area, mode, randomInt); // also checks the area and mode
  const mon = creature(found.species, found.level, safariShinyChance(p));
  mon.area = SAFARI_AREA_ID;
  mon.method = SAFARI_MODES[mode].method;
  mon.safari = true;
  run.searches--;
  run.report.searches++;
  run.area = area;
  run.mode = mode;
  // Unfamiliar species are silhouettes until the encounter is over (the same rule as the area sightings).
  const known = !!p.pokedex?.seen?.includes(idOf(found.species));
  run.encounter = { mon, known, mood: "calm", moodTurns: 0, turns: 0, area, mode };
  recordAreaEncounter(p, SAFARI_AREA_ID, found.species, "active");
  run.log = known
    ? mode === "fishing"
      ? `You got a bite! A wild ${nameOf(found.species)} appeared!`
      : `A wild ${nameOf(found.species)} appeared!`
    : mode === "fishing"
      ? "You got a bite! Something is on the line."
      : "Something is moving in the grass!";
  return run;
}
const them = (enc) => (enc.known ? nameOf(enc.mon.species) : "It");
const theirs = (enc) => (enc.known ? nameOf(enc.mon.species) : "The Pokémon");

// Ends the encounter in front of the player, recording how it ended, and ends the run if nothing is left to spend.
function resolve(p, how, caught = false) {
  const run = p.safari,
    enc = run.encounter,
    species = enc.mon.species,
    id = idOf(species);
  run.encounter = null;
  const firstSight = !p.pokedex?.seen?.includes(id);
  registerDex(p, species, caught, false);
  if (caught) run.report.catches.push({ species, shiny: !!enc.mon.shiny, level: enc.mon.level, first: !enc.known });
  else {
    const sighting = firstSight || !enc.known;
    run.report.escaped.push({ species, shiny: !!enc.mon.shiny, level: enc.mon.level, how, sighting });
    if (sighting) run.report.sightings.push({ species });
  }
  if (run.searches < 1 || run.balls < 1) endSafari(p, run.balls < 1 ? "balls" : "searches");
}
export function endSafari(p, reason = "left") {
  const run = p.safari;
  if (!run || run.ended) return run;
  if (run.encounter) {
    const enc = run.encounter,
      species = enc.mon.species;
    run.encounter = null;
    registerDex(p, species, false, false);
    run.report.escaped.push({ species, shiny: !!enc.mon.shiny, level: enc.mon.level, how: "left", sighting: !enc.known });
    if (!enc.known) run.report.sightings.push({ species });
  }
  run.ended = true;
  run.endReason = reason;
  run.log =
    reason === "balls" ? "You are out of Safari Balls. The run is over." : reason === "searches" ? "You are out of searches. The run is over." : "You left the Safari Zone.";
  return run;
}
// Caught: the Pokémon joins the collection. Repeat catches pay like regular ones, and the party gets no EXP.
function award(p, mon) {
  const id = idOf(mon.species);
  const first = !p.pokedex?.caught?.includes(id) && !p.party.some((c) => c.species === mon.species);
  const research = first ? awardWildResearch(p, "firstCatch") : awardWildResearch(p, "catch", { active: true });
  ensureItems(p);
  const candy = first || !spendBudget(p, "items") ? 0 : 1;
  p.items.rarecandy = (p.items.rarecandy || 0) + candy;
  registerDex(p, mon.species, true);
  recordResearch(p, { kind: "catch", species: mon.species, level: mon.level, area: SAFARI_AREA_ID, active: true });
  p.party.push(mon);
  if (p.teamIds && p.teamIds.length < 6) p.teamIds.push(mon.id);
  return { first, research, candy };
}
export function safariAct(p, action, { randomInt }) {
  const run = must(p),
    enc = run.encounter;
  if (!enc) throw Error("There is no Pokémon in front of you. Search first.");
  const mon = enc.mon,
    species = mon.species;
  const chance = (r) => randomInt(100000) / 100000 < r;
  if (action === "leave") {
    run.log = `You left ${them(enc) === "It" ? "it" : nameOf(species)} alone.`;
    resolve(p, "left");
    return run;
  }
  enc.turns++;
  let message = "";
  if (action === "ball") {
    if (run.balls < 1) throw Error("You have no Safari Balls.");
    run.balls--;
    run.report.balls++;
    const odds = safariCatchChance(species, { mood: enc.mood, shiny: mon.shiny });
    // Four shake checks; together they are the catch chance.
    const shake = odds ** 0.25;
    let shakes = 0;
    while (shakes < 4 && chance(shake)) shakes++;
    if (shakes === 4) {
      const r = award(p, mon);
      run.log = `Gotcha! ${nameOf(species)} was caught!` + (r.first ? " New Pokédex entry." : "");
      resolve(p, "caught", true);
      return run;
    }
    message = [`Oh no! ${theirs(enc)} broke free!`, "Aww! It appeared to be caught!", "Aargh! Almost had it!", "Shoot! It was so close, too!"][shakes];
    if (run.balls < 1) {
      run.log = `${message} You are out of Safari Balls.`;
      resolve(p, "noBalls");
      return run;
    }
  } else if (action === "bait") {
    run.report.bait = (run.report.bait || 0) + 1;
    enc.mood = "eating";
    enc.moodTurns = 2 + randomInt(3);
    message = `You tossed some bait. ${them(enc)} began eating!`;
  } else if (action === "rock") {
    run.report.rocks = (run.report.rocks || 0) + 1;
    enc.mood = "angry";
    enc.moodTurns = 2 + randomInt(3);
    message = `You threw a rock. ${them(enc)} got angry!`;
  } else throw Error("Choose Throw Ball, Bait, Rock or Leave.");
  // After your move it may bolt (while its mood from this move is in effect), then the mood wears off a turn.
  if (chance(fleeChance(species, enc.mood))) {
    run.log = `${message} ${theirs(enc)} ran away!`;
    resolve(p, "fled");
    return run;
  }
  if (enc.moodTurns > 0 && --enc.moodTurns === 0) enc.mood = "calm";
  run.log = message;
  return run;
}
export function closeSafari(p) {
  if (p.safari?.ended) p.safari = null;
  return null;
}
