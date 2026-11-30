import test from 'node:test';
import assert from 'node:assert/strict';
import findings from '../shared/data/johto-special-finds.json' with { type: 'json' };
import { speciesData } from '../shared/game-data.js';
import { areaFor, areasOf } from '../shared/expeditions.js';
import { SWARM_SPECIES, SWARM_CHANCE, swarmFor, swarmAt, wildEncounter } from '../shared/swarms.js';

const DAY = 86400000;
const noon = Date.UTC(2026, 10, 30, 12);
const player = (extra = {}) => ({ simulated: true, tzOffset: 0, regionsOpen: ['johto', 'hoenn', 'sinnoh'], ...extra });

test('every swarm species is a real Pokémon and each region has a pool', () => {
  for (const region of ['kanto', 'johto', 'hoenn', 'sinnoh']) {
    assert.ok(SWARM_SPECIES[region]?.length >= 3, `${region} needs swarm species`);
    for (const { species, methods } of SWARM_SPECIES[region]) {
      assert.ok(speciesData(species), `${species} is not in the roster`);
      assert.ok(methods.length);
    }
  }
});

test('swarms are no longer rare finds', () => {
  assert.equal(Object.values(findings.areas).flat().filter((e) => e.sources.includes('swarm')).length, 0);
  for (const [id, species] of [['johto-route-34', 'Ralts'], ['johto-route-45', 'Swablu'], ['johto-violet-city', 'Whiscash']]) {
    assert.ok(!areaFor(id).tables.some((t) => t.slots.some((s) => s.species === species)), `${species} should not be a rare find at ${id}`);
  }
});

test('a region has one swarm a day, on a route with the right method, the same all day', () => {
  for (const region of ['kanto', 'johto', 'hoenn', 'sinnoh']) {
    const seen = new Set();
    for (let d = 0; d < 40; d++) {
      const s = swarmFor(player(), region, noon + d * DAY);
      assert.ok(s, `${region} day ${d}`);
      seen.add(s.area);
      const area = areaFor(s.area);
      assert.ok(/route-\d+/.test(s.area));
      assert.equal(area.region, region);
      assert.ok(area.tables.some((t) => s.methods.includes(t.method)));
      assert.deepEqual(swarmFor(player(), region, noon + d * DAY + 3 * 3600000), swarmFor(player(), region, noon + d * DAY - 3 * 3600000));
      assert.ok(s.minLevel <= s.maxLevel);
    }
    assert.ok(seen.size > 3, `${region} swarms should move between routes`);
  }
});

test('the day follows the player clock', () => {
  const west = player({ tzOffset: 480 }), east = player({ tzOffset: -600 });
  const t = Date.UTC(2026, 10, 30, 20, 0);
  assert.notDeepEqual(swarmFor(west, 'johto', t), swarmFor(east, 'johto', t), 'different calendar days can swarm differently');
});

test('swarms only crowd routes the player has opened', () => {
  const fresh = { tzOffset: 0, badges: [], regions: ['kanto'] };
  const open = new Set(areasOf('kanto').filter((a) => /^route-\d+$/.test(a.id)).map((a) => a.id));
  for (let d = 0; d < 20; d++) {
    const s = swarmFor(fresh, 'kanto', noon + d * DAY);
    if (s) assert.ok(open.has(s.area));
  }
  assert.equal(swarmFor(fresh, 'sinnoh', noon), null);
});

test('swarm encounters replace about 40% of draws on the route and nothing elsewhere', () => {
  const p = player();
  const s = swarmFor(p, 'johto', noon);
  const method = s.methods[0];
  let rng = 12345;
  const rand = (n) => { rng = (Math.imul(rng, 1103515245) + 12345) >>> 0; return (rng >>> 8) % n; };
  let swarmed = 0;
  const N = 2000;
  for (let i = 0; i < N; i++) {
    const found = wildEncounter(s.area, rand, { player: p, method, now: noon });
    if (found.swarm) {
      swarmed++;
      assert.equal(found.species, s.species);
      assert.ok(found.level >= s.minLevel && found.level <= s.maxLevel);
    }
  }
  assert.ok(Math.abs(swarmed / N - SWARM_CHANCE) < 0.05, `got ${swarmed / N}`);
  const other = areasOf('johto').find((a) => /route-\d+/.test(a.id) && a.id !== s.area && a.methods.includes('land'));
  for (let i = 0; i < 200; i++) assert.ok(!wildEncounter(other.id, rand, { player: p, method: 'land', now: noon }).swarm);
  assert.equal(swarmAt(p, other.id, noon), null);
});

test('a hunt target or Repel can keep a swarm away', () => {
  const p = player();
  const s = swarmFor(p, 'johto', noon);
  const method = s.methods[0];
  const always = () => 0;
  assert.ok(wildEncounter(s.area, always, { player: p, method, now: noon }).swarm);
  const area = areaFor(s.area);
  const other = area.tables.find((t) => t.method === method).slots[0].species;
  assert.ok(!wildEncounter(s.area, always, { player: p, method, target: other, now: noon }).swarm);
  assert.ok(wildEncounter(s.area, always, { player: p, method, target: s.species, now: noon }).swarm);
  // A Repel stronger than the swarm falls through to the ordinary draw (which says what it always says).
  assert.throws(() => wildEncounter(s.area, always, { player: p, method, minLevel: s.maxLevel + 1, now: noon }), /Repel/);
});
