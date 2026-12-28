// A trainer-owned record. Never embed personal history into transferable Pokémon.
import { readRibbonProgress, retainFriendshipRibbons } from "./ribbon-progress.js";
import { pokerusMemoryRows } from "./pokerus-history.js";
import { hasForms, validForm } from "./forms.js";
import { regionBadges } from "./region-progress.js";
const REGIONS = ["kanto", "johto", "hoenn", "sinnoh"];
const MAX_EVENTS = 600;
const MAX_CLEARS = 64;
const newest = (a,b) => (b.date ?? 0) - (a.date ?? 0);
const legacy = p => p.trainerLegacy ??= { hall: [], events: [], champions: {} };
export function pruneTrainerLegacy(p) {
  retainFriendshipRibbons(p);
  const memories = p.trainerLegacy?.memories;
  const ribbons = p.trainerLegacy?.ribbons;
  const progress = p.trainerLegacy?.ribbonProgress;
  if (!memories && !ribbons && !progress) return;
  const owned = new Set(p.party.map(mon => mon.id));
  for (const table of [memories,ribbons,progress]) for (const id of Object.keys(table || {})) if (!owned.has(id)) delete table[id];
}
export const snapshotLegacyTeam = lineup => lineup.slice(0,6).map(({id,species,nickname,level,shiny,form,gender}) =>
  ({id,species,level,shiny:!!shiny,...(nickname ? {nickname} : {}),...(form ? {form} : {}),...(gender ? {gender} : {})}));

export function addLegacyEvent(p, kind, details = {}, now = Date.now()) {
  if (!p || p.simulated) return;
  const date = p.momentClock ?? now;
  const events = legacy(p).events;
  const id = [kind,date,details.monId || "",details.hallId || "",details.label || "",details.species || ""].join(":");
  if (events.some(row => row.id === id)) return;
  events.push({id,kind,date,region:p.currentRegion || "kanto",...details});
  if (events.length > MAX_EVENTS) events.splice(0,events.length-MAX_EVENTS);
}

export function recordLegacyPokemon(p, kind, mon, { region, label, previousSpecies } = {}, now = Date.now()) {
  if (!p || p.simulated || !mon?.id || !mon.species) return;
  now = p.momentClock ?? now;
  const details={monId:mon.id,species:mon.species,region:region || (kind==="evolution" ? p.currentRegion : mon.region) || p.currentRegion || "kanto", ...(label ? {label} : {}),...(previousSpecies ? {previousSpecies} : {}),shiny:!!mon.shiny, ...(hasForms(mon.species) && validForm(mon.species,mon.form) ? {form:mon.form} : {}), ...(mon.gender ? {gender:mon.gender} : {})};
  const memories=(legacy(p).memories ??= {});
  const id=[kind,now,mon.id,mon.species].join(":");
  const rows = Object.hasOwn(memories,mon.id) ? memories[mon.id] : [];
  if (!rows.some(row=>row.id===id)) memories[mon.id]=[...rows.slice(-7),{id,kind,date:now,...details}];
  if (kind !== "catch" || mon.shiny) addLegacyEvent(p,kind,details,now);
}
export function recordLegacyClear(p, region, team, now = Date.now()) {
  if (!p || p.simulated || !REGIONS.includes(region) || !team?.length) return;
  const l = legacy(p), id = `league:${region}:${p.leagueRun?.startedAt ?? now}`;
  if (l.hall.some(row=>row.id===id)) return;
  const first = !l.champions[region];
  if (first && knownChampions(p).includes(region)) {
    (l.prior ??= {})[region] = pastClear(p, region);
  }
  const row = {id,region,date:now,team:snapshotLegacyTeam(team)};
  if (first) l.champions[region] = row;
  l.hall.push(row);
  const ribbons = l.ribbons ??= {};
  for (const mon of row.team) {
    const previous = Object.hasOwn(ribbons,mon.id) ? ribbons[mon.id] : {};
    if (!previous[region]) ribbons[mon.id] = {...previous,[region]:{id:`champion:${region}`,region,date:now,hallId:id}};
  }
  if (l.hall.length > MAX_CLEARS) l.hall.shift();
  addLegacyEvent(p,"champion",{region,hallId:id},now);
}
function knownChampions(p) {
  const done = p?.trainerBattles?.rival?.done || [];
  return REGIONS.filter(region => p?.regionChampions?.includes(region) ||
    done.includes(region === "kanto" ? "champion" : `champion-${region}`) ||
    p?.timeline?.some(event=>event?.kind==="champion" && event.region===region));
}

