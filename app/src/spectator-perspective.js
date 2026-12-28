// Public event actors keep their absolute sides. The existing stages interpret
// them against battle.side, so changing perspective only swaps visible sides.
export function spectatorPerspective(battle, perspective = 0) {
  if (!battle || perspective !== 1) return battle;
  return {
    ...battle, side:"p2",
    self:battle.opponent, opponent:battle.self,
    selfActive:battle.opponentActive, opponentActive:battle.selfActive,
    selfBalls:battle.opponentBalls, opponentBalls:battle.selfBalls,
    selfAvatar:battle.opponentAvatar, opponentAvatar:battle.selfAvatar,
  };
}
