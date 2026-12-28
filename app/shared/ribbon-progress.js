// Ribbons belong to this trainer's individual Pokémon, not a species or
// build. Only settled shared-engine results advance the saved counters.
import { friendshipOf, MAX_FRIENDSHIP } from "./friendship.js";

const regions = ["kanto", "johto", "hoenn", "sinnoh"];
const frontier = { tower: "Battle Tower", hall: "Battle Hall", castle: "Battle Castle", arcade: "Battle Arcade" };
const goal = 100;
const owns = (p, id) => typeof id === "string" && (p?.party || []).some(mon => mon.id === id);
const capped = n => Number.isInteger(n) ? Math.max(0, Math.min(goal, n)) : 0;
const has = (obj, key) => !!obj && Object.hasOwn(obj, key);
const read = (p, id) => has(p.trainerLegacy?.ribbonProgress, id) ? p.trainerLegacy.ribbonProgress[id] : {};
function row(p, id) {
  p.trainerLegacy ??= { hall: [], events: [], champions: {} };
  const table = p.trainerLegacy.ribbonProgress ??= {};
  if (!has(table, id)) Object.defineProperty(table, id, { value: {}, enumerable: true, configurable: true, writable: true });
  return table[id];
}
const dateOf = n => Number.isFinite(n) && n > 0 ? n : null;
function earn(r, key, now) {
  const dates = r.earned ??= {};
  if (!has(dates, key)) dates[key] = dateOf(now);
}
const qualifiesWinner = battle => battle?.ended && battle.p1?.pokemon?.some(m => !m.fainted && m.hp > 0)
  && (!battle.winner || battle.winner === battle.p1.name);
const slotId = slot => slot?.set?.rivalsId;

// Trainers, owned Frontier runs, and solo Cups call this from their guarded
// settlement, before any recovery. Friend, factory, idle NPC and wild paths
// never call it. The last initial/on-field slots are included for a battle
// that ends before the caller can record a separate action.
export function recordRibbonBattle(p, entry, { major = false, region, facility, gold = false } = {}, now = Date.now()) {
  const battle = entry?.battle;
  if (!p || p.simulated || !qualifiesWinner(battle)) return;
  const roster = new Set(battle.p1.pokemon.map(slotId));
  const active = battle.p1.active || [];
  const participants = new Set([...(entry.participants || []), ...active.map(slotId)]);
  for (const id of participants) {
    if (!roster.has(id) || !owns(p, id)) continue;
    const r = row(p, id);
    r.wins = Math.min(goal, capped(r.wins) + 1);
    if (r.wins >= goal) earn(r, "battle-master", now);
    if (!major) continue;
    if (active.some(mon => slotId(mon) === id && !mon.fainted && !mon.faintQueued && mon.hp === 1))
      earn(r, "survivor", now);
    if (regions.includes(region)) {
      r.regions = regions.filter(rid => rid === region || r.regions?.includes(rid));
      if (r.regions.length >= 3) earn(r, "veteran", now);
    }
  }
  // The registered team that earned the Gold Symbol may include a benched
  // member. Never consult the current Party or credit a rental facility.
  if (gold && has(frontier, facility))
    for (const id of roster)
      if (owns(p, id)) earn(row(p, id), `frontier:${facility}`, now);
}

// Idle settlement is atomic and clears its pending run. Its authenticated
// starting lineup, never the current active Party, gets one credit.
export function recordRibbonExpedition(p, team, { fullTime, encounters }, now = Date.now()) {
  if (!p || p.simulated || !fullTime || !(encounters > 0)) return;
  for (const id of new Set(team.map(mon => mon.id))) {
    if (!owns(p, id)) continue;
    const r = row(p, id);
    r.expeditions = Math.min(goal, capped(r.expeditions) + 1);
    if (r.expeditions >= goal) earn(r, "expedition", now);
  }
}

// A current maximum is reliable, but an old save does not say when it was
// reached. Persist the award without making up an earned date.
export function retainFriendshipRibbons(p) {
  if (!p || p.simulated) return;
  for (const mon of p.party || []) if (friendshipOf(mon) >= MAX_FRIENDSHIP)
    earn(row(p, mon.id), "friendship", null);
}

function leagueWins(p, id) {
  const result = new Map();
  const l = p.trainerLegacy || {};
  for (const region of regions) {
    const saved = has(l.ribbons, id) ? l.ribbons[id]?.[region] : null;
    if (saved?.id === `champion:${region}`) result.set(region, dateOf(saved.date));
  }
  for (const h of [...(l.hall || []), ...Object.values(l.champions || {})]) {
    if (!regions.includes(h?.region) || !h.id?.startsWith(`league:${h.region}:`) || !h.team?.some(mon => mon.id === id)) continue;
    const d = dateOf(h.date);
    if (!result.has(h.region) || (d && d < (result.get(h.region) ?? Infinity))) result.set(h.region, d);
  }
  return result;
}

export function readRibbonProgress(p, monId) {
  if (!p || p.simulated || !owns(p, monId)) return [];
  const record = read(p, monId);
  const dates = record.earned || {};
  const mon = p.party.find(c => c.id === monId);
  const counts = leagueWins(p, monId);
  const veteran = regions.filter(r => record.regions?.includes(r));
  const add = (id, title, detail, value, target, derivedDate = null) => {
    const earned = has(dates, id) || value >= target;
    const date = has(dates, id) ? dates[id] : derivedDate;
    return { id, title, detail, value: earned ? target : value, target, earned, ...(date ? { date } : {}) };
  };
  return [
    ...Object.entries(frontier).map(([venue, name]) =>
      add(`frontier:${venue}`, `${name} Ribbon`, `Earn the Gold Symbol with this Pokémon on your team in ${name}.`, 0, 1)),
    add("expedition", "Expedition Ribbon", "Complete 100 full idle expeditions with this Pokémon on the expedition team.", capped(record.expeditions), goal),
    add("friendship", "Friendship Ribbon", "Reach maximum friendship with this Pokémon.", friendshipOf(mon), MAX_FRIENDSHIP),
    add("survivor", "Survivor Ribbon", "Win a major battle with this Pokémon still on the field at exactly 1 HP.", 0, 1),
    add("battle-master", "Battle Master Ribbon", "Win 100 trainer, owned-team Frontier, or solo Cup battles where this Pokémon takes the field.", capped(record.wins), goal),
    add("four-league", "Four-League Champion Ribbon", "Defeat all four regional League Champions with this same Pokémon on the winning team.", counts.size, regions.length,
      counts.size === regions.length && [...counts.values()].every(Boolean) ? Math.max(...counts.values()) : null),
    add("veteran", "Veteran Ribbon", "Use this Pokémon to win a Gym Leader, Rival, Elite Four, Champion, or regional Cup battle in each of three different regions.", veteran.length, 3),
  ];
}
