import { idleReservationIds } from "./idle-sessions.js";
const DAY = 86400000;
// Each new infection has its own 1–4-midnight timer. Unlike the cartridge,
// Rivals counts down continuously in storage to reward maintaining a live chain.
export function pokerusExpiry(p, now, days) {
  if (Number.isFinite(p?.tzOffset)) {
    const offset=p.tzOffset * 60000;
    return (Math.floor((now-offset)/DAY)+days)*DAY+offset;
  }
  const midnight=new Date(now);
  midnight.setHours(0,0,0,0);
  midnight.setDate(midnight.getDate()+days);
  return midnight.getTime();
}
// Idle trips have their own battle parties. Boxed or otherwise reserved
// individuals are never reachable by the home party's spread roll.
export function pokerusHomeIds(p) {
  const away=idleReservationIds(p);
  return (p.teamIds||[]).filter(id=>!away.has(id));
}
