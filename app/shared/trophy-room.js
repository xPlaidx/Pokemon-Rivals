import {SEASONS} from "./season-calendar.js";
import { shinyIncubatorOwned } from "./eggs.js";
import { frontierBestWins, frontierFacilityRecord } from "./frontier-records.js";
import { holidayCalendar } from "./holiday-calendar.js";
import { REGION_IDS, dexProgress, regionBadges, visibleDexRegions } from "./region-progress.js";
import { shinyDexComplete, shinyDexIds, shinyTotal } from "./shiny-dex.js";
import { readTrainerLegacy } from "./trainer-legacy.js";

export const TROPHY_REGIONS = { kanto: "Kanto", johto: "Johto", hoenn: "Hoenn", sinnoh: "Sinnoh" };
const FACILITIES = { tower: "Tower", factory: "Factory", hall: "Hall", castle: "Castle", arcade: "Arcade" };
const HOLIDAY_NAMES = Object.fromEntries(holidayCalendar({ tzOffset: 0 }, Date.UTC(2026, 0, 1)).map(({ id, name }) => [id, name]));
const eventMedals = player => Object.entries(player?.livingWorldRewards || {}).flatMap(([key, at]) => {
  const match = /^([a-z-]+):(\d{4})$/.exec(key);
  const name = match && Object.hasOwn(HOLIDAY_NAMES, match[1]) && HOLIDAY_NAMES[match[1]];
  return name && Number.isFinite(at) && at > 0 && Number.isFinite(new Date(at).getTime()) ? [{id:key,name,season:match[2],at}] : [];
}).sort((a,b) => b.at-a.at);

export function readTrophyRoom(player) {
  const earned = new Set(player?.badges || []);
  const badges = REGION_IDS.map(region => {
    const all = regionBadges(region);
    return {region,total:all.length,earned:all.filter(badge => earned.has(badge.id))};
  }).filter(group => group.earned.length);
  const { hall } = readTrainerLegacy(player);
  const league = REGION_IDS.flatMap(region => {
    const matches = hall.filter(row => row.region===region && row.kind!=="tournament");
    const clear = matches.find(row => row.team?.length) || matches[0];
    return clear ? [{id:`league:${region}`, name:`${TROPHY_REGIONS[region]} Champion`, clearId:clear.id, at:clear.date}] : [];
  });
  const cups = [...REGION_IDS,"world"].flatMap(region=>[region,`doubles:${region}`]).flatMap(key => {
    const title = player?.trainerLegacy?.tournamentTitles?.[key];
    const clear = hall.find(row => row.id===`tournament:${key}`);
    return title?.title ? [{id:`cup:${key}`,name:title.title,clearId:clear?.id,at:title.date}] : [];
  });
  const certificates = visibleDexRegions(player).flatMap(region => {
    const {caught,total} = dexProgress(player,region);
    return [
      ...(total>0 && caught===total ? [{id:region,name:`${TROPHY_REGIONS[region]} Pokédex`,total}] : []),
      ...(shinyDexComplete(player,region) ? [{id:`${region}-shiny`,name:`${TROPHY_REGIONS[region]} Shiny Dex`,total:shinyDexIds(region).length,shiny:true}] : []),
    ];
  });
  const frontier = Object.entries(FACILITIES).flatMap(([id,name]) => ["singles",...(id==="hall"?[]:["doubles"])].flatMap(format=>{
    const record = frontierFacilityRecord(player,id,format);
    const best = frontierBestWins(record);
    const symbols = ["silver","gold"].filter(metal => record?.symbols?.[metal]);
    return best || symbols.length ? [{id:format==="doubles"?`${id}:doubles`:id,name:format==="doubles"?`${name} · Doubles`:name,best,symbols}] : [];
  }));
  const pyramid=player?.tower?.pyramid;
  const pyramidSymbols=["silver","gold"].filter(metal=>pyramid?.symbols?.[metal]);
  if(pyramid?.best||pyramidSymbols.length)frontier.push({id:"pyramid",name:"Pyramid",best:pyramid.best||0,champions:(pyramid.champions||[]).length,symbols:pyramidSymbols});
  const charms = Math.max(0,player?.items?.shinycharm || 0);
  const keepsakes = [
    ...(player?.christmasGift2026?.claimedAt ? [{id:"christmas-2026",name:"Holiday 2026 Keepsake",detail:"Delibird Special Delivery",icon:"gift"}] : []),
    ...(charms ? [{id:"charms",name:charms>1?`Shiny Charms ×${charms}`:"Shiny Charm",detail:"Collected in your adventure",icon:"shiny"}] : []),
    ...(shinyIncubatorOwned(player) ? [{id:"incubator",name:"Shiny Incubator",detail:"Permanent hatch upgrade", icon:"star"}] : []),
  ];
  const stats = player?.quests?.totals;
  const records = [
    {id:"shiny",name:"Different shiny species registered",value:shinyTotal(player),icon:"shiny"},
    {id:"expedition",name:"Idle expeditions resolved",value:stats?.idleRuns,icon:"explore"},
  ].filter(row => Number.isSafeInteger(row.value) && row.value > 0);
  return {badges,trophies:[...league,...cups,...(player?.seasonView?.crowns||[]).flatMap(id=>{const s=SEASONS.find(x=>x.id===id);return s?[{id:"crown:"+id,name:s.title+" Champion",at:null}]:[]}),...(player?.seasonView?.annualChampion?[{id:"season:annual2027",name:"2027 Frontier Champion",at:null}]:[])],certificates,frontier,keepsakes,medals:[...eventMedals(player),...SEASONS.flatMap(s=>{const r=player?.frontierSeasons?.records?.[s.id],score=r?.boards?.featured||0;const tier=score>=s.targets[2]?"Gold":score>=s.targets[1]?"Silver":score>=s.targets[0]?"Bronze":null;return tier?[{id:"season:"+s.id,name:s.title+" "+tier+" Medal",season:"2027",at:r.medalAt||null}]:[]})],records,hall};
}
