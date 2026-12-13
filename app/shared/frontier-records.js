// The win records are tracked separately from BP so battles still count at the daily cap.
export const frontierFacilityRecord = (p, venue) => venue === "tower" ? p.tower : p.tower?.[venue];
export const frontierBestWins = record => Math.max(0, record?.best || 0, record?.run?.wins || 0);

export function frontierCareerWins(p, venue) {
  const record = frontierFacilityRecord(p, venue);
  // Tower already had a lifetime Journal counter. Factory and Hall use their saved
  // best streak as the historical minimum when an older save lacks the new counter.
  const legacy = venue === "tower" ? p.quests?.extra?.life?.towerWins || 0 : 0;
  return Math.max(legacy, record?.totalWins || 0, frontierBestWins(record));
}
// Run this before advancing the streak, so the current win is only counted once.
export function recordFrontierWin(p, venue) {
  const record = frontierFacilityRecord(p, venue);
  record.totalWins = frontierCareerWins(p, venue) + 1;
}
