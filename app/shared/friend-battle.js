export const FRIEND_BATTLE_LEVEL = 50;

// Normalize the battle copy after choosing its owned moves. Changing a stored
// Pokémon's level first could accidentally grant it a different default moveset.
export const friendBattleSet = set => ({
  ...structuredClone(set),
  level: FRIEND_BATTLE_LEVEL,
});

// A friend battle is Singles (one on the field) or Doubles (two on the field): both bring exactly three Pokémon each.
export const FRIEND_STYLES = ["singles", "doubles"];
// A three-way battle (1v1v1): three Pokémon each, one on the field at a time. Not a room style yet: it has its own entry points.
export const FFA_TEAM_SIZE = 3;
// Quads (a 2v2 multi battle): four trainers in two teams, one Pokémon each on the field; everyone brings the same three.
export const QUADS_TEAM_SIZE = 3;
export const FRIEND_TEAM_SIZE = { singles: { min: 3, max: 3 }, doubles: { min: 3, max: 3 }, ffa: { min: 3, max: 3 }, quads: { min: 3, max: 3 } };
// Where a trainer picks their team from: the party (up to 6) or the whole collection (party and boxes).
export const FRIEND_TEAM_SOURCES = ["party", "collection"];

// The Pokémon a trainer may choose from for a friend battle, in the order they are listed. Anyone away on an idle expedition is left out.
export function friendPool(p, source = "party") {
  if (!FRIEND_TEAM_SOURCES.includes(source)) throw Error("Choose your party or your collection.");
  const away = new Set(p?.idleExpedition?.away || []);
  const list = source === "collection" ? p.party || [] : (p.teamIds || []).map((id) => (p.party || []).find((c) => c.id === id));
  return list.filter((c) => c && !away.has(c.id));
}

// Checks a chosen team (ids): exactly the required count, no repeats, all from the chosen source. Returns the ids or throws.
export function checkFriendTeam(p, ids, style = "singles", source = "party") {
  const size = FRIEND_TEAM_SIZE[style] || FRIEND_TEAM_SIZE.singles;
  if (!Array.isArray(ids)) throw Error(`Pick ${size.min} Pokémon for your team.`);
  const chosen = [...new Set(ids.map(String))];
  if (chosen.length < size.min || chosen.length > size.max) throw Error(`Pick exactly ${size.min} Pokémon for your team.`);
  const pool = friendPool(p, source);
  if (!chosen.every((id) => pool.some((c) => c.id === id)))
    throw Error(source === "collection" ? "Choose Pokémon from your collection." : "Choose Pokémon from your party.");
  return chosen;
}

// A pick list for a pool: keeps the ids still in it (in order), then adds from the top of the pool until it holds `count`.
export function fillFriendTeam(pool, ids = [], count = 3) {
  const keep = ids.filter((id) => pool.some((c) => c.id === id));
  for (const c of pool) if (keep.length < count && !keep.includes(c.id)) keep.push(c.id);
  return keep.slice(0, count);
}
