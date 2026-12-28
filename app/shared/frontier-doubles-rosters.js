// Gen IV doubles battle copies. Every package starts with a complementary pair;
// reserves provide alternate coverage. No burden on owned Pokémon, no Singles changes.
const FAST_S = {hp:4,spa:252,spe:252}, FAST_P={hp:4,atk:252,spe:252};
const BULK_S={hp:252,spa:252,spd:4}, BULK_P={hp:252,atk:252,spd:4}, WALL={hp:252,def:252,spd:4};
const row=(species,ability,item,nature,evs,...moves)=>({species,name:species,ability,item,nature,evs,moves,level:50,happiness:255});
const sets={
 ludicolo:row("Ludicolo","Swift Swim","Damp Rock","Modest",FAST_S,"Rain Dance","Hydro Pump","Grass Knot","Protect"),
 kingdra:row("Kingdra","Swift Swim","Life Orb","Modest",FAST_S,"Hydro Pump","Draco Meteor","Ice Beam","Protect"),
 lanturn:row("Lanturn","Volt Absorb","Sitrus Berry","Modest",BULK_S,"Thunder","Ice Beam","Surf","Protect"),
 gastrodon:row("Gastrodon","Sticky Hold","Rindo Berry","Quiet",BULK_S,"Earth Power","Ice Beam","Recover","Protect"),
 arcanine:row("Arcanine","Intimidate","Heat Rock","Adamant",FAST_P,"Sunny Day","Flare Blitz","Extreme Speed","Protect"),
 venusaur:row("Venusaur","Overgrow","Black Sludge","Modest",FAST_S,"Solar Beam","Sludge Bomb","Sleep Powder","Protect"),
 charizard:row("Charizard","Blaze","Life Orb","Timid",FAST_S,"Heat Wave","Air Slash","Focus Blast","Protect"),
 ninetales:row("Ninetales","Flash Fire","Focus Sash","Timid",FAST_S,"Sunny Day","Heat Wave","Will-O-Wisp","Protect"),
 tyranitar:row("Tyranitar","Sand Stream","Chople Berry","Adamant",BULK_P,"Rock Slide","Crunch","Low Kick","Protect"),
 gliscor:row("Gliscor","Sand Veil","Yache Berry","Jolly",FAST_P,"Earthquake","Aerial Ace","Roost","Protect"),
 metagross:row("Metagross","Clear Body","Occa Berry","Adamant",BULK_P,"Meteor Mash","Bullet Punch","Earthquake","Protect"),
 flygon:row("Flygon","Levitate","Life Orb","Jolly",FAST_P,"Earthquake","Dragon Claw","Rock Slide","Protect"),
 bronzong:row("Bronzong","Levitate","Lum Berry","Sassy",WALL,"Trick Room","Gyro Ball","Reflect","Protect"),
 snorlax:row("Snorlax","Thick Fat","Sitrus Berry","Brave",BULK_P,"Return","Crunch","Earthquake","Protect"),
 slowbro:row("Slowbro","Own Tempo","Leftovers","Quiet",BULK_S,"Trick Room","Psychic","Ice Beam","Protect"),
 machamp:row("Machamp","No Guard","Lum Berry","Brave",BULK_P,"Dynamic Punch","Rock Slide","Payback","Protect"),
 togekiss:row("Togekiss","Serene Grace","Sitrus Berry","Calm",WALL,"Follow Me","Air Slash","Aura Sphere","Protect"),
 garchomp:row("Garchomp","Sand Veil","Yache Berry","Jolly",FAST_P,"Earthquake","Dragon Claw","Rock Slide","Protect"),
 rotom:row("Rotom","Levitate","Leftovers","Timid",FAST_S,"Thunderbolt","Shadow Ball","Will-O-Wisp","Protect"),
 lucario:row("Lucario","Inner Focus","Life Orb","Adamant",FAST_P,"Close Combat","Extreme Speed","Crunch","Protect"),
 gyarados:row("Gyarados","Intimidate","Wacan Berry","Adamant",FAST_P,"Waterfall","Ice Fang","Earthquake","Protect"),
 jolteon:row("Jolteon","Volt Absorb","Focus Sash","Timid",FAST_S,"Discharge","Shadow Ball","Thunderbolt","Protect"),
 electivire:row("Electivire","Motor Drive","Expert Belt","Jolly",FAST_P,"Thunder Punch","Ice Punch","Earthquake","Protect"),
 swampert:row("Swampert","Torrent","Rindo Berry","Adamant",BULK_P,"Earthquake","Waterfall","Ice Punch","Protect"),
 milotic:row("Milotic","Marvel Scale","Leftovers","Bold",WALL,"Surf","Ice Beam","Recover","Protect"),
 scizor:row("Scizor","Technician","Life Orb","Adamant",BULK_P,"Bullet Punch","X-Scissor","Brick Break","Protect"),
 dragonite:row("Dragonite","Inner Focus","Yache Berry","Adamant",FAST_P,"Dragon Claw","Earthquake","Fire Punch","Protect"),
 staraptor:row("Staraptor","Intimidate","Life Orb","Jolly",FAST_P,"Brave Bird","Close Combat","Quick Attack","Protect"),
 infernape:row("Infernape","Blaze","Focus Sash","Jolly",FAST_P,"Fake Out","Close Combat","Fire Punch","Protect"),
 sceptile:row("Sceptile","Overgrow","Expert Belt","Timid",FAST_S,"Energy Ball","Dragon Pulse","Focus Blast","Protect"),
 spiritomb:row("Spiritomb","Pressure","Lum Berry","Quiet",BULK_S,"Dark Pulse","Shadow Ball","Will-O-Wisp","Protect"),
 nidoking:row("Nidoking","Poison Point","Expert Belt","Timid",FAST_S,"Earth Power","Thunderbolt","Ice Beam","Protect"),
 starmie:row("Starmie","Natural Cure","Life Orb","Timid",FAST_S,"Hydro Pump","Psychic","Thunderbolt","Protect"),
 aerodactyl:row("Aerodactyl","Pressure","Focus Sash","Jolly",FAST_P,"Rock Slide","Earthquake","Taunt","Protect"),
 heracross:row("Heracross","Guts","Flame Orb","Adamant",FAST_P,"Close Combat","Megahorn","Rock Slide","Protect"),
 // New legal Gen IV builds. Complementary leads rather than random four-species draws.
 abomasnow:row("Abomasnow","Snow Warning","Focus Sash","Quiet",BULK_S,"Blizzard","Wood Hammer","Ice Shard","Protect"),
 froslass:row("Froslass","Snow Cloak","Life Orb","Timid",FAST_S,"Blizzard","Shadow Ball","Thunderbolt","Protect"),
 walrein:row("Walrein","Ice Body","Leftovers","Bold",WALL,"Blizzard","Surf","Toxic","Protect"),
 glaceon:row("Glaceon","Snow Cloak","Choice Specs","Modest",BULK_S,"Blizzard","Ice Beam","Shadow Ball","Water Pulse"),
 politoed:row("Politoed","Water Absorb","Damp Rock","Modest",BULK_S,"Rain Dance","Surf","Ice Beam","Protect"),
 floatzel:row("Floatzel","Swift Swim","Life Orb","Adamant",FAST_P,"Waterfall","Ice Punch","Crunch","Protect"),
 vaporeon:row("Vaporeon","Water Absorb","Leftovers","Bold",WALL,"Surf","Ice Beam","Helping Hand","Protect"),
 tangrowth:row("Tangrowth","Chlorophyll","Life Orb","Modest",BULK_S,"Solar Beam","Sleep Powder","Focus Blast","Protect"),
 exeggutor:row("Exeggutor","Chlorophyll","Sitrus Berry","Modest",BULK_S,"Solar Beam","Psychic","Sleep Powder","Protect"),
 houndoom:row("Houndoom","Flash Fire","Life Orb","Timid",FAST_S,"Heat Wave","Dark Pulse","Sunny Day","Protect"),
 dusknoir:row("Dusknoir","Pressure","Lum Berry","Sassy",WALL,"Trick Room","Will-O-Wisp","Shadow Punch","Protect"),
 rhyperior:row("Rhyperior","Solid Rock","Rindo Berry","Brave",BULK_P,"Rock Slide","Earthquake","Megahorn","Protect"),
 camerupt:row("Camerupt","Solid Rock","Passho Berry","Quiet",BULK_S,"Eruption","Earth Power","Rock Slide","Protect"),
 hariyama:row("Hariyama","Guts","Flame Orb","Brave",BULK_P,"Fake Out","Close Combat","Payback","Protect"),
 porygon2:row("Porygon2","Trace","Sitrus Berry","Quiet",BULK_S,"Trick Room","Thunderbolt","Ice Beam","Recover"),
 ampharos:row("Ampharos","Static","Shuca Berry","Quiet",BULK_S,"Discharge","Focus Blast","Signal Beam","Protect"),
 octillery:row("Octillery","Sniper","Life Orb","Quiet",BULK_S,"Water Spout","Ice Beam","Flamethrower","Protect"),
 ursaring:row("Ursaring","Guts","Flame Orb","Brave",BULK_P,"Facade","Crunch","Close Combat","Protect"),
 clefable:row("Clefable","Magic Guard","Sitrus Berry","Calm",WALL,"Follow Me","Helping Hand","Thunder Wave","Protect"),
 blastoise:row("Blastoise","Torrent","Wacan Berry","Modest",BULK_S,"Fake Out","Surf","Ice Beam","Protect"),
 hitmontop:row("Hitmontop","Intimidate","Sitrus Berry","Adamant",BULK_P,"Fake Out","Close Combat","Sucker Punch","Protect"),
 weavile:row("Weavile","Pressure","Focus Sash","Jolly",FAST_P,"Fake Out","Ice Punch","Night Slash","Protect"),
 crobat:row("Crobat","Inner Focus","Black Sludge","Jolly",FAST_P,"Taunt","Brave Bird","U-turn","Protect"),
 gengar:row("Gengar","Levitate","Focus Sash","Timid",FAST_S,"Shadow Ball","Thunderbolt","Sludge Bomb","Protect"),
 skarmory:row("Skarmory","Keen Eye","Leftovers","Impish",WALL,"Brave Bird","Roost","Taunt","Protect"),
 magnezone:row("Magnezone","Magnet Pull","Shuca Berry","Modest",BULK_S,"Thunderbolt","Flash Cannon","Discharge","Protect"),
 mamoswine:row("Mamoswine","Snow Cloak","Life Orb","Adamant",FAST_P,"Earthquake","Ice Shard","Rock Slide","Protect"),
 tauros:row("Tauros","Intimidate","Life Orb","Jolly",FAST_P,"Return","Earthquake","Rock Slide","Protect"),
 espeon:row("Espeon","Synchronize","Light Clay","Timid",FAST_S,"Reflect","Light Screen","Psychic","Protect"),
 breloom:row("Breloom","Poison Heal","Toxic Orb","Adamant",BULK_P,"Spore","Seed Bomb","Mach Punch","Protect"),
 gallade:row("Gallade","Steadfast","Lum Berry","Adamant",BULK_P,"Close Combat","Psycho Cut","Rock Slide","Protect"),
 swellow:row("Swellow","Guts","Flame Orb","Jolly",FAST_P,"Facade","Brave Bird","U-turn","Protect"),
 armaldo:row("Armaldo","Battle Armor","Sitrus Berry","Brave",BULK_P,"Rock Slide","X-Scissor","Earthquake","Protect"),
 poliwrath:row("Poliwrath","Water Absorb","Sitrus Berry","Adamant",BULK_P,"Waterfall","Brick Break","Ice Punch","Protect"),
 roserade:row("Roserade","Natural Cure","Focus Sash","Timid",FAST_S,"Leaf Storm","Sludge Bomb","Sleep Powder","Protect"),
 alakazam:row("Alakazam","Synchronize","Life Orb","Timid",FAST_S,"Psychic","Focus Blast","Shadow Ball","Protect"),
 donphan:row("Donphan","Sturdy","Sitrus Berry","Adamant",BULK_P,"Earthquake","Ice Shard","Rock Slide","Protect"),
 empoleon:row("Empoleon","Torrent","Shuca Berry","Modest",BULK_S,"Surf","Flash Cannon","Ice Beam","Protect")
};
const legacyPackages=[
 ["ludicolo","kingdra","lanturn","gastrodon"],["arcanine","venusaur","charizard","ninetales"],
 ["tyranitar","gliscor","metagross","flygon"],["bronzong","snorlax","slowbro","machamp"],
 ["togekiss","garchomp","rotom","lucario"],["jolteon","electivire","gyarados","swampert"],
 ["aerodactyl","metagross","heracross","starmie"],["staraptor","infernape","milotic","sceptile"],
 ["flygon","swampert","rotom","scizor"],["gyarados","metagross","ludicolo","dragonite"],
];
// 42 distinct teams, with 42 distinct lead pairs. Keep the legacy roster
// available for already-started pre-upgrade runs, including scouted Castle foes.
const packages=[
 ...legacyPackages.map((keys,i)=>i===0?["ludicolo","lanturn","kingdra","vaporeon"]:i===3?["bronzong","camerupt","slowbro","machamp"]:i===4?["togekiss","lucario","rotom","starmie"]:i===5?["jolteon","electivire","garchomp","vaporeon"]:keys),
 ["abomasnow","froslass","walrein","glaceon"],
 ["abomasnow","mamoswine","froslass","empoleon"],
 ["politoed","floatzel","vaporeon","roserade"],
 ["politoed","kingdra","ampharos","ludicolo"],
 ["lanturn","vaporeon","poliwrath","empoleon"],
 ["ninetales","tangrowth","arcanine","houndoom"],
 ["houndoom","exeggutor","charizard","gallade"],
 ["arcanine","exeggutor","tangrowth","donphan"],
 ["dusknoir","rhyperior","hariyama","slowbro"],
 ["porygon2","octillery","ampharos","ursaring"],
 ["dusknoir","camerupt","snorlax","armaldo"],
 ["slowbro","hariyama","rhyperior","octillery"],
 ["bronzong","ursaring","porygon2","armaldo"],
 ["clefable","gallade","gengar","empoleon"],
 ["clefable","sceptile","blastoise","tauros"],
 ["hitmontop","magnezone","togekiss","mamoswine"],
 ["hitmontop","starmie","breloom","skarmory"],
 ["weavile","gengar","swampert","lucario"],
 ["weavile","alakazam","empoleon","donphan"],
 ["crobat","rhyperior","roserade","blastoise"],
 ["crobat","mamoswine","starmie","scizor"],
 ["gengar","donphan","poliwrath","houndoom"],
 ["skarmory","magnezone","vaporeon","gallade"],
 ["tauros","staraptor","roserade","magnezone"],
 ["espeon","gallade","arcanine","blastoise"],
 ["espeon","breloom","swellow","milotic"],
 ["swellow","donphan","jolteon","roserade"],
 ["gyarados","magnezone","garchomp","clefable"],
 ["flygon","magnezone","blastoise","weavile"],
 ["blastoise","roserade","arcanine","staraptor"],
 ["jolteon","swampert","electivire","vaporeon"],
 ["aerodactyl","gengar","heracross","empoleon"],
];
export const DOUBLES_ROSTER_COUNT=packages.length;
export const doublesTeamSignature=team=>team.map(s=>s.species).sort().join("|");
export const doublesLeadSignature=team=>team.slice(0,2).map(s=>s.species).sort().join("|");
// Stable Fisher-Yates permutations in complete 7-battle blocks. Seeded
// independently of opponent training, so reconnects do not reroll the lineup.
export function doublesDeckIndex(rand,position){
 const deck=packages.map((_,i)=>i);
 for(let i=deck.length-1;i>0;i--){const j=rand(i+1);[deck[i],deck[j]]=[deck[j],deck[i]];}
 return deck[position%deck.length];
}
const trainerPackages={
 "cinnabar-gym": ["arcanine","venusaur","charizard","ninetales"],
 "viridian-gym":["tyranitar","gliscor","nidoking","swampert"],
 champion:["aerodactyl","metagross","heracross","starmie","togekiss","rotom"],
 "blackthorn-gym":["kingdra","ludicolo","dragonite","lanturn"],
 "rival-johto-7":["bronzong","snorlax","electivire","gyarados"],
 "champion-johto":["tyranitar","gliscor","dragonite","metagross","kingdra","gyarados"],
 "sootopolis-gym":["ludicolo","kingdra","lanturn","gastrodon"],
 "rival-hoenn-5":["staraptor","infernape","milotic","sceptile"],
 "champion-hoenn":["ludicolo","kingdra","lanturn","gastrodon","milotic","swampert"],
 "sunyshore-gym":["jolteon","electivire","gyarados","swampert"],
 "rival-sinnoh-7":["staraptor","infernape","sceptile","rotom"],
 "champion-sinnoh":["garchomp","togekiss","spiritomb","milotic","lucario","flygon"]
};
const ivKeys=["hp","atk","def","spa","spd","spe"];
const materialize=(keys,iv=31,evScale=1)=>{
 const used=new Set();
 return keys.map(key=>{
   const s=structuredClone(sets[key]);if(!s)throw Error("Missing authored doubles set.");
   // Unique items; choose a modest defensive alternative for clashes.
   if(used.has(s.item))s.item=["Lum Berry","Shuca Berry","Sitrus Berry","Expert Belt","Leftovers","Focus Sash"].find(item=>!used.has(item))||"";
   if(s.item)used.add(s.item);
   s.ivs=Object.fromEntries(ivKeys.map(k=>[k,s.nature==="Quiet"||s.nature==="Brave"||s.nature==="Sassy" ? k==="spe"?0:iv : iv]));
   s.evs=Object.fromEntries(Object.entries(s.evs).map(([k,v])=>[k,Math.floor(v*evScale)]));
   return s;
 });
};
export function authoredDoublesTeam(rand,tier=10,brain=null,facility="tower",deckIndex=null,legacy=false){
 const brainTeam=brain==="gold"?["togekiss","garchomp","rotom","lucario"]:["bronzong","snorlax","slowbro","machamp"];
 const special=facility==="castle"?["bronzong","snorlax","slowbro","machamp"]:facility==="arcade"?["ludicolo","kingdra","lanturn","gastrodon"]:brainTeam;
 const pool=legacy?legacyPackages:packages;
 const keys=brain?special:pool[deckIndex==null?rand(pool.length):deckIndex];
 return materialize(keys,brain?31:Math.min(31,8+Math.floor((tier-1)*23/9)),brain?1:Math.min(1,.15+tier*.085));
}
export function authoredTournamentDoubles(cup,id){
 const keys=Object.hasOwn(trainerPackages,id)?trainerPackages[id]:null;if(!keys)return null;
 return materialize(cup==="world"?keys:keys.slice(0,4));
}
// Public six-species roster; hidden precommitted compatible four-member packages.
export const doublesWorldLineups=()=>[[0,1,2,3],[0,1,4,5],[2,3,0,1],[0,1,2,5]];
// Factory rentals are copies of these authored sets, not owned Pokémon. The
// rental set is snapshotted with the run so swaps/restarts cannot reroll it.
export function authoredFactoryRentals(rand,tier=1,legacy=false) {
 const pool=legacy?legacyPackages:packages;
 const first=pool[rand(pool.length)], second=pool[rand(pool.length)];
 const keys=[...new Set([...first,...second,...pool.flat()])].slice(0,6);
 return materialize(keys,Math.min(31,8+Math.floor((tier-1)*23/9)),Math.min(1,.15+tier*.085));
}
export function authoredFactoryOpponent(rand,tier=1,brain=null,excluded=[],recent=[],legacy=false) {
 const pool=legacy?legacyPackages:packages;
 const exclude=new Set(excluded.map(s=>s.species));
 if(brain) {
   const preferred=brain==="gold"?["bronzong","snorlax","slowbro","machamp"]:["jolteon","electivire","gyarados","swampert"];
   if(preferred.every(k=>!exclude.has(sets[k].species)))return materialize(preferred,31,1);
 }
 const options=pool.filter(keys=>keys.every(k=>!exclude.has(sets[k].species)));
 const fresh=options.filter(keys=>!recent.includes(doublesTeamSignature(keys.map(k=>sets[k]))));
 const freshLeads=fresh.filter(keys=>!recent.includes(doublesLeadSignature(keys.map(k=>sets[k]))));
 const candidates=freshLeads.length?freshLeads:fresh;
 if(candidates.length)return materialize(candidates[rand(candidates.length)],Math.min(31,8+Math.floor((tier-1)*23/9)),Math.min(1,.15+tier*.085));
 if(legacy&&options.length)return materialize(options[rand(options.length)],Math.min(31,8+Math.floor((tier-1)*23/9)),Math.min(1,.15+tier*.085));
 if(!legacy){
   // Heavy rental exclusions: use another compatible lead pair and two
   // reserves drawn from a seeded rotation. Avoid full-team repeats even
   // when every complete curated lineup is blocked by rental rules.
   const available=[...new Set(pool.flat())].filter(k=>!exclude.has(sets[k].species));
   const leadPairs=pool.map(keys=>keys.slice(0,2)).filter(keys=>keys.every(k=>available.includes(k)));
   const ordered=[...leadPairs.filter(keys=>!recent.includes(doublesLeadSignature(keys.map(k=>sets[k])))),...leadPairs.filter(keys=>recent.includes(doublesLeadSignature(keys.map(k=>sets[k]))))];
   if(!ordered.length)ordered.push(available.slice(0,2));
   for(const lead of ordered){
      const rest=available.filter(k=>!lead.includes(k));
      const offset=rand(rest.length);
      const reserves=rest.slice(offset).concat(rest.slice(0,offset));
      for(let a=0;a<reserves.length-1;a++)for(let b=a+1;b<reserves.length;b++){
        const keys=[...lead,reserves[a],reserves[b]];
        if(!recent.includes(doublesTeamSignature(keys.map(k=>sets[k]))))return materialize(keys,Math.min(31,8+Math.floor((tier-1)*23/9)),Math.min(1,.15+tier*.085));
      }
   }
 }
 // Rare heavy exclusion: preserve a lead pair where possible and fill reserves.
 const preferred=pool[rand(pool.length)].filter(k=>!exclude.has(sets[k].species));
 const keys=[...new Set([...preferred,...pool.flat().filter(k=>!exclude.has(sets[k].species))])].slice(0,4);
 if(keys.length!==4)throw Error("No available doubles rentals.");
 return materialize(keys,Math.min(31,8+Math.floor((tier-1)*23/9)),Math.min(1,.15+tier*.085));
}
