// Format an authoritative engine rejection (or a malformed choice with an
// explicitly empty reason). Do not infer
// hidden trapping abilities from the opponent or bypass the engine's rules.
export function battleChoiceError(battle, sideId, choice, error = battle[sideId]?.choice?.error || "") {
  const forced = Array.isArray(battle[sideId]?.activeRequest?.forceSwitch) && battle[sideId].activeRequest.forceSwitch.some(Boolean);
  const hasSwitch = typeof choice === "string" && choice.split(",").some(part => /^switch /.test(part.trim()));
  // A combined turn can contain both a move and a switch. Only label the
  // switch as the failed action if the engine actually rejected it.
  if (hasSwitch && (!error || /^Can't switch:/i.test(error))) {
    if (/trapped/i.test(error))
      return forced ? "Choose an available replacement Pokémon." : "Your Pokémon is trapped and can’t switch out. Choose a move instead.";
    if (/fainted Pokémon/i.test(error))
      return "That Pokémon has fainted. Choose a healthy teammate.";
    if (/switch to an active Pokémon/i.test(error))
      return "That Pokémon is already in battle. Choose another teammate.";
    if (/only switch in once/i.test(error))
      return "Choose different teammates for each switch.";
    if (/do not have a Pokémon/i.test(error))
      return "That teammate is no longer available. Choose another Pokémon.";
    if (forced) return "Choose an available replacement Pokémon.";
    if (/need a .* response|more (switches|choices)/i.test(error))
      return "Switching isn’t available at this point in the turn. Choose an available action.";
    return "That switch isn’t available right now. Return to Fight or choose another action.";
  }
  return forced ? "Choose an available replacement Pokémon." : "Choose an available move or a healthy teammate.";
}

// Only called after a real engine rejection. Capture its explanation
// before resetting partial picks so the player may safely try again.
export function rejectBattleChoice(battle, sideId, choice) {
  const reason = battleChoiceError(battle, sideId, choice);
  battle[sideId]?.clearChoice?.();
  return reason;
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
