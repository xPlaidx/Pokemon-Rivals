import test from 'node:test';
import assert from 'node:assert/strict';
import { experienceNeeded, gainExperience, levelUpEvolution } from '../shared/pokemon-growth.js';
import { useGrowthItem } from '../shared/items.js';
import { speciesData, catalog } from '../shared/game-data.js';
import { GEN4_IDS } from '../shared/gen4-species.js';

const trainer = (c, regionsOpen = []) => ({ party: [c], teamIds: [c.id], items: { rarecandy: 3 }, regionsOpen, trainerBattles: { rival: { done: ['champion'] } } });
const mon = (species, level, extra) => ({ id: 'm', species, level, xp: 0, growthVersion: 1, personality: 0, gender: 'M', moveIds: ['tackle'], ...extra });

test('Bidoof evolves into Bibarel from a Rare Candy at level 15 before Sinnoh opens', () => {
  const c = mon('Bidoof', 14), p = trainer(c);
  useGrowthItem(p, c.id, 'rarecandy');
  assert.equal(c.level, 15);
  assert.equal(c.species, 'Bibarel');
  assert.ok(p.evolutionEvents.some((e) => e.to === 'Bibarel'));
});
test('a Bidoof already past level 15 evolves on its next Rare Candy', () => {
  const c = mon('Bidoof', 20), p = trainer(c);
  useGrowthItem(p, c.id, 'rarecandy');
  assert.equal(c.species, 'Bibarel');
});
test('an Everstone still stops a Bidoof from evolving', () => {
  const c = mon('Bidoof', 14, { heldItem: 'everstone' }), p = trainer(c);
  useGrowthItem(p, c.id, 'rarecandy');
  assert.equal(c.species, 'Bidoof');
});
test('battle experience evolves a Bidoof too', () => {
  const c = mon('Bidoof', 14), p = trainer(c);
  gainExperience(p, c, experienceNeeded(c));
  assert.equal(c.species, 'Bibarel');
});
test('every plain level evolution of a Gen 4 species fires from a Rare Candy before Sinnoh opens', () => {
  const missed = [];
  for (const r of Object.values(catalog.pokemon)) {
    if (!GEN4_IDS.has(r.id)) continue;
    for (const e of r.evolutions) {
      if (e.method !== 'level') continue;
      const c = mon(r.name, Number(e.parameter) - 1), p = trainer(c);
      useGrowthItem(p, c.id, 'rarecandy');
      if (c.species === r.name) missed.push(`${r.name} -> ${e.target}`);
    }
  }
  assert.deepEqual(missed, []);
});
test('new Gen 4 evolutions of older species still wait for Sinnoh', () => {
  const stone = speciesData('Roselia').evolutions.find((e) => e.target === 'Roserade');
  assert.equal(stone.region, 'sinnoh');
  const c = mon('Togetic', 30, { friendship: 255 });
  assert.equal(levelUpEvolution(c, 12, trainer(c))?.target, undefined);
});
