// Using a Bag item in a double battle spends that Pokémon's turn while the other one still acts. The choice string carries it
// as "item <item id> <Pokémon id> [move id]" in the slot that used it, e.g. "item hyperpotion m3, move 1 2".
import { ITEMS, prepareBattleItem, battleUsable, BATTLE_RESTORE } from "./items.js";
import { recordItemUse } from "./item-usage.js";
import { adjustFriendship } from "./friendship.js";

// { engine: the choice the battle engine sees (item slots become "pass"), items: [{ slot, item, id }] }.
export function splitItemChoice(choice) {
  const items = [];
  const engine = String(choice).split(",").map((part, slot) => {
    const m = part.trim().match(/^item (\S+) (\S+)(?: (\S+))?$/);
    if (!m) return part.trim();
    items.push({ slot, item: m[1], id: m[2], ...(m[3] ? { move: m[3] } : {}) });
    return "pass";
  });
  return { engine: engine.join(", "), items };
}
// Checks every item can be used now (nothing is spent) and returns a function that spends and applies them once the turn is
// accepted. Throws a readable message when one cannot.
export function prepareDoublesItems(p, b, sideId, items) {
  if (!items.length) return () => {};
  const counts = {};
  for (const it of items) {
    if (!battleUsable(it.item)) throw Error("Choose a usable battle item.");
    counts[it.item] = (counts[it.item] || 0) + 1;
    if ((p.items?.[it.item] || 0) < counts[it.item]) throw Error("You do not own that item.");
  }
  const revived = items.filter((it) => BATTLE_RESTORE[it.item]?.revive).map((it) => it.id);
  if (new Set(revived).size < revived.length) throw Error("One Revive is enough for that Pokémon.");
  const applies = items.map((it) => prepareBattleItem(p, b, sideId, { item: it.item, id: it.id, move: it.move }));
  return () => {
    items.forEach((it, i) => {
      p.items[it.item]--;
      recordItemUse(p, it.item);
      if (ITEMS[it.item]?.boost) {
        const mon = b[sideId].pokemon.find((m) => m.set.rivalsId === it.id);
        adjustFriendship(p.party.find((c) => c.id === mon?.set?.rivalsId), "battleItem");
      }
      applies[i]();
    });
  };
}
// Chooses a double battle turn where some slots spent their action on an item. The engine will not let a live Pokémon "pass",
// so those slots are first filled with any move that is accepted, then turned into passes (the same way a single battle
// turns the whole turn into a pass when an item is used). Returns whether the engine accepted the turn. `commit` (default
// true) plays the turn once everyone has chosen, as the battle's own choose does; a friend room commits itself.
export function chooseWithItems(b, sideId, choice, items, { commit = true } = {}) {
  const side = b[sideId];
  if (!items.length) return commit ? b.choose(sideId, choice) : side.choose(choice);
  const slots = [...new Set(items.map((i) => i.slot))];
  const parts = String(choice).split(",").map((s) => s.trim());
  // Each item slot needs a move of its own that the engine takes (one may be out of PP, or need a target while the other
  // does not), so every combination is tried.
  const fills = [];
  for (let m = 1; m <= 4; m++) fills.push(`move ${m} 1`, `move ${m}`);
  let tries = [[]];
  for (const slot of slots) tries = tries.flatMap((t) => fills.map((f) => [...t, [slot, f]]));
  let error = "", switchError = "";
  for (const attempt of tries) {
    const filled = new Map(attempt);
    side.clearChoice?.();
    if (side.choose(parts.map((part, i) => filled.get(i) ?? part).join(", "))) {
      for (const slot of slots) side.choice.actions[slot] = { choice: "pass" };
      side.choice.cantUndo = true;
      if (commit && b.allChoicesDone()) b.commitChoices();
      return true;
    }
    error = side.choice.error || error;
    if (/^Can't switch:/i.test(side.choice.error || "")) switchError = side.choice.error;
  }
  side.clearChoice?.();
  // Retain only the engine's rejection, not any trial action. A failed
  // switch may be masked by a later invalid placeholder move.
  side.choice.error = switchError || error;
  return false;
}
