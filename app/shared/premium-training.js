import { EV_KEYS, trainedEVs, currentBuildTraining, availableBuildTraining } from "./build-training.js";
import { EV_STAT_MAX, EV_TOTAL_MAX } from "./ev-limits.js";
import { speciesData } from "./game-data.js";
import { NATURE_NAMES } from "./natures.js";

export const fullEVBank = () => Object.fromEntries(EV_KEYS.map(k => [k, EV_STAT_MAX]));
export const needsFullEVBank = c => EV_KEYS.some(k => trainedEVs(c)[k] < EV_STAT_MAX);
export function initialKitTraining(c) {
  const current = currentBuildTraining(c), data = speciesData(c.species, c.form);
  let remaining = EV_TOTAL_MAX;
  const evs = Object.fromEntries(EV_KEYS.map(k => {
    const n = Math.min(remaining, current.evs[k]); remaining -= n; return [k,n];
  }));
  if (remaining === EV_TOTAL_MAX) {
    const offense = data?.baseStats?.atk >= data?.baseStats?.spa ? "atk" : "spa";
    evs.hp = 252; evs[offense] = 252; evs.spd = 6;
  }
  return {
    evs, ivs:Object.fromEntries(EV_KEYS.map(k=>[k,c.ivs?.[k]===0?0:31])),
    nature:current.nature, ability:current.ability
  };
}
export function validateKitTraining(c, input) {
  if (!input || typeof input !== "object" || Array.isArray(input)) throw Error("Review the Competitive Training Kit options first.");
  const legal = [...new Set(speciesData(c.species,c.form)?.abilities || [])];
  if (!legal.includes(input.ability)) throw Error("Choose one of this Pokémon’s normal abilities.");
  if (!NATURE_NAMES.includes(input.nature)) throw Error("Choose a Nature.");
  const ivs={}, evs={};
  for(const key of ["ivs","evs"])if(!input[key]||Array.isArray(input[key])||typeof input[key]!=="object"||Object.keys(input[key]).length!==EV_KEYS.length||EV_KEYS.some(k=>!Object.hasOwn(input[key],k)))throw Error("Choose all six IV and EV values.");
  for(const k of EV_KEYS){
    if(![0,31].includes(input.ivs[k]))throw Error("Each IV must be 0 or 31.");
    if(!Number.isInteger(input.evs[k])||input.evs[k]<0||input.evs[k]>EV_STAT_MAX)throw Error("Each EV must be between 0 and 252.");
    ivs[k]=input.ivs[k];evs[k]=input.evs[k];
  }
  if(Object.values(evs).reduce((a,b)=>a+b,0)>EV_TOTAL_MAX)throw Error("An active spread uses at most 510 EVs.");
  const current = currentBuildTraining(c), unlocked=availableBuildTraining(c);
  if(c.level>=50 && !needsFullEVBank(c) && legal.every(a=>unlocked.abilities.includes(a)) &&
    current.nature===input.nature && current.ability===input.ability &&
    EV_KEYS.every(k=>current.evs[k]===evs[k]&&(c.ivs?.[k]??31)===ivs[k]))
    throw Error("This Pokémon already has the selected training.");
  return {ivs,evs,ability:input.ability,nature:input.nature,legal};
}
