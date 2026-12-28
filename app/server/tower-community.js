import {seenTowerFriend, seenTowerNames, namedBuildKey, namedTeamKey, unbuiltKey, towerRoundKey} from "./tower-seen.js";
// Server-only AI battle copies of saved builds. Never route source saves or build IDs to clients.
// A seeded decision is made once per battle; only the current sanitized opponent is persisted so
// resuming after a restart or a friend's edit cannot reroll the fight. No donor save is written.
import { Dex } from "@pkmn/sim";
import { applyBuild } from "../shared/builds.js";
import { speciesData, catalog } from "../shared/game-data.js";
import { ITEMS } from "../shared/items.js";
import { ownedMoves } from "../shared/pokemon-growth.js";
import { abilityFor, STAT_KEYS, NATURES } from "../shared/individuals.js";
import { formSpecies } from "../shared/forms.js";
import { ALL_AVATARS } from "../shared/trainer-portraits.js";
import { formatOf, formatTeamSize } from "../shared/frontier-formats.js";
import { BRAIN_BATTLES, NO_TOWER, rng, towerCommunityTier } from "../shared/battle-tower.js";
import { FRIEND_BATTLE_LEVEL } from "../shared/friend-battle.js";
import { friendshipOf } from "../shared/friendship.js";

export const VISITING_RATE = 5, COMMUNITY_RATE = 10;
// Version 2 snapshots were difficulty-scaled. Never present them as an exact
// saved build after the update; keep their round ledger and fall back to the
// seeded ordinary NPC for that already-chosen battle.
const EXACT_COPY_VERSION = 3;
const dex = Dex.mod("gen4");
const avatars = new Set(ALL_AVATARS.map(a=>a.id));
const validStat = (value, max) => Number.isInteger(value) && value >= 0 && value <= max;
const exactStats = (stats, max, sparse = false) => {
  if (!stats || typeof stats !== "object" || Array.isArray(stats)) return null;
  const entries = STAT_KEYS.map(k => [k, sparse && !Object.hasOwn(stats,k) ? 0 : stats[k]]);
  return entries.every(([,value])=>validStat(value,max)) ? Object.fromEntries(entries) : null;
};
const cleanName = n => String(n||"").replace(/[<>\u0000-\u001f]/g,"").trim().slice(0,32);
// Same validation as the Pokémon Details rename action. Reject malformed legacy
// names instead of putting protocol delimiters or invisible controls in the log.
const battleNickname = (value,form) => {
  if(typeof value!=="string")return form;
  const nick=value.trim().normalize("NFC");
  return nick&&[...nick].length<=12&&!/[\p{Cc}\p{Cf}<>|]/u.test(nick)?nick:form;
};
const parse = (str,fallback) => {try {return JSON.parse(str) ?? fallback;}catch{return fallback;}};

