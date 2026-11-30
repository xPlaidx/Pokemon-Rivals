// Usage: node scripts/audit-progression.mjs <canonical project root with pinned source checkouts>
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { createHash } from "node:crypto";
import { join, resolve } from "node:path";
import { execFileSync } from "node:child_process";
import { areasOf } from "../shared/expeditions.js";
import { catalog, speciesData, evolutionLive } from "../shared/game-data.js";
import { regionalDex } from "../shared/region-progress.js";
import { rewardEggSpecies } from "../shared/eggs.js";
import { legendaryQuestsFor } from "../shared/research-quests.js";
import { GIFTS } from "../shared/gifts.js";
import { speciesAvailable } from "../shared/species-availability.js";
import { AREA_PROGRESSION } from "../shared/area-progression.js";
const root = resolve(process.argv[2] || ".");
const json = path => JSON.parse(readFileSync(path));
const hash = bytes => createHash("sha256").update(bytes).digest("hex");
const roots = { kanto: join(root, "work/decomps/pokefirered"), johto: join(root, "work/decomps/pokeheartgold"), hoenn: resolve(root, "../../work/pokeemerald") };
const inputs = { kanto: "src/data/wild_encounters.json", johto: "files/fielddata/encountdata/gs_enc_data.json", hoenn: "src/data/wild_encounters.json" };
const pinned = { kanto: "ce6406d8c2eaf46d543c8a2606de0c3cb1951982", johto: "6d2947303134256e90144b6aaedc5c3cf6a593d2", hoenn: "731ad5bfd6e6f265508d0efcca0ba42f9dcf5881" };
const normalize = slots => JSON.stringify(slots.map(s => [speciesData(s.species)?.name || s.species, s.minLevel, s.maxLevel, s.weight]).sort((a,b) => JSON.stringify(a).localeCompare(JSON.stringify(b))));
const name = constant => {
  const id=constant.replace(/^SPECIES_/, "").toLowerCase().replaceAll("_", "");
  return catalog.pokemon[id]?.name;
};
const diffs = [], sources = [], checked = {};
const fieldFor = { land: "land_mons", surf: "water_mons", dive: "water_mons", "old-rod": "fishing_mons", "good-rod": "fishing_mons", "super-rod": "fishing_mons", "rock-smash": "rock_smash_mons" };
for (const region of ["kanto","johto","hoenn"]) {
  const revision=execFileSync("git",["-C",roots[region],"rev-parse","HEAD"],{encoding:"utf8"}).trim();
  if(revision!==pinned[region])throw Error(`Unexpected ${region} source revision`);
  const bytes=readFileSync(join(roots[region],inputs[region])), data=JSON.parse(bytes);
  sources.push({region,revision,file:inputs[region],sha256:hash(bytes)});
  checked[region]=0;
  if(region!=="johto") {
    const group=data.wild_encounter_groups.find(g=>g.label==="gWildMonHeaders");
    // Kanto runtime merges version-exclusive species into FireRed tables. Audit the preserved raw version tables.
    const auditedAreas = region === "kanto" ? json(new URL("../shared/data/kanto.json", import.meta.url)) .areas : areasOf(region);
    for(const area of auditedAreas)for(const table of area.tables) {
      const row=group.encounters.find(row=>row.map===table.map && (region==="kanto"?row.base_label.endsWith(table.version==="leafgreen"?"_LeafGreen":"_FireRed"):table.map!=="MAP_ALTERING_CAVE"||row.base_label==="gAlteringCave1"));
      const field=fieldFor[table.method], source=row?.[field], spec=group.fields.find(f=>f.type===field);
      if(!source||!spec){diffs.push({region,area:area.id,map:table.map,reason:"missing source table"});continue;}
      const indexes=spec.groups?.[table.method.replace("-","_")] || source.mons.map((_,i)=>i);
      const expected=indexes.flatMap(i=>{const mon=source.mons[i],species=name(mon.species);return species?[{species,minLevel:mon.min_level,maxLevel:mon.max_level,weight:spec.encounter_rates[i]}]:[];});
      checked[region]++;
      if(normalize(expected)!==normalize(table.slots)||source.encounter_rate!==table.encounterRate)diffs.push({region,area:area.id,map:table.map,method:table.method,version:table.version,reason:"source slots/levels/weights/rate differ"});
    }
  } else {
    const weights={land:[20,20,10,10,10,10,5,5,4,4,1,1],surf:[60,30,5,4,1],"rock-smash":[80,20],"old-rod":[40,30,15,10,5],"good-rod":[40,30,15,10,5],"super-rod":[40,30,15,10,5]};
    const at=(v,version)=>v&&typeof v==="object"?v[version]:v;
    // Kanto runtime merges version-exclusive species into FireRed tables. Audit the preserved raw version tables.
    const auditedAreas = region === "kanto" ? json(new URL("../shared/data/kanto.json", import.meta.url)) .areas : areasOf(region);
    for(const area of auditedAreas)for(const table of area.tables) {
      const row=data.encounters.find(r=>`MAP_${r.map}`===table.map), method=table.method;
      const field=method==="land"?row?.land:method==="surf"?row?.surf:method==="rock-smash"?row?.rock_smash:row?.fishing?.[method.replace("-","_")];
      if(!field){diffs.push({region,area:area.id,map:table.map,reason:"missing source table"});continue;}
      const version=table.version.toUpperCase(), times=method==="land"?(table.time==="any"?["morning","day","night"]:table.time.split("+")):["day"];
      for(const time of times){
        const t={morning:"morn",day:"day",night:"nite"}[time];
        const expected=field.mons.flatMap((m,i)=>{
          let species=m.species;if(species&&typeof species==="object"&&("morn"in species||"day"in species||"nite"in species))species=species[t];species=at(species,version);if(!species)return[];
          let level=m.level;if(level&&typeof level==="object"&&version in level)level=level[version];
          const [minLevel,maxLevel]=typeof level==="number"?[level,level]:[at(level.min,version),at(level.max,version)];
          return[{species:name(species)||species,minLevel,maxLevel,weight:weights[method][i]}];
        });
        checked[region]++;
        if(normalize(expected)!==normalize(table.slots)||field.rate!==table.encounterRate)diffs.push({region,area:area.id,map:table.map,method,time,reason:"source slots/levels/weights/rate differ"});
      }
    }
  }
}
const specialSources = [];
const special = json(new URL("../shared/data/regional-legendaries.json", import.meta.url));
for (const input of special.sources) {
  const folder = input.version === "Crystal" ? resolve(root, "../../work/pokecrystal") : input.version === "Emerald" ? roots.hoenn : roots.johto;
  const actual = hash(readFileSync(join(folder, input.path)));
  if (actual !== input.sha256) throw Error(`Special encounter source changed: ${input.path}`);
  specialSources.push(input);
}
const giftPath = "data/maps/CeladonCity_Condominiums_RoofRoom/scripts.inc", giftBytes = readFileSync(join(roots.kanto, giftPath));
if (!/givemon SPECIES_EEVEE, 25/.test(giftBytes.toString()) || GIFTS.find(g=>g.id === "celadon-eevee")?.level !== 25) throw Error("Celadon gift disagrees with source");
specialSources.push({ version: "FireRed/LeafGreen", path: giftPath, sha256: hash(giftBytes) });
const availability=[];
for (const [i,region] of ["kanto","johto","hoenn"].entries()) {
  const regions=["kanto","johto","hoenn"].slice(0,i+1), p={regionsOpen:regions.filter(r=>r!=="kanto"),regionChampions:regions,badges:[],trainerBattles:{rival:{done:["champion"]}}};
  const paths=new Map();
  const add=(species,path)=>{const s=speciesData(species);if(!s)return;if(!paths.has(s.id))paths.set(s.id,[]);if(!paths.get(s.id).includes(path))paths.get(s.id).push(path);};
  for(const r of regions)for(const area of areasOf(r)){
    for(const table of area.tables)for(const slot of table.slots)add(slot.species,`wild: ${r}/${area.id}/${table.method}${table.requiresChampion?" (post-Champion)":""}`);
    // Unclaimed gifts are obtainable too; giftsAt intentionally hides them in the UI.
    for(const gift of GIFTS.filter(g=>g.area===area.id))add(gift.species,`gift: ${gift.area} Lv. ${gift.level}`);
  }
  for(const tier of ["common","uncommon","rare","legendary"])for(const species of rewardEggSpecies(p,tier))add(species,`reward egg: ${tier}`);
  for(const quest of legendaryQuestsFor(p))add(quest.species,`research: ${quest.region||"kanto"}/${quest.id}${quest.eventOnly?" (Rivals event adaptation)":""}`);
  for(let pass=0;pass<5;pass++)for(const id of [...paths.keys()])for(const evolution of (catalog.pokemon[id].evolutions||[]).filter(evolutionLive))if(speciesAvailable(p,evolution.target))add(evolution.target,`evolve: ${catalog.pokemon[id].name} (${evolution.method})`);
  const regional=regionalDex(region), missing=regional.filter(id=>!paths.has(id));
  const national=Object.values(catalog.pokemon).filter(s=>s.number<=386&&speciesAvailable(p,s.name));
  availability.push({region,regionalCount:regional.length,regionalObtainable:regional.length-missing.length,missing:missing.map(id=>catalog.pokemon[id].name),availableNationalSpecies:national.length,nationalMissing:national.filter(s=>!paths.has(s.id)).map(s=>s.name),starters:["Bulbasaur","Charmander","Squirtle","Chikorita","Cyndaquil","Totodile","Treecko","Torchic","Mudkip"].filter(s=>speciesAvailable(p,s)).map(species=>({species,paths:paths.get(speciesData(species).id)||[]})),species:regional.map(id=>({id,name:catalog.pokemon[id].name,paths:paths.get(id)||[]}))});
}
const gates=["kanto","johto","hoenn"].flatMap(region=>areasOf(region).map(area=>({region,id:area.id,name:area.name,badges:area.badges,requiredBadges:area.requiredBadges,requiresChampion:!!area.requiresChampion,note:AREA_PROGRESSION.regions[region]?.[area.id]?.note})));
const report={notice:"Species availability is cumulative when each region opens, including prior-region access and cross-region reward eggs. This does not put every National species in each region's wild tables. Evolution paths include supported item/trade/level/friendship methods. Story/key/per-floor traversal is abstracted, not a full cartridge story engine.",sources,specialSources,wildTablesChecked:checked,wildDifferences:diffs,areas:gates,availability};
mkdirSync("work/progression-audit-20261120",{recursive:true});
writeFileSync("work/progression-audit-20261120/audit.json",JSON.stringify(report,null,2)+"\n");
const matrix=["# Area progression matrix","","These are explicit Rivals travel gates. Original keys, NPC/story flags and individual floors are not separately simulated. Named HM badges prevent unrelated regions' badges from unlocking travel.","","| Region | Location | Regional badges | Named badges | Champion | Audit note |","| --- | --- | ---: | --- | --- | --- |",...gates.map(g=>`| ${g.region} | ${g.name} (${g.id}) | ${g.badges} | ${(g.requiredBadges||[]).join(", ")||"None"} | ${g.requiresChampion?"Yes":"No"} | ${g.note} |`)];
writeFileSync("docs/AREA-PROGRESSION-MATRIX.md",matrix.join("\n")+"\n");
console.log(JSON.stringify({wildTablesChecked:checked,wildDifferences:diffs,areas:gates.length,availability:availability.map(({region,regionalCount,regionalObtainable,missing,nationalMissing})=>({region,regionalCount,regionalObtainable,missing,nationalMissing}))},null,2));
if(diffs.length||availability.some(a=>a.missing.length||a.nationalMissing.length)||gates.some(g=>!g.note))process.exitCode=1;