function hasDate(at) {
  return Number.isFinite(at) && at > 0 && at <= 8.64e15;
}
function pastClear(p, region) {
  // An ended run may be a rematch; do not use it as the date of the original clear.
  const dates = (p?.timeline || []).filter(event=>event?.kind==="champion" && event.region===region && hasDate(event.at)).map(event=>event.at);
  return {id:`past:${region}`,region,date:dates.length ? Math.min(...dates) : null,team:null};
}
function milestoneKey(event) {
  switch(event.kind) {
    case "catch": return event.shiny && JSON.stringify([event.kind,event.species]);
    case "hatch": return JSON.stringify([event.kind,event.species,!!event.shiny]);
    case "evolution": return JSON.stringify([event.kind,event.previousSpecies,event.species,!!event.shiny]);
    case "badge": return JSON.stringify([event.kind,event.region || "",event.label]);
    case "champion": return JSON.stringify([event.kind,event.region]);
    case "level": return JSON.stringify([event.kind,event.label]);
    case "grand-champion": return event.kind;
    default: return null;
  }
}
function historicalMilestones(p, hall, events) {
  // Timeline entries have no individual Pokémon ID. Keep them account-level only,
  // and copy known fields rather than inheriting private data from other kinds.
  const badges = new Map(REGIONS.flatMap(region=>regionBadges(region).map(badge=>[badge.id,{...badge,region}])));
  const paired = new Set();
  const history = [];
  for (const [index, old] of (p?.timeline || []).entries()) {
    if (!hasDate(old?.at)) continue;
    let event;
    switch (old.kind) {
      case "start":
        event = {kind:"start",label:"Your adventure began"};
        break;
      case "dex":
        if (typeof old.species==="string" && old.species) event = {kind:"dex",species:old.species,
          ...(Number.isInteger(old.number) && old.number>0 ? {number:old.number} : {})};
        break;
      case "gift":
      case "pokerus":
        if (typeof old.species==="string" && old.species) event = {kind:old.kind,species:old.species,shiny:old.shiny===true};
        break;
      case "trade":
        // The Adventure Log never copies the other trainer's name or inventory identifiers.
        if (typeof old.gave==="string" && old.gave && typeof old.got==="string" && old.got) {
          const evolved = typeof old.evolved==="string" && old.evolved ? old.evolved : null;
          event = {kind:"trade",gave:old.gave,got:old.got,species:evolved || old.got,evolved};
        }
        break;
      case "badge": {
        const badge = badges.get(old.badge);
        if (badge) event = {kind:"badge",region:badge.region,label:badge.name,badgeId:badge.id};
        break;
      }
      case "champion": {
        if (!REGIONS.includes(old.region)) break;
        const clear = hall.find(row=>row.region===old.region && row.date===old.at);
        event = {kind:"champion",region:old.region,...(clear ? {hallId:clear.id} : {}),historical:!clear?.team?.length};
        break;
      }
      case "shiny":
        if (old.species) event = {kind:"catch",species:old.species,shiny:true};
        break;
      case "hatch":
        if (old.species) event = {kind:"hatch",species:old.species,shiny:!!old.shiny};
        break;
      case "evolve":
        if (old.from && old.to) event = {kind:"evolution",previousSpecies:old.from,species:old.to,shiny:!!old.shiny};
        break;
      case "level":
        if (Number.isInteger(old.level) && old.level>1) event = {kind:"level",label:`Reached Trainer Lv. ${old.level}`};
        break;
      case "grand-champion":
        event = {kind:"grand-champion",label:"Became a Grand Champion"};
        break;
    }
    if (!event) continue;
    const key = milestoneKey(event);
    // Active catches and evolutions wrote both ledgers using adjacent clock reads.
    // Match the closest entry once, so duplicate species in a batch are not collapsed.
    const tolerance = old.kind==="shiny" || old.kind==="evolve" ? 50 : 0;
    let matched = -1, best = Infinity;
    if (key) events.forEach((row,i)=>{
      const delta = Math.abs(row.date-old.at);
      if (!paired.has(i) && delta<=tolerance && delta<best && milestoneKey(row)===key && (!event.hallId || event.hallId===row.hallId)) {
        matched=i; best=delta;
      }
    });
    if (matched>=0) paired.add(matched);
    else history.push({...event,id:`timeline:${old.at}:${old.kind}:${index}`,date:old.at});
  }
  // A saved clear flag can outlive the bounded timeline. Preserve the achievement
  // and its Hall link without assigning a date to it.
  for (const clear of hall.filter(row=>row.id===`past:${row.region}`)) {
    if (!history.some(event=>event.hallId===clear.id) && !events.some(event=>event.hallId===clear.id))
      history.push({id:`event:${clear.id}`,kind:"champion",region:clear.region,hallId:clear.id,historical:true,date:clear.date});
  }
  return history;
}

