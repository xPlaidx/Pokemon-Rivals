// What the Up Next guide has learned about this player, kept on the phone only (never uploaded):
// how often each kind of suggestion was shown and tapped, and which ones were dismissed ("Not now").
import { SNOOZE_MS } from "../shared/guide.js";

const key = (p) => `rivals.guide.v1:${p.trainerId || p.name}`;
const dayKey = (t = Date.now()) => new Date(t).toISOString().slice(0, 10);
function read(p) {
  try {
    return JSON.parse(localStorage.getItem(key(p))) || {};
  } catch {
    return {};
  }
}
function write(p, data) {
  try {
    localStorage.setItem(key(p), JSON.stringify(data));
  } catch {}
}
export const readLearning = (p) => {
  const d = read(p);
  return { kinds: d.kinds || {}, snooze: d.snooze || {} };
};
// Counted once per suggestion per day, so reopening Home does not inflate it.
export function noteShown(p, card) {
  const d = read(p);
  d.seen ||= {};
  if (d.seen[card.id] === dayKey()) return;
  d.seen[card.id] = dayKey();
  // keep the table small
  const ids = Object.keys(d.seen);
  if (ids.length > 60) for (const id of ids.slice(0, ids.length - 60)) delete d.seen[id];
  d.kinds ||= {};
  const k = (d.kinds[card.kind] ||= { shown: 0, taps: 0 });
  k.shown++;
  write(p, d);
}
export function noteTap(p, card) {
  const d = read(p);
  d.kinds ||= {};
  const k = (d.kinds[card.kind] ||= { shown: 0, taps: 0 });
  k.taps++;
  write(p, d);
}
// "Not now": hide this suggestion for a day, and count it against that kind.
export function snoozeCard(p, card, now = Date.now()) {
  const d = read(p);
  d.snooze ||= {};
  d.snooze[card.id] = now + SNOOZE_MS;
  for (const id of Object.keys(d.snooze)) if (d.snooze[id] < now) delete d.snooze[id];
  d.kinds ||= {};
  const k = (d.kinds[card.kind] ||= { shown: 0, taps: 0 });
  k.shown += 2;
  write(p, d);
}
// Days since the app was last opened, worked out once per app session.
export function daysAway(p, now = Date.now()) {
  try {
    const sessionKey = `rivals.guide.away:${p.trainerId || p.name}`;
    const cached = sessionStorage.getItem(sessionKey);
    if (cached !== null) return Number(cached);
    const d = read(p);
    const away = d.lastOpen ? Math.max(0, (now - d.lastOpen) / 86400000) : 0;
    sessionStorage.setItem(sessionKey, String(away));
    d.lastOpen = now;
    write(p, d);
    return away;
  } catch {
    return 0;
  }
}
