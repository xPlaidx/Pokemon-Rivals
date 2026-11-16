// The three Bag items shown on the Home Bag card. Starred from an item's popup; kept on this phone.
const DEFAULTS = ["basic", "great", "candy"];
const keyFor = (p) => `rivals.home-supplies.v1:${p?.trainerId || p?.name}`;
const EVENT = "rivals:favorites";
// Rare Candy is "candy" on the Home card.
const norm = (id) => (id === "rarecandy" ? "candy" : id);
export function readFavorites(p) {
  try {
    const s = JSON.parse(localStorage.getItem(keyFor(p)));
    if (Array.isArray(s) && s.length === 3 && new Set(s).size === 3) return s;
  } catch {}
  return DEFAULTS;
}
export const isFavorite = (p, id) => readFavorites(p).includes(norm(id));
// Starring puts the item first (the oldest drops off); unstarring fills the gap with a default.
export function toggleFavorite(p, id) {
  id = norm(id);
  let list = readFavorites(p).filter((x) => x !== id);
  if (list.length === 3) list = [id, ...list.slice(0, 2)];
  else list.push(DEFAULTS.find((d) => !list.includes(d) && d !== id) || DEFAULTS.find((d) => !list.includes(d)));
  try {
    localStorage.setItem(keyFor(p), JSON.stringify(list));
  } catch {}
  window.dispatchEvent(new CustomEvent(EVENT));
  return list.includes(id);
}
export function onFavoritesChange(fn) {
  window.addEventListener(EVENT, fn);
  return () => window.removeEventListener(EVENT, fn);
}
