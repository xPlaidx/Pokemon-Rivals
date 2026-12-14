// Actions that stay open during a battle or wild encounter because they cannot touch the active party or the Bag.
// Eggs, the Day Care and the Collection (Pokémon that are not in the party) are managed freely; anything that would
// change the party, or put items into or take items out of the Bag, stays locked until the battle is over.
const ALWAYS = new Set([
  "eggs/steps", "eggs/incubate", "eggs/remove", "eggs/reorder", "eggs/swap", "eggs/sell", "eggs/seen", "eggs/special-seen",
  "daycare/withdraw", "daycare/collect", "daycare/mode", "daycare/review-training", "pokemon/evolution-seen", "thanks/seen", "split/seen", "gen4/seen",
]);
const COLLECTION_ONLY = new Set(["daycare/deposit", "daycare/swap", "pokemon/moves", "pokemon/release"]);

let locked = false;
// While set, nothing may be added to or taken out of the party (hatched eggs and Day Care returns go to the Collection).
export const partyLocked = () => locked;
export const setPartyLock = (value) => { locked = !!value; };

// Returns an error when `path` may not be used during a battle, or null when it may.
export function battleSafeBlock(p, path, body = {}) {
  if (ALWAYS.has(path)) return null;
  if (!COLLECTION_ONLY.has(path)) return "Finish your battle first.";
  const ids = Array.isArray(body?.ids) ? body.ids : [body?.id];
  const team = new Set(p.teamIds || []);
  if (ids.some((id) => team.has(id))) return "Pokémon in your party can't be changed during a battle.";
  if (path === "pokemon/release" && ids.some((id) => p.party?.find((c) => c.id === id)?.heldItem))
    return "Take their held items first, or finish your battle.";
  return null;
}

// True when `ids` is exactly the current party, in the same order (so only stored Pokémon are being rearranged).
export const sameParty = (p, ids) =>
  Array.isArray(ids) && ids.length === (p.teamIds || []).length && ids.every((id, i) => id === p.teamIds[i]);
