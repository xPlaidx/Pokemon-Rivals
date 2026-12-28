// The virus record is already durable and travels with its individual Pokémon.
// Derive lifetime milestones from that authoritative record, not from the
// trainer's bounded, species-only timeline. Recovery is a time comparison,
// not a separate save mutation, so no scheduler or historical migration is needed.
const validDate = (at) => Number.isFinite(at) && at > 0 && at <= 8.64e15;
export function pokerusHistory(mon, now = Date.now()) {
  if (!mon?.pokerus) return null;
  const raw = mon.pokerus;
  const since = validDate(raw.since) && raw.since <= now ? raw.since : null;
  const until = validDate(raw.until) && (!since || raw.until >= since) ? raw.until : null;
  // Same spreadability rule as shared/pokerus.js. A legacy truthy flag still
  // grants double EVs, but may not record the original infection or cure date.
  const state = now < raw.until ? "active" : until !== null ? "cured" : "past";
  return { state, since, until: until !== null && until <= now ? until : null };
}

export function pokerusMemoryRows(mon, now = Date.now()) {
  const history = pokerusHistory(mon, now);
  if (!history || !mon.id) return [];
  // No species, acquisition location or original trainer is inferred from
  // present-day values. These dates describe the Pokémon itself, even if traded.
  const common = { monId: mon.id };
  const first = { ...common, id: `pokerus:${mon.id}`, kind: "pokerus", date: history.since };
  return history.state === "cured"
    ? [first, { ...common, id: `pokerus-cured:${mon.id}`, kind: "pokerus-cured", date: history.until }]
    : [first];
}
