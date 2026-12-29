// An online account's save, turned into a Guest save the app can play on its own device: if the game server ever goes
// away, the exported file can be restored from the backup screen (Settings > Backup, or the welcome screen) and played
// offline. Everything that only means something online (friends, battle rooms, activity) is left out.
const ONLINE_ONLY = ["pyramidPrivate", "friends", "friendRecords", "friendActivity", "rewards", "pushTokens", "pushToken"];
export function guestSaveFromAccount(player, now = Date.now()) {
  if (!player || !Array.isArray(player.party) || !Array.isArray(player.teamIds)) throw Error("There is no save to export.");
  const copy = structuredClone(player);
  for (const key of ONLINE_ONLY) delete copy[key];
  copy.friends = [];
  copy.rewards = [];
  if(copy.tower?.pyramid) copy.tower.pyramid.run=null; // Keep banked rewards/marks, never export a server-private run or simulator seed.
  copy.encounter = null; // a wild battle in progress cannot continue elsewhere
  copy.guest = true;
  copy.simulated = false;
  copy.exportedFromAccount = { name: player.name, at: now };
  return { version: 1, player: copy };
}
