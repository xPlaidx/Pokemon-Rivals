// Feature headings are independent of the individual update titles. New notes
// may specify "Feature / Short title: detail" in both changelog and OTA notes.
// Recent historical ambiguous titles have deliberate, version-specific mappings.
// For untagged older notes, classify by the headline before reading the body.
const P = "Battle Pyramid", F = "Battle Frontier", B = "Battles", FR = "Friends & Messages", FB = "Friend battles";
const explicit = {
  "5.7.3": {"Relics":P, "Battle rewards":P, "Existing climbs retain their saved boon and relic rules; new climbs use the expanded rewards.":P},
  "5.7.2": {"Wild recruits":P,"Revives":P,"Day Care":P,"Expedition interface":P},
  "5.7.0": {"Friend Battles & Competitive Play":FB,"Explore":P,"Build your run":P,"Grow your collection":P,"Master your Pokémon":P,"Compete":P},
  "5.6.11":{"Mystery Events":P},
  "5.6.10":{"Reward details":P,"Act I balance":P},
  "5.6.9":{"Automatic evolution":P,"Elite encounters":P,"Room rewards":P,"Resume and navigation":P},
  "5.6.8":{"Climb results":P,"Team item targeting":P,"Repeat climbs":P},
  "5.6.6":{"Daily climb":P,"Choose your path":P,"Rewards":P,"Starter supplies":P,"Performance":P,"Team order":B},
  "5.6.2":{"Private lineup":FB,"Battle Rooms":FB},
  "5.6.0":{"Competitive fairness":F,"Native Messages":FR,"Collection and Journal":"Collection & Pokédex","Battle transitions and What's New":"General improvements"},
};
const groups = [
  [/\bpyramid\b/i,P,"battle","pyramid"],
  [/\bfrontier\b|\bseason rankings\b|\bbattle (?:tower|factory|hall|castle|arcade)\b/i,F,"battle","frontier"],
  [/\bfriend (?:rooms?|battles?)\b|\bbattle rooms?\b|\bprivate lineup\b/i,FB,"battle","battle"],
  [/\bfriend(?:s| rooms| battles?)\b|\bmessages?\b|\bwishlist\b|\btrade\b|\binvite\b/i,FR,"friends","social"],
  [/\bcompetitive\b|\bbuilds?\b|\bteams?\b|\bmove learner\b|\bEV training\b/i,"Teams & builds","collection","team"],
  [/\b(battle|battles|gym|gyms|league|champion|trainer battles|switch controls|battle picker)\b/i,B,"battle","battle"],
  [/\b(egg|eggs|hatch|hatching|incubat|day care)\b/i,"Day Care & eggs","gift","egg"],
  [/\b(pok[eé]dex|collection|party|box|boxes|pok[eé]mon details|nickname|pok[eé]rus|shiny)\b/i,"Collection & Pokédex","collection","team"],
  [/\b(bag|pok[eé]mart|shop|item|items|supplies|held item|mart|ticket|tickets)\b/i,"Bag & Pokémart","mart","shop"],
  [/\b(research|journal|oak|quests?|goals?|co-op research)\b/i,"Research & goals","research","research"],
  [/\b(expeditions?|safari|explor(?:e|ation)|route|routes|world events|region|map|maps|hunt)\b/i,"Exploration & expeditions","explore","explore"],
  [/\bwhat[’']s new\b/i,"What’s New","spark","new"],
  [/\b(appearance|settings|theme|themes|trainer id|motion|accessibility|what[’']s new|sound|audio|haptics?)\b/i,"Settings & appearance","settings","settings"],
  [/\b(performance|stability|connection|diagnostics|fix|fixes|bug|bugs|general improvements)\b/i,"General improvements","shield","fix"],
];
export function splitNote(text) {
  const clean = String(text).trim();
  const colon = clean.indexOf(": ");
  if(colon>3 && (colon<=44 || colon<=80 && clean.slice(0,colon).includes(" / ")))return {title:clean.slice(0,colon),body:clean.slice(colon+2)};
  const stop=clean.search(/[.!?](\s|$)/);
  if(stop>0 && stop<clean.length-1 && stop<=90)return {title:clean.slice(0,stop+1),body:clean.slice(stop+2)};
  return {title:clean,body:""};
}
const groupMeta=(label)=>groups.find(([,name])=>name===label)?.slice(2)??["spark","new"];
export function groupReleaseNotes(items=[],version="") {
  const result=new Map();
  for(const [index,line] of items.entries()){
    const note=splitNote(line);
    const named=note.title.match(/^(.{1,36}?) \/ (.+)$/);
    const title=named?named[2]:note.title;
    const label=(named?named[1]:null) || explicit[version]?.[note.title] || groups.find(([pattern])=>pattern.test(note.title))?.[1] || "General improvements";
    if(!result.has(label)){const [icon,tone]=groupMeta(label);result.set(label,{label,icon,tone,notes:[]});}
    const displayTitle=label===P?title.replace(/^(?:Battle )?Pyramid (?=\S)/i,""):title;
    const compatibility=version==="5.7.3"&&title.startsWith("Existing climbs retain");
    result.get(label).notes.push({...note,title:compatibility?"Existing climbs":displayTitle,body:compatibility?note.title:note.body,index,line});
  }
  return [...result.values()];
}
