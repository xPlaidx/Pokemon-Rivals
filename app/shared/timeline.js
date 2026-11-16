// The trainer's timeline: notable moments, newest last in the save (the page shows newest first). Each entry
// is { at, kind, ...facts }; the page words them, so the wording can change without touching saves.
// Kinds: start, dex (first catch of a species), shiny, hatch, evolve, level (Trainer level), badge,
// champion, trade, pokerus.
export const TIMELINE_MAX = 300;
export function logMoment(p, kind, facts = {}, now = Date.now()) {
  if (!p) return;
  p.timeline ??= [];
  // While an idle expedition settles, its moments are dated to the expedition's end (the same on every engine).
  p.timeline.push({ at: p.momentClock ?? now, kind, ...facts });
  if (p.timeline.length > TIMELINE_MAX) p.timeline.splice(0, p.timeline.length - TIMELINE_MAX);
}
// Saves from before the timeline get a first entry saying when it began.
export function ensureTimeline(p, now = Date.now()) {
  if (p && !p.timeline?.length) p.timeline = [{ at: now, kind: "start" }];
  return p?.timeline || [];
}
