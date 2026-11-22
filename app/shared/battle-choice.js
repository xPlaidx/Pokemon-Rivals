// Called only after the authoritative engine rejects a choice. Do not infer
// hidden trapping abilities from the opponent or bypass the engine's rules.
export function battleChoiceError(battle, sideId, choice) {
  const error = battle[sideId]?.choice?.error || "";
  if (/^switch /.test(choice)) {
    if (/trapped/i.test(error))
      return "Your Pokémon is trapped and can’t switch out. Choose a move instead.";
    if (/fainted Pokémon/i.test(error))
      return "That Pokémon has fainted. Choose a healthy teammate.";
    if (/active Pokémon/i.test(error))
      return "That Pokémon is already in battle. Choose another teammate.";
    return "That switch isn’t available. Choose a healthy teammate or return to Fight.";
  }
  return "Choose an available move or a healthy teammate.";
}
