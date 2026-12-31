import { idleReservationIds, campPokemonId, frontierReservationReason } from "./idle-sessions.js";
import { STACK_MAX } from "./stack.js";
import { daycareIds } from "./daycare.js";
// Boxes are 6 wide and 4 tall, and every player starts with 30 of them.
export const BOX_SIZE = 24;
export const MIN_BOXES = 30;
const BOX_INCREMENT = 5;
const RESERVE_BOXES = 5;
const roundBoxes = n => Math.max(MIN_BOXES, Math.ceil(n / BOX_INCREMENT) * BOX_INCREMENT);
export const boxLayoutRevision = p => Number.isSafeInteger(p.boxLayoutRevision) && p.boxLayoutRevision >= 0 ? p.boxLayoutRevision : 0;
export function assertBoxLayoutRevision(p, revision) {
  if ((revision ?? 0) !== boxLayoutRevision(p))
    throw Error("Your box order changed. Refresh or update Rivals and try again.");
}
// Slots are owned Pokémon IDs or null. Party membership and box placement save atomically.
export function collectionSlots(p) {
  const stored = p.party
      .filter((c) => !p.teamIds.includes(c.id))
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
  let cursor = 0;
  for (const id of stored) if (!seen.has(id)) {
    while (cursor < slots.length && slots[cursor] !== null) cursor++;
    slots[cursor++] = id;
    seen.add(id);
  }
  // Capacity is persistent and never shrinks. Old saves retain named boxes,
  // including names in empty trailing boxes; new capacity grows in groups of five.
  let usedLength = slots.length;
  while (usedLength && slots[usedLength - 1] == null) usedLength--;
  const lastName = Object.keys(p.boxNames || {}).reduce((max, key) => {
    const i = Number(key);
    // Legacy clients trimmed trailing empty boxes but left their names behind.
    // Recover those previously named boxes too; discard malformed huge metadata.
    return String(i) === key && Number.isSafeInteger(i) && i >= 0 && i < 10000 ? Math.max(max, i + 1) : max;
  }, 0);
  const prior = Number.isSafeInteger(p.boxCapacity) && p.boxCapacity >= MIN_BOXES && p.boxCapacity <= 10000 ? p.boxCapacity : MIN_BOXES;
  let count = roundBoxes(Math.max(prior, lastName, Math.ceil(usedLength / BOX_SIZE)));
  let full = 0;
  for (let i = 0; i < usedLength; i += BOX_SIZE) {
    if (i + BOX_SIZE <= slots.length && slots.slice(i, i + BOX_SIZE).every(Boolean)) full++;
  }
  while (count - full <= RESERVE_BOXES) count += BOX_INCREMENT;
  slots.length = Math.min(slots.length, count * BOX_SIZE);
  while (slots.length < count * BOX_SIZE) slots.push(null);
  return slots;
}
export function ensureBoxStorage(p) {
  const slots = collectionSlots(p), capacity = slots.length / BOX_SIZE;
  const changed = p.boxCapacity !== capacity || !Array.isArray(p.boxSlots) || p.boxSlots.length !== slots.length || slots.some((id, i) => id !== p.boxSlots[i]);
  if (changed) { p.boxCapacity = capacity; p.boxSlots = slots; }
  return changed;
}
export function reorderBoxes(p, order, revision) {
  assertBoxLayoutRevision(p, revision);
  const slots = collectionSlots(p), count = slots.length / BOX_SIZE;
  if (!Array.isArray(order) || order.length !== count || new Set(order).size !== count ||
      order.some(i => !Number.isInteger(i) || i < 0 || i >= count))
    throw Error("Choose each existing box exactly once.");
  if (order.every((i, n) => i === n)) return false;
  const names = Object.fromEntries(order.map((i, n) => [n, p.boxNames?.[i] || `Box ${i + 1}`]));
  p.boxSlots = order.flatMap(i => slots.slice(i * BOX_SIZE, (i + 1) * BOX_SIZE));
  p.boxNames = names;
  p.boxCapacity = count;
  p.boxLayoutRevision = boxLayoutRevision(p) + 1;
  return true;
}
// Other pickers keep unavailable Pokémon out of their selectable results, without
// compacting the underlying collection or giving away a reserved Day Care slot.
export function storageSlots(p) {
  const locked = new Set(daycareIds(p));
  return collectionSlots(p).map(id => locked.has(id) ? null : id);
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
  if (ids.includes(campPokemonId(p))) throw Error("Collect this Pokémon from Training Camp before adding it to your party.");
  if (ids.some((id) => daycareIds(p).includes(id)))
    throw Error("A Pokémon at the Day Care cannot join your party. Take it back first.");
  const locked = new Set(daycareIds(p));
  const stored = p.party.filter(c => !ids.includes(c.id)).map(c => c.id);
  const currentSlots = collectionSlots(p);
  const storedSet = new Set(stored);
  const reserved = currentSlots.flatMap((id, index) => locked.has(id) ? [{id,index}] : []);
  if (slots !== undefined) {
    if (
      !Array.isArray(slots) ||
      slots.length > currentSlots.length + BOX_SIZE * BOX_INCREMENT ||
      slots.slice(currentSlots.length).some(id => id !== null) ||
      slots.some((id) => id !== null && !storedSet.has(id))
    )
      throw Error("Choose valid owned Pokémon for box slots.");
    const occupied = slots.filter((id) => id !== null);
    const legacy = reserved.length > 0 && !occupied.some(id => locked.has(id));
    const expected = legacy ? stored.filter(id => !locked.has(id)) : stored;
    const occupiedSet = new Set(occupied);
    if (occupied.length !== expected.length || new Set(occupied).size !== occupied.length ||
      expected.some(id => !occupiedSet.has(id)))
      throw Error("Every stored Pokémon needs one box slot.");
    if (legacy) {
      // Released older apps omit Day Care IDs when submitting a layout. Keep
      // their valid moves, restore reserved places, and rehome any occupants of
      // those places to open slots. A reservation is never overwritten.
      slots = [...slots];
      const displaced = [];
      for (const {id,index} of reserved) {
        while (slots.length <= index) slots.push(null);
        if (slots[index]) displaced.push(slots[index]);
        slots[index] = id;
      }
      for (const id of displaced) {
        const open = slots.indexOf(null);
        if (open < 0) slots.push(id); else slots[open] = id;
      }
    } else if (reserved.some(({id,index}) => slots[index] !== id))
      throw Error("Pokémon at the Day Care must stay in their box slots.");
  }
  // Validate the entire payload before mutating the player.
  const next = {
    ...p,
    teamIds: [...ids],
    ...(slots !== undefined ? { boxSlots: [...slots] } : {}),
  };
  p.teamIds = next.teamIds;
  next.boxCapacity = currentSlots.length / BOX_SIZE;
  ensureBoxStorage(next);
  p.boxSlots = next.boxSlots;
  p.boxCapacity = next.boxCapacity;
}
export function planStorageDrop(p, id, zone, index = null) {
  if (!p.party.some((c) => c.id === id))
    throw Error("Choose an owned Pokémon.");
  if (campPokemonId(p)===id && zone==="party") throw Error("Collect this Pokémon from Training Camp first.");
  if (!["party", "box"].includes(zone))
    throw Error("Drop into your party or box.");
  const ids = [...p.teamIds],
    slots = collectionSlots(p),
    partyIndex = ids.indexOf(id),
    boxIndex = slots.indexOf(id);
  const locked = new Set(daycareIds(p));
  if (locked.has(id) || (zone === "box" && Number.isInteger(index) && locked.has(slots[index])))
    throw Error("That Pokémon is at the Day Care.");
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
  return { ids: draft.teamIds, boxSlots: draft.boxSlots, boxLayoutRevision: boxLayoutRevision(p) };
}

