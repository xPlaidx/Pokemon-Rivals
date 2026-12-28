// One candidate per type and area. Maximize types covered, then minimize the
// number of fallback sites, then spread the conditions across regions.
// Each state retains the best assignment for its type and region masks.
export function pickRegionalSites(kinds, regions, candidates) {
  const typeIndex = new Map(kinds.map((kind, i) => [kind, 1 << i]));
  const regionIndex = new Map(regions.map((region, i) => [region, 1 << i]));
  const optionsByArea = new Map();
  for (const option of candidates) {
    if (!typeIndex.has(option.kind) || !regionIndex.has(option.region) || option.blocked) continue;
    let options = optionsByArea.get(option.areaId);
    if (!options) optionsByArea.set(option.areaId, options = []);
    options.push(option);
  }
  const keyOf = (types, places) => types * (1 << regions.length) + places;
  let states = new Map([[0, { types: 0, places: 0, fallback: 0, rank: 0, picks: [] }]]);
  for (const options of optionsByArea.values()) {
    const next = new Map(states);
    for (const state of states.values()) for (const option of options) {
      const bit = typeIndex.get(option.kind);
      if (state.types & bit) continue;
      const types = state.types | bit, places = state.places | regionIndex.get(option.region);
      const key = keyOf(types, places), old = next.get(key);
      const fallback = state.fallback + Number(!!option.fallback), rank = state.rank + (option.rank ?? 0);
      if (old && (old.fallback < fallback || (old.fallback === fallback && old.rank <= rank))) continue;
      next.set(key, { types, places, fallback, rank, picks: [...state.picks, option] });
    }
    states = next;
  }
  const count = n => { let c = 0; while (n) { n &= n - 1; c++; } return c; };
  return [...states.values()].sort((a,b) => b.picks.length-a.picks.length ||
    a.fallback-b.fallback || count(b.places)-count(a.places) || a.rank-b.rank)[0].picks;
}
