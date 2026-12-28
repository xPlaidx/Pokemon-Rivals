import test from 'node:test';
import assert from 'node:assert/strict';
import findings from '../shared/data/johto-special-finds.json' with { type: 'json' };
import { areaFor, speciesAt } from '../shared/expeditions.js';

test('all imported special encounters are available at their Johto locations', () => {
  for (const [id, entries] of Object.entries(findings.areas)) {
    const area = areaFor(id);
    for (const entry of entries) {
      const tables = area.tables.filter(t => t.method === entry.method);
      assert.ok(tables.length, `${id} has no ${entry.method} table`);
      for (const table of tables) {
        const slots = table.slots.filter(s => s.species === entry.species);
        assert.ok(slots.length, `${entry.species} missing from ${id} ${entry.method}`);
        const total = table.slots.reduce((sum, slot) => sum + slot.weight, 0);
        assert.equal(slots.reduce((sum, slot) => sum + slot.weight, 0) / total, 0.02, `${entry.species} should be a 2% rare find`);
      }
      assert.ok(speciesAt(area).includes(entry.species));
    }
  }
});

test('Johto special finds preserve starter and baby egg exclusivity', () => {
  const excluded = ['Bulbasaur','Charmander','Squirtle','Chikorita','Cyndaquil','Totodile','Treecko','Torchic','Mudkip','Turtwig','Chimchar','Piplup','Elekid','Magby','Bonsly','Mime Jr.','Igglybuff','Happiny'];
  const imported = Object.values(findings.areas).flat().map(e => e.species);
  assert.deepEqual(imported.filter(name => excluded.includes(name)), []);
  assert.ok(areaFor('johto-azalea-town').methods.includes('land'));
});
