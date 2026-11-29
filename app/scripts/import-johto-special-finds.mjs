// Import HG/SS Headbutt, radio and swarm encounters as ordinary rare finds.
// Usage: node scripts/import-johto-special-finds.mjs /path/to/source/files
// The directory must contain headers.h, wild.json, headbutt.json and swarm.c.
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { createHash } from 'node:crypto';
import { catalog } from '../shared/game-data.js';
import areasData from '../shared/data/johto-areas.json' with { type: 'json' };
const dir = process.argv[2];
if (!dir) throw Error('Pass the directory containing the cartridge source files.');
const sources = Object.fromEntries(['headers.h','wild.json','headbutt.json','swarm.c'].map(f => [f,readFileSync(join(dir,f))]));
const headers = sources['headers.h'].toString(), wild = JSON.parse(sources['wild.json']).encounters, headbutt = JSON.parse(sources['headbutt.json']).tables;
const areas = areasData.areas, byId = new Map(areas.map(a => [a.id,a]));
const sectionIds = new Map(areas.map(a => [a.id.slice(6).toUpperCase().replaceAll('-','_'),a.id]));
const bankSections = new Map(), eventSections = new Map(), mapInfo = new Map();
for (const m of headers.matchAll(/\[(MAP_\w+)\]\s*=\s*\{([\s\S]*?)\n\s*\},/g)) {
  const b=m[2], sec=b.match(/\.mapsec\s*=\s*MAPSEC_(\w+)/)?.[1], region=b.match(/\.regionNo\s*=\s*MAP_REGION_(\w+)/)?.[1];
  if (region !== 'JOHTO' || !sectionIds.has(sec)) continue;
  const bank=b.match(/\.wildEncounterBank\s*=\s*ENCDATA_(\w+)/)?.[1], event=b.match(/\.eventsBank\s*=\s*NARC_zone_event_\d+_(\w+)_bin/)?.[1];
  if(bank && bank !== 'NA') bankSections.set(bank,sec);
  if(event) eventSections.set(event,sec);
  mapInfo.set(m[1], {bank,sec});
}
const excluded = new Set(['BULBASAUR','CHARMANDER','SQUIRTLE','CHIKORITA','CYNDAQUIL','TOTODILE','TREECKO','TORCHIC','MUDKIP','TURTWIG','CHIMCHAR','PIPLUP','ELEKID','MAGBY','BONSLY','MIME_JR','IGGLYBUFF','HAPPINY']);
const nameOf = (c) => { if(typeof c !== 'string' || !c.startsWith('SPECIES_')) return null; const key=c.slice(8); if(excluded.has(key) || key==='NONE') return null; const name=catalog.pokemon[key.replaceAll('_','').toLowerCase()]?.name; if(!name) throw Error(`Unknown species ${c}`); return name; };
const result = {};
function add(sec, method, value, minLevel, maxLevel, origin) {
  const id=sectionIds.get(sec); if(!id || id==='johto-safari-zone') return;
  for(const constant of typeof value==='string'?[value]:Object.values(value||{})) {
    const species=nameOf(constant); if(!species) continue;
    const area=byId.get(id); if(area.tables.some(t=>t.slots.some(s=>s.species===species))) continue;
    const row=(result[id]??=[]); const existing=row.find(e=>e.species===species && e.method===method);
    if(existing) { if(minLevel) existing.minLevel=Math.min(existing.minLevel||minLevel,minLevel); if(maxLevel) existing.maxLevel=Math.max(existing.maxLevel||maxLevel,maxLevel); if(!existing.sources.includes(origin))existing.sources.push(origin); }
    else row.push({species,method,...(minLevel?{minLevel,maxLevel}:{}),sources:[origin]});
  }
}
for(const row of headbutt) {const sec=eventSections.get(row.Map); if(!sec) continue; for(const mon of [...row.CommonMons,...row.RareMons,...row.SecretMons]) add(sec,'land',mon.species,mon.minLevel,mon.maxLevel,'headbutt');}
for(const row of wild) {
 const sec=bankSections.get(row.map); if(!sec) continue;
 for(const name of ['hoenn','sinnoh']) for(const species of row[name]||[]) add(sec,'land',species,null,null,'radio');
 if(row.nightFish) for(const method of ['good-rod','super-rod']) add(sec,method,row.nightFish,null,null,'night fishing');
}
const swarmSource=sources['swarm.c'].toString();
for(const m of swarmSource.matchAll(/\{\s*(MAP_\w+),\s*([012])\s*\}/g)) {
 const info=mapInfo.get(m[1]); if(!info) continue; const row=wild.find(r=>r.map===info.bank); if(!row) continue;
 const field=['landSwarm','surfSwarm','fishSwarm'][Number(m[2])], methods=[['land'],['surf'],['good-rod','super-rod']][Number(m[2])];
 for(const method of methods) add(info.sec,method,row[field],null,null,'swarm');
}
const sourceFiles={'headers.h':'src/data/map_headers.h','wild.json':'files/fielddata/encountdata/gs_enc_data.json','headbutt.json':'files/arc/headbutt.json','swarm.c':'src/swarm.c'};
const source=Object.entries(sourceFiles).map(([file,path])=>({url:`https://github.com/ctrl-cheeb-del/pokeheartgold/blob/6d2947303134256e90144b6aaedc5c3cf6a593d2/${path}`,sha256:createHash('sha256').update(sources[file]).digest('hex')}));
writeFileSync(new URL('../shared/data/johto-special-finds.json',import.meta.url),JSON.stringify({source,areas:result},null,2)+'\n');
console.log(`Imported ${Object.values(result).flat().length} rare finds in ${Object.keys(result).length} locations.`);
