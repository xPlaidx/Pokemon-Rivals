import { assertTrainerBattle, displayName, gymTrainersAt, sortTrainerList, trainerDef, trainerList, trainerStatus } from "../shared/trainers.js";

// Follow the authoritative run step, never the visual list order. Only an
// actual win over the preceding Gym trainer can offer the shortcut.
export function nextGymTrainer(player, battle, now = Date.now()) {
  const run = player?.gymRun;
  if (!run?.active || !battle?.ended || battle.kind !== "trainer" || battle.winner !== player.name) return null;
  const previous = trainerDef(battle.trainer?.id);
  if (!previous || previous.kind !== "gymtrainer" || previous.gym !== run.gym || previous.area !== run.area) return null;
  const trainers = gymTrainersAt(run.gym);
  const step = run.step;
  if (!Number.isInteger(step) || step < 1 || step > trainers.length || previous.order !== step - 1) return null;
  const next = step === trainers.length ? trainerDef(run.gym) : trainers[step];
  if (!next || next.area !== run.area || trainerStatus(player, next.id, now).state !== "ready") return null;
  return { id: next.id, area: next.area, name: displayName(next, player),
    label: next.kind === "gym" ? "Challenge Gym Leader" : "Next Trainer" };
}

// All other location-based trainer encounters use the same list and the same
// eligibility checks as the location screen. The completed challenger is never
// eligible, even if the account ignores rematch cooldowns.
export function nextLocationTrainer(player, battle, now = Date.now()) {
  if (!player || !battle?.ended || battle.kind !== "trainer" || battle.winner !== player.name) return null;
  const previous = trainerDef(battle.trainer?.id);
  // A convention visitor is generated daily rather than listed in trainer data.
  // Its won receipt identifies the exact location, never the last-viewed page.
  const convention = !previous && Object.values(player.regionalActivities || {}).find(
    row => row?.kind === "trainer-convention" && row.status === "won" && row.id === battle.trainer?.id);
  const area = previous?.area || convention?.areaId;
  if (!area) return null;
  if (previous?.kind === "gymtrainer") return nextGymTrainer(player, battle, now);
  if (previous?.kind === "gym" || player.gymRun?.active) return null;
  const list = sortTrainerList(trainerList(player, area, now));
  for (const t of list) {
    if (t.id === battle.trainer?.id || t.state !== "ready") continue;
    // Simulated players have no cooldown; don't create an infinite rematch loop.
    if (player.simulated && t.rematch) continue;
    // League progression is managed by its active ordered run, never by
    // automatically starting a new run or leaving the current one.
    if (player.leagueRun?.active && !["elite", "champion"].includes(t.kind)) continue;
    try {
      const { def, status } = assertTrainerBattle(player, t.id, now);
      if (def.area !== area) continue;
      const label = t.kind === "gym" ? "Challenge Gym Leader"
        : t.kind === "champion" ? "Challenge Champion" : "Next Trainer";
      return { id: def.id, area: def.area, name: displayName(def, player),
        label: status.ticket ? label + " · 1 ticket" : label };
    } catch (_) { /* Locked, unaffordable, or insufficient team: consider the next eligible row. */ }
  }
  return null;
}
