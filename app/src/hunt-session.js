export const EV_NAMES = { hp: "HP", atk: "Attack", def: "Defense", spa: "Sp. Atk", spd: "Sp. Def", spe: "Speed" };
// `short` uses small labels (Atk, Def...) for the little badge on the battle screen, so it stays on one line.
const EV_SHORT = { hp: "HP", atk: "Atk", def: "Def", spa: "SpA", spd: "SpD", spe: "Spe" };
export function evYieldText(yieldEV, short = false) {
  const names = short ? EV_SHORT : EV_NAMES;
  return Object.entries(names).filter(([id]) => yieldEV?.[id] > 0).map(([id, name]) => `${yieldEV[id]} ${name}`).join(" · ") || "None";
}
export function newHuntSession(owner, area) {
  return { owner, area, records: [], xp: {}, evs: {}, items: {}, research: 0, trainerXP: 0, money: 0 };
}
// A pending payout may coexist with a next encounter saved by the server
// (for example a stopped Hunt's last in-flight start or a reload). Keep all
// settled records, finish just this encounter, then offer the payout again.
export function reopenHuntForEncounter(session, player) {
  if (!session?.finished || session.owner !== player?.trainerId || !player.encounter) return null;
  const previous = session.current;
  const current = previous?.key && !previous.settled && !session.records.some(r=>r.key===previous.key)
    ? previous : { key: `resume-${player.encounter.id}`, settled: false };
  return { ...session, finished: false, stopping: true, current };
}
// Estimate gross rewards without mutating the old save or revalidating a throw
// the server has already accepted (the client's inventory can be stale).
export function huntRewardBaseline(before, spentBall, field) {
  if (!spentBall || before.simulated) return before;
  if (field) return { ...before, [field]: Math.max(0, (before[field] || 0) - 1) };
  return {
    ...before,
    items: { ...before.items, [spentBall]: Math.max(0, (before.items?.[spentBall] || 0) - 1) },
  };
}
// Sum settled battle deltas, rather than a whole-session save difference which could include idle rewards.
export function recordHuntBattle(session, key, outcome, before, after, groups, caught = null) {
  if (!session || session.records.some((r) => r.key === key)) return session;
  const next = {
    ...session,
    records: [...session.records, { key, outcome, caught: caught ? { id: caught.id, species: caught.species, level: caught.level, shiny: !!caught.shiny } : null }],
    xp: { ...session.xp },
    items: { ...session.items },
    evs: { ...session.evs },
  };
  for (const { mon, amount } of groups.xp || []) {
    const old = next.xp[mon.id];
    const { id, species, form, gender, shiny, nickname } = mon;
    next.xp[id] = { mon: { id, species, form, gender, shiny, nickname }, amount: (old?.amount || 0) + amount };
  }
  for (const { id, name, amount } of groups.items || []) {
    next.items[id] = { id, name, amount: (next.items[id]?.amount || 0) + amount };
  }
  const beforeById = new Map((before.party || []).map((mon) => [mon.id, mon]));
  for (const mon of after.party || []) {
    const old = beforeById.get(mon.id);
    if (!old) continue;
    for (const id of Object.keys(EV_NAMES)) {
      const delta = Math.max(0, (mon.evs?.[id] || 0) - (old.evs?.[id] || 0));
      next.evs[id] = (next.evs[id] || 0) + delta;
    }
  }
  next.research += Math.max(0, (after.research || 0) - (before.research || 0));
  next.trainerXP += Math.max(0, (after.trainer?.xp || 0) - (before.trainer?.xp || 0));
  next.money += (after.money || 0) - (before.money || 0);
  return next;
}
