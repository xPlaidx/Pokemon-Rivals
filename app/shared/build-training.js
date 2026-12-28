import { EV_STAT_MAX, EV_TOTAL_MAX } from "./ev-limits.js";
import { speciesData } from "./game-data.js";
import { NATURE_NAMES } from "./natures.js";
export const EV_KEYS = ["hp", "atk", "def", "spa", "spd", "spe"];
const capped = n => Number.isInteger(n) ? Math.min(EV_STAT_MAX, Math.max(0, n)) : 0;
export const trainedEVs = c => Object.fromEntries(EV_KEYS.map(k => [k, Math.max(capped(c?.trainedEvs?.[k]), capped(c?.evs?.[k]))]));
export const trainingRoom = (c, k) => EV_KEYS.includes(k) ? EV_STAT_MAX - trainedEVs(c)[k] : 0;
export function addTrainedEVs(c, k, amount) {
  const gain = Math.min(trainingRoom(c,k), Math.max(0, Math.floor(amount)));
  if (!gain || !Number.isFinite(gain)) return 0;
  const bank = trainedEVs(c);
  c.trainedEvs = {...bank, [k]: bank[k]+gain};
  // An explicitly selected normal spread stays pinned; future training only
  // increases the bank until the trainer chooses a new allocation.
  if (c.activeEVAllocationManual === true) return gain;
  const live = Object.fromEntries(EV_KEYS.map(key => [key,capped(c.evs?.[key])]));
  const liveGain = Math.max(0, Math.min(gain, EV_TOTAL_MAX - Object.values(live).reduce((a,b)=>a+b,0), EV_STAT_MAX-live[k]));
  if (liveGain) c.evs = {...c.evs,[k]:live[k]+liveGain};
  return gain;
}
const legalAbilities = c => [...new Set(speciesData(c?.species,c?.form)?.abilities || [])];
export function currentBuildTraining(c) {
  const legal = legalAbilities(c);
  return {ability: legal.includes(c.ability) ? c.ability : legal[c.abilitySlot || 0] || legal[0] || "", nature:NATURE_NAMES.includes(c.nature) ? c.nature : "Serious",
    evs:Object.fromEntries(EV_KEYS.map(k=>[k,capped(c.evs?.[k])]))};
}
export function availableBuildTraining(c) {
  const live = currentBuildTraining(c);
  return {abilities:[...new Set([live.ability,...(c.trainedAbilities||[])])].filter(a=>legalAbilities(c).includes(a)).sort(),
    natures:[...new Set([live.nature,c.originalNature,...(c.trainedNatures||[])])].filter(n=>NATURE_NAMES.includes(n)).sort(), evs:trainedEVs(c)};
}
export function rememberBuildTraits(c) {
  const live = currentBuildTraining(c);
  c.trainedAbilities = [...new Set([...(c.trainedAbilities||[]),live.ability].filter(Boolean))];
  c.trainedNatures = availableBuildTraining(c).natures;
}
export function validateBuildTraining(c, data) {
  const learned = availableBuildTraining(c);
  if (!data || !learned.abilities.includes(data.ability) || !learned.natures.includes(data.nature)) throw Error("Choose an ability and nature this Pokémon has used.");
  const evs = {};
  for (const k of EV_KEYS) {
    const v=data.evs?.[k];
    if (!Number.isInteger(v) || v<0 || v>learned.evs[k]) throw Error("Allocate only EVs this Pokémon has trained.");
    evs[k]=v;
  }
  if (Object.values(evs).reduce((a,b)=>a+b,0)>EV_TOTAL_MAX) throw Error("A build uses at most 510 EVs.");
  return {ability:data.ability,nature:data.nature,evs};
}
export function applyBuildTraining(c, training) {
  if (!training) return {};
  // Evolution can remove an old ability. Keep the legal spread and nature, but use
  // this form's current ability rather than making the preset grant an illegal one.
  const live=currentBuildTraining(c), legal=availableBuildTraining(c);
  const input={...training,ability:legal.abilities.includes(training.ability)?training.ability:live.ability};
  try {
    const chosen=validateBuildTraining(c,input);
    return {...chosen,abilitySlot:speciesData(c.species,c.form).abilities.indexOf(chosen.ability)};
  } catch { return {}; }
}
