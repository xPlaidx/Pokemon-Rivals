const MAJOR_STATUS = new Set(["psn","tox","par","slp","frz","brn"]);
export const normalizeHudStatus = value => {const status=String(value||"").trim().toLowerCase();return MAJOR_STATUS.has(status)?status:"";};
// The switch menu and HP box must agree at a choice boundary. Both fields
// are from the same battle response, but an incomplete/late active snapshot
// can omit the status still present in the player's current move request.
// Match the exact owned battler and exact HP, and never use private opponent
// information or let an old request resurrect a cured or replaced status.
export function reconcileHudSnapshot(battle) {
  const request=battle?.request, entries=request?.side?.pokemon, party=battle?.party;
  if(!battle||battle.ended||battle.spectator||request?.wait||!Array.isArray(request?.active)||
    !Array.isArray(entries)||!Array.isArray(party)||entries.length!==party.length||
    (request.side.id&&battle.side&&request.side.id!==battle.side)) return battle;
  const fix=mon=>{
    if(!mon||!mon.id||mon.hp<=0||mon.fainted||mon.publicHp||normalizeHudStatus(mon.status))return mon;
    const i=party.findIndex(m=>m.id===mon.id);
    if(i<0||party.filter(m=>m.id===mon.id).length!==1||!party[i].active||!entries[i]?.active)return mon;
    const c=entries[i], nick=String(c.ident||"").split(": ").at(-1);
    if(nick.toLowerCase()!==String(mon.name||mon.species).toLowerCase())return mon;
    const parsed=String(c.condition||"").match(/^(\d+)\/(\d+)\s+(psn|tox|par|slp|frz|brn)$/i);
    if(!parsed||Number(parsed[1])!==mon.hp||Number(parsed[2])!==mon.maxhp)return mon;
    const last=(battle.events||[]).findLast(e=>e.statusChange&&e.statusChange.side===(battle.side||"p1")&&String(e.statusChange.nick||"").toLowerCase()===nick.toLowerCase());
    if(last&&normalizeHudStatus(last.statusChange.status)==="")return mon;
    return {...mon,status:normalizeHudStatus(parsed[3])};
  };
  const self=fix(battle.self);
  const selfActive=battle.selfActive?.map(fix);
  const seats=battle.seats?.map(seat=>seat.self?{...seat,active:fix(seat.active)}:seat);
  return {...battle,self,...(selfActive?{selfActive}:{}),...(seats?{seats}:{})};
}
// Status events carry only public battle log info. Do not apply a delayed event
// to a replacement with a different on-field name.
export function applyHudStatus(mon, change) {
  if(!mon||!change)return mon;
  if(change.nick && String(mon.name||mon.species).toLowerCase()!==String(change.nick).toLowerCase())return mon;
  return {...mon,status:normalizeHudStatus(change.status)};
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
export function applyImpact(shown, latest, side, kind, awaiting, hpFraction = null, statusAfter = undefined) {
  const next = latest[side],
    old = shown[side];
  if (kind === "entry") {
    awaiting[side] = false;
    return { ...shown, [side]: next && statusAfter !== undefined ? {...next,status:normalizeHudStatus(statusAfter)} : next };
  }
  // A one-hit KO can already have a replacement in `latest`. The move's
  // drain belongs to the outgoing Pokémon, so empty its bar without swapping it.
  if (kind === "hit" && old && !sameMon(next, old) && Number.isFinite(hpFraction))
    return { ...shown, [side]: { ...old, hp: Math.round(old.maxhp * Math.max(0, Math.min(1, hpFraction))) } };
  // Each hit of a multi-hit move lowers the bar to what that hit left (the newest state already holds the last hit's HP).
  if (kind === "hit" && old && next && sameMon(next, old) && Number.isFinite(hpFraction))
    return { ...shown, [side]: { ...next, status:old.status, hp: Math.round(next.maxhp * Math.max(0, Math.min(1, hpFraction))) } };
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
