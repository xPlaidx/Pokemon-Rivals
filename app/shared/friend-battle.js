export const FRIEND_BATTLE_LEVEL = 50;

// Normalize the battle copy after choosing its owned moves. Changing a stored
// Pokémon's level first could accidentally grant it a different default moveset.
export const friendBattleSet = set => ({
  ...structuredClone(set),
  level: FRIEND_BATTLE_LEVEL,
});
