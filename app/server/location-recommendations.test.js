import test from 'node:test';
import assert from 'node:assert/strict';
import { areasOf } from '../shared/expeditions.js';
import { journeyChapters } from '../shared/location-journey.js';
import { recommendLocations } from '../shared/location-recommendations.js';
import { areaUnlocked } from '../shared/trainer-progress.js';
import { regionBadges } from '../shared/region-progress.js';

const player = (simulated, badges = []) => ({
  simulated, badges, regionsOpen: ['johto', 'hoenn', 'sinnoh'],
  pokedex: { caught: [] }, trainer: { xp: 0 }, party: [], teamIds: [],
  trainerBattles: { rival: { done: [] }, trainers: {} },
});
const recommend = (p, region, favorites = []) => {
  const places = areasOf(region), journey = journeyChapters(places, region);
  const firstMissing = regionBadges(region).findIndex(b => !p.badges.includes(b.id));
  return recommendLocations({ player: p, places, journey, currentLeg: firstMissing < 0 ? 8 : firstMissing, favorites, explored: () => false });
};

test('recommendations follow regional badge locks even in simulated accounts', () => {
  for (const simulated of [false, true]) for (const region of ['kanto', 'johto', 'hoenn', 'sinnoh']) {
    for (const count of [0, 1, 4, 8]) {
      const p = player(simulated, regionBadges(region).slice(0, count).map(b => b.id));
      const results = recommend(p, region);
      assert.ok(results.length, `${region}, ${count} badges should have suggestions`);
      for (const [area] of results) assert.ok(areaUnlocked({ ...p, simulated: false }, area), `${area.id} is locked with ${count} badges`);
    }
  }
});

test('new Sinnoh trainers are not sent to Victory Road or postgame areas, even if pinned', () => {
  const p = player(true);
  const results = recommend(p, 'sinnoh', ['sinnoh-victory-road', 'sinnoh-stark-mountain']);
  assert.ok(!results.some(([area]) => ['sinnoh-victory-road', 'sinnoh-stark-mountain'].includes(area.id)));
  const firstLeg = new Set(journeyChapters(areasOf('sinnoh'), 'sinnoh')[0].areas.map(a => a.id));
  assert.ok(firstLeg.has(results[0][0].id));
});
