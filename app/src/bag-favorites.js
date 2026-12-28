// Ordered Bag favorites, kept on this phone. Home displays only its first 2–3.
const DEFAULTS = ["basic", "great", "candy"];
const keyFor = (p) => `rivals.home-supplies.v1:${p?.trainerId || p?.name}`;
const EVENT = "rivals:favorites";
// Rare Candy is "candy" on the Home card.
const norm = (id) => (id === "rarecandy" ? "candy" : id);
export function readFavorites(p, storage = localStorage) {
  try {
    const saved = JSON.parse(storage.getItem(keyFor(p)));
    if (Array.isArray(saved))
      return [
        ...new Set(
          saved.filter((id) => typeof id === "string" && id).map(norm),
        ),
      ];
  } catch {}
  return [...DEFAULTS];
}
export const isFavorite = (p, id) => readFavorites(p).includes(norm(id));
// New pins lead the list. Unpinning leaves the remaining pins in place.
export function toggleFavorite(p, id, storage = localStorage) {
  id = norm(id);
  const current = readFavorites(p, storage);
  const list = current.includes(id)
    ? current.filter((x) => x !== id)
    : [id, ...current];
  try {
    storage.setItem(keyFor(p), JSON.stringify(list));
  } catch {}
  window.dispatchEvent(new CustomEvent(EVENT));
  return list.includes(id);
}
export function favoriteRank(favorites, id) {
  const index = favorites.indexOf(norm(id));
  return index < 0 ? Infinity : index;
}
export function onFavoritesChange(fn) {
  window.addEventListener(EVENT, fn);
  return () => window.removeEventListener(EVENT, fn);
}
