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

// A choice string: one action for a single battle ("move 2", "switch 3"), or one per active Pokémon for a double battle,
// separated by commas ("move 1 2, switch 3"). A move may name its target: 1 or 2 is a foe, -1 or -2 an ally.
const ACTION = /^(move [1-4]( -?[12])?|switch [1-6]|pass)$/;
// In a double battle a Pokémon's turn may instead be spent on a Bag item: "item <item id> <Pokémon id>", plus the move id for an Ether.
const ITEM_ACTION = /^item [a-z0-9_]{1,40} [A-Za-z0-9_-]{1,64}( [a-z0-9]{1,40})?$/;
export function validBattleChoice(choice, doubles = false) {
  if (typeof choice !== "string" || choice.length > 200) return false;
  const parts = choice.split(",").map((s) => s.trim());
  return parts.length === (doubles ? 2 : 1) && parts.every((s) => ACTION.test(s) || (doubles && ITEM_ACTION.test(s)));
}
