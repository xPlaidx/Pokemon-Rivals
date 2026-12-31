// Dominant badge pixels sampled from the existing Emerald, Johto and
// Sinnoh status sprite sheets. Toxic retains its own text, but uses the
// cartridge poison palette because both are the same status family.
export const statusColors = Object.freeze({
  psn:"#c562c5",tox:"#c562c5",par:"#bebe18",
  slp:"#a4a48b",frz:"#8bb4e6",brn:"#e67352",
});
export const statusTextColor="#241d21";
const MAJOR_STATUS = new Set(Object.keys(statusColors));
export function normalizeHudStatus(value) {
  const status = String(value || "").trim().toLowerCase();
  return MAJOR_STATUS.has(status) ? status : "";
}

export const hudStatus = mon =>
  !mon || mon.hp <= 0 || mon.fainted ? "" : normalizeHudStatus(mon.status);

const sameName = (mon, nick) =>
  String(mon.name || mon.species).toLowerCase() === String(nick).toLowerCase();

// The HP box and switch menu should agree. Only repair a missing status
// from the viewer's matching, live choice request. Never use a saved party
// condition, another trainer's request, or the previous turn's status.
export function reconcileHudSnapshot(battle) {
  const request = battle?.request, entries = request?.side?.pokemon, party = battle?.party;
  const side = battle?.side || "p1";
  if (!battle || side === "self" || battle.ended || battle.spectator || request?.wait ||
      !(Array.isArray(request?.active) || (Array.isArray(request?.forceSwitch) && request.forceSwitch.some(Boolean))) ||
      !Array.isArray(entries) || !Array.isArray(party) || entries.length !== party.length ||
      (request.side.id && request.side.id !== side)) return battle;

  const fix = (mon, slot = 0) => {
    if (!mon || mon.id == null || mon.hp <= 0 || mon.fainted || mon.publicHp ||
        mon.status === "fnt" || hudStatus(mon)) return mon;
    const i = party.findIndex(m => m.id === mon.id);
    if (i < 0 || party.findLastIndex(m => m.id === mon.id) !== i ||
        !party[i].active || !entries[i]?.active) return mon;
    const entry = entries[i];
    const ident = /^(p[1-4])[ab]?: (.+)$/.exec(entry.ident);
    if (!ident || ident[1] !== side || !sameName(mon, ident[2])) return mon;
    const condition = /^(\d+)\/(\d+)\s+(\w+)$/i.exec(String(entry.condition || "").trim());
    const status = normalizeHudStatus(condition?.[3]);
    if (!status || Number(condition[1]) !== mon.hp || Number(condition[2]) !== mon.maxhp) return mon;

    // An earlier occupant (even one with the same nickname) cannot veto a
    // newly switched-in Pokémon's status. Quads and FFA have one slot per seat.
    const matchesSlot = letter => !!battle.seats || !letter || letter === (slot ? "b" : "a");
    const last = battle.events?.findLast(e =>
      (e.kind === "switch" && e.actor === side && matchesSlot(e.actorSlot)) ||
      (e.statusChange?.side === side && matchesSlot(e.statusChange.slot) &&
        (!e.statusChange.nick || sameName(mon, e.statusChange.nick))));
    if (last?.statusChange && !normalizeHudStatus(last.statusChange.status)) return mon;
    return { ...mon, status };
  };
  const self = fix(battle.self);
  const selfActive = battle.selfActive?.map(fix);
  const seats = battle.seats?.map(seat => seat.self ? { ...seat, active: fix(seat.active) } : seat);
  return { ...battle, self, ...(selfActive ? { selfActive } : {}), ...(seats ? { seats } : {}) };
}

