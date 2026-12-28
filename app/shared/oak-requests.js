// Professor Oak's requests: two small asks at a time, each open for 3 days, that
// pay research points and sometimes an item. They are made from what the player
// has not done yet, so they never repeat trivially. One free skip per day.
import { gameDay } from "./reset-clock.js";
import { areasOf, areaFor, tablesFor } from "./expeditions.js";
import { currentRegion } from "./caught-region.js";
import { speciesData } from "./game-data.js";
import { areaUnlocked, trainerLevel, levelCap, unlockedMethods } from "./trainer-progress.js";
import { grantRewards, shownRewards } from "./rewards.js";
import { payInMoney } from "./money.js";
import { requestResearch, boostRepeatableResearch } from "./research-gain.js";
// Oak pays his requests in Pokédollars (worked out from the research value, as before) and also a flat amount of research by difficulty: 25, 50, 75 or 100.
const payRequest = (p, reward) => boostRepeatableResearch({ ...payInMoney(p, reward), research: requestResearch(reward.research || 0) });


export const REQUEST_SLOTS = 2;
export const REQUEST_MS = 3 * 86400000;
const DAY = 86400000;
const dayKey = gameDay;

function seeded(text) {
  let h = 1779033703;
  for (let i = 0; i < text.length; i++) {
    h = Math.imul(h ^ text.charCodeAt(i), 3432918353);
    h = (h << 13) | (h >>> 19);
  }
  let a = h >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const pick = (rand, list) => list[Math.floor(rand() * list.length)];
const idOf = (name) => speciesData(name)?.id;
const speciesIn = (area, p) => [
  ...new Set(tablesFor(area.id, undefined, undefined, p).flatMap((t) => t.slots.map((s) => s.species))),
];
// Species that are uncommon at a location (10% or less of a table's encounters).
export function uncommonAt(areaId, species, p) {
  return tablesFor(areaId, undefined, undefined, p).some((t) => {
    const total = t.slots.reduce((n, s) => n + s.weight, 0) || 1;
    const share = t.slots.filter((s) => s.species === species).reduce((n, s) => n + s.weight, 0) / total;
    return share > 0 && share <= 0.1;
  });
}
const seen = (p) => new Set(p.pokedex?.seen || []);
const caught = (p) => new Set(p.pokedex?.caught || []);
// Places the trainer can reach and has at least one way to find Pokémon at.
const unlocked = (p) =>
  areasOf(currentRegion(p)).filter((a) => a.tables.length && areaUnlocked(p, a) && unlockedMethods(a, p).length);
const kindName = { Route: "route", "City / town": "town", Landmark: "landmark" };

// What each kind of request needs from the player to be possible right now.
const MAKERS = {
  sighting(p, rand) {
    const s = seen(p);
    const options = unlocked(p)
      .map((a) => ({ a, unseen: speciesIn(a, p).filter((n) => !s.has(idOf(n))) }))
      .filter((o) => o.unseen.length);
    if (!options.length) return null;
    const { a, unseen } = pick(rand, options);
    return {
      type: "sighting",
      area: a.id,
      text: `See a Pokémon you have never seen at ${a.name}.`,
      title: "Sighting request",
      watch: unseen.map(idOf),
      target: 1,
      research: 35,
    };
  },
  dexgap(p) {
    const n = caught(p).size;
    if (n >= 150) return null;
    const target = n < 25 ? 1 : n < 80 ? 2 : 3;
    return {
      type: "dexgap",
      title: "Dex gap request",
      text: `Catch ${target === 1 ? "a Pokémon" : `${target} Pokémon`} you have never caught before.`,
      base: n,
      target,
      research: 30 + 10 * target,
    };
  },
  typeloc(p, rand) {
    const options = unlocked(p).flatMap((a) => {
      const types = new Set(speciesIn(a, p).flatMap((n) => speciesData(n)?.types || []));
      return [...types].map((type) => ({ a, type }));
    });
    if (!options.length) return null;
    const { a, type } = pick(rand, options);
    return {
      type: "typeloc",
      title: "Type request",
      area: a.id,
      ptype: type,
      text: `Catch a ${type}-type Pokémon at ${a.name}.`,
      target: 1,
      research: 40,
    };
  },
  level(p, rand) {
    // Only tables the trainer can actually reach (rods and Surf unlock by
    // Trainer level), and never a level above their own level cap.
    const cap = levelCap(p);
    const options = unlocked(p).flatMap((a) =>
      unlockedMethods(a, p).flatMap((m) =>
        tablesFor(a.id, m, undefined, p).flatMap((t) =>
          t.slots.flatMap((s) =>
            (speciesData(s.species)?.types || []).map((type) => ({ type, max: s.maxLevel })),
          ),
        ),
      ),
    ).filter((o) => o.max >= 15);
    if (!options.length) return null;
    const { type, max } = pick(rand, options);
    const lv = Math.max(10, Math.floor((Math.min(max, cap) * 0.8) / 5) * 5);
    return {
      type: "level",
      title: "Level request",
      ptype: type,
      minLevel: lv,
      text: `Defeat a wild Lv. ${lv}+ ${type}-type Pokémon.`,
      target: 1,
      research: 45,
    };
  },
  rarity(p, rand) {
    const options = unlocked(p).filter((a) => speciesIn(a, p).some((n) => uncommonAt(a.id, n, p)));
    if (!options.length) return null;
    const a = pick(rand, options);
    return {
      type: "rarity",
      title: "Rarity request",
      area: a.id,
      text: `Catch an uncommon Pokémon at ${a.name}.`,
      target: 1,
      research: 55,
    };
  },
  habitat(p, rand) {
    if (trainerLevel(p) < 5 && !p.simulated) return null;
    const kinds = [...new Set(unlocked(p).map((a) => a.kind))].filter((k) => kindName[k]);
    if (!kinds.length) return null;
    const kind = pick(rand, kinds);
    return {
      type: "habitat",
      title: "Habitat request",
      kind,
      text: `Finish an idle expedition at a ${kindName[kind]}.`,
      target: 1,
      research: 50,
    };
  },
  evolution(p) {
    if (trainerLevel(p) < 10 && !p.simulated) return null;
    return {
      type: "evolution",
      title: "Evolution request",
      text: "Evolve a Pokémon.",
      target: 1,
      research: 60,
    };
  },
};
const ORDER = Object.keys(MAKERS);
// Easier asks pay a small bonus; harder ones (levels, rarity, habitat, evolution) pay rare things.
const COMMON_BONUS = [
  { items: { rarecandy: 1 } },
  { great: 3 },
  { items: { fire_stone: 1 } },
  { items: { water_stone: 1 } },
  { items: { leaf_stone: 1 } },
  { items: { thunder_stone: 1 } },
];
const RARE_BONUS = [
  { ultra: 2 },
  { ultra: 3 },
  { tickets: 1 },
  { items: { rarecandy: 2 } },
  { ultra: 2, items: { rarecandy: 1 } },
  { items: { maxrevive: 1 } },
  { egg: "uncommon" },
  { egg: "rare" },
];
const HARD = new Set(["level", "rarity", "habitat", "evolution"]);

function make(p, state, now, avoid) {
  const n = (state.counter = (state.counter || 0) + 1);
  const rand = seeded(`${p.trainerId || p.name || ""}:oak:${n}`);
  const open = new Set([...state.slots.map((s) => s.type), avoid].filter(Boolean));
  const types = [...ORDER].sort(() => rand() - 0.5);
  // Prefer a kind of request that is not already open.
  types.sort((a, b) => Number(open.has(a)) - Number(open.has(b)));
  for (const t of types) {
    const base = MAKERS[t](p, rand);
    if (!base) continue;
    const hard = HARD.has(base.type),
      pool = hard ? RARE_BONUS : COMMON_BONUS,
      bonus = rand() < (hard ? 0.7 : 0.4) ? pool[Math.floor(rand() * pool.length)] : null;
    return {
      id: `oak-${n}`,
      ...base,
      value: 0,
      createdAt: now,
      expiresAt: now + REQUEST_MS,
      reward: { research: base.research, ...(bonus || {}) },
      done: false,
      claimed: false,
    };
  }
  return null;
}
export function ensureOakRequests(p, now = Date.now()) {
  const state = (p.oakRequests ??= { slots: [], counter: 0, skipDay: null });
  state.slots = state.slots.filter((r) => r.expiresAt > now);
  let guard = 0;
  while (state.slots.length < REQUEST_SLOTS && guard++ < REQUEST_SLOTS) {
    const r = make(p, state, now);
    if (!r) break;
    state.slots.push(r);
  }
  return state;
}
// How far a request has come. Sightings and Dex gaps are read from the Pokédex.
function progressOf(p, r) {
  if (r.forced) return r.target;
  if (r.type === "sighting") return seen(p).size && r.watch.some((id) => seen(p).has(id)) ? 1 : 0;
  if (r.type === "dexgap") return Math.max(0, caught(p).size - r.base);
  return r.value || 0;
}
export function oakRequestViews(p, now = Date.now()) {
  const state = ensureOakRequests(p, now);
  return state.slots.map((r) => {
    const value = Math.min(r.target, progressOf(p, r));
    return {
      id: r.id,
      type: r.type,
      title: r.title,
      text: r.text,
      value,
      target: r.target,
      done: value >= r.target,
      claimed: r.claimed,
      expiresAt: r.expiresAt,
      reward: shownRewards(p, payRequest(p, r.reward)),
      canSkip: !r.claimed && state.skipDay !== dayKey(now),
    };
  });
}
export function claimOakRequest(p, id, now = Date.now()) {
  const state = ensureOakRequests(p, now),
    r = state.slots.find((x) => x.id === id);
  if (!r) throw Error("That request has expired.");
  if (r.claimed) throw Error("You already claimed this request.");
  if (progressOf(p, r) < r.target) throw Error("Finish the request first.");
  r.claimed = true;
  // Oak pays his requests in Pokédollars (tuned in research points, scaled by badges) and a flat amount of research by difficulty.
  return grantRewards(p, payRequest(p, r.reward));
}
// Simulated (test) accounts can finish every open request at once.
export function simulateOakRequests(p, now = Date.now()) {
  if (!p.simulated) throw Error("Only simulated accounts can do this.");
  const state = ensureOakRequests(p, now);
  for (const r of state.slots) {
    if (r.claimed) continue;
    r.forced = true;
    r.value = r.target;
    r.done = true;
  }
}
export function skipOakRequest(p, id, now = Date.now()) {
  const state = ensureOakRequests(p, now),
    i = state.slots.findIndex((x) => x.id === id);
  if (i < 0) throw Error("That request has expired.");
  if (state.slots[i].claimed) throw Error("That request is already done.");
  if (state.skipDay === dayKey(now)) throw Error("You already skipped a request today.");
  const old = state.slots[i];
  state.slots.splice(i, 1);
  const next = make(p, state, now, old.type);
  state.skipDay = dayKey(now);
  if (next) state.slots.splice(i, 0, next);
}
const bump = (p, match, now = Date.now(), by = 1) => {
  for (const r of p.oakRequests?.slots || []) {
    if (r.claimed || r.done || r.expiresAt < now) continue;
    if (match(r)) {
      r.value = (r.value || 0) + by;
      if (r.value >= r.target) r.done = true;
    }
  }
};
// A wild catch or defeat resolved (active or idle).
export function oakEvent(p, event, now = Date.now()) {
  if (!p?.oakRequests || event.legendary) return;
  const areaId = areaFor(event.area)?.id || event.area,
    types = speciesData(event.species)?.types || [];
  if (event.kind === "catch") {
    bump(p, (r) => r.type === "typeloc" && r.area === areaId && types.includes(r.ptype), now);
    bump(p, (r) => r.type === "rarity" && r.area === areaId && uncommonAt(areaId, event.species, p), now);
  } else if (event.kind === "defeat")
    bump(p, (r) => r.type === "level" && event.level >= r.minLevel && types.includes(r.ptype), now);
}
export function oakIdleResolved(p, region, now = Date.now()) {
  const kind = areaFor(region)?.kind;
  bump(p, (r) => r.type === "habitat" && r.kind === kind, now);
}
export function oakEvolved(p, now = Date.now()) {
  bump(p, (r) => r.type === "evolution", now);
}