function readTrainerHall(p) {
  const records = p?.trainerLegacy;
  const hall = [...new Map([...(records?.hall || []),...(records?.tournamentHall ? [records.tournamentHall] : []),...(records?.tournamentDoublesHall ? [records.tournamentDoublesHall] : []),...Object.values(records?.champions || {})].map(row=>[row.id,row])).values()].sort(newest);
  hall.push(...Object.values(records?.prior || {}));
  for (const region of knownChampions(p)) if (!hall.some(row=>row.region===region)) {
    hall.push(pastClear(p, region));
  }
  return {hall:hall.sort(newest)};
}
export function readTrainerLegacy(p) {
  const {hall} = readTrainerHall(p);
  const events = (p?.trainerLegacy?.events || []).filter(event=>event.kind!=="catch" || event.shiny);
  return {hall,events:[...events,...historicalMilestones(p,hall,events)].sort(newest)};
}
export function readPokemonLegacy(p, monId, now = Date.now()) {
  const mon = (p?.party || []).find(mon=>mon.id===monId);
  if (!mon) return {memories:[],ribbons:[]};
  const {hall} = readTrainerHall(p);
  const wins = hall.filter(row=>row.team?.some(mon=>mon.id===monId));
  const championship = wins.map(row=>({id:row.id,kind:"champion",date:row.date,region:row.region,hallId:row.id,monId,label:"Entered the Hall of Fame"}));
  const savedRibbons = p.trainerLegacy?.ribbons;
  const ribbons = Object.hasOwn(savedRibbons || {},monId) ? Object.values(savedRibbons[monId]).map(r=>({...r,hallId:hall.some(h=>h.id===r.hallId)?r.hallId:null})) : [];
  ribbons.push(...readRibbonProgress(p, monId).filter(r => r.earned));
  const savedMemories = p.trainerLegacy?.memories;
  const moments = Object.hasOwn(savedMemories || {},monId) ? savedMemories[monId] : (p.trainerLegacy?.events || []).filter(event=>event.monId===monId);
  const virus = pokerusMemoryRows(mon, now).filter(row=>!moments.some(saved=>saved.kind===row.kind && saved.monId===monId));
  return {memories:[...moments,...virus,...championship].sort(newest),ribbons};
}

// Tournament titles are pinned records, so they survive the ordinary Hall history limit.
export function recordTournamentLegacy(p, cup, team, now = Date.now(),format="singles") {
  if (p.simulated || !team?.length) return;
  const region = cup === "world" ? "world" : cup;
  const title = (cup === "world" ? "World Champion" : `${cup[0].toUpperCase()}${cup.slice(1)} Cup Champion`) + (format==="doubles"?" · Doubles":"");
  const key=format==="doubles"?`doubles:${cup}`:cup;
  const l = legacy(p);
  l.tournamentTitles ??= {};
  if (Object.hasOwn(l.tournamentTitles, key)) return;
  l.tournamentTitles[key] = { title, date: now };
  const id = `tournament:${key}`;
  if (cup === "world") {
    l[format==="doubles"?"tournamentDoublesHall":"tournamentHall"] = { id, region, title, kind: "tournament", team: snapshotLegacyTeam(team), date: now };
  } else {
    const ribbons = l.ribbons ??= {};
    for (const mon of team) {
      const previous = Object.hasOwn(ribbons, mon.id) ? ribbons[mon.id] : {};
      ribbons[mon.id] = { ...previous, [id]: { id, region, date: now, title: `${title.replace(" Champion","")} Ribbon`, detail: "Won the regional cup with this Pokémon on the team." } };
    }
  }
  addLegacyEvent(p, "tournament", { label: title, region, ...(cup === "world" ? { hallId: id } : {}) }, now);
}