// Solo runs restore carried conditions AFTER the simulator logs its opening
// switches. Use the active status when the log is missing it, but never reveal
// a later infliction or a replacement's condition during the send-out.
export function entryHudStatus(mon, event, upcoming) {
  const logged = normalizeHudStatus(event.statusAfter);
  if (logged || !hudStatus(mon) || (event.nick && !sameName(mon, event.nick))) return logged;
  const sameSlot = slot => !slot || !event.actorSlot || slot === event.actorSlot;
  const changesLater = upcoming.some(e =>
    (e.statusChange?.side === event.actor && sameSlot(e.statusChange.slot)) ||
    (e.kind === "switch" && e.actor === event.actor && sameSlot(e.actorSlot)));
  return changesLater ? "" : hudStatus(mon);
}
// Status events carry only public battle log info. Do not apply a delayed event
// to a replacement with a different on-field name.
export function applyHudStatus(mon, change) {
  if (!mon || !change || mon.hp <= 0 || mon.fainted) return mon;
  if (change.nick && !sameName(mon, change.nick)) return mon;
  return { ...mon, status: normalizeHudStatus(change.status) };
}
// Which Pokémon each side's HUD shows while a battle is being played back. The
// newest battle state can already hold a trainer's NEXT Pokémon while the
// previous one is still fainting on screen, so the HUD follows the animation:
// damage updates the Pokémon on stage, a faint empties its bar, and the HUD
// switches only when the replacement is sent out.
export const sameMon = (a, b) =>
  !!a &&
  !!b &&
  a.id === b.id &&
  (a.species === b.species ||
    (a.species.startsWith("Castform") && b.species.startsWith("Castform")));
// `awaiting` is mutated: side -> true while a fainted Pokémon is still shown.
export function applyImpact(shown, latest, side, kind, awaiting, hpFraction = null, statusAfter = undefined, entry = null) {
  const next = latest[side],
    old = shown[side];
  if (kind === "entry") {
    awaiting[side] = false;
    if (!entry || !next)
      return { ...shown, [side]: next && statusAfter !== undefined ? { ...next, status: normalizeHudStatus(statusAfter) } : next };
    const upcoming = (latest.events || []).filter(e => e.id > entry.id);
    const status = entryHudStatus(next, entry, upcoming);
    // A forced switch can occur twice in a turn. Match the name used by
    // subsequent status messages until the next send-out actually plays.
    const replaced = upcoming.some(e => e.kind === "switch" && e.actor === entry.actor);
    const entering = replaced ? {
      species: entry.details?.split(",")[0] || entry.nick,
      name: entry.nick, level: Number(entry.details?.match(/, L(\d+)/)?.[1] || 100),
      shiny: /shiny/i.test(entry.details), publicHp: next.publicHp,
    } : next;
    return { ...shown, [side]: { ...entering, status,
      hp: entry.hpAfter ?? next.hp, maxhp: entry.maxhpAfter ?? next.maxhp,
    } };
  }
  // A one-hit KO can already have a replacement in `latest`. The move's
  // drain belongs to the outgoing Pokémon, so empty its bar without swapping it.
  if (kind === "hit" && old && !sameMon(next, old) && Number.isFinite(hpFraction))
    return { ...shown, [side]: { ...old, hp: Math.round(old.maxhp * Math.max(0, Math.min(1, hpFraction))) } };
  // Each hit of a multi-hit move lowers the bar to what that hit left (the newest state already holds the last hit's HP).
  if (kind === "hit" && old && next && sameMon(next, old) && Number.isFinite(hpFraction))
    return { ...shown, [side]: { ...next, status:old.status, hp: Math.round(next.maxhp * Math.max(0, Math.min(1, hpFraction))) } };
  // Form changes and legacy hits without a drain are not status events.
  if (kind === "hit" && sameMon(next, old))
    return { ...shown, [side]: { ...next, status: old.status } };
  if (!old || !next || sameMon(next, old)) return { ...shown, [side]: next };
  if (kind === "faint") {
    awaiting[side] = true;
    return { ...shown, [side]: { ...old, hp: 0 } };
  }
  return shown;
}
// All events played: catch up, except a side still waiting for its replacement.
export function applyPresentationEnd(shown, latest, awaiting) {
  const next = { ...shown };
  for (const side of ["self", "opponent"]) {
    if (awaiting[side] && shown[side] && !sameMon(shown[side], latest[side]))
      continue;
    next[side] = latest[side];
    awaiting[side] = false;
  }
  return next;
}

// The server may know about more than one KO in this turn; reveal just
// one team counter when its individual faint has actually been presented.
export function markFaintedBall(balls) {
  if (!Array.isArray(balls)) return balls;
  const first = balls.findIndex(value => value !== "fainted");
  return first < 0 ? balls : balls.map((value, i) => i === first ? "fainted" : value);
}
