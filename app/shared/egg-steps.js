// Walking helps eggs hatch. The iPhone counts steps (Motion & Fitness); the app sends what it counted since the last
// time, and every egg that was in an incubator during that stretch gains incubation time: 1,000 steps = 1 hour, with up
// to 20,000 steps counting each day. Steps only ever add time an egg would have needed anyway, and a window of time is
// never counted twice. (A phone's step count cannot be checked by the server, so the daily cap keeps it modest.)
import { gameDay } from "./reset-clock.js";
import { ensureEggState, eggSpeedFor, HOUR } from "./eggs.js";
export const STEPS_PER_HOUR = 1000;
export const DAILY_STEP_CAP = 20000;
export const MAX_STEP_WINDOW_MS = 3 * 24 * HOUR;
const MAX_STEPS_PER_REQUEST = 100000;
const dayOf = gameDay;

export function ensureStepState(p, now = Date.now()) {
  const state = ensureEggState(p);
  const s = (state.steps ||= {});
  s.syncedTo ??= null;
  if (s.day !== dayOf(now)) { s.day = dayOf(now); s.today = 0; }
  s.today ??= 0;
  s.total ??= 0;
  s.savedMs ??= 0;
  return s;
}
// What the Eggs screen shows about walking.
export function stepSummary(p, now = Date.now()) {
  const s = ensureStepState(structuredClone({ eggs: p.eggs || {} }), now);
  return { today: s.today, cap: DAILY_STEP_CAP, total: s.total, savedMs: s.savedMs, syncedTo: s.syncedTo, perHour: STEPS_PER_HOUR };
}
// `body` is { steps, from, to } (milliseconds): the steps the phone counted between `from` and `to`.
// Returns what was credited.
export function applyEggSteps(p, body, now = Date.now()) {
  const steps = Number(body?.steps), from = Number(body?.from), to = Number(body?.to);
  if (![steps, from, to].every(Number.isFinite) || !Number.isInteger(steps) || steps < 0 || steps > MAX_STEPS_PER_REQUEST)
    throw Error("That is not a step count.");
  if (to < from || to > now + 60000 || to - from > MAX_STEP_WINDOW_MS) throw Error("That step window is not valid.");
  const state = ensureEggState(p), s = ensureStepState(p, now);
  const start = s.syncedTo == null ? from : Math.max(from, s.syncedTo);
  const end = Math.min(to, now);
  if (end <= start || steps === 0) {
    s.syncedTo = Math.max(s.syncedTo ?? 0, end);
    return { credited: 0, savedMs: 0, capped: false };
  }
  // Only the part of the window that has not been counted yet.
  const usable = Math.round((steps * (end - start)) / Math.max(1, to - from));
  const room = Math.max(0, DAILY_STEP_CAP - s.today);
  const counted = Math.min(usable, room);
  let saved = 0;
  for (const egg of state.list) {
    if (egg.since == null) continue;
    const eggStart = Math.max(start, egg.since);
    if (eggStart >= end) continue;
    const share = counted * ((end - eggStart) / (end - start));
    const ms = Math.round((share / STEPS_PER_HOUR) * HOUR * eggSpeedFor(p, egg));
    egg.doneMs = (egg.doneMs || 0) + ms;
    saved = Math.max(saved, ms);
  }
  s.syncedTo = end;
  s.today += counted;
  s.total += counted;
  s.savedMs += saved;
  return { credited: counted, savedMs: saved, capped: counted < usable };
}
