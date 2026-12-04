// Hunt mode hides the battle controls (data-hunt-switch) while it swaps one encounter for the next. This decides when
// that hiding has to stop, so a missed clear path can never leave a live battle with an empty control box.
//   switching: the flag is set      pending: a Hunt encounter start is in flight      pendingAge: ms since it began
//   liveBattle: a battle that is still being fought (not ended) is on screen          idleMs: ms the flag has stood with nothing in flight
export const HUNT_SWITCH_PENDING_LIMIT = 30000;
export const HUNT_SWITCH_IDLE_LIMIT = 1500;
export function shouldClearHuntSwitch({ switching, pending, pendingAge = 0, liveBattle = false, idleMs = 0 }) {
  if (!switching) return false;
  if (pending) return pendingAge > HUNT_SWITCH_PENDING_LIMIT || (liveBattle && pendingAge > 2500);
  return liveBattle || idleMs > HUNT_SWITCH_IDLE_LIMIT;
}