// Just the gameplay fields. No salt/hash/email, messages, friends, inventory, trainer history,
// or other account data. A fresh snapshot is taken only if the seed selects a community encounter.
export function readTowerCommunityPlayers(db, viewer) {
  const allowed=seenTowerNames(viewer);
  if(!allowed.length)return [];
  // Materialize each donor's referenced IDs once, NOT once per Pokémon.
  // The correlated legacy IN query repeatedly parsed the full save while
  // walking the collection and could stall the single Node event loop.
  const rows = db.prepare(`WITH eligible AS MATERIALIZED (
    SELECT name,data FROM users
    WHERE name IN (SELECT value FROM json_each(?)) AND json_valid(data)
    AND (json_array_length(data, '$.builds')>0 OR json_array_length(data, '$.buildTeams')>0)
  ), refs AS MATERIALIZED (
    SELECT e.name, json_extract(b.value,'$.pokemonId') AS monId
    FROM eligible e CROSS JOIN json_each(e.data,'$.builds') b
    UNION
    SELECT e.name, json_extract(s.value,'$.pokemonId') AS monId
    FROM eligible e CROSS JOIN json_each(e.data,'$.buildTeams') t CROSS JOIN json_each(t.value,'$.slots') s
  ), mons AS (
    SELECT e.name,json_group_array(json_object(
      'id',json_extract(m.value,'$.id'), 'species',json_extract(m.value,'$.species'),
      'form',json_extract(m.value,'$.form'), 'nickname',json_extract(m.value,'$.nickname'), 'level',json_extract(m.value,'$.level'),
      'gender',json_extract(m.value,'$.gender'), 'shiny',json_extract(m.value,'$.shiny'),
      'ability',json_extract(m.value,'$.ability'), 'abilitySlot',json_extract(m.value,'$.abilitySlot'),
      'nature',json_extract(m.value,'$.nature'), 'originalNature',json_extract(m.value,'$.originalNature'),
      'ivs',json_extract(m.value,'$.ivs'), 'evs',json_extract(m.value,'$.evs'),
      'trainedEvs',json_extract(m.value,'$.trainedEvs'), 'trainedAbilities',json_extract(m.value,'$.trainedAbilities'),
      'trainedNatures',json_extract(m.value,'$.trainedNatures'),
      'moveIds',json_extract(m.value,'$.moveIds'), 'heldItem',json_extract(m.value,'$.heldItem'),
      'friendship',json_extract(m.value,'$.friendship'), 'ppUps',json_extract(m.value,'$.ppUps')
    )) AS party FROM eligible e CROSS JOIN json_each(e.data,'$.party') m
    WHERE EXISTS (SELECT 1 FROM refs r WHERE r.name=e.name AND r.monId=json_extract(m.value,'$.id'))
    GROUP BY e.name
  )
  SELECT e.name,
    json_extract(e.data, '$.avatar') AS avatar,
    (SELECT json_group_array(json_object(
      'id',json_extract(b.value,'$.id'), 'name',json_extract(b.value,'$.name'), 'pokemonId',json_extract(b.value,'$.pokemonId'),
      'moves',json_extract(b.value,'$.moves'), 'item',json_extract(b.value,'$.item'),
      'training',json_extract(b.value,'$.training')
    )) FROM json_each(e.data,'$.builds') b) AS builds,
    (SELECT json_group_array(json_object('name',json_extract(t.value,'$.name'),'slots',json_extract(t.value,'$.slots')))
      FROM json_each(e.data,'$.buildTeams') t) AS teams,
    COALESCE(mons.party,'[]') AS party
    FROM eligible e LEFT JOIN mons ON mons.name=e.name
    ORDER BY e.name COLLATE NOCASE`).all(JSON.stringify(allowed));
  return rows.map(row=>({ name:row.name, avatar:row.avatar, builds:parse(row.builds,[]), buildTeams:parse(row.teams,[]), party:parse(row.party,[]) }));
}

