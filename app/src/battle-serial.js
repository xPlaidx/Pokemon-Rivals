// The battle screen remembers which events it has already played, and event numbers start again in every battle. So a
// screen must never carry over to another battle. Starting one should give the screen a new key; this catches any path
// that does not: a battle whose event numbers or turn count went backwards is a different battle.
export function nextBattleSerial(previous, battle) {
  const last = battle?.events?.at(-1)?.id;
  if (last == null) return previous;
  const turn = battle.turn || 0;
  const another = previous.last != null && (last < previous.last || turn < previous.turn);
  return { serial: previous.serial + (another ? 1 : 0), last, turn };
}
export const FIRST_SERIAL = { serial: 0, last: null, turn: 0 };
