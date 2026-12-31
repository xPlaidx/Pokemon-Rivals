import { SEASONS } from "./season-calendar.js";
import { gameDay } from "./reset-clock.js";
import { regionChampion } from "./region-content.js";

export const PYRAMID_SEASON_BOARD="pyramid";
export const PYRAMID_SEASON_VERSION=1;
const activeSeason=day=>SEASONS.find(s=>s.start<=day&&day<s.end);
const enabled=()=>typeof process==="undefined"||process.env?.RIVALS_FRONTIER_SEASONS!=="0";

// This is a secondary scoreboard only. The featured entry, crowns, annual
// points, four claim receipts and 300 BP reward matrix remain unchanged.
export function pyramidSeasonInfo(p){
 return {version:PYRAMID_SEASON_VERSION,unlocked:!!regionChampion(p,"sinnoh")};
}

export function pyramidSeasonSideNote(s){
 if(s?.n===1)return "Battle wins on your BP-eligible Ascension 0 daily Pyramid expedition also count.";
 if(s?.n===12)return "Clear an Act on a BP-eligible Ascension 0 daily Pyramid expedition to count the Pyramid as one facility.";
 return "";
}

// Called only from authoritative successful room settlement, after cleared
// floor/Act advancement, in the same save as that progression. Do not count
// practice, legacy, pre-season or prior-season runs, or duplicate settlements.
export function recordPyramidSeasonProgress(p,run,{combat=false,kind=""}={},now=Date.now()){
 if(!enabled()||p?.simulated||run?.coopMode||run?.rewardDraft!==1||run.rewardEligible!==true||(run.ascension||0)>0||
    typeof run.id!=="string"||typeof run.entryDay!=="string"||
    !Number.isFinite(run.startedAt)||gameDay(run.startedAt)!==run.entryDay||
    p.tower?.pyramid?.run?.id!==run.id)return false;
 const day=gameDay(now),s=activeSeason(day);
 // Match the featured mode's period cutoff: continue across an ordinary day
 // reset, but do not transfer a run into the next month or revise a final board.
 if(!s||activeSeason(run.entryDay)?.id!==s.id||run.entryDay>day)return false;
 const score=run.cleared;
 if(!Number.isInteger(score)||score<1||score>30||run.floor!==score)return false;
 const records=((p.frontierSeasons??={}).records??={});
 const r=records[s.id]??={boards:{},claimed:{},side:0,participants:[]};
 const attempts=r.pyramidEntries??={};
 const prior=attempts[run.entryDay];
 if(prior&&(prior.id!==run.id||score<=prior.score))return false;
 attempts[run.entryDay]={id:run.id,score,...(run.expeditionVersion===1?{expeditionVersion:1}:{}),battleWins:(prior?.battleWins||0)+(combat?1:0)};
 r.boards??={};r.boards[PYRAMID_SEASON_BOARD]=Math.max(r.boards[PYRAMID_SEASON_BOARD]||0,score);
 // Existing broad side objectives only. A noncombat shop/recovery/event
 // updates the floors board but does not count as a battle win.
 const limit=s.targets[3];
 if(s.n===1&&combat)r.side=Math.min(limit,(r.side||0)+1);
 // A completed Pyramid Act is equivalent to a completed ordinary facility
 // round for December's DISTINCT-facility goal. Later Acts cannot add a second
 // Pyramid facility, and other months retain their exact themed requirements.
 if(s.n===12&&combat&&kind==="champion"&&run.clearedAct>=1){
  r.rounds=[...new Set([...(r.rounds||[]),PYRAMID_SEASON_BOARD])];
  r.side=Math.max(r.side||0,Math.min(limit,r.rounds.length));
 }
 return true;
}