function battleCopy(source, c, build, tier) {
  if (!c || (build && (!Array.isArray(build.moves) || !build.moves.length))) return null;
  const species=speciesData(c.species,c.form);
  if (!species?.baseStats || NO_TOWER.has(species.id) || species.evolutions?.length) return null;
  const bst=Object.values(species.baseStats).reduce((sum,n)=>sum+n,0);
  if (bst<tier.minBST || bst>600) return null;
  try {
    const m=applyBuild(source,c,build?.id);
    const form=formSpecies(m.species,m.form);
    if (!dex.species.get(form).exists) return null;
    // Do not trim moves, substitute held items, clamp stats or repair an
    // invalid preset: if it cannot enter with the actual build, skip it.
    // Eligibility and level-50 Tower rules still apply.
    const moves=ownedMoves(m);
    if (!Array.isArray(moves)||!moves.length||moves.length>4||new Set(moves).size!==moves.length||
      !moves.every(id=>catalog.moves[id]&&dex.moves.get(id).exists&&dex.moves.get(id).gen<=4)||
      !moves.some(id=>dex.moves.get(id).category!=="Status")) return null;
    const itemRow=ITEMS[m.heldItem];
    if (build?.item && m.heldItem !== build.item) return null;
    if (m.heldItem && !(itemRow?.kind==="held"&&!itemRow.valuable&&dex.items.get(itemRow.name).exists&&dex.items.get(itemRow.name).gen<=4)) return null;
    const held=m.heldItem?itemRow.name:"";
    const ivs=exactStats(m.ivs,31),evs=exactStats(m.evs,252,true);
    if (!ivs || !evs || Object.values(evs).reduce((sum,n)=>sum+n,0)>510) return null;
    const ability=abilityFor(m,dex),nature=m.nature ?? "Serious";
    if (!ability || (m.ability&&m.ability!==ability) || !NATURES.includes(nature)) return null;
    if (build?.training && (build.training.ability!==ability || build.training.nature!==nature ||
      !STAT_KEYS.every(k=>build.training.evs?.[k]===evs[k]))) return null;
    // Public battle properties only; do not expose source ID, name of build,
    // trainer history or the owner record. Preserve Return/Frustration power
    // and move PP Ups just as when the friend uses their build.
    const happiness=friendshipOf(m);
    if(!validStat(happiness,255))return null;
    const ppUps=m.ppUps==null?null:Object.fromEntries(moves.flatMap(id=>{
      const ups=m.ppUps?.[id];
      return validStat(ups,3)?[[id,ups]]:[];
    }));
    return {name:battleNickname(m.nickname,form),species:form,level:FRIEND_BATTLE_LEVEL,...(["M","F","N"].includes(m.gender)?{gender:m.gender}:{}),ability,nature,ivs,evs,moves:[...moves],item:held,happiness,rivalsPpUps:ppUps,shiny:!!m.shiny};
  } catch { return null; }
}
const canonicalSpecies = m => dex.species.get(m.species).baseSpecies || m.species;
const heldKey = m => m.item ? dex.items.get(m.item).id : "";
function uniqueLineup(list,size) {
  const team=[], species=new Set(), held=new Set();
  for (const mon of list) {
    if (!mon) continue;
    const s=canonicalSpecies(mon), h=heldKey(mon);
    if (species.has(s)||(h&&held.has(h))) continue;
    species.add(s);if(h)held.add(h);team.push(mon);
    if(team.length===size)return team;
  }
  return null;
}
// Deterministically find a valid fresh lineup. This preserves the order of a
// saved team, and shuffles the eligible build pool for assembled lineups.
// Bounded backtracking handles duplicate species/held items without a
// combinatorial stall or falling back to repeating a previous build.
function freshLineup(candidates,size,used) {
  const list=candidates.filter(c=>c?.key&&!used.has(c.key));
  let checks=0;
  const search=(start,picked)=>{
    if(++checks>3000)return null;
    if(picked.length===size)return picked;
    for(let i=start;i<list.length&&checks<=3000;i++){
      const c=list[i];
      if(picked.some(p=>p.key===c.key||canonicalSpecies(p.mon)===canonicalSpecies(c.mon)||(heldKey(c.mon)&&heldKey(p.mon)===heldKey(c.mon))))continue;
      const found=search(i+1,[...picked,c]);if(found)return found;
    }
    return null;
  };
  return search(0,[]);
}
export function chooseTowerCommunityBattle(run, battle, viewer, ordinary, sources, recent=[], rollOverride=null) {
  if (!run || run.season?.ranked || BRAIN_BATTLES[battle]) return null;
  const rand=rng((run.seed ^ Math.imul(battle,0x4589a1b3) ^ 0x1e35a7bd)>>>0);
  const roll=rollOverride ?? rand(100);
  if (roll>=VISITING_RATE+COMMUNITY_RATE) return null;
  const tier=towerCommunityTier(battle),size=formatTeamSize(formatOf(run));
  const used=new Set(recent);
  const players=(sources||[]).filter(p=>p&&typeof p.name==="string"&&seenTowerFriend(viewer,p.name)&&Array.isArray(p.party)&&Array.isArray(p.builds)&&Array.isArray(p.buildTeams));
  const copy=(p,c,build)=>{
    const key=build?namedBuildKey(build):c?.id?unbuiltKey(c.id):null;
    if(!key)return null;
    const mon=battleCopy(p,c,build,tier);
    return mon?{mon,key:towerRoundKey(p.name,key)}:null;
  };
  const unlockedBuilds=(p)=>{
    const known=new Set(seenTowerFriend(viewer,p.name).builds);
    const mons=new Map(p.party.map(c=>[c.id,c]));
    return p.builds.flatMap(build=>{
      const key=namedBuildKey(build);
      if(!key||!known.has(key))return [];
      const candidate=copy(p,mons.get(build.pokemonId),build);
      return candidate&&!used.has(candidate.key)?[candidate]:[];
    });
  };
  if (roll<VISITING_RATE) {
    const byPlayer=[];
    for(const p of players) {
      if(!cleanName(p.name))continue;
      const seen=seenTowerFriend(viewer,p.name),choices=[];
      // An unlocked named team remains eligible after edits. Unlocked builds
      // are also independently available for new teams of this same friend.
      for(const team of p.buildTeams.slice(0,20)) {
        const key=namedTeamKey(team);
        if(!key||!seen.teams.includes(key)||!Array.isArray(team.slots))continue;
        const roundKey=towerRoundKey(p.name,key);
        if(used.has(roundKey))continue;
        const slots=team.slots.slice(0,6).map(slot=>{
          const mon=p.party.find(c=>c.id===slot.pokemonId);
          const build=slot.buildId?p.builds.find(b=>b.id===slot.buildId&&b.pokemonId===slot.pokemonId):null;
          if(slot.buildId&&!build)return null;
          return copy(p,mon,build);
        });
        const lineup=freshLineup(slots,size,used);
        if(lineup)choices.push({team:lineup.map(c=>c.mon),keys:[roundKey,...lineup.map(c=>c.key)]});
      }
      const pool=unlockedBuilds(p);
      for(let i=pool.length-1;i>0;i--){const j=rand(i+1);[pool[i],pool[j]]=[pool[j],pool[i]];}
      const assembled=freshLineup(pool,size,used);
      if(assembled&&!choices.length)choices.push({team:assembled.map(c=>c.mon),keys:assembled.map(c=>c.key)});
      if(choices.length)byPlayer.push({name:p.name,avatar:avatars.has(p.avatar)?p.avatar:"red",choices});
    }
    if(!byPlayer.length)return null;
    const p=byPlayer[rand(byPlayer.length)],choice=p.choices[rand(p.choices.length)],team=choice.team;
    return {type:"visitor",visitor:p.name,nicknameOwner:p.name,nicknameSlots:team.map((_,i)=>i),team,keys:choice.keys,trainer:{id:`tower-visitor-${battle}`,name:`${cleanName(p.name)} (AI)`,avatar:p.avatar,visiting:true}};
  }
  // Anonymous build on ordinary trainer. Keep the Doubles lead pair coherent.
  const candidates=[];
  for(const p of players)for(const candidate of unlockedBuilds(p)){
    const mon=candidate.mon;
    const same=ordinary.team.map((m,i)=>canonicalSpecies(m)===canonicalSpecies(mon)?i:-1).filter(i=>i>=0);
    const slots=same.length?same:ordinary.team.map((_,i)=>i).filter(i=>size===3||i>=2);
    for(const index of slots) {
      const team=ordinary.team.map((m,i)=>i===index?mon:m);
      if(uniqueLineup(team,size))candidates.push({team,keys:[candidate.key],nicknameOwner:p.name,nicknameSlots:[index]});
    }
  }
  const chosen=candidates.length?candidates[rand(candidates.length)]:null;
  return chosen?{type:"community",...chosen,trainer:ordinary.trainer}:null;
}

