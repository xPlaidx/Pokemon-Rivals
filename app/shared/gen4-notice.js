// What the Gen 4 update changes for Pokémon a player already owns, worked out once as their save is converted
// (shared/gen4-migration.js) and shown once (src/Gen4Popup.jsx).
import { speciesData } from "./game-data.js";
import changes from "./data/gen4-changes.json" with { type: "json" };

// The ability a Pokémon shows from a species' list: the same rule as abilityFor (shared/individuals.js).
const pick = (c, list = []) => (list.includes(c.ability) ? c.ability : list[c.abilitySlot ?? 0] || list[0]);
// The numbers of an older move that changed: [{ label, from, to }].
export const moveChanges = (id) => changes.moves[id] || [];

export function gen4Notice(p, now = Date.now()) {
  const abilities = [], moves = new Map();
  for (const c of p.party || []) {
    const record = speciesData(c.species);
    if (!record) continue;
    const [before, after] = changes.abilities[record.id] || [];
    if (before) {
      const from = pick(c, before), to = pick(c, after);
      if (from && to && from !== to) abilities.push({ id: c.id, from, to });
    }
    for (const id of c.moveIds || []) if (moveChanges(id).length) moves.set(id, [...(moves.get(id) || []), c.id]);
  }
  return { at: now, seen: false, abilities, moves: [...moves].map(([id, owners]) => ({ id, owners })) };
}
export const gen4NoticeDue = (p) => !!p?.gen4Notice && !p.gen4Notice.seen && !p.simulated;
export const markGen4Seen = (p) => {
  if (p.gen4Notice) p.gen4Notice.seen = true;
};
