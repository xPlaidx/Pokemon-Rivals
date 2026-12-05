import { STACK_MAX } from "./stack.js";
import { daycareIds } from "./daycare.js";
// Boxes are 6 wide and 4 tall, and every player starts with 30 of them.
export const BOX_SIZE = 24;
export const MIN_BOXES = 30;
const MIN_SLOTS = BOX_SIZE * MIN_BOXES;
// Slots are owned Pokémon IDs or null. Party membership and box placement save atomically.
export function storageSlots(p) {
  const stored = p.party
      .filter((c) => !p.teamIds.includes(c.id) && !daycareIds(p).includes(c.id))
      .map((c) => c.id),
    allowed = new Set(stored),
    seen = new Set();
  const slots = Array.isArray(p.boxSlots)
    ? p.boxSlots.map((id) => {
        if (allowed.has(id) && !seen.has(id)) {
          seen.add(id);
          return id;
        }
        return null;
      })
    : [];
  for (const id of stored)
    if (!seen.has(id)) {
      const i = slots.indexOf(null);
      if (i < 0) slots.push(id);
      else slots[i] = id;
      seen.add(id);
    }
  while (slots.length > MIN_SLOTS && slots.slice(-BOX_SIZE).every((id) => id === null))
    slots.length -= BOX_SIZE;
  while (slots.length < MIN_SLOTS || slots.length % BOX_SIZE) slots.push(null);
  return slots;
}
export function applyParty(p, ids, slots) {
  if (p.gymRun?.active && (!Array.isArray(ids) || ids.length !== p.teamIds.length || ids.some(id => !p.teamIds.includes(id))))
    throw Error("Your party is locked until you finish or leave your Gym run.");
  if (
    !Array.isArray(ids) ||
    !ids.length ||
    ids.length > 6 ||
    new Set(ids).size !== ids.length ||
    ids.some((id) => !p.party.some((c) => c.id === id))
  )
    throw Error("Choose one to six owned Pokémon.");
  if (ids.some((id) => daycareIds(p).includes(id)))
    throw Error("A Pokémon at the Day Care cannot join your party. Take it back first.");
  const stored = p.party
    .filter((c) => !ids.includes(c.id) && !daycareIds(p).includes(c.id))
    .map((c) => c.id);
  if (slots !== undefined) {
    if (
      !Array.isArray(slots) ||
      slots.length > Math.max(MIN_SLOTS, Math.ceil(p.party.length / BOX_SIZE) * BOX_SIZE) ||
      slots.some((id) => id !== null && !stored.includes(id))
    )
      throw Error("Choose valid owned Pokémon for box slots.");
    const occupied = slots.filter((id) => id !== null);
    if (
      occupied.length !== stored.length ||
      new Set(occupied).size !== occupied.length
    )
      throw Error("Every stored Pokémon needs one box slot.");
  }
  // Validate the entire payload before mutating the player.
  const next = {
    ...p,
    teamIds: [...ids],
    ...(slots !== undefined ? { boxSlots: [...slots] } : {}),
  };
  p.teamIds = next.teamIds;
  p.boxSlots = storageSlots(next);
}
export function planStorageDrop(p, id, zone, index = null) {
  if (!p.party.some((c) => c.id === id))
    throw Error("Choose an owned Pokémon.");
  if (!["party", "box"].includes(zone))
    throw Error("Drop into your party or box.");
  const ids = [...p.teamIds],
    slots = storageSlots(p),
    partyIndex = ids.indexOf(id),
    boxIndex = slots.indexOf(id);
  if (zone === "party") {
    const target =
      Number.isInteger(index) && index >= 0 && index < 6 ? index : null;
    if (partyIndex >= 0) {
      if (target !== null && target < ids.length)
        [ids[partyIndex], ids[target]] = [ids[target], ids[partyIndex]];
    } else {
      const replaced = target !== null ? ids[target] : undefined;
      if (!replaced && ids.length >= 6)
        throw Error("Party full. Drop onto a party Pokémon to swap.");
      if (replaced) {
        ids[target] = id;
        slots[boxIndex] = replaced;
      } else {
        ids.push(id);
        slots[boxIndex] = null;
      }
    }
  } else {
    const target =
      Number.isInteger(index) && index >= 0 && index < slots.length
        ? index
        : slots.indexOf(null);
    if (partyIndex >= 0) {
      if (target >= 0 && slots[target]) {
        ids[partyIndex] = slots[target];
        slots[target] = id;
      } else {
        if (ids.length <= 1)
          throw Error("Keep at least one Pokémon in your party.");
        ids.splice(partyIndex, 1);
        if (target < 0) slots.push(id);
        else slots[target] = id;
      }
    } else if (target >= 0 && target !== boxIndex) {
      [slots[boxIndex], slots[target]] = [slots[target], slots[boxIndex]];
    }
  }
  const draft = { ...p };
  applyParty(draft, ids, slots);
  return { ids: draft.teamIds, boxSlots: draft.boxSlots };
}

