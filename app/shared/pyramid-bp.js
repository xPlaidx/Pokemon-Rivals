// The daily allowance was already consumed at the checkpoint. Pay only the
// outstanding deferred amount. A pre-update run has no pendingSecuredBP and
// its historical bankedBP was already credited to the wallet.
export function transferPyramidSecuredBP(tower, run) {
  if (!tower || !run) return null;
  const pending = Math.max(0, Math.min(run.bankedBP || 0, run.pendingSecuredBP || 0));
  if (!pending) return null;
  const before = tower.bp || 0;
  tower.bp = before + pending;
  run.pendingSecuredBP = 0;
  return { amount: pending, before, after: tower.bp };
}
