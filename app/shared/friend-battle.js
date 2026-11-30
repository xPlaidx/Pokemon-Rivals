export const FRIEND_BATTLE_LEVEL = 50;

// Normalize the battle copy after choosing its owned moves. Changing a stored
// Pokémon's level first could accidentally grant it a different default moveset.
export const friendBattleSet = set => ({
  ...structuredClone(set),
  level: FRIEND_BATTLE_LEVEL,
});

// A friend battle is Singles (1 to 3 Pokémon each) or Doubles (2 to 4 each, two on the field at a time).
export const FRIEND_STYLES = ["singles", "doubles"];
// A three-way battle (1v1v1): three Pokémon each, one on the field at a time. Not a room style yet: it has its own entry points.
export const FFA_TEAM_SIZE = 3;
export const FRIEND_TEAM_SIZE = { singles: { min: 1, max: 3 }, doubles: { min: 2, max: 4 }, ffa: { min: 1, max: 3 } };