export function towerCommunityOpponent(player,run,ordinary,readSources) {
  const battle=ordinary.battle;
  if (!run || run.season?.ranked || BRAIN_BATTLES[battle]) return ordinary;
  const old=player.towerCommunityPrivate;
  const same=old?.runId===run.id&&old?.seed===run.seed&&old?.format===formatOf(run);
  if(same&&old.battle===battle) {
    if(!old.opponent)return ordinary;
    if(old.opponent.visibilityVersion!==2||old.opponent.copyVersion!==EXACT_COPY_VERSION||!seenTowerFriend(player,old.opponent.nicknameOwner))return ordinary;
    return {...ordinary,team:structuredClone(old.opponent.team),trainer:{...old.opponent.trainer}};
  }
  // All participating names (including individual builds in a visiting team)
  // stay used until the next seven-battle round. Restarts preserve the ledger.
  const round=Math.floor((battle-1)/7);
  const recent=same&&old.round===round&&Array.isArray(old.recent)?[...old.recent]:[];
  const roll=rng((run.seed ^ Math.imul(battle,0x4589a1b3) ^ 0x1e35a7bd)>>>0)(100);
  let opponent=null;
  if(roll<VISITING_RATE+COMMUNITY_RATE) {
    try {opponent=chooseTowerCommunityBattle(run,battle,player,ordinary,readSources(),recent);}
    catch { /* Empty, invalid or exhausted pool stays a regular NPC. */ }
  }
  if(opponent)recent.push(...opponent.keys);
  player.towerCommunityPrivate={runId:run.id,seed:run.seed,format:formatOf(run),battle,round,recent:[...new Set(recent)],opponent:opponent?{visibilityVersion:2,copyVersion:EXACT_COPY_VERSION,team:opponent.team,trainer:opponent.trainer,nicknameOwner:opponent.nicknameOwner,nicknameSlots:opponent.nicknameSlots}:null};
  return opponent?{...ordinary,team:structuredClone(opponent.team),trainer:{...opponent.trainer}}:ordinary;
}

// Account deletion must not preserve a visiting identity on other saves.
// Keep a sanitized anonymous AI battle copy so a resumed streak remains the same fight.
export function forgetTowerCommunityOpponent(player,name) {
  const state=player?.towerCommunityPrivate;
  if(!state)return false;
  let changed=false;
  if(Array.isArray(state.recent)&&state.recent.includes(name)){
    state.recent=state.recent.filter(x=>x!==name);changed=true;
  }
  if(state.opponent?.trainer?.visiting&&state.opponent.trainer.name===`${cleanName(name)} (AI)`){
    state.opponent.trainer={id:state.opponent.trainer.id,name:"Visiting Trainer (AI)",avatar:"red",visiting:true};changed=true;
  }
  if(state.opponent?.nicknameOwner===name){
    const slots=new Set(state.opponent.nicknameSlots||[]);
    state.opponent.team=state.opponent.team.map((m,i)=>slots.has(i)?{...m,name:m.species}:m);
    delete state.opponent.nicknameOwner;
    delete state.opponent.nicknameSlots;
    changed=true;
  }
  return changed;
}
