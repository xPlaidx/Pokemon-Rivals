import { SPECIES_RANK_POINTS, SPECIES_TOP_LEVEL } from "../shared/field-research.js";
import { speciesLabel } from "../shared/game-data.js";

export function speciesGoalRow(view) {
  const ready = view.ready > 0;
  // The final rank needs both enough points and a high-level family member.
  // Once the points are met, show the remaining level requirement instead.
  const needsLevel = !ready && view.rank < view.ranks && !view.raised &&
    view.next === SPECIES_RANK_POINTS.at(-1) && view.points >= view.next;
  return {
    id: "species-research",
    rowKey: `species:${view.family}`,
    title: `${speciesLabel(view.family)} research`,
    text: ready ? "Claim your research rewards" : needsLevel
      ? `Raise one to Lv. ${SPECIES_TOP_LEVEL}` : `Reach ${view.next} research points`,
    value: needsLevel ? view.level : view.points,
    target: ready ? SPECIES_RANK_POINTS[view.claimed] : needsLevel ? SPECIES_TOP_LEVEL : view.next,
    ready,
  };
}

// Session state for the Home preview only. The full Goals page still owns every reward and milestone.
const keyOf = (row) => row.rowKey || row.id;
const ratio = (row) => Math.min(1, row.value / row.target);
const ROSTER_SIZE = 6;

export function advanceHomeGoals(previous, candidates, { visit = false } = {}) {
  const valid = candidates.filter((row) => !row.done && !row.claimedOut &&
    Number.isFinite(row.value) && Number.isFinite(row.target) && row.target > 0);
  const goals = valid.filter((row) => !row.ready && row.value < row.target);
  const values = new Map(goals.map((row) => [keyOf(row), row.value]));
  const recent = previous ? goals
    .filter((row) => row.value > (previous.values.get(keyOf(row)) ?? 0))
    .sort((a, b) => ratio(b) - ratio(a))
    .map(keyOf) : [];
  const advancing = recent.length ? recent : visit ? [] : previous?.advancing || [];
  const rotation = (previous?.rotation ?? -1) + (visit || !previous ? 1 : 0);
  const ranked = [...goals].sort((a, b) => ratio(b) - ratio(a) || keyOf(a).localeCompare(keyOf(b)));
  const started = ranked.filter((row) => row.value > 0);
  const unstarted = ranked.filter((row) => row.value <= 0);
  const rows = [];
  function pick(pool, offset = 0) {
    const shortlist = pool.filter((row) => !rows.includes(row)).slice(0, ROSTER_SIZE);
    if (shortlist.length) rows.push(shortlist[(rotation + offset) % shortlist.length]);
  }
  function pickProgress(offset = 0) {
    const mostRecent = advancing.map((key) => started.find((row) => keyOf(row) === key)).find(Boolean);
    if (mostRecent && !rows.includes(mostRecent)) rows.push(mostRecent);
    else pick(started, offset);
  }
  if (started.length && rows.length < 2) pickProgress();
  if (rows.length < 2) {
    if (started.length > 1) pick(started, 1);
    else if (!rows.length) {
      pick(unstarted);
      pick(unstarted, 1);
    }
  }
  return { values, advancing, rotation, rows, readyCount: valid.filter((row) => row.ready).length };
}
