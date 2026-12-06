// Screens count ready rewards and build quest views on a copy of the player, so drawing never changes the save. Copying a
// big collection takes long enough to make going back feel stuck, so one copy (and each view built from it) is kept per
// player object. A new object from the server or Guest save starts again, as does a new half minute (daily resets and
// expiring requests move with the clock).
const caches = new WeakMap();
export function perPlayer(p, name, build, now = Date.now()) {
  const stamp = Math.floor(now / 30000);
  let cache = caches.get(p);
  if (!cache || cache.stamp !== stamp) caches.set(p, (cache = { stamp, values: new Map() }));
  if (!cache.values.has(name)) cache.values.set(name, build());
  return cache.values.get(name);
}
export const draftOf = (p, now = Date.now()) => perPlayer(p, "draft", () => {
  // Quests need ownership and progression, not a full copy of the static
  // Pokédex entry (learnsets, descriptions, etc.) on every Pokémon.
  const party = p.party?.map(({ referenceData, ...mon }) => mon);
  return structuredClone({ ...p, ...(party ? { party } : {}) });
}, now);
