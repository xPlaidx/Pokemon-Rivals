// Device-local, trainer-scoped preferences, just like Remember Collection filters.
import { SPECIAL_BALLS } from "../shared/balls.js";
import { currentBike, fuelCount } from "../shared/bike.js";
import { projectReady } from "../shared/items.js";
import { STACK_MAX } from "../shared/stack.js";
import { getServerUrl } from "./server-connection.js";
export const IDLE_CORE_BALLS = ["basic","great","ultra"];
export const IDLE_BALL_NAMES = {basic:"Poké Ball",great:"Great Ball",ultra:"Ultra Ball",...Object.fromEntries(Object.entries(SPECIAL_BALLS).map(([id,b])=>[id,b.name]))};
const IDS = [...IDLE_CORE_BALLS,...Object.keys(SPECIAL_BALLS).sort((a,b)=>SPECIAL_BALLS[a].name.localeCompare(SPECIAL_BALLS[b].name))];
const field = id => ({basic:"balls",great:"great",ultra:"ultra"})[id];
const validAmount = (n,fallback=0) => Number.isSafeInteger(n)?Math.max(0,Math.min(STACK_MAX,n)):fallback;
export const idleDefaultPreferences = Object.freeze({ preferredBalls:false, ballTypes: Object.freeze([...IDLE_CORE_BALLS]),balls:10,great:0,ultra:0,bike:false });
export const idleSupportedBallTypes = p => p?.idleSpecialBallsVersion === 1 ? IDS : IDLE_CORE_BALLS;
export const idleBallQuantity = (prefs,id) => field(id)?prefs[field(id)]||0:prefs.specialBalls?.[id]||0;
export const idleBallAvailable = (p,id) => id === "ultra" && !p.simulated && !projectReady(p,"ultra")?0:field(id)?p[field(id)]||0:p.items?.[id]||0;

export function idleDefaultsKey(p) {
  if (!p?.trainerId) return null;
  const identity = JSON.stringify([p.simulated ? "simulated" : p.guest ? "guest" : getServerUrl() || "account", p.trainerId]);
  return `rivals.idle.defaults.v1:${identity}`;
}
export function normalizeIdleDefaults(saved) {
  const counts = Object.fromEntries(IDLE_CORE_BALLS.map(id=>[id,validAmount(saved?.[field(id)],idleDefaultPreferences[field(id)])]));
  for(const id of Object.keys(SPECIAL_BALLS)) counts[id]=validAmount(saved?.specialBalls?.[id]);
  // Earlier preview preferences can be migrated by retaining their nonzero specialty choices,
  // then ordinary preferences. A type at quantity zero is intentionally retained in explicit slots.
  const previous = Array.isArray(saved?.ballTypes) ? saved.ballTypes.slice(0,3) :
    Object.keys(SPECIAL_BALLS).some(id=>counts[id]>0) ?
    [...Object.keys(SPECIAL_BALLS).filter(id=>counts[id]>0),...IDLE_CORE_BALLS.filter(id=>counts[id]>0),...IDLE_CORE_BALLS].slice(0,3) : IDLE_CORE_BALLS;
  const seen=new Set(),ballTypes=Array.from({length:3},(_,i)=>{
    const id=previous[i];
    if (!IDS.includes(id)||seen.has(id))return null;
    seen.add(id);return id;
  });
  const specialBalls=Object.fromEntries(ballTypes.filter(id=>Object.hasOwn(SPECIAL_BALLS,id)&&counts[id]>0).map(id=>[id,counts[id]]));
  return {
    ...(Object.keys(specialBalls).length ? {specialBalls} : {}),
    preferredBalls:saved?.preferredBalls===true,
    ballTypes,
    balls:seen.has("basic")?counts.basic:0,
    great:seen.has("great")?counts.great:0,
    ultra:seen.has("ultra")?counts.ultra:0,
    bike:saved?.bike===true,
  };
}
export function readIdleDefaults(p) {
  try {const key=idleDefaultsKey(p);return normalizeIdleDefaults(key&&JSON.parse(localStorage.getItem(key)));}
  catch {return normalizeIdleDefaults(null);}
}
export function saveIdleDefaults(p,prefs) {
  const key=idleDefaultsKey(p);
  if(!key)return false;
  try{localStorage.setItem(key,JSON.stringify(normalizeIdleDefaults(prefs)));return true;}catch{return false;}
}
export function setIdleBallAmount(prefs,id,n) {
  if(!prefs.ballTypes.includes(id))return prefs;
  const k=field(id);return normalizeIdleDefaults(k?{...prefs,[k]:n}:{...prefs,specialBalls:{...prefs.specialBalls,[id]:n}});
}
export function changeIdleBallType(prefs,index,id) {
  if(index<0||index>2||id&&(!IDS.includes(id)||prefs.ballTypes.some((v,i)=>i!==index&&v===id)))return prefs;
  const old=prefs.ballTypes[index];if(old===id)return prefs;
  const ballTypes=[...prefs.ballTypes];ballTypes[index]=id||null;
  const next=normalizeIdleDefaults({...prefs,ballTypes});
  return id?setIdleBallAmount(next,id,idleBallQuantity(prefs,old)||10):next;
}
export function prepareIdleDefaults(p,prefs=readIdleDefaults(p)) {
  const saved=normalizeIdleDefaults(prefs);
  const wanted=saved.preferredBalls?saved:idleDefaultPreferences;
  const ballTypes=wanted.ballTypes.filter(id=>idleSupportedBallTypes(p).includes(id));
  const count=id=>ballTypes.includes(id)?Math.min(idleBallQuantity(wanted,id),idleBallAvailable(p,id)):0;
  const specialBalls=Object.fromEntries(ballTypes.filter(id=>Object.hasOwn(SPECIAL_BALLS,id)&&count(id)>0).map(id=>[id,count(id)]));
  return {
    ballTypes,
    ...(Object.keys(specialBalls).length?{specialBalls}:{}),
    balls:count("basic"),great:count("great"),ultra:count("ultra"),
    ride:saved.bike&&!!currentBike(p)&&fuelCount(p)>0,
  };
}
