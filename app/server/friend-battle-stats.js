// Store lifetime counters alongside a bounded recent history so pruning the
// list never changes a trainer's record. Legacy saves didn't retain formats.
const RECENT_LIMIT = 60;
const has = (obj, key) => Object.hasOwn(obj, key);
const fresh = () => ({ games: [], series: [], totals: { games: {}, series: {}, opponents: {} }, legacy: {} });
const counter = (obj, key, make) => {
  if (!has(obj, key)) Object.defineProperty(obj, key, { value: make(), enumerable: true, configurable: true, writable: true });
  return obj[key];
};
const inc = (byFormat, format, outcome) => {
  const count = counter(byFormat, format, () => ({ wins: 0, losses: 0, draws: 0 }));
  count[outcome === "win" ? "wins" : outcome === "loss" ? "losses" : "draws"]++;
};

const legacyWins = p => Object.fromEntries(Object.entries(p.friendRecords ?? {}).map(
  ([name, { wins, losses }]) => [name, { wins, losses }],
));
export function friendBattleStats(p) {
  return p.friendBattleStats ?? { ...fresh(), legacy: legacyWins(p) };
}

export function recordBattleStat(p, type, record) {
  if (!record.opponents.length) return;
  const stats = p.friendBattleStats ??= { ...fresh(), legacy: legacyWins(p) };
  if (stats[type].some(entry => entry.id === record.id)) return;
  stats[type] = [record, ...stats[type]].slice(0, RECENT_LIMIT);
  inc(stats.totals[type], record.format, record.outcome);
  for (const name of record.opponents) {
    const opponent = counter(stats.totals.opponents, name, () => ({ games: {}, series: {} }));
    inc(opponent[type], record.format, record.versus[name]);
  }
}

export function forgetBattleOpponent(p, name) {
  const stats = p.friendBattleStats;
  if (!stats) return false;
  let changed = has(stats.legacy, name) || has(stats.totals.opponents, name);
  delete stats.legacy[name];
  delete stats.totals.opponents[name];
  for (const type of ["games", "series"]) {
    const old = stats[type].length;
    stats[type] = stats[type].filter(record => !record.opponents.includes(name));
    changed ||= old !== stats[type].length;
  }
  return changed;
}
