import { idleAwayIds } from "./idle-sessions.js";
// API condition snapshots already include HP, PP, status and the authoritative recovery clock.
export function partyRecovery(p, now = Date.now()) {
  if (
    !p ||
    p.simulated ||
    p.encounter ||
    p.gymRun?.active ||
    p.leagueRun?.active ||
    !p.teamIds?.length
  )
    return null;
  const away = idleAwayIds(p);
  const team = p.teamIds.map((id) => p.party.find((c) => c.id === id));
  if (
    team.some(
      (c) => !c || away.has(c.id) || c.condition?.recoveryHeld || c.cond?.hold,
    )
  )
    return null;
  let deadline = 0;
  const injured = [];
  for (const c of team) {
    const k = c.condition;
    if (!k) return null;
    const at = k.asOf || now;
    const until = Math.max(at + (k.fullInMs || 0), at + (k.statusMs || 0));
    if (((k.fullInMs || 0) > 0 || (k.statusMs || 0) > 0) && until > now) {
      deadline = Math.max(deadline, until);
      injured.push(c.id);
    }
  }
  if (!injured.length) return { ready: true, key: null, deadline: now };
  const signature = JSON.stringify(
    team.map((c) => [
      c.id,
      c.cond || {
        at: c.condition.asOf,
        hp: c.condition.hp,
        pp: c.condition.pp,
        status: c.condition.status,
      },
    ]),
  );
  let hash = 2166136261;
  for (let i = 0; i < signature.length; i++)
    hash = Math.imul(hash ^ signature.charCodeAt(i), 16777619);
  return {
    ready: false,
    deadline,
    key: `${p.trainerId || p.name}:${hash >>> 0}`,
  };
}
export function healingNotice(p, storage, now = Date.now()) {
  const state = partyRecovery(p, now),
    key = `rivals.party-healing.v1:${p?.trainerId || p?.name}`;
  let previous;
  try {
    previous = JSON.parse(storage.getItem(key) || "null");
  } catch {}
  if (!state) {
    try {
      storage.removeItem(key);
    } catch {}
    return false;
  }
  if (!state.ready) {
    try {
      storage.setItem(
        key,
        JSON.stringify({ cycle: state.key, deadline: state.deadline }),
      );
    } catch {}
    return false;
  }
  if (!previous?.cycle) return false;
  try {
    storage.setItem(key, JSON.stringify({ cycle: null }));
  } catch {
    return false;
  }
  return true;
}
