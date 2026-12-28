// A monotonic acquisition count also catches eggs received and hatched between
// UI refreshes. Older saves have no count, so existing eggs are not reannounced.
export function eggReceivedNotice(player, scope, storage, seen) {
  if (!player) return null;
  const count = Math.max(0, (player.eggs?.receivedCount || 0) - (player.eggs?.specialReceivedCount || 0) - (player.giftDeskEggsReceivedCount || 0));
  const key = `rivals.egg-notice.v1:${scope}:${player.trainerId || player.name}`;
  let previous = seen.get(key) || 0;
  try {
    previous = Math.max(previous, Number(storage.getItem(key)) || 0);
  } catch {}
  seen.set(key, count);
  try {
    storage.setItem(key, String(count));
  } catch {}
  if (count <= previous) return null;
  const gained = count - previous;
  return {
    text:
      gained === 1
        ? "You received an egg. Tap to open Eggs."
        : `You received ${gained} eggs. Tap to open Eggs.`,
    options: {
      title: gained === 1 ? "Egg received" : "Eggs received",
      category: "unlock",
      icon: "gift",
      action: "go:eggs",
    },
  };
}
