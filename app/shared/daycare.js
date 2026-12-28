// The Day Care keeps Pokémon out of your team. Each pair of slots trains the
// two Pokémon in it and, if they can breed, can make an egg.
// This file stays free of imports so storage can ask who is in there.
export const daycareIds = (p) =>
  (p?.daycare?.pairs || []).flatMap((x) => [x.a, x.b]).filter(Boolean);
export const inDaycare = (p, id) => daycareIds(p).includes(id);
