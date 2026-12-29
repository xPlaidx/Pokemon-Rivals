import {noteCoopCounter} from "./cooperative-research.js";
import { formatRecord } from "./frontier-formats.js";
import { addLegacyEvent } from "./trainer-legacy.js";
// The win records are tracked separately from BP so battles still count at the daily cap.
export const frontierFacilityRecord = (p, venue, format="singles") => {
 const base=venue === "tower" ? p.tower : p.tower?.[venue];
 return format==="doubles" ? base?.doubles : base;
};
export const frontierBestWins = record => Math.max(0, record?.best || 0, record?.run?.format==="doubles"?0:record?.run?.wins || 0);

export function frontierCareerWins(p, venue, format="singles") {
  const record = frontierFacilityRecord(p, venue,format);
  // Tower already had a lifetime Journal counter. Factory and Hall use their saved
  // best streak as the historical minimum when an older save lacks the new counter.
  const legacy = format==="singles" && venue === "tower" ? p.quests?.extra?.life?.towerWins || 0 : 0;
  return Math.max(legacy, record?.totalWins || 0, frontierBestWins(record));
}
// Run this before advancing the streak, so the current win is only counted once.
export function recordFrontierWin(p, venue, now = Date.now(), format="singles") {
  const base=frontierFacilityRecord(p,venue);
  const record = formatRecord(base,format);
  record.totalWins = frontierCareerWins(p, venue,format) + 1;
  noteCoopCounter(p,"frontier",1,now);
  const streak = (base.run?.wins || 0) + 1;
  if (streak > (record.best || 0) && [7,10,14,20,21,28,30,35,40,42,49,50,70,100,170].includes(streak))
    addLegacyEvent(p, "frontier", { region: "sinnoh", label: `Battle ${venue[0].toUpperCase()+venue.slice(1)} · ${streak} wins${format==="doubles"?" · Doubles":""}` },now);
}
