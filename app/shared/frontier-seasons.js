import { SEASONS } from "./season-calendar.js";
import { pyramidSeasonInfo } from "./pyramid-seasons.js";
import { gameDay, nextReset } from "./reset-clock.js";
import { speciesData,speciesLabel } from "./game-data.js";
import { applyBuild } from "./builds.js";
import {baseSpeciesOf} from "./eggs.js";
import {speciesAvailable} from "./species-availability.js";
import { ticketCapacity } from "./ticket-capacity.js";
import { STACK_MAX } from "./stack.js";
import { towerOpen } from "./battle-tower.js";
import { seedOrdinaryFrontierBest } from "./frontier-records.js";
import { formatOf } from "./frontier-formats.js";
import { ITEMS } from "./items.js";

export { SEASONS };
export function seasonFamilies(p){
 const known=[...(p.pokedex?.caught||[]),...(p.party||[]).map(m=>m.species)],families=new Map();
 for(const id of known){const s=speciesData(id);if(!s||!speciesAvailable(p,s.name))continue;const root=baseSpeciesOf(s.name);if(speciesData(root)&&speciesAvailable(p,root))families.set(root,speciesLabel(root));}
 return [...families].map(([id,name])=>({id,name})).sort((a,b)=>a.name.localeCompare(b.name));
}
export const seasonsEnabled = () => typeof process === "undefined" || process.env?.RIVALS_FRONTIER_SEASONS !== "0";
const dayNumber = day => Date.parse(day+"T00:00:00Z")/86400000;
export const seasonAt = (now=Date.now()) => SEASONS.find(s=>s.start<=gameDay(now)&&gameDay(now)<s.end);
export const nextSeason = (now=Date.now()) => SEASONS.find(s=>s.start>gameDay(now));
export const seasonById = id => SEASONS.find(s=>s.id===id);
export const stateFor = (p,id) => p.frontierSeasons?.records?.[id] || {};
const recordFor = (p,id) => ((p.frontierSeasons??={}).records??={})[id]??= {boards:{},claimed:{},side:0,participants:[]};
export const runOf = (p,f) => (f==="tower"?p.tower:p.tower?.[f])?.run;
export const activeRun = p => ["tower","factory","hall","castle","arcade","pyramid"].map(f=>({facility:f,run:runOf(p,f)})).find(x=>x.run);
export const boardKey = (f,format) => f+":"+format;
const gen = n => n<=151?1:n<=251?2:n<=386?3:n<=493?4:0;
const norm = s => String(s||"").toLowerCase().replace(/[^a-z0-9]/g,"");
const WEATHER_MOVES = new Set(["raindance","sunnyday","sandstorm","hail"]);
const WEATHER_ABILITIES = new Set(["drizzle","drought","sandstream","snowwarning"]);
export function rosterFacts(p,ids=[],builds) {
  const mons=ids.map(id=>p.party?.find(m=>m.id===id)).filter(Boolean).map(m=>applyBuild(p,m,builds?.[m.id]));
  const data=mons.map(m=>speciesData(m.species,m.form));
  return {ids:mons.map(m=>m.id),gens:data.map(s=>s?gen(s.number):0),
    types:data.map(s=>s?.types||[]), weather:mons.some(m=>m.moveIds?.some(x=>WEATHER_MOVES.has(norm(x)))||WEATHER_ABILITIES.has(norm(m.ability)))};
}
export function themedRosterProblem(s,facts,type) {
  if(!s) return "No ranked season is active.";
  if(s.n===4 && (!type||!facts.types.length||!facts.types.every(ts=>ts.includes(type)))) return "Choose a shared type for every Pokémon.";
  if(s.n===6&&!facts.weather) return "Bring a Pokémon with a weather-setting move or ability.";
  if(s.n>=8&&s.n<=11 && (!facts.gens.length||facts.gens.some(g=>g!==s.n-7))) return "Every Pokémon must be from the featured generation.";
  if(s.n===12&&(facts.gens.length!==4||new Set(facts.gens).size!==4||facts.gens.includes(0))) return "Choose one Pokémon introduced in each generation.";
  return null;
}
export function prepareSeasonStart(p,facility,body,now=Date.now()) {
  const season=seasonAt(now), ranked=body?.ranked===true;
  if(ranked && (!seasonsEnabled()||p.simulated||!towerOpen(p)||!season)) throw Error("Ranked Frontier is not open.");
  if(!seasonsEnabled()||p.simulated||!season) return null;
  if(ranked) {
    if(body.seasonId!==season.id||facility!==season.facility||(body.format||"singles")!==season.battleFormat) throw Error("That challenge has changed. Reopen Seasons.");
    if(stateFor(p,season.id).entryDay===gameDay(now)) throw Error("Today's ranked entry has been used.");
    if(runOf(p,facility)) throw Error("Finish your current streak in this facility first.");
  }
  const facts=rosterFacts(p,Array.isArray(body?.ids)?body.ids:[],body?.builds);
  if(ranked) { const problem=themedRosterProblem(season,facts,body.type); if(problem) throw Error(problem); }
  return {id:season.id,ranked,day:gameDay(now),facts,...(ranked&&season.n===4?{type:body.type}:{})};
}
export function seasonSeed(meta, fallback) {
  if(!meta?.ranked) return fallback;
  // Same season/day, same starting seed. Keep it on the run, not a rolling clock.
  let h=2166136261;
  for(const c of meta.id+":"+meta.day) { h^=c.charCodeAt(0);h=Math.imul(h,16777619); }
  return h>>>0;
}
export function commitSeasonStart(p,run,meta) {
  if(!meta||!run) return;
  // Save the pre-ranked ordinary history before marking this ranked entry.
  // Otherwise a first ever Season start could make old career highs ambiguous.
  if(meta.ranked){
    const season=seasonById(meta.id);
    if(season)seedOrdinaryFrontierBest(p,season.facility,formatOf(run));
  }
  run.season=meta;
  if(meta.ranked) {
    const r=recordFor(p,meta.id);r.entryDay=meta.day;
    if(meta.type) r.selectedTypes=[...new Set([...(r.selectedTypes||[]),meta.type])];
  }
}
function sideCount(r,key,limit) {
  r.sideCounts??={};r.sideCounts[key]=Math.min(limit,(r.sideCounts[key]||0)+1);
}
export function recordSeasonSwap(p,run,now=Date.now()) {
  const s=seasonAt(now);
  if(!s||s.n!==3||run?.season?.id!==s.id) return;
  const r=recordFor(p,s.id);
  r.side=Math.min(s.targets[3],(r.side||0)+1);
}
export function recordSeasonWin(p,facility,run,result,now=Date.now(),participants=null) {
  const s=seasonAt(now), m=run?.season;
  if(!s||!m||m.id!==s.id||!result?.won||!Number.isInteger(result.wins)) return;
  const r=recordFor(p,s.id);
  const format=formatOf(run),b=m.ranked?"featured":boardKey(facility,format);
  r.boards??={};const prior=r.boards[b]||0;
  r.boards[b]=Math.max(prior,result.wins);
  if(m.ranked&&s.targets.slice(0,3).some(n=>prior<n&&result.wins>=n))r.medalAt=now;
  r.participants=[...new Set([...(r.participants||[]),...(participants===null?m.facts?.ids||[]:participants.filter(id=>m.facts?.ids?.includes(id)))])];
  const limit=s.targets[3], gens=m.facts?.gens||[], pure=g=>gens.length>0&&gens.every(x=>x===g);
  let qualifies=false;
  switch(s.n){
    case 1: qualifies=!m.ranked&&facility!=="tower";break;
    case 2: qualifies=!m.ranked&&facility!=="tower"&&format==="doubles";break;
    case 4:
      if(!m.ranked&&facility==="hall") for(const t of m.facts?.types?.[0]||[]) if(r.selectedTypes?.includes(t)) sideCount(r,t,limit);
      r.side=Math.max(0,...Object.values(r.sideCounts||{}));break;
    case 5: qualifies=!m.ranked&&facility==="castle"&&format==="singles";break;
    case 6: if(facility==="arcade"&&/rain|sun|sand|hail/i.test(result.condition||"")) {r.weather=[...new Set([...(r.weather||[]),result.condition])];r.side=Math.min(limit,r.weather.length);} break;
    case 7: if(!m.ranked&&facility==="hall"){r.hallWins=Math.min(limit,(r.hallWins||0)+1);if(result.type)r.hallTypes=[...new Set([...(r.hallTypes||[]),result.type])];r.side=r.hallTypes?.length>=3?r.hallWins:Math.min(limit-1,r.hallWins);} break;
    case 8: qualifies=!m.ranked&&facility==="tower"&&format==="doubles"&&pure(1);break;
    case 9: qualifies=!m.ranked&&facility==="tower"&&format==="singles"&&pure(2);break;
    case 10: qualifies=!m.ranked&&facility==="tower"&&format==="doubles"&&pure(3);break;
    case 11: qualifies=!m.ranked&&["castle","arcade"].includes(facility)&&format==="doubles"&&pure(4);break;
    case 12: if(!m.ranked&&result.roundDone){r.rounds=[...new Set([...(r.rounds||[]),facility])];r.side=Math.min(limit,r.rounds.length);}break;
  }
  if(qualifies)r.side=Math.min(limit,(r.side||0)+1);
}
export const goalProgress = (r,i) => i===3?r.side||0:r.boards?.featured||0;
export function claimSeasonGoal(p,id,i,family,now=Date.now()) {
  const s=seasonById(id),r=stateFor(p,id);
  if(!seasonsEnabled()||!towerOpen(p)||p.simulated||!s||s.start>gameDay(now)||!Number.isInteger(i)||i<0||i>3)throw Error("Invalid season goal.");
  if(r.claimed?.[i])throw Error("This reward was already claimed.");
  if(goalProgress(r,i)<s.targets[i])throw Error("Finish the goal first.");
  const reward=s.rewards[i];
  if(!Number.isSafeInteger((p.tower?.bp||0)+reward.bp))throw Error("Battle Point balance is full.");
  for(const [item,n] of reward.items){
    if(item==="ticket"&&(p.tickets||0)+n>ticketCapacity(p))throw Error("Make room for the tickets first.");
    else if(item==="family"){
      if(!seasonFamilies(p).some(f=>f.id===family))throw Error("Choose a registered Pokémon family.");
      if(!Number.isSafeInteger((p.pokemonCandies?.[family]||0)+n))throw Error("Family candy balance is full.");
    }else if(item!=="ticket"&&(!ITEMS[item]||(p.items?.[item]||0)+n>STACK_MAX))throw Error("Make room for this reward first.");
  }
  p.tower??={};p.tower.bp=(p.tower.bp||0)+reward.bp;
  for(const [item,n] of reward.items){
    if(item==="ticket")p.tickets=(p.tickets||0)+n;
    else if(item==="family"){p.pokemonCandies??={};p.pokemonCandies[family]=(p.pokemonCandies[family]||0)+n;}
    else {p.items??={};p.items[item]=(p.items[item]||0)+n;}
  }
  r.claimed??={};r.claimed[i]={at:now,...(family?{family}:{})};
  return reward;
}
export function claimSeasonRibbon(p,id,pokemonId,now=Date.now()){
  const s=seasonById(id),r=stateFor(p,id);
  if(!seasonsEnabled()||!towerOpen(p)||p.simulated||!s||!s.targets.every((n,i)=>goalProgress(r,i)>=n)||r.ribbon)throw Error("Complete all four season goals first.");
  if(!r.participants?.includes(pokemonId)||!p.party?.some(m=>m.id===pokemonId))throw Error("Choose an owned Pokémon that participated.");
  r.ribbon={pokemonId,at:now};
  const ribbons=(p.trainerLegacy??={}).ribbons??={};
  const owned=ribbons[pokemonId]??={};
  owned["season:"+id]={id:"season:"+id,date:now,title:s.title+" Ribbon",detail:"Completed all four Frontier Season "+s.n+" goals."};
}
export function seasonAnnouncement(p,now=Date.now()) {
  if(!seasonsEnabled()||p.simulated||p.starterPending||p.rivalPending)return null;
  const day=gameDay(now),s=seasonAt(now),up=nextSeason(now);
  // Welcome once on first visit during the new season (also covers missing opening day).
  if(s&&!p.frontierSeasons?.welcomed?.[s.id])return {key:"welcome:"+s.id,kind:"welcome",seasonId:s.id,day,days:0};
  const days=up?dayNumber(up.start)-dayNumber(day):s?dayNumber(s.end)-dayNumber(day):Infinity;
  if(up&&days>=1&&days<=7&&p.frontierSeasons?.announcementDay!==day)return {key:"preview:"+day,kind:"preview",seasonId:up.id,day,days};
  if(!up&&s&&days>=1&&days<=7&&p.frontierSeasons?.announcementDay!==day)return {key:"ending:"+day,kind:"ending",seasonId:s.id,day,days};
  return null;
}
export function acknowledgeSeasonAnnouncement(p,key,now=Date.now()){
  const a=seasonAnnouncement(p,now);
  if(!a||a.key!==key)return false;
  p.frontierSeasons??={};
  if(a.kind==="welcome"){p.frontierSeasons.welcomed??={};p.frontierSeasons.welcomed[a.seasonId]=true;p.frontierSeasons.announcementDay=a.day;}
  else p.frontierSeasons.announcementDay=a.day;
  return true;
}
export function seasonView(p,now=Date.now()){
 if(!seasonsEnabled()||p.simulated)return null;
 const s=seasonAt(now),next=nextSeason(now),a=(s&&runOf(p,s.facility)?{facility:s.facility,run:runOf(p,s.facility)}:activeRun(p));
 return {unlocked:towerOpen(p),day:gameDay(now),resetAt:nextReset(now),current:s?.id||null,next:next?.id||null,entryUsed:!!s&&stateFor(p,s.id).entryDay===gameDay(now),pyramid:pyramidSeasonInfo(p),active:a?{facility:a.facility,id:a.run.season?.id,ranked:!!a.run.season?.ranked,wins:a.facility==="pyramid"?a.run.cleared:a.run.wins}:null,announcement:seasonAnnouncement(p,now)};
}
export function rankRows(players,id,board="featured"){
 const ranked=players.map(p=>({name:p.name,avatar:p.avatar||"red",score:stateFor(p,id).boards?.[board]||0})).filter(r=>r.score>0).sort((a,b)=>b.score-a.score||a.name.localeCompare(b.name));
 return ranked.map((r,i)=>({...r,rank:i&&r.score===ranked[i-1].score?ranked.findIndex(x=>x.score===r.score)+1:i+1}));
}
export function seasonCrowns(players,id,now=Date.now()){
 const s=seasonById(id);if(!s||s.end>gameDay(now))return [];
 const rows=rankRows(players,id).filter(r=>r.score>=s.targets[0]);
 return rows.length>=2?rows.filter(r=>r.rank===1):[];
}
export function annualRanks(players,now=Date.now()){
 const points=new Map(players.map(p=>[p.name,[]]));
 for(const s of SEASONS){
  if(!seasonCrowns(players,s.id,now).length)continue;
  for(const r of rankRows(players,s.id))if(r.rank<=3&&r.score>=s.targets[0])points.get(r.name).push(4-r.rank);
 }
 const rows=players.map(p=>({name:p.name,avatar:p.avatar||"red",score:points.get(p.name).sort((a,b)=>b-a).slice(0,8).reduce((a,b)=>a+b,0)})).filter(r=>r.score>0).sort((a,b)=>b.score-a.score||a.name.localeCompare(b.name));
 return rows.map(r=>({...r,rank:rows.findIndex(x=>x.score===r.score)+1}));
}
