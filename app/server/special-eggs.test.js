import test from "node:test";
import assert from "node:assert/strict";
import { SPECIAL_EGG_MIN, SPECIAL_EGG_MAX, specialEggTarget, addEgg, hatchEgg, ensureEggs, ensureEggState, specialEggSpecies, dismissSpecialEgg, sellEgg, DAY_MS } from "../shared/eggs.js";
import { speciesData } from "../shared/game-data.js";
import { createGuestClient, GUEST_KEY } from "../src/guest.js";
import { setup } from "./test-support/hoenn-journey.js";
import { eggReceivedNotice } from "../src/egg-notice.js";
const now = Date.now();
const player = () => ({ name: "EggQA", regionsOpen: [], party: [], teamIds: [], pokedex: { seen: [], caught: [] } });
const ordinary = p => {
  const egg = addEgg(p, { species: "Pidgey", exactSpecies: true, tier: "common", now });
  return hatchEgg(p, egg, now);
};
const hatch = (p, n) => { for (let i = 0; i < n; i++) ordinary(p); };
const specials = p => p.eggs.list.filter(e => e.special);
// Hatches until another Special Egg arrives and says how many hatches that took.
const untilSpecial = p => {
  const had = p.eggs?.list.filter(e => e.special).length || 0;
  let n = 0;
  do { ordinary(p); n++; } while (specials(p).length === had && n <= SPECIAL_EGG_MAX);
  assert.equal(specials(p).length, had + 1);
  return n;
};
const inRange = n => assert.ok(n >= SPECIAL_EGG_MIN && n <= SPECIAL_EGG_MAX, `${n} hatches`);
const register = (p, names) => p.pokedex.caught.push(...names.map(n => speciesData(n).id));
const complete = p => register(p, [...specialEggSpecies(p, { includeReserved: true }), "Hitmonlee", "Hitmonchan", "Hitmontop"]);

test("a hidden number of ordinary hatches awards one persistent mystery egg, and Special hatches do not advance it", () => {
  const p = player(); inRange(untilSpecial(p));
  assert.equal(p.eggs.specialHatchProgress, 0);
  assert.equal(p.eggs.specialDiscoveries[0].eggId, specials(p)[0].id);
  const restored = JSON.parse(JSON.stringify(p)); ensureEggs(restored, now);
  assert.equal(specials(restored).length, 1);
  assert.equal(restored.eggs.specialHatchTarget, p.eggs.specialHatchTarget);
  hatchEgg(restored, specials(restored)[0], now);
  assert.equal(restored.eggs.specialHatchProgress, 0);
  assert.equal(restored.eggs.hatched.at(-1).special, true);
  inRange(untilSpecial(restored));
});

test("the number of hatches between Special Eggs varies", () => {
  const gaps = new Set();
  for (let i = 0; i < 25; i++) { const n = untilSpecial(player()); inRange(n); gaps.add(n); }
  assert.ok(gaps.size > 1);
});

test("waits run from 10 to 20 hatches and lean slightly towards the shorter ones", () => {
  const counts = {};
  for (let roll = 0; roll < 110; roll++) {
    const n = specialEggTarget(() => roll);
    counts[n] = (counts[n] || 0) + 1;
  }
  assert.deepEqual(counts, { 10: 15, 11: 14, 12: 13, 13: 12, 14: 11, 15: 10, 16: 9, 17: 8, 18: 7, 19: 6, 20: 5 });
});

test("old saves start without retroactive awards; repeated settlement cannot hatch or award twice", () => {
  const p = player(); p.eggs = { hatchedTotal: 200 };
  ensureEggs(p, now); assert.equal(p.eggs.specialHatchProgress, 0); assert.equal(specials(p).length, 0);
  const egg = addEgg(p, { species: "Pidgey", tier: "common", now });
  hatchEgg(p, egg, now); const after = JSON.stringify(p);
  assert.throws(() => hatchEgg(p, egg, now), /not found/); assert.equal(JSON.stringify(p), after);
});

test("all acquisition sources count, but an unhatched or sold egg does not", () => {
  const p = player();
  for (const source of ["reward", "idle", "daycare"]) {
    const egg = addEgg(p, { species: "Pidgey", tier: "common", source, now });
    hatchEgg(p, egg, now);
  }
  const sold = addEgg(p, { species: "Pidgey", tier: "common", now }); sellEgg(p, sold.id);
  addEgg(p, { species: "Pidgey", tier: "common", now });
  assert.equal(p.eggs.specialHatchProgress, 3);
});

test("permanent family registration excludes duplicates, including evolved, released and selected starters", () => {
  const p = player(); register(p, ["Venusaur", "Omastar", "Kabutops", "Snorlax"]);
  p.party.push({ id: "starter", species: "Charmander" });
  const pool = specialEggSpecies(p);
  for (const n of ["Bulbasaur", "Charmander", "Omanyte", "Kabuto", "Snorlax", "Eevee", "Pikachu", "Treecko", "Chikorita"]) assert.ok(!pool.includes(n), n);
  for (const n of ["Squirtle", "Porygon", "Aerodactyl", "Tyrogue"]) assert.ok(pool.includes(n), n);
  // Lapras (surfs on Routes 19 to 21) and Mr. Mime (Route 2) can now be found in the wild, so they are no longer Special Egg species.
  for (const n of ["Lapras", "Mr. Mime"]) assert.ok(!pool.includes(n), n);
});

