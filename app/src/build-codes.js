// A portable preset, not a Pokémon export. Keep account, Pokémon and build IDs out of the code.
import { catalog, speciesData } from "../shared/game-data.js";
import { validForm } from "../shared/forms.js";
import { ITEMS } from "../shared/items.js";
import { BUILD_MOVES, buildItemOk, buildMovePool } from "../shared/builds.js";
import { EV_KEYS, trainedEVs, currentBuildTraining } from "../shared/build-training.js";
import { EV_STAT_MAX, EV_TOTAL_MAX } from "../shared/ev-limits.js";
import { canLearnBuildMove } from "../shared/build-move-import.js";
import { moveAcquisition } from "../shared/ai-acquisition.js";

export const MAX_BUILD_CODE = 1024;
const legacyPrefix = "RIVALS1.", evPrefix = "RIVALS2.";
const invalid = () => Error("That isn’t a valid Rivals build code.");
const nameForCode = name => String(name ?? "").replace(/[\u0000-\u001f<>]/g, "").trim().slice(0, 20) || "Build";
const validId = id => typeof id === "string" && /^[a-z0-9_-]{1,64}$/.test(id);

function validSpread(values) {
  return Array.isArray(values) && values.length === EV_KEYS.length &&
    values.every(n => Number.isInteger(n) && n >= 0 && n <= EV_STAT_MAX) &&
    values.reduce((sum,n)=>sum+n,0) <= EV_TOTAL_MAX;
}
function fields(payload, version = 1) {
  if (!Array.isArray(payload) || payload.length !== (version===2?6:5)) throw invalid();
  const [speciesId, form, name, moves, item, values] = payload;
  if (version===2 && !validSpread(values)) throw invalid();
  if (!validId(speciesId) || !Object.hasOwn(catalog.pokemon, speciesId)) throw invalid();
  const species = catalog.pokemon[speciesId].name;
  if (!validForm(species, form) || typeof name !== "string" || name.length > 20 ||
      !Array.isArray(moves) || moves.length > BUILD_MOVES ||
      moves.some(id => !validId(id) || !Object.hasOwn(catalog.moves, id)) ||
      new Set(moves).size !== moves.length ||
      (item !== null && (!validId(item) || !Object.hasOwn(ITEMS, item) || ITEMS[item].kind !== "held" || ITEMS[item].valuable))) throw invalid();
  return { species, form, name: nameForCode(name), moves, item, ...(version===2?{evs:Object.fromEntries(EV_KEYS.map((key,i)=>[key,values[i]]))}:{}) };
}

export function encodeBuildCode(pokemon, build) {
  const payload = [speciesData(pokemon.species)?.id, pokemon.form ?? 0, nameForCode(build.name), build.moves, build.item ?? null];
  // A v2 code shares the EV allocation only, never a recipient's traits or identity.
  const explicit=build.training?.evs || build.evs;
  const current=pokemon.evs ? currentBuildTraining(pokemon).evs : null;
  // A legacy save may predate the 510 cap. Preserve its shareable item/moves,
  // but never turn an impossible implicit spread into a v2 code.
  const spread=explicit || (current && validSpread(EV_KEYS.map(k=>current[k])) ? current : null);
  if (spread) payload.push(EV_KEYS.map(k=>spread[k]));
  const version=spread?2:1;
  fields(payload,version);
  return (spread?evPrefix:legacyPrefix) + btoa(String.fromCharCode(...new TextEncoder().encode(JSON.stringify(payload))))
    .replaceAll("+", "-").replaceAll("/", "_").replace(/=+$/, "");
}

export function decodeBuildCode(input) {
  const code = String(input ?? "").trim();
  if (code.length > MAX_BUILD_CODE) throw invalid();
  const version=code.startsWith(evPrefix)?2:code.startsWith(legacyPrefix)?1:0;
  if (!version && /^RIVALS\d+\./.test(code)) throw Error("This build code needs a different version of Rivals.");
  if (!version) throw invalid();
  const body = code.slice((version===2?evPrefix:legacyPrefix).length);
  if (!/^[A-Za-z0-9_-]+$/.test(body)) throw invalid();
  try {
    const bytes = Uint8Array.from(atob(body.replaceAll("-", "+").replaceAll("_", "/")), c => c.charCodeAt(0));
    return fields(JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(bytes)),version);
  } catch {
    throw invalid();
  }
}

export function matchingBuildPokemon(player, preset, subjectId) {
  return (player.party || []).filter(c => (!subjectId || c.id === subjectId) &&
    c.species === preset.species && (c.form ?? 0) === preset.form);
}

export function buildImportRequirements(player, pokemon, preset) {
  const pool = new Set(buildMovePool(pokemon, player));
  return {
    missingMoves: preset.moves.filter(id => !pool.has(id)),
    missingItem: !!preset.item && !buildItemOk(player, preset.item),
  };
}


// Resolve a preset against the selected individual only. Never grant a missing
// move, item or EV, and don't replace the normal moves/held item or nature/ability.
// Missing moves leave empty slots; even a completely empty preset is valid.
export function buildImportResolution(player,pokemon,preset,{useCurrentEVs=false}={}) {
  const requirements=buildImportRequirements(player,pokemon,preset);
  const pool=new Set(buildMovePool(pokemon,player));
  const moveSlots=Array.from({length:BUILD_MOVES},(_,i)=>pool.has(preset.moves[i])?preset.moves[i]:null);
  const moves=moveSlots.filter(Boolean);
  const item=requirements.missingItem?null:preset.item;
  const evsRequested=preset.evs||null;
  const bank=trainedEVs(pokemon);
  const evsAvailable=evsRequested?Object.fromEntries(EV_KEYS.map(k=>[k,Math.min(evsRequested[k],bank[k])])):null;
  const evShortfall=evsRequested?EV_KEYS.reduce((sum,k)=>sum+evsRequested[k]-evsAvailable[k],0):0;
  const training=evsAvailable&&!useCurrentEVs?{...currentBuildTraining(pokemon),evs:evsAvailable}:undefined;
  return {...requirements,moves,item,moveSlots,evsRequested,evsAvailable,evShortfall,training};
}
export function buildImportMoveSource(player,pokemon,id) {
  if (buildMovePool(pokemon,player).includes(id)) return null;
  if (canLearnBuildMove(player,pokemon,id)) return {learn:true,text:"Add to this Pokémon’s available build moves."};
  return moveAcquisition(player,pokemon,id)||{text:"Not currently available."};
}