// Move only boxed Pokémon into empty slots, in their stored order, without changing the party.
export function planBoxMove(p, picked, destination) {
  const slots = storageSlots(p);
  if (!Number.isInteger(destination) || destination < 0 || destination >= slots.length / BOX_SIZE)
    throw Error("Choose an existing box.");
  if (!Array.isArray(picked)) throw Error("Select boxed Pokémon to move.");
  const selected = new Set(picked);
  const boxed = new Set(slots.filter(Boolean));
  if (!selected.size || selected.size !== picked.length || picked.some(id => !boxed.has(id)))
    throw Error("Select only boxed Pokémon to move between boxes.");
  const start = destination * BOX_SIZE, end = start + BOX_SIZE;
  const moving = [], open = [];
  slots.forEach((id, index) => {
    if (index >= start && index < end) {
      if (!id) open.push(index);
    } else if (selected.has(id)) moving.push({ id, index });
  });
  if (!moving.length) throw Error("All selected Pokémon are already in that box.");
  if (open.length < moving.length) throw Error("That box doesn’t have room for all selected Pokémon.");
  moving.forEach(({ id, index }, i) => {
    slots[index] = null;
    slots[open[i]] = id;
  });
  return { ids: [...p.teamIds], boxSlots: slots };
}

export function renameBox(p, index, name) {
  const count = Math.ceil(storageSlots(p).length / BOX_SIZE);
  if (!Number.isSafeInteger(index) || index < 0 || index >= count)
    throw Error("Choose an existing box.");
  if (typeof name !== "string" || /[\u0000-\u001f\u007f]/.test(name))
    throw Error("Choose a box name.");
  const clean = name.trim().replace(/\s+/g, " ");
  if (!clean || [...clean].length > 20)
    throw Error("Use a box name between 1 and 20 characters.");
  p.boxNames = { ...(p.boxNames || {}), [index]: clean };
}

// Release Pokémon back to the wild (one from its details page, or many from the Collection).
// Held items go back to the Bag; Pokédex entries are kept. Returns how many were released.
// `closeGaps` (releasing from a sorted view such as Species): the Pokémon after each released one slide up, so the
// Default layout keeps its order with no new empty spaces. Otherwise the space stays where it was.
export function releasePokemon(p, ids, closeGaps = false) {
  if (!Array.isArray(ids) || !ids.length || new Set(ids).size !== ids.length)
    throw Error("Choose Pokémon to release.");
  const mons = ids.map((id) => p.party.find((c) => c.id === id));
  if (mons.some((c) => !c)) throw Error("Choose owned Pokémon to release.");
  if (mons.length >= p.party.length) throw Error("You can't release every Pokémon you own.");
  const away = new Set([
    ...(p.idleExpedition?.team || []).map((c) => c.id),
    ...(p.idleExpedition?.away || []),
  ]);
  if (ids.some((id) => away.has(id))) throw Error("A Pokémon on an expedition can't be released.");
  if (ids.some((id) => daycareIds(p).includes(id)))
    throw Error("Take Pokémon back from the Day Care before releasing them.");
  if ((p.gymRun?.active || p.leagueRun?.active) && ids.some((id) => p.teamIds.includes(id)))
    throw Error("Finish or leave your Gym or League run first.");
  const team = p.teamIds.filter((id) => !ids.includes(id));
  if (!team.length) throw Error("Keep at least one Pokémon in your party.");
  // Held items return to the Bag (validated before anything changes).
  p.items ||= {};
  const returning = {};
  for (const c of mons) if (c.heldItem) returning[c.heldItem] = (returning[c.heldItem] || 0) + 1;
  for (const [item, count] of Object.entries(returning))
    if (!p.simulated && (p.items[item] || 0) + count > STACK_MAX)
      throw Error("Make room in your Bag for their held items first.");
  for (const c of mons)
    if (c.heldItem) p.items[c.heldItem] = Math.min(STACK_MAX, (p.items[c.heldItem] || 0) + 1);
  const gone = new Set(ids);
  const layout = closeGaps ? storageSlots(p) : null;
  p.party = p.party.filter((c) => !gone.has(c.id));
  p.teamIds = team;
  if (layout) p.boxSlots = layout.filter((id) => !gone.has(id));
  else if (Array.isArray(p.boxSlots)) p.boxSlots = p.boxSlots.map((id) => (gone.has(id) ? null : id));
  p.boxSlots = storageSlots(p);
  return ids.length;
}