test("Tyrogue remains eligible until every available Hitmon branch is registered", () => {
  const p = player(); register(p, ["Tyrogue", "Hitmonlee"]);
  assert.ok(specialEggSpecies(p).includes("Tyrogue"));
  register(p, ["Hitmonchan", "Hitmontop"]);
  assert.ok(!specialEggSpecies(p).includes("Tyrogue"));
});

test("pending Special Eggs reserve different families and cannot be sold", () => {
  const p = player(); for (let i = 0; i < 3; i++) untilSpecial(p);
  assert.equal(specials(p).length, 3);
  assert.equal(new Set(specials(p).map(e => e.species)).size, 3);
  const before = JSON.stringify(p);
  assert.throws(() => sellEgg(p, specials(p)[0].id), /cannot be sold/);
  assert.equal(JSON.stringify(p), before);
});

test("awards stop on completion, do not bank hatches, and resume with only unlocked families", () => {
  const p = player(); complete(p); assert.deepEqual(specialEggSpecies(p), []);
  hatch(p, 30); assert.equal(specials(p).length, 0); assert.equal(p.eggs.specialHatchProgress, 0);
  p.regionsOpen.push("johto");
  assert.ok(specialEggSpecies(p).includes("Chikorita")); assert.ok(!specialEggSpecies(p).includes("Treecko"));
  inRange(untilSpecial(p));
  assert.ok(specialEggSpecies(p, { includeReserved: true }).includes(specials(p)[0].species));
  complete(p); p.regionsOpen.push("hoenn");
  assert.ok(specialEggSpecies(p).includes("Treecko"));
});

test("Marill/Wobbuffet family aliases do not remain eligible forever", () => {
  const p = player(); p.regionsOpen.push("johto");
  register(p, ["Azumarill", "Wobbuffet"]);
  assert.ok(!specialEggSpecies(p).includes("Marill"));
  assert.ok(!specialEggSpecies(p).includes("Wobbuffet"));
});

test("a family obtained while a Special Egg waits is replaced by an available missing family", () => {
  const p = player(); untilSpecial(p); const egg = specials(p)[0];
  // Complete the chosen family, including all Hitmon branches if it was Tyrogue.
  register(p, [egg.species, "Hitmonlee", "Hitmonchan", "Hitmontop"]);
  const alternatives = specialEggSpecies(p);
  const born = hatchEgg(p, egg, now);
  assert.ok(alternatives.includes(born.species));
});

test("Special discovery acknowledgements are idempotent and do not remove the egg", () => {
  const p = player(); untilSpecial(p); const id = specials(p)[0].id;
  dismissSpecialEgg(p, "unrelated"); assert.equal(p.eggs.specialDiscoveries.length, 1);
  dismissSpecialEgg(p, id); dismissSpecialEgg(p, id);
  assert.equal(p.eggs.specialDiscoveries.length, 0); assert.equal(specials(p).length, 1);
});

test("Guest settlement awards once, persists discovery, and ignores a requested species on acknowledgement", () => {
  const { store } = setup(); const raw = JSON.parse(store.getItem(GUEST_KEY)); const p = raw.player;
  ensureEggState(p); p.eggs.specialHatchProgress = SPECIAL_EGG_MAX - 1;
  const egg = addEgg(p, { species: "Pidgey", tier: "common", now: now - 2 * DAY_MS });
  egg.since = now - 2 * DAY_MS;
  store.setItem(GUEST_KEY, JSON.stringify(raw));
  let client = createGuestClient(store); const first = client.api("me");
  assert.equal(specials(first).length, 1);
  const id = specials(first)[0].id;
  client = createGuestClient(store); assert.equal(specials(client.api("me")).length, 1);
  const after = client.api("eggs/special-seen", { eggId: id, species: "Mew", tier: "legendary" });
  assert.equal(after.eggs.specialDiscoveries.length, 0); assert.equal(specials(after)[0].id, id);
  assert.notEqual(specials(after)[0].species, "Mew");
});

test("special discovery does not also produce an ordinary egg receipt toast", () => {
  const p = player(); const data = new Map(); const storage = { getItem: k => data.get(k), setItem: (k, v) => data.set(k, v) }; const seen = new Map();
  ensureEggState(p); p.eggs.specialHatchTarget = SPECIAL_EGG_MIN;
  hatch(p, SPECIAL_EGG_MIN - 1); eggReceivedNotice(p, "guest", storage, seen);
  ordinary(p); const notice = eggReceivedNotice(p, "guest", storage, seen);
  assert.match(notice.text, /received an egg/);
  assert.equal(eggReceivedNotice(p, "guest", storage, seen), null);
});
