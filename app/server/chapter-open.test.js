import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readChapterOpen, writeChapterOpen, chapterKey } from '../src/chapter-open.js';
const store = () => { const m = new Map(); return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, String(v)) }; };
test('open and closed location groups survive a restart, per region', () => {
  const s = store();
  writeChapterOpen(s, { [chapterKey('johto', 0)]: false, [chapterKey('johto', 1)]: true, [chapterKey('kanto', 0)]: true });
  const back = readChapterOpen(s);
  assert.equal(back[chapterKey('johto', 0)], false);
  assert.equal(back[chapterKey('johto', 1)], true);
  assert.equal(back[chapterKey('kanto', 0)], true);
  assert.notEqual(chapterKey('johto', 0), chapterKey('kanto', 0));
});
test('bad saved data reads as empty', () => {
  const s = store();
  s.setItem('rivals.chapterOpen', '[1,2]');
  assert.deepEqual(readChapterOpen(s), {});
  s.setItem('rivals.chapterOpen', '{"a":"x","b":true}');
  assert.deepEqual(readChapterOpen(s), { b: true });
  assert.deepEqual(readChapterOpen({ getItem() { throw new Error('x'); } }), {});
});
