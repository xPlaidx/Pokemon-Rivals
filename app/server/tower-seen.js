// Per-viewer private unlocks are named presets, not snapshots of their stats.
// Names are scoped to a friend, and build names also to the Pokémon, so a
// common label like "Build" cannot reveal every Pokémon in that collection.
import {createHash} from "node:crypto";
import {Dex} from "@pkmn/sim";
import {STAT_KEYS, abilityFor} from "../shared/individuals.js";
import {formSpecies} from "../shared/forms.js";
import {ownedMoves} from "../shared/pokemon-growth.js";
import {ITEMS} from "../shared/items.js";
import {applyBuild} from "../shared/builds.js";
const dex=Dex.mod("gen4");
const id=x=>String(x??"").toLowerCase().replace(/[^a-z0-9]/g,"");
const stats=(v,max)=>STAT_KEYS.map(k=>Math.max(0,Math.min(max,Math.floor(Number(v?.[k])||0))));
const hash=x=>createHash("sha256").update(JSON.stringify(x)).digest("hex");
const validHash=x=>typeof x==="string"&&/^[a-f0-9]{64}$/.test(x);
const label=x=>typeof x==="string"?x.trim().normalize("NFC").toLowerCase():"";
export const namedBuildKey=b=>b?.pokemonId&&label(b.name)?hash(["build",String(b.pokemonId),label(b.name)]):null;
export const namedTeamKey=t=>label(t?.name)?hash(["team",label(t.name)]):null;
export const unbuiltKey=id=>hash(["pokemon",String(id)]);
export const towerRoundKey=(owner,key)=>hash([owner,key]);
const unique=list=>[...new Set(list.filter(validHash))];
export function towerSetFingerprint(set) {
  if(!set?.rivalsId||!set.species||!Array.isArray(set.moves)||!set.moves.length)return null;
  return hash([String(set.rivalsId),id(set.species),String(set.name||set.species).normalize("NFC"),!!set.shiny,set.gender||"N",
    id(set.ability),id(set.nature||"Serious"),id(set.item),set.moves.map(id).sort(),stats(set.ivs,31),stats(set.evs,252)]);
}
export function towerOwnedFingerprint(mon) {
  if(!mon?.id)return null;
  return towerSetFingerprint({rivalsId:mon.id,name:mon.nickname||mon.species,species:formSpecies(mon.species,mon.form),
    shiny:mon.shiny,gender:mon.gender,ability:abilityFor(mon,dex),nature:mon.nature||"Serious",
    item:mon.heldItem?ITEMS[mon.heldItem]?.name||"":"",moves:ownedMoves(mon),ivs:mon.ivs,evs:mon.evs});
}
export function seenTowerFriend(viewer,name) {
  if(!Array.isArray(viewer?.friends)||!viewer.friends.includes(name)||name===viewer.name)return null;
  const record=Array.isArray(viewer.towerSeenPrivate)?viewer.towerSeenPrivate.find(x=>x?.friend===name):null;
  return record?.version===2&&Array.isArray(record.builds)&&Array.isArray(record.teams)?record:null;
}
export const seenTowerNames=viewer=>Array.isArray(viewer?.friends)?viewer.friends.filter(n=>{
 const s=seenTowerFriend(viewer,n);return s&&(s.builds.some(validHash)||s.teams.some(validHash));
}):[];
const selectedId=value=>typeof value==="object"?value?.buildId||null:value||null;
export function captureTowerLineups(room,names,teams,loadOwner) {
  if(room.mode!=="owned"||room.tournamentId)return;
  room.towerSeenLineups=names.flatMap((name,i)=>{
    if(!room.names.includes(name)||room.aiNames?.includes(name))return [];
    const sets=teams[i], owner=loadOwner(name);
    if(!owner||!sets||sets.length<3||sets.length>4)return [];
    const picks=room.builds?.[name]||{};
    const actual=sets.map(set=>{
      const explicit=selectedId(picks[set.rivalsId]);
      const saved=(owner.builds||[]).filter(b=>b.pokemonId===set.rivalsId);
      // The selected saved preset counts even with an in-match held item override.
      // A plain Pokémon also qualifies if its actual set equals a saved preset.
      const matched=explicit?saved.filter(b=>b.id===explicit):saved.filter(b=>{
        const mon=owner.party.find(c=>c.id===set.rivalsId);
        return !!mon&&towerSetFingerprint(set)===towerOwnedFingerprint(applyBuild(owner,mon,b.id));
      });
      return {pokemonId:set.rivalsId,explicit,matched:matched.map(b=>b.id),keys:matched.map(namedBuildKey)};
    });
    const builds=unique(actual.flatMap(a=>a.keys));
    const preview=room.lobby?.previews?.[name]?.map(m=>m.id);
    const sameIds=(a,b)=>a.length===b.length&&a.every(x=>b.includes(x));
    const possible=(owner.buildTeams||[]).filter(t=>Array.isArray(t.slots)&&actual.every(a=>{
      const slot=t.slots.find(s=>s.pokemonId===a.pokemonId);
      return slot&&(slot.buildId?(a.explicit===slot.buildId||(!a.explicit&&a.matched.includes(slot.buildId))):!a.explicit);
    }));
    // The client sends a selected lineup, not a saved team ID. Prefer an exact
    // submitted roster, then exact played lineup, then a uniquely matching
    // larger saved team. Ambiguous names stay locked rather than guessing.
    const rosterMatches=preview?possible.filter(t=>sameIds(preview,t.slots.map(s=>s.pokemonId))):[];
    const exact=possible.filter(t=>t.slots.length===actual.length);
    const matches=rosterMatches.length?rosterMatches:exact.length?exact:possible;
    const teamNames=unique(matches.map(namedTeamKey));
    return [{name,builds,teams:teamNames.length===1?teamNames:[]}];
  });
}
export function recordTowerSeen(viewer,room,opponents) {
  if(room.mode!=="owned"||room.tournamentId||!room.battle?.ended||!(room.battle.turn>1)||!Array.isArray(room.towerSeenLineups))return false;
  let changed=false;
  for(const name of opponents){
    if(!viewer.friends?.includes(name)||name===viewer.name)continue;
    const receipt=room.towerSeenLineups.find(x=>x.name===name);
    if(!receipt||(!receipt.builds.length&&!receipt.teams.length))continue;
    if(!Array.isArray(viewer.towerSeenPrivate))viewer.towerSeenPrivate=[];
    let entry=seenTowerFriend(viewer,name);
    if(!entry){
      viewer.towerSeenPrivate=viewer.towerSeenPrivate.filter(e=>e?.friend!==name);
      entry={version:2,friend:name,builds:[],teams:[]};viewer.towerSeenPrivate.push(entry);
    }
    entry.builds=unique([...receipt.builds,...entry.builds]).slice(0,1024);
    entry.teams=unique([...receipt.teams,...entry.teams]).slice(0,256);
    changed=true;
  }
  return changed;
}
export function forgetTowerSeen(viewer,name) {
  if(!Array.isArray(viewer?.towerSeenPrivate))return false;
  const before=viewer.towerSeenPrivate.length;
  viewer.towerSeenPrivate=viewer.towerSeenPrivate.filter(record=>record?.friend!==name);
  return before!==viewer.towerSeenPrivate.length;
}
