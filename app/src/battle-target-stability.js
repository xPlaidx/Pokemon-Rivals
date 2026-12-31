// Fallback for older servers and local battles. Ignore HP/status updates, ready
// flags, unrelated UI state, and array ordering of the advertised move targets.
const monKey = mon => mon && [mon.id, mon.name, mon.species, mon.form, mon.gender, !!mon.shiny, !!mon.fainted, mon.hp === 0];
export const orderedBattleSeats = seats => [...(seats || [])].sort((a, b) => String(a.side).localeCompare(String(b.side)));
export function battleDecisionKey(battle, roomId) {
  if (battle.choiceVersion) return `${roomId}:${battle.choiceVersion}`;
  return JSON.stringify([roomId, battle.turn, battle.request?.forceSwitch, battle.request?.active,
    (battle.selfActive || [battle.self]).map(monKey), (battle.opponentActive || [battle.opponent]).map(monKey),
    orderedBattleSeats(battle.seats).map(s => [s.side, s.out, monKey(s.active)]),
    [...(battle.foes || []), ...(battle.allies || [])].map(s => [s.side, s.loc]).sort(),
    battle.request?.side?.pokemon?.map(m => [m.ident, m.active, /\\bfnt\\b/.test(m.condition || "")]),
  ]);
}
