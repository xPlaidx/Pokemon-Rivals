// Navigation to the Bag or Pokémon pages does not move the player out of a Gym.
// Starting an unrelated activity must go through the explicit leave/reset action first.
export function assertGymAction(p, path) {
  if (!p?.gymRun?.active) return;
  if (["battle", "simulated/friend", "expedition", "quests/encounter", "idle/start", "league/start", "safari/start", "region/open", "center/heal"].includes(path)
    || /^(mart|lab|oak)\//.test(path)
    || /^rooms(?:\/join|\/[^/]+\/accept)?$/.test(path))
    throw Error("Finish or leave your Gym run before starting another activity.");
}
