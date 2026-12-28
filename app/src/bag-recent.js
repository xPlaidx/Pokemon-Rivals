import { idleBallReservation } from "../shared/idle-sessions.js";
import { bagScope } from "./bag-preferences.js";

const own = (obj, key) => Object.prototype.hasOwnProperty.call(obj, key);
const safeCount = (n) => Number.isSafeInteger(n) && n > 0 ? n : 0;

// "Recent" means newly obtained. Snapshot differences also capture rewards and
// purchases made outside the Bag, without changing the server or save format.
export function bagInventory(p) {
  const counts = Object.fromEntries(Object.entries(p.items || {}).map(([id,n])=>[id,safeCount(n)+idleBallReservation(p,id)]).filter(([, n]) => safeCount(n)));
  for (const [id, value] of Object.entries({
    basic: safeCount(p.balls)+idleBallReservation(p,"balls"), great: safeCount(p.great)+idleBallReservation(p,"great"), ultra: safeCount(p.ultra) + idleBallReservation(p, "ultra"), master: p.master,
  })) {
    if (safeCount(value)) counts[id] = value;
  }
  return counts;
}

export function updateBagRecent(previous, counts) {
  if (!previous?.counts || !Number.isSafeInteger(previous.sequence) || previous.sequence < 0 ||
      !previous.ranks || typeof previous.ranks !== "object") {
    // Stock already owned when tracking starts has no known acquisition order.
    return { counts, sequence: 0, ranks: {} };
  }
  const ids = Object.keys(counts);
  if (ids.length === Object.keys(previous.counts).length && ids.every((id) => counts[id] === previous.counts[id])) {
    return previous;
  }
  const gained = ids.filter((id) => counts[id] > (own(previous.counts, id) ? safeCount(previous.counts[id]) : 0));
  const sequence = previous.sequence + Number(gained.length > 0);
  const ranks = gained.length
    ? { ...previous.ranks, ...Object.fromEntries(gained.map((id) => [id, sequence])) }
    : previous.ranks;
  return { counts, sequence, ranks };
}
export function rememberBagInventory(p, storage = globalThis.localStorage) {
  const key = `rivals.bagRecent.v1:${bagScope(p)}`;
  let previous;
  try { previous = JSON.parse(storage?.getItem(key)); } catch {}
  const next = updateBagRecent(previous, bagInventory(p));
  if (next !== previous) {
    try { storage?.setItem(key, JSON.stringify(next)); } catch {}
  }
  return next.ranks;
}
export function recentBagRank(ranks, id) {
  return own(ranks, id) ? safeCount(ranks[id]) : 0;
}
