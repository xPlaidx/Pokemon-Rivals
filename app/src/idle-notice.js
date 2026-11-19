import { areaFor } from "../shared/expeditions.js";

// Keep the receipt separate for each account/local mode. Reviewing or polling
// the same result must not repeatedly announce it.
export function idleCompletionNotice(player, scope, storage, seen) {
  const result = player?.idleSummary;
  if (!result?.id || result.acknowledged) return null;
  const key = `rivals.idle-notice.v1:${scope}:${player.trainerId || player.name}`;
  const receipt = `${key}:${result.id}`;
  if (seen.has(receipt)) return null;
  try {
    if (storage.getItem(key) === result.id) return null;
  } catch {}
  seen.add(receipt);
  try { storage.setItem(key, result.id); } catch {}
  const place = areaFor(result.region)?.name || "the expedition";
  const text = result.reason === "Party fainted"
    ? `Your expedition party fainted at ${place} and returned home. Tap to review the results.`
    : result.reason === "Recalled"
      ? `Your team returned early from ${place}. Tap to review the results.`
      : `Your team returned from ${place}. Tap to review the results.`;
  return { text, options: { title: "Idle expedition ended", category: "unlock", icon: "explore", action: "idle" } };
}
