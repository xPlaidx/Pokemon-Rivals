import { MART_CATEGORIES, MART_SORTS } from '../shared/mart-browse.js';
const key = p => `rivals.martPreferences.v1:${p?.guest ? 'guest' : 'account'}:${p?.trainerId || p?.name || 'trainer'}`;
const valid = (choices, value) => choices.some(([id]) => id === value);
export function readMartPreferences(p, initialSection = 'all', storage = globalThis.localStorage) {
  let saved;
  try { saved = JSON.parse(storage?.getItem(key(p))); } catch {}
  const initial = initialSection === 'tms' ? 'tm' : initialSection;
  return {
    category: valid(MART_CATEGORIES, saved?.category) ? saved.category : valid(MART_CATEGORIES, initial) ? initial : 'all',
    sort: valid(MART_SORTS, saved?.sort) ? saved.sort : 'alphabetical',
  };
}
export function writeMartPreferences(p, prefs, storage = globalThis.localStorage) {
  try { storage?.setItem(key(p), JSON.stringify(prefs)); } catch {}
}
