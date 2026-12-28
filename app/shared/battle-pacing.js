// How long battle text takes to type and how long it stays up, shared by the 1v1 arena, double battles and Triples (three-way
// battles). Pure functions of the player's settings so the numbers can be tested. Battle speed (0.5x to 3x) scales everything:
// typing, the time to read a line and the pauses between animations, so slowing it down really slows the whole battle.
export const TEXT_SPEEDS = ["slowest", "slow", "relaxed", "normal", "quick", "fast", "instant"];
// Milliseconds per character at 1x battle speed.
export const TYPE_MS = { slowest: 90, slow: 60, relaxed: 42, normal: 28, quick: 18, fast: 8, instant: 0 };
// A line stays up for this long after it is typed so it can be read: a base plus a little per character.
export const READ_BASE_MS = 650;
export const READ_PER_CHAR_MS = 22;
const TICK_MS = 16;
export const FAINT_ANIMATION_MS = 420;
export const FAINT_PAUSE_MS = 1050;
export const FAINT_HANDOFF_SAVINGS_MS = 290;

// Only the uninterrupted handoff to an already-queued NPC replacement gets a shorter beat.
export function useFaintHandoff(kind, faint, next, { textSpeed = "normal", battleSpeed = 1 } = {}, reduced = false) {
  return !reduced && kind === "trainer" && faint?.kind === "faint" && next?.kind === "switch"
    && !!faint.actor && next.actor === faint.actor && faint.actor !== faint.side
    && battleSpeed >= 1 && ["normal", "quick", "fast", "instant"].includes(textSpeed);
}
const speedOf = (battleSpeed) => (Number(battleSpeed) > 0 ? Number(battleSpeed) : 1);

// How the text is typed out: every `interval` ms, `chars` more characters appear.
export function typeStep(textSpeed, battleSpeed = 1) {
  const per = (TYPE_MS[textSpeed] ?? TYPE_MS.normal) / speedOf(battleSpeed);
  if (!per) return { interval: 0, chars: Infinity };
  return { interval: Math.max(TICK_MS, per), chars: Math.max(1, Math.round(TICK_MS / per)) };
}
export function typeMs(text, textSpeed, battleSpeed = 1) {
  const { interval, chars } = typeStep(textSpeed, battleSpeed);
  const len = String(text || "").length;
  return interval ? Math.ceil(len / chars) * interval : 0;
}
// A pause for an animation or a beat between lines (`ms` at 1x).
export const scaledMs = (ms, battleSpeed = 1) => ms / speedOf(battleSpeed);
// Real milliseconds a line stays up before the next one may replace it.
export function holdMs(text, { textSpeed = "normal", battleSpeed = 1 } = {}, reduced = false, faintHandoff = false) {
  const len = String(text || "").length;
  const read = (READ_BASE_MS - (faintHandoff ? FAINT_HANDOFF_SAVINGS_MS : 0) + len * READ_PER_CHAR_MS) / speedOf(battleSpeed);
  return (reduced ? 0 : typeMs(text, textSpeed, battleSpeed)) + (reduced ? 220 : read);
}