// Move only boxed Pokémon into empty slots, in their stored order, without changing the party.
export function planBoxMove(p, picked, destination) {
  const slots = collectionSlots(p);
  if (!Number.isInteger(destination) || destination < 0 || destination >= slots.length / BOX_SIZE)
    throw Error("Choose an existing box.");
  if (!Array.isArray(picked)) throw Error("Select boxed Pokémon to move.");
  const selected = new Set(picked);
  const locked = new Set(daycareIds(p));
  const boxed = new Set(slots.filter(id => id && !locked.has(id)));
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
  return { ids: [...p.teamIds], boxSlots: slots, boxLayoutRevision: boxLayoutRevision(p) };
}

export function renameBox(p, index, name) {
  const count = Math.ceil(collectionSlots(p).length / BOX_SIZE);
  if (!Number.isSafeInteger(index) || index < 0 || index >= count)
    throw Error("Choose an existing box.");
  if (typeof name !== "string" || /[\u0000-\u001f\u007f]/.test(name))
    throw Error("Choose a box name.");
  const clean = name.trim().replace(/\s+/g, " ");
  if (!clean || [...clean].length > 20)
    throw Error("Use a box name between 1 and 20 characters.");
  ensureBoxStorage(p);
  p.boxNames = { ...(p.boxNames || {}), [index]: clean };
}

// Release Pokémon back to the wild (one from its details page, or many from the Collection).
// Held items go back to the Bag; Pokédex entries are kept. Returns how many were released.
// `closeGaps` (releasing from a sorted view such as Species): the Pokémon after each released one slide up, so the
// Default layout keeps its order with no new empty spaces. Otherwise the space stays where it was.
export function releasePokemon(p, ids, closeGaps = false, protectFavorites = false) {
  if (!Array.isArray(ids) || !ids.length || new Set(ids).size !== ids.length)
    throw Error("Choose Pokémon to release.");
  const mons = ids.map((id) => p.party.find((c) => c.id === id));
  if (mons.some((c) => !c)) throw Error("Choose owned Pokémon to release.");
  if (protectFavorites && mons.some((c) => c.favorite))
    throw Error("Unstar favorites before releasing them or remove them from this selection.");
  if (mons.length >= p.party.length) throw Error("You can't release every Pokémon you own.");
  const away = idleReservationIds(p);
  if(ids.some(id=>frontierReservationReason(p,id))) throw Error("Retire the Pokémon’s Frontier run before releasing it.");
  if (ids.includes(campPokemonId(p))) throw Error("Collect this Pokémon from Training Camp before releasing it.");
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
  ensureBoxStorage(p);
  const gone = new Set(ids);
  const layout = closeGaps ? collectionSlots(p) : null;
  p.party = p.party.filter((c) => !gone.has(c.id));
  p.teamIds = team;
  if (layout) {
    const locked = new Set(daycareIds(p));
    const remaining = layout.filter(id => !gone.has(id) && !locked.has(id));
    // Compact non-reserved places only, leaving Day Care Pokémon anchored.
    p.boxSlots = layout.map(id => locked.has(id) ? id : (remaining.shift() ?? null));
  }
  else if (Array.isArray(p.boxSlots)) p.boxSlots = p.boxSlots.map((id) => (gone.has(id) ? null : id));
  ensureBoxStorage(p);
  return ids.length;
}
