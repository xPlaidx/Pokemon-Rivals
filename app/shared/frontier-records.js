import {noteCoopCounter} from "./cooperative-research.js";
import { formatOf, formatRecord } from "./frontier-formats.js";
import { SEASONS } from "./season-calendar.js";
import { addLegacyEvent } from "./trainer-legacy.js";
// The win records are tracked separately from BP so battles still count at the daily cap.
export const frontierFacilityRecord = (p, venue, format="singles") => {
 const base=venue === "tower" ? p.tower : p.tower?.[venue];
 return format==="doubles" ? base?.doubles : base;
};
export const frontierBestWins = record => Math.max(0, record?.best || 0, record?.run?.format==="doubles"?0:record?.run?.wins || 0);

const winsOf = n => Number.isSafeInteger(n) && n > 0 ? n : 0;

function hasRankedHistory(p,venue,format){
 const run=frontierFacilityRecord(p,venue)?.run;
 const boards=p.frontierSeasons?.records||{};
 return !!(formatOf(run)===format&&run?.season?.ranked)||SEASONS.some(s=>s.facility===venue&&s.battleFormat===format&&
  (typeof boards[s.id]?.entryDay==="string"||winsOf(boards[s.id]?.boards?.featured)>0));
}

// The existing best streak is a career record that may include the featured
// ranked Season challenge. Ordinary friend rankings deliberately exclude
// those attempts. Seed older pre-Season records without changing the career
// record. If a legacy ranked score could account for the career high, only
// retain verifiable ordinary scores from the season's ordinary boards.
export function ordinaryFrontierBestInfo(p,venue,format="singles") {
  const base=frontierFacilityRecord(p,venue),record=frontierFacilityRecord(p,venue,format);
  const run=base?.run,matching=formatOf(run)===format,activeOrdinary=matching&&!run?.season?.ranked?winsOf(run?.wins):0;
  const boards=p.frontierSeasons?.records||{};
  const ordinaryMonthly=Math.max(0,...SEASONS.map(s=>winsOf(boards[s.id]?.boards?.[venue+":"+format])));
  let ceiling,score;
  if(Number.isSafeInteger(record?.ordinaryBest)&&record.ordinaryBest>=0){
    score=Math.max(record.ordinaryBest,activeOrdinary,ordinaryMonthly);
    ceiling=winsOf(record.ordinaryBestCeiling);
  }else{
    // A ranked run can survive a monthly cutoff and continue increasing the
    // career record even though its Season board stopped recording. Any prior
    // ranked entry is therefore evidence of possible mixing, not just a tie
    // against the known featured score.
    const rankedHistory=hasRankedHistory(p,venue,format);
    const career=winsOf(record?.best);
    score=Math.max(activeOrdinary,ordinaryMonthly,rankedHistory?0:career);
    ceiling=rankedHistory?career:0;
  }
  return {score,ceiling:ceiling>score?ceiling:0};
}
export const ordinaryFrontierBest=(p,venue,format="singles")=>ordinaryFrontierBestInfo(p,venue,format).score;

// Ordinary cumulative wins are distinct from streaks. Old aggregate histories
// may include ranked Seasonal wins; a verified ordinary streak is a lower
// bound, not a guessed total. Tracking starts before the first new ranked entry
// and alongside ordinary win settlement; no historical saves are rewritten.
export function ordinaryFrontierCareerInfo(p,venue,format="singles"){
 const record=frontierFacilityRecord(p,venue,format);
 const best=ordinaryFrontierBestInfo(p,venue,format);
 if(Number.isSafeInteger(record?.ordinaryTotalWins)&&record.ordinaryTotalWins>=0)
  return {score:Math.max(record.ordinaryTotalWins,best.score),incomplete:record.ordinaryTotalWinsIncomplete===true||best.ceiling>0};
 const ranked=hasRankedHistory(p,venue,format);
 const legacy=venue==="tower"&&format==="singles"?winsOf(p.quests?.extra?.life?.towerWins):0;
 const total=Math.max(winsOf(record?.totalWins),legacy,winsOf(record?.best),best.score);
 if(ranked||best.ceiling>0||winsOf(record?.best)>best.score)return {score:best.score,incomplete:total>best.score||best.ceiling>0};
 return {score:total,incomplete:total>0&&Math.max(winsOf(record?.totalWins),legacy)<total};
}
function saveOrdinaryCareer(record,info,increment=0){
 record.ordinaryTotalWins=Math.min(Number.MAX_SAFE_INTEGER,info.score+increment);
 if(info.incomplete)record.ordinaryTotalWinsIncomplete=true;
 else delete record.ordinaryTotalWinsIncomplete;
}

export function seedOrdinaryFrontierBest(p,venue,format="singles") {
  const record=formatRecord(frontierFacilityRecord(p,venue),format);
  const regular=ordinaryFrontierBestInfo(p,venue,format);
  saveOrdinaryCareer(record,ordinaryFrontierCareerInfo(p,venue,format));
  record.ordinaryBest=regular.score;
  if(regular.ceiling)record.ordinaryBestCeiling=regular.ceiling;
  else delete record.ordinaryBestCeiling;
}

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
  // Capture the ordinary best *before* settlement updates the aggregate
  // record, including on the first ranked win. No other progression changes.
  const regular=ordinaryFrontierBestInfo(p,venue,format);
  saveOrdinaryCareer(record,ordinaryFrontierCareerInfo(p,venue,format),base.run?.season?.ranked?0:1);
  record.ordinaryBest=base.run?.season?.ranked?regular.score:Math.max(regular.score,winsOf(base.run?.wins)+1);
  if(regular.ceiling>record.ordinaryBest)record.ordinaryBestCeiling=regular.ceiling;
  else delete record.ordinaryBestCeiling;
  record.totalWins = frontierCareerWins(p, venue,format) + 1;
  noteCoopCounter(p,"frontier",1,now);
  const streak = (base.run?.wins || 0) + 1;
  if (streak > (record.best || 0) && [7,10,14,20,21,28,30,35,40,42,49,50,70,100,170].includes(streak))
    addLegacyEvent(p, "frontier", { region: "sinnoh", label: `Battle ${venue[0].toUpperCase()+venue.slice(1)} · ${streak} wins${format==="doubles"?" · Doubles":""}` },now);
}
